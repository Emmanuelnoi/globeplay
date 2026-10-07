// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { expect, it } from "vitest";
import { utcDailyDate } from "../daily/contracts";
import { generateDailyChallenge } from "../daily/challenge";
import {
  initialRankedDailyCheckpoint,
  advanceRankedDailyRun,
  type DailyRun,
} from "./daily-acceptance";

it("protects issuance, CAS/receipts and one atomic result; cascades only the deleted owner", async () => {
  const db = new PGlite();
  const owner = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(
      `create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values('${owner}'),('${other}');`,
    );
    await db.exec(
      await readFile("supabase/proposals/daily_ranked_runs.sql", "utf8"),
    );
    const date = utcDailyDate(new Date());
    const checkpoint = initialRankedDailyCheckpoint(owner, date);
    const issue = async (user: string) =>
      (
        await db.query<{ run: DailyRun }>(
          "select public.globeplay_issue_daily($1,$2,$3::jsonb) run",
          [
            user,
            date,
            JSON.stringify(initialRankedDailyCheckpoint(user, date)),
          ],
        )
      ).rows[0].run;
    let run = await issue(owner);
    expect(await issue(owner)).toEqual(run);
    await issue(other);
    await expect(
      db.query(
        "select public.globeplay_issue_daily($1,'2000-01-01',$2::jsonb)",
        [owner, JSON.stringify(checkpoint)],
      ),
    ).rejects.toThrow("Invalid Daily issue");
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(issue(owner)).rejects.toThrow("permission denied");
      await expect(
        db.query("select * from globeplay_ranked.daily_results"),
      ).rejects.toThrow("permission denied");
      await expect(
        db.query("select public.globeplay_read_daily($1,$2)", [owner, run.id]),
      ).rejects.toThrow("permission denied");
      await expect(
        db.query(
          "select public.globeplay_commit_daily($1,$2,1,$3,$4,$5::jsonb,300,3)",
          [
            owner,
            run.id,
            randomUUID(),
            "a".repeat(64),
            JSON.stringify(checkpoint),
          ],
        ),
      ).rejects.toThrow("permission denied");
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await expect(
      db.query("select * from globeplay_ranked.daily_runs"),
    ).rejects.toThrow("permission denied");
    const commit = async (
      user: string,
      revision: number,
      requestId: string,
      fingerprint: string,
      next: ReturnType<typeof advanceRankedDailyRun>,
    ) =>
      (
        await db.query<{ reply: { status: string; run: DailyRun } }>(
          "select public.globeplay_commit_daily($1,$2,$3,$4,$5,$6::jsonb,$7,$8) reply",
          [
            user,
            run.id,
            revision,
            requestId,
            fingerprint,
            JSON.stringify(next!.checkpoint),
            next!.acceptance?.score ?? null,
            next!.acceptance?.correctAnswers ?? null,
          ],
        )
      ).rows[0].reply;
    const challenge = generateDailyChallenge(date);
    let lastRequest = "",
      lastFingerprint = "",
      lastNext: ReturnType<typeof advanceRankedDailyRun> = null,
      lastReply: unknown;
    for (const stage of challenge.stages) {
      const task = stage.task;
      const answer =
        task.type === "locate-country"
          ? task.answerCountryId
          : "answerId" in task
            ? task.answerId
            : "";
      for (const action of [
        { type: "answer", stageId: stage.id, answer },
        { type: "continue" },
      ]) {
        const next = advanceRankedDailyRun(run, owner, action)!;
        const request = randomUUID(),
          fingerprint = createHash("sha256")
            .update(JSON.stringify(action))
            .digest("hex");
        expect(
          (await commit(other, run.revision, request, fingerprint, next))
            .status,
        ).toBe("missing");
        expect(
          (await commit(owner, run.revision + 1, request, fingerprint, next))
            .status,
        ).toBe("conflict");
        if (next.acceptance) {
          await expect(
            db.query(
              "select public.globeplay_commit_daily($1,$2,$3,$4,$5,$6::jsonb,301,3)",
              [
                owner,
                run.id,
                run.revision,
                request,
                fingerprint,
                JSON.stringify(next.checkpoint),
              ],
            ),
          ).rejects.toThrow();
          expect(
            (
              await db.query<{ run: DailyRun }>(
                "select public.globeplay_read_daily($1,$2) run",
                [owner, run.id],
              )
            ).rows[0].run.revision,
          ).toBe(run.revision);
        }
        const reply = await commit(
          owner,
          run.revision,
          request,
          fingerprint,
          next,
        );
        expect(reply.status).toBe("ready");
        expect(
          await commit(owner, run.revision, request, fingerprint, next),
        ).toEqual(reply);
        expect(
          (await commit(owner, run.revision, request, "b".repeat(64), next))
            .status,
        ).toBe("conflict");
        lastRequest = request;
        lastFingerprint = fingerprint;
        lastNext = next;
        lastReply = reply;
        run = reply.run;
      }
    }
    expect(
      (
        await commit(
          owner,
          run.revision,
          randomUUID(),
          "c".repeat(64),
          lastNext,
        )
      ).status,
    ).toBe("complete");
    await db.exec("reset role");
    expect(
      (
        await db.query(
          "select score,correct_answers from globeplay_ranked.daily_results",
        )
      ).rows,
    ).toEqual([{ score: 300, correct_answers: 3 }]);
    const otherRun = await issue(other);
    await db.query(
      "update globeplay_ranked.daily_runs set expires_at=clock_timestamp()-interval '1 second',issued_at=clock_timestamp()-interval '2 seconds' where id=$1",
      [otherRun.id],
    );
    expect(
      (
        await db.query<{ reply: { status: string } }>(
          "select public.globeplay_commit_daily($1,$2,1,$3,$4,$5::jsonb,null,null) reply",
          [
            other,
            otherRun.id,
            randomUUID(),
            "a".repeat(64),
            JSON.stringify(otherRun.checkpoint),
          ],
        )
      ).rows[0].reply.status,
    ).toBe("expired");
    await db.query(
      "update globeplay_ranked.daily_runs set expires_at=clock_timestamp()-interval '1 second',issued_at=clock_timestamp()-interval '2 seconds' where id=$1",
      [run.id],
    );
    expect(
      await commit(owner, 1, lastRequest, lastFingerprint, lastNext),
    ).toEqual(lastReply);
    await db.query("delete from auth.users where id=$1", [owner]);
    expect(
      (await db.query("select owner_id from globeplay_ranked.daily_runs")).rows,
    ).toEqual([{ owner_id: other }]);
    expect(
      (await db.query("select * from globeplay_ranked.daily_results")).rows,
    ).toHaveLength(0);
    expect(
      (await db.query("select * from globeplay_ranked.daily_receipts")).rows,
    ).toHaveLength(0);
  } finally {
    await db.close();
  }
}, 30000);
