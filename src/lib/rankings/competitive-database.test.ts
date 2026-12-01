// @vitest-environment node
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { utcDailyDate } from "../daily/contracts";
import { QUIZ_MODES, type QuizMode } from "../quiz/contracts";
import {
  createRankedQuizQuestions,
  rankedQuizRunSchema,
  type RankedQuizAction,
  type RankedQuizRun,
} from "./quiz-acceptance";

const owner = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

it("protects all quiz modes, database-clock scoring, receipts, rankings and aliases", async () => {
  const db = new PGlite();
  const date = utcDailyDate(new Date());
  const owners = [owner(1), owner(2), owner(3), owner(4), owner(5)];
  try {
    await db.exec(
      `create role anon; create role authenticated; create role service_role;
       create schema auth; create table auth.users(id uuid primary key);
       insert into auth.users values ${owners.map((id) => `('${id}')`).join(",")};`,
    );
    await db.exec(
      await readFile("supabase/proposals/daily_ranked_runs.sql", "utf8"),
    );
    await db.exec(
      await readFile(
        "supabase/proposals/competitive_quiz_rankings.sql",
        "utf8",
      ),
    );
    expect(
      (
        await db.query<{ allowed: boolean }>(
          "select globeplay_ranked.consume_request_budget($1,'test-cap',1) allowed",
          [owners[0]],
        )
      ).rows[0].allowed,
    ).toBe(true);
    expect(
      (
        await db.query<{ allowed: boolean }>(
          "select globeplay_ranked.consume_request_budget($1,'test-cap',1) allowed",
          [owners[0]],
        )
      ).rows[0].allowed,
    ).toBe(false);

    const issue = async (user: string, mode: QuizMode) =>
      rankedQuizRunSchema.parse(
        (
          await db.query<{ run: unknown }>(
            "select public.globeplay_issue_quiz($1,$2,$3,$4::jsonb) run",
            [user, mode, date, JSON.stringify(createRankedQuizQuestions(mode))],
          )
        ).rows[0].run,
      );

    for (const mode of QUIZ_MODES) {
      const issued = await issue(owners[0], mode);
      expect(issued.mode).toBe(mode);
      expect(issued.questions).toHaveLength(10);
      expect((await issue(owners[0], mode)).id).toBe(issued.id);
    }
    await expect(
      db.query(
        "select public.globeplay_issue_quiz($1,'capital-match',$2,$3::jsonb)",
        [owners[2], date, JSON.stringify(createRankedQuizQuestions("flag-id"))],
      ),
    ).rejects.toThrow("Invalid quiz questions");

    let run = await issue(owners[1], "capital-match");
    type CommitReply =
      | { status: "ready"; run: RankedQuizRun }
      | {
          status: "missing" | "conflict" | "expired" | "complete" | "invalid";
        };
    const commit = async (
      current: RankedQuizRun,
      action: RankedQuizAction,
      requestId = randomUUID(),
      fingerprint = createHash("sha256")
        .update(JSON.stringify(action))
        .digest("hex"),
    ) =>
      (
        await db.query<{
          reply: CommitReply;
        }>(
          "select public.globeplay_commit_quiz($1,$2,$3,$4,$5,$6::jsonb) reply",
          [
            owners[1],
            current.id,
            current.revision,
            requestId,
            fingerprint,
            JSON.stringify(action),
          ],
        )
      ).rows[0].reply;

    expect(
      (
        await db.query<{ reply: { status: string } }>(
          "select public.globeplay_commit_quiz($1,$2,$3,$4,$5,$6::jsonb) reply",
          [
            owners[1],
            run.id,
            run.revision,
            randomUUID(),
            "d".repeat(64),
            JSON.stringify({ type: "answer", answer: "Ottawa", score: 300 }),
          ],
        )
      ).rows[0].reply.status,
    ).toBe("invalid");

    await db.query(
      "update globeplay_ranked.quiz_runs set question_started_at=clock_timestamp()-interval '46 seconds' where id=$1",
      [run.id],
    );
    const timeoutRequest = randomUUID();
    const timeoutFingerprint = "a".repeat(64);
    const timeout = await commit(
      run,
      { type: "answer", answer: run.questions[0].correctAnswer },
      timeoutRequest,
      timeoutFingerprint,
    );
    expect(timeout.status).toBe("ready");
    if (timeout.status !== "ready") throw new Error("Expected timeout reply");
    expect(timeout.run.feedback).toMatchObject({
      answer: "TIMEOUT",
      isCorrect: false,
      pointsEarned: 0,
    });
    expect(
      await commit(
        run,
        { type: "answer", answer: run.questions[0].correctAnswer },
        timeoutRequest,
        timeoutFingerprint,
      ),
    ).toEqual(timeout);
    expect(
      (await db.query("select * from globeplay_ranked.quiz_results")).rows,
    ).toHaveLength(0);
    run = timeout.run;

    for (let index = 0; index < 10; index++) {
      if (run.phase === "feedback") {
        const continued = await commit(run, { type: "continue" });
        expect(continued.status).toBe("ready");
        if (continued.status !== "ready") throw new Error("Continue failed");
        run = continued.run;
        if (run.phase === "complete") break;
      }
      const action: RankedQuizAction =
        index === 1
          ? { type: "skip" }
          : { type: "answer", answer: run.questions[run.index].correctAnswer };
      const answered = await commit(run, action);
      expect(answered.status).toBe("ready");
      if (answered.status !== "ready") throw new Error("Answer failed");
      expect(answered.run.phase).toBe("feedback");
      run = answered.run;
    }
    expect(run.phase).toBe("complete");
    expect(run.correctAnswers).toBe(8);
    expect(
      (
        await db.query(
          "select score,correct_answers from globeplay_ranked.quiz_results",
        )
      ).rows,
    ).toEqual([{ score: run.score, correct_answers: 8 }]);

    for (const [index, user] of owners.slice(0, 3).entries()) {
      if (user === owners[1]) continue;
      const synthetic = await issue(user, "capital-match");
      await db.query(
        "insert into globeplay_ranked.quiz_results(run_id,score,correct_answers,server_duration_ms) values($1,$2,10,$3)",
        [
          synthetic.id,
          index === 2 ? 3000 : 3000 - index * 100,
          index === 2 ? 10_000 : 10_000 + index,
        ],
      );
    }
    // Issuance uses today's UTC date. Place the completed fixtures in a fixed
    // week and month so the ranking boundary assertions work year-round.
    const rankingDate = "2026-10-20";
    await db.query(
      `update globeplay_ranked.quiz_runs set played_on=$1
       where id in (select run_id from globeplay_ranked.quiz_results)`,
      [rankingDate],
    );
    const boundaryQuestions = JSON.stringify(
      createRankedQuizQuestions("capital-match"),
    );
    for (const [user, playedOn, score] of [
      [owners[3], "2026-10-01", 2500],
      [owners[4], "2026-09-30", 2400],
    ] as const) {
      const inserted = (
        await db.query<{ id: string }>(
          `insert into globeplay_ranked.quiz_runs(owner_id,mode,played_on,expires_at,questions,phase,question_index)
           values($1,'capital-match',$2,clock_timestamp()+interval '30 minutes',$3::jsonb,'complete',9) returning id`,
          [user, playedOn, boundaryQuestions],
        )
      ).rows[0];
      await db.query(
        "insert into globeplay_ranked.quiz_results(run_id,score,correct_answers,server_duration_ms) values($1,$2,9,20000)",
        [inserted.id, score],
      );
    }
    const ranking = (
      await db.query<{ snapshot: Record<string, unknown> }>(
        "select public.globeplay_read_rankings('capital-match','monthly',$1,1,1,1,1,$2) snapshot",
        [rankingDate, owners[1]],
      )
    ).rows[0].snapshot as {
      rows: unknown[];
      ownRank: { rank: number };
      participants: number;
    };
    expect(ranking.rows).toHaveLength(1);
    expect(ranking.participants).toBe(4);
    expect(ranking.ownRank.rank).toBeGreaterThan(1);
    expect(JSON.stringify(ranking)).not.toContain(owners[1]);
    const fullRanking = (
      await db.query<{
        snapshot: { rows: Array<{ rank: number }> };
      }>(
        "select public.globeplay_read_rankings('capital-match','monthly',$1,1,1,1,100,null) snapshot",
        [rankingDate],
      )
    ).rows[0].snapshot;
    expect(fullRanking.rows.slice(0, 2).map(({ rank }) => rank)).toEqual([
      1, 1,
    ]);
    const weekly = (
      await db.query<{ snapshot: { participants: number } }>(
        "select public.globeplay_read_rankings('capital-match','weekly',$1,1,1,1,100,null) snapshot",
        [rankingDate],
      )
    ).rows[0].snapshot;
    expect(weekly.participants).toBe(3);
    await expect(
      db.query(
        "select public.globeplay_read_rankings('capital-match','weekly',$1,2,1,1,50,null)",
        [date],
      ),
    ).rejects.toThrow("Invalid ranking query");

    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(issue(owners[0], "flag-id")).rejects.toThrow(
        "permission denied",
      );
      await expect(
        db.query("select * from globeplay_ranked.quiz_results"),
      ).rejects.toThrow("permission denied");
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await expect(
      db.query("select * from globeplay_ranked.public_aliases"),
    ).rejects.toThrow("permission denied");
    await db.exec("reset role");
    await db.query("delete from auth.users where id=$1", [owners[1]]);
    expect(
      (
        await db.query(
          "select * from globeplay_ranked.quiz_runs where owner_id=$1",
          [owners[1]],
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await db.query(
          "select * from globeplay_ranked.public_aliases where owner_id=$1",
          [owners[1]],
        )
      ).rows,
    ).toHaveLength(0);
  } finally {
    await db.close();
  }
}, 30_000);
