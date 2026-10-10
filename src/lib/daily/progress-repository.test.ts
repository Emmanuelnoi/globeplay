// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { deleteDB } from "idb";
import { beforeEach, expect, it, vi } from "vitest";
import { generateDailyChallenge } from "./challenge";
import {
  continueDailyJourney,
  revealDailyHint,
  startDailyJourney,
  submitDailyAnswer,
  type DailyJourney,
} from "./journey";
import {
  dailyProgressKey,
  listDailyProgress,
  loadDailyProgress,
  saveDailyProgress,
  type DailyProgress,
} from "./progress-repository";
import { dailyMetadataScope } from "./progress-backup";
import { dailyResultCard, dailyResultText } from "./share";
import { openProgressDatabase, PROGRESS_DATABASE } from "../storage/database";
import { exportLocalProgress } from "../storage/recovery";
import {
  previewLocalRestore,
  restoreLocalProgress,
} from "../storage/recovery-import";

const challenge = generateDailyChallenge("2026-10-05");
const runId = "00000000-0000-4000-8000-000000000001";
const run2 = "00000000-0000-4000-8000-000000000002";
const account = "account:00000000-0000-4000-8000-000000000010";
beforeEach(() => {
  vi.restoreAllMocks();
  globalThis.indexedDB = new IDBFactory();
});
function correct(index: number) {
  const task = challenge.stages[index].task;
  return task.type === "locate-country"
    ? task.answerCountryId
    : "answerId" in task
      ? task.answerId
      : "";
}
async function save(
  journey: DailyJourney,
  previous: DailyProgress | null = null,
  milliseconds = 0,
  owner = "device",
) {
  const result = await saveDailyProgress(owner, challenge, journey, {
    expectedRevision: previous?.revision ?? 0,
    runId: previous?.runId ?? runId,
    activeMilliseconds: milliseconds,
  });
  expect(result.status).toBe("ready");
  if (result.status !== "ready") throw new Error("Fixture save failed");
  return result.record;
}
async function complete(
  owner = "device",
  hinted = false,
  base: DailyProgress | null = null,
  duration = 1000,
) {
  let record = await save(startDailyJourney(challenge, owner), base, 0, owner);
  for (let index = 0; index < 3; index++) {
    if (hinted)
      record = await save(
        revealDailyHint(challenge, record.journey, 0),
        record,
        index * 100,
        owner,
      );
    record = await save(
      submitDailyAnswer(challenge, record.journey, correct(index)),
      record,
      index * 100,
      owner,
    );
    record = await save(
      continueDailyJourney(challenge, record.journey),
      record,
      index === 2 ? duration : index * 100,
      owner,
    );
  }
  return record;
}
it("persists hints, recomputed feedback and exact date through refresh without identity adoption", async () => {
  expect(await loadDailyProgress("device", challenge)).toEqual({
    status: "empty",
  });
  let record = await save(
    revealDailyHint(challenge, startDailyJourney(challenge, "device"), 0),
  );
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: { journey: { checkpoint: { currentHints: [0] } } },
  });
  record = await save(
    submitDailyAnswer(challenge, record.journey, correct(0)),
    record,
    10,
  );
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: {
      journey: { checkpoint: { phase: "feedback" }, result: { score: 80 } },
      activeMilliseconds: 10,
    },
  });
  expect(await loadDailyProgress(account, challenge)).toEqual({
    status: "empty",
  });
  expect(await listDailyProgress(account)).toEqual([]);
  expect(
    await loadDailyProgress("device", generateDailyChallenge("2026-10-06")),
  ).toEqual({ status: "empty" });
  expect(
    await saveDailyProgress(account, challenge, record.journey, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 10,
    }),
  ).toEqual({ status: "invalid" });
});
it("serializes stale-tab writes using compare-and-swap instead of overwriting accepted answers", async () => {
  const journey = startDailyJourney(challenge, "device");
  const results = await Promise.all([
    saveDailyProgress("device", challenge, journey, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 0,
    }),
    saveDailyProgress(
      "device",
      challenge,
      revealDailyHint(challenge, journey, 0),
      { expectedRevision: 0, runId: run2, activeMilliseconds: 0 },
    ),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "conflict",
    "ready",
  ]);
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: { revision: 1 },
  });
});
it("does not erase hints, accepted answers or elapsed time, or restart an incomplete run", async () => {
  const initial = startDailyJourney(challenge, "device");
  const hinted = await save(revealDailyHint(challenge, initial, 0), null, 10);
  for (const [journey, id, ms] of [
    [initial, runId, 10],
    [hinted.journey, run2, 10],
    [hinted.journey, runId, 0],
    [submitDailyAnswer(challenge, initial, correct(0)), runId, 10],
  ] as const) {
    expect(
      await saveDailyProgress("device", challenge, journey, {
        expectedRevision: hinted.revision,
        runId: id,
        activeMilliseconds: ms,
      }),
    ).toEqual({ status: "invalid" });
  }
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: { revision: 1, journey: { checkpoint: { currentHints: [0] } } },
  });
});
it("commits completion and personal best atomically, keeps completion history during replay", async () => {
  const first = await complete();
  expect(first.best).toEqual({
    score: 300,
    correctAnswers: 3,
    activeMilliseconds: 1000,
  });
  let replay = await save(
    startDailyJourney(challenge, "device"),
    { ...first, runId: run2 },
    0,
  );
  expect(replay.best).toEqual(first.best);
  expect(await listDailyProgress("device")).toMatchObject([
    {
      date: challenge.date,
      completed: true,
      completedStages: 0,
      phase: "answering",
      best: first.best,
    },
  ]);
  replay = await complete("device", true, replay);
  expect(replay.journey.result.score).toBe(240);
  expect(replay.best).toEqual(first.best);
  const duplicate = await save(replay.journey, replay, 1200);
  expect(duplicate.best).toEqual(first.best);
  expect(await listDailyProgress("device")).toHaveLength(1);
});
it("retains unknown versions and malformed records without overwriting or exporting them", async () => {
  const db = await openProgressDatabase();
  const futureKey = `daily-progress:${JSON.stringify(["device", challenge.date, 2, 1, 1])}`;
  await db.put("metadata", {
    id: futureKey,
    kind: "daily-progress",
    schemaVersion: 2,
    payload: { future: "retained" },
  });
  db.close();
  expect(await loadDailyProgress("device", challenge)).toEqual({
    status: "incompatible",
  });
  await expect(exportLocalProgress({ getItem: () => null })).rejects.toThrow();
  const check = await openProgressDatabase();
  expect(await check.get("metadata", futureKey)).toMatchObject({
    payload: { future: "retained" },
  });
  const key = dailyProgressKey("device", challenge);
  await check.put("metadata", {
    id: key,
    kind: "daily-progress",
    schemaVersion: 2,
    payload: null,
  });
  check.close();
  expect(
    await saveDailyProgress(
      "device",
      challenge,
      startDailyJourney(challenge, "device"),
      { expectedRevision: 0, runId, activeMilliseconds: 0 },
    ),
  ).toEqual({ status: "invalid" });
});
it("does not commit completion or best when the metadata write fails, and retries safely", async () => {
  let record = await save(startDailyJourney(challenge, "device"));
  for (let index = 0; index < 3; index++) {
    record = await save(
      submitDailyAnswer(challenge, record.journey, correct(index)),
      record,
    );
    if (index < 2)
      record = await save(
        continueDailyJourney(challenge, record.journey),
        record,
      );
  }
  const done = continueDailyJourney(challenge, record.journey);
  const original = IDBObjectStore.prototype.put;
  const failure = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(function (this: IDBObjectStore, ...args) {
      if (this.name === "metadata")
        throw new DOMException("Storage full", "QuotaExceededError");
      return original.apply(this, args);
    });
  await expect(
    saveDailyProgress("device", challenge, done, {
      expectedRevision: record.revision,
      runId,
      activeMilliseconds: 500,
    }),
  ).rejects.toThrow("Storage full");
  failure.mockRestore();
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: {
      revision: record.revision,
      journey: { checkpoint: { phase: "feedback" } },
    },
  });
  expect((await listDailyProgress("device"))[0].completed).toBe(false);
  expect((await save(done, record, 500)).best?.score).toBe(300);
});
it("round-trips device daily recovery, excludes current/future account metadata, and preserves conflicts", async () => {
  const record = await complete();
  await complete(account);
  const db = await openProgressDatabase();
  const future = {
    id: `daily-progress:${JSON.stringify([account, challenge.date, 99, 1, 1])}`,
    schemaVersion: 99,
    kind: "daily-progress",
    payload: { secret: "private-future" },
  };
  await db.put("metadata", future);
  expect(dailyMetadataScope(future)).toBe("account");
  db.close();
  const backup = await exportLocalProgress({ getItem: () => null });
  expect(backup.accountRecovery.excludedAccountEntries).toBe(2);
  const text = JSON.stringify(backup);
  expect(text).not.toContain(account);
  expect(text).not.toContain("private-future");
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  expect(preview.daily).toEqual({ added: 1, duplicates: 0, conflicts: 0 });
  expect(await indexedDB.databases()).toEqual([]);
  await restoreLocalProgress(text, preview.fingerprint);
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: { best: record.best },
  });
  expect(await listDailyProgress(account)).toEqual([]);
  expect((await previewLocalRestore(text)).daily.duplicates).toBe(1);
  await save(
    startDailyJourney(challenge, "device"),
    { ...record, runId: run2 },
    0,
  );
  const conflict = await previewLocalRestore(text);
  expect(conflict.daily.conflicts).toBe(1);
  await restoreLocalProgress(text, conflict.fingerprint);
  expect(await loadDailyProgress("device", challenge)).toMatchObject({
    status: "ready",
    record: { runId: run2 },
  });
});
it("refuses stale recovery preview if only daily checkpoint state changes", async () => {
  const record = await save(startDailyJourney(challenge, "device"));
  const text = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  const preview = await previewLocalRestore(text);
  await save(revealDailyHint(challenge, record.journey, 0), record);
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "changed since preview",
  );
});
it("exports only canonical aggregate results after completion, never country answers or identities", async () => {
  const record = await complete(account);
  const text = dailyResultText(challenge, {
    ...record.journey,
    result: { ...record.journey.result, score: 9999 },
  });
  expect(text).toContain("Score 300/300");
  expect(text).toContain("Local result. Not a ranked score.");
  for (const value of [
    account,
    "KEN",
    "Tokyo",
    "Brasília",
    "answerCountryId",
    "9999",
    "https:",
  ])
    expect(text).not.toContain(value);
  expect(() =>
    dailyResultText(challenge, startDailyJourney(challenge, "device")),
  ).toThrow();
  const card = dailyResultCard(challenge, {
    ...record.journey,
    result: { ...record.journey.result, score: 9999 },
  });
  expect(card).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
  expect(card).toContain("Score 300 out of 300");
  expect(card).toContain("Local result. Not a ranked score.");
  for (const value of [
    account,
    "KEN",
    "Tokyo",
    "Brasília",
    "answerCountryId",
    "9999",
    "<script",
    "href=",
    "https:",
  ])
    expect(card).not.toContain(value);
  expect(() =>
    dailyResultCard(challenge, startDailyJourney(challenge, "device")),
  ).toThrow();
});
