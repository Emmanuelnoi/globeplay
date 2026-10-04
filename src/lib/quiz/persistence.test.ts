// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import { generateQuiz } from "./question-generator";
import { createQuizState, quizReducer } from "./quiz-reducer";
import { createQuizRepository } from "./persistence";
import { writeProgressPermission } from "@/lib/sync/progress-permission";
import { createAccountStore } from "@/lib/sync/account-store";
import {
  parseQuizJournal,
  recoverQuizState,
  type QuizJournal,
} from "./journal";
const config = {
  mode: "flag-id",
  difficulty: "easy",
  questionCount: 5,
  seed: "persist",
} as const;
let db: ProgressConnection;
beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  db = await openProgressDatabase();
});
afterEach(() => {
  db.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function journal(completed = false, practice = false): QuizJournal {
  const generated = generateQuiz(config);
  let state = createQuizState(
    "stable-session",
    { ...config, ...(practice ? { practice: true } : {}) },
    generated.questions,
    100_000,
  );
  if (completed)
    for (const q of state.questions) {
      state = quizReducer(state, {
        type: "select",
        questionId: q.id,
        answer: q.correctAnswer,
        now: state.lastEventAt + 1000,
      });
      state = quizReducer(state, {
        type: "confirm",
        questionId: q.id,
        now: state.lastEventAt,
      });
      state = quizReducer(state, {
        type: "next",
        questionId: q.id,
        now: state.lastEventAt,
      });
    }
  return { state, recent: generated.recent, owner: "tab-a", revision: 1 };
}
const accountA = "11111111-1111-4111-8111-111111111111";
const accountB = "22222222-2222-4222-8222-222222222222";
const accountQuiz = "33333333-3333-4333-8333-333333333333";
function ownedJournal(completed = false) {
  const value = journal(completed);
  value.state = { ...value.state, sessionId: accountQuiz };
  return value;
}
it("pins a quiz to its starting account even when another account completes it", async () => {
  const repo = createQuizRepository(db);
  await writeProgressPermission(db, accountA, true);
  await writeProgressPermission(db, accountB, true);
  await repo.save(ownedJournal(), 0, accountA);
  await repo.save({ ...ownedJournal(true), revision: 2 }, 1, accountB);
  expect(await createAccountStore(db, accountB).list()).toEqual([]);
  const queue = await createAccountStore(db, accountA).list();
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    ownerId: accountA,
    payload: { entity: "quiz", session: { id: accountQuiz } },
  });
  expect(
    (await db.get("metadata", `cloud-quiz-origin:${accountQuiz}`))?.payload,
  ).toMatchObject({ ownerId: accountA });
});
it("paused completion preserves account ownership without creating an upload", async () => {
  const repo = createQuizRepository(db);
  await writeProgressPermission(db, accountA, true);
  await repo.save(ownedJournal(), 0, accountA);
  await writeProgressPermission(db, accountA, false);
  await repo.save({ ...ownedJournal(true), revision: 2 }, 1);
  expect(await createAccountStore(db, accountA).list()).toEqual([]);
  expect(
    (await db.get("metadata", `cloud-guest-quiz:${accountQuiz}`))?.payload,
  ).toMatchObject({ ownerId: accountA });
  await expect(
    createAccountStore(db, accountB).adoptGuestQuiz(accountQuiz, "v1", "v1"),
  ).rejects.toThrow();
});
it("invalid cloud metadata cannot block device completion or be overwritten", async () => {
  const future = {
    id: `cloud-permission:${accountA}`,
    schemaVersion: 2,
    kind: "cloud-permission",
    payload: {},
  };
  await db.put("metadata", future);
  await createQuizRepository(db).save(ownedJournal(true), 0, accountA);
  expect(await db.get("sessions", accountQuiz)).toBeDefined();
  expect(await createAccountStore(db, accountA).list()).toEqual([]);
  expect(await db.get("metadata", future.id)).toEqual(future);
  const second = ownedJournal(true);
  second.state = {
    ...second.state,
    sessionId: "44444444-4444-4444-8444-444444444444",
  };
  const invalidOrigin = {
    id: `cloud-quiz-origin:${second.state.sessionId}`,
    schemaVersion: 2,
    kind: "cloud-quiz-origin",
    payload: {},
  };
  await db.put("metadata", invalidOrigin);
  await createQuizRepository(db).save(second, 0, accountA);
  expect(await db.get("sessions", second.state.sessionId)).toBeDefined();
  expect(await db.get("metadata", invalidOrigin.id)).toEqual(invalidOrigin);
});
it("cloud queue quota failure rolls back completion and ownership atomically", async () => {
  await writeProgressPermission(db, accountA, true);
  const original = IDBObjectStore.prototype.add;
  const spy = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementation(function (this: IDBObjectStore, ...args) {
      if (
        this.name === "metadata" &&
        String((args[0] as { id?: string }).id).startsWith("cloud-operation:")
      )
        throw new DOMException("Cloud quota", "QuotaExceededError");
      return original.apply(this, args);
    });
  await expect(
    createQuizRepository(db).save(ownedJournal(true), 0, accountA),
  ).rejects.toThrow("Cloud quota");
  expect(await db.count("sessions")).toBe(0);
  expect(await db.count("outbox")).toBe(0);
  expect(
    await db.get("metadata", `cloud-guest-quiz:${accountQuiz}`),
  ).toBeUndefined();
  expect(
    await db.get("metadata", `cloud-quiz-origin:${accountQuiz}`),
  ).toBeUndefined();
  spy.mockRestore();
  await createQuizRepository(db).save(ownedJournal(true), 0, accountA);
  expect(await createAccountStore(db, accountA).list()).toHaveLength(1);
});
it("restores candidates paused at the checkpoint, with no reload-time penalty", async () => {
  const input = journal();
  const q = input.state.questions[0];
  input.state = quizReducer(input.state, {
    type: "select",
    questionId: q.id,
    answer: q.choices![0],
    now: 105_000,
  });
  await createQuizRepository(db).save(input, 0);
  const loaded = (await createQuizRepository(db).load()).journals[0];
  const recovered = recoverQuizState(loaded.state);
  expect(recovered.status).toBe("paused");
  expect(recovered.elapsedBeforePause).toBe(5000);
  expect(recovered.selected).toBe(q.choices![0]);
  const resumed = quizReducer(recovered, { type: "resume", now: 999_000 });
  expect(resumed.elapsedBeforePause).toBe(5000);
  expect(await db.count("sessions")).toBe(0);
});
it("commits session, statistics, journal and stable outbox exactly once across concurrent tabs/retries", async () => {
  const a = createQuizRepository(db);
  const second = await openProgressDatabase();
  try {
    const input = journal(true);
    const results = await Promise.allSettled([
      a.save(input, 0),
      createQuizRepository(second).save(input, 0),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    await a.save({ ...input, revision: 2 }, 1);
    expect(await db.count("sessions")).toBe(1);
    expect(await db.count("outbox")).toBe(1);
    const stats = await db.get("stats", "user_stats_v1");
    expect(stats!.data.totalGames).toBe(1);
    expect(stats!.data.totalScore).toBe(input.state.score);
    expect(stats!.data.gamesByMode["flag-id"].bestScore).toBe(
      input.state.score,
    );
    expect((await db.getAll("outbox"))[0].idempotencyKey).toBe(
      "anonymous:quiz:stable-session:completed",
    );
  } finally {
    second.close();
  }
});
it("rolls back all completion stores when queue persistence fails; retry is safe", async () => {
  const original = IDBObjectStore.prototype.add;
  const spy = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementation(function (this: IDBObjectStore, ...args) {
      if (this.name === "outbox")
        throw new DOMException("Quota", "QuotaExceededError");
      return original.apply(this, args);
    });
  await expect(createQuizRepository(db).save(journal(true), 0)).rejects.toThrow(
    "Quota",
  );
  expect(await db.count("sessions")).toBe(0);
  expect(await db.count("stats")).toBe(0);
  expect(await db.count("metadata")).toBe(1);
  spy.mockRestore();
  await createQuizRepository(db).save(journal(true), 0);
  expect(await db.count("sessions")).toBe(1);
});
it("practice is retained for review without inflating normal statistics; stops are not completed", async () => {
  const repo = createQuizRepository(db);
  await repo.save(journal(true, true), 0);
  expect(await db.count("sessions")).toBe(1);
  expect(await db.count("stats")).toBe(0);
  const stopped = journal();
  stopped.state = quizReducer(
    { ...stopped.state, sessionId: "stopped" },
    { type: "stop", now: 101_000 },
  );
  await repo.save(stopped, 0);
  expect(await db.count("sessions")).toBe(1);
});
it("rejects stale revisions and retains malformed journals without overwriting them", async () => {
  const repo = createQuizRepository(db);
  const input = journal();
  await repo.save(input, 0);
  await expect(
    repo.save({ ...input, revision: 1, owner: "tab-b" }, 0),
  ).rejects.toThrow("another tab");
  await db.put("metadata", {
    id: "quiz:invalid",
    schemaVersion: 99,
    kind: "quiz-journal",
    payload: { invalid: true },
  });
  expect((await repo.load()).invalid).toBe(true);
  expect(await db.get("metadata", "quiz:invalid")).toBeDefined();
  expect(() =>
    parseQuizJournal({ ...input, state: { ...input.state, score: 999 } }),
  ).toThrow();
  expect(() =>
    parseQuizJournal({ ...input, state: { ...input.state, index: 19 } }),
  ).toThrow();
});
it("preserves migrated totals when incrementing the canonical statistics record", async () => {
  const repo = createQuizRepository(db);
  await repo.save(journal(true), 0);
  const old = (await db.get("stats", "user_stats_v1"))!;
  await db.put("stats", {
    ...old,
    data: { ...old.data, totalGames: 10, totalScore: 10_000, bestScore: 2000 },
  });
  const next = journal(true);
  next.state = { ...next.state, sessionId: "new-session" };
  await repo.save(next, 0);
  const updated = (await repo.load()).stats!;
  expect(updated.data.totalGames).toBe(11);
  expect(updated.data.totalScore).toBe(10_000 + next.state.score);
  expect(updated.data.bestScore).toBe(2000);
});
