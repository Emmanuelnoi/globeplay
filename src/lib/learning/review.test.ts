// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "../storage/database";
import { generateQuiz } from "../quiz/question-generator";
import { createQuizState, quizReducer } from "../quiz/quiz-reducer";
import { createQuizRepository } from "../quiz/persistence";
import { loadReviewQueue, recordReview, REVIEW_DAY } from "./review";
import { exportLocalProgress } from "../storage/recovery";
import {
  previewLocalRestore,
  restoreLocalProgress,
} from "../storage/recovery-import";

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
async function complete(
  practice = false,
  owner: string | null = null,
  id = crypto.randomUUID(),
) {
  const configuration = {
    mode: "capital-match",
    difficulty: "easy",
    questionCount: 5,
    seed: "review-fixture",
    practice,
  } as const;
  const generated = generateQuiz(configuration);
  let state = createQuizState(id, configuration, generated.questions, 100_000);
  for (const [index, question] of state.questions.entries()) {
    const answer =
      index === 0
        ? question.choices!.find((choice) => choice !== question.correctAnswer)!
        : question.correctAnswer;
    state = quizReducer(state, {
      type: "select",
      questionId: question.id,
      answer,
      now: state.lastEventAt + 1000,
    });
    state = quizReducer(state, {
      type: "confirm",
      questionId: question.id,
      now: state.lastEventAt,
    });
    state = quizReducer(state, {
      type: "next",
      questionId: question.id,
      now: state.lastEventAt,
    });
  }
  await createQuizRepository(db).save(
    { state, recent: generated.recent, owner: "tab-test", revision: 1 },
    0,
    owner,
  );
  return state;
}
it("commits mistakes once, deduplicates concepts and excludes practice/account-owned/import-only history", async () => {
  const source = await complete();
  await complete(true);
  await complete(false, "11111111-1111-4111-8111-111111111111");
  let items = await loadReviewQueue(db, REVIEW_DAY * 2);
  expect(items).toHaveLength(1);
  expect(items[0].dueAt).toBe(source.lastEventAt + REVIEW_DAY);
  await complete();
  items = await loadReviewQueue(db, REVIEW_DAY * 2);
  expect(items).toHaveLength(1);
  const raw = (await db.getAll("sessions"))[0];
  await db.put("sessions", {
    ...raw,
    id: "import-only",
    data: { ...raw.data, id: "import-only" },
  });
  expect(await loadReviewQueue(db, REVIEW_DAY * 2)).toHaveLength(1);
});
it("persists delayed recall across connections without touching scores; retries are idempotent and stale tabs fail", async () => {
  await complete();
  const [item] = await loadReviewQueue(db, REVIEW_DAY * 2),
    before = await db.getAll("stats");
  const input = {
    id: item.id,
    revision: item.revision,
    answer: item.question.correctAnswer,
    requestId: crypto.randomUUID(),
  };
  const saved = await recordReview(db, input, REVIEW_DAY * 2);
  expect(saved.correct).toBe(true);
  expect(saved.item).toMatchObject({
    recalledLater: true,
    attempts: 1,
    dueAt: REVIEW_DAY * 5,
  });
  await recordReview(db, input, REVIEW_DAY * 2 + 1000);
  await expect(
    recordReview(
      db,
      { ...input, requestId: crypto.randomUUID() },
      REVIEW_DAY * 2,
    ),
  ).rejects.toThrow(/changed|not due/);
  db.close();
  db = await openProgressDatabase();
  expect((await loadReviewQueue(db, REVIEW_DAY * 2))[0].attempts).toBe(1);
  expect(await db.getAll("stats")).toEqual(before);
});
it("keeps an item due after a failed save and rejects premature reviews", async () => {
  await complete();
  const [item] = await loadReviewQueue(db, REVIEW_DAY * 2);
  const input = {
    id: item.id,
    revision: "",
    answer: item.question.correctAnswer,
    requestId: crypto.randomUUID(),
  };
  await expect(recordReview(db, input, 200_000)).rejects.toThrow(/not due/);
  const original = IDBObjectStore.prototype.add;
  const failure = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementation(function (this: IDBObjectStore, value, key) {
      if (
        this.name === "metadata" &&
        String((value as { id: string }).id).startsWith(
          "learning-review-attempt:",
        )
      )
        throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, value, key);
    });
  await expect(recordReview(db, input, REVIEW_DAY * 2)).rejects.toThrow();
  failure.mockRestore();
  expect((await loadReviewQueue(db, REVIEW_DAY * 2))[0]).toMatchObject({
    attempts: 0,
    recalledLater: false,
  });
});
it("hides newly claimed history and rechecks ownership inside answer writes", async () => {
  const source = await complete();
  const [item] = await loadReviewQueue(db, REVIEW_DAY * 2);
  await db.put("metadata", {
    id: `cloud-guest-quiz:${source.sessionId}`,
    schemaVersion: 1,
    kind: "cloud-guest-binding",
    payload: {},
  });
  expect(await loadReviewQueue(db, REVIEW_DAY * 2)).toEqual([]);
  await expect(
    recordReview(
      db,
      {
        id: item.id,
        revision: "",
        answer: item.question.correctAnswer,
        requestId: crypto.randomUUID(),
      },
      REVIEW_DAY * 2,
    ),
  ).rejects.toThrow(/no longer available/);
});
it("backs up and restores queue/recall atomically and rejects competing restored histories", async () => {
  await complete();
  const [item] = await loadReviewQueue(db, REVIEW_DAY * 2);
  await recordReview(
    db,
    {
      id: item.id,
      revision: "",
      answer: item.question.correctAnswer,
      requestId: crypto.randomUUID(),
    },
    REVIEW_DAY * 2,
  );
  const backup = await exportLocalProgress({ getItem: () => null });
  const text = JSON.stringify(backup);
  const preview = await previewLocalRestore(text);
  expect(preview.reviews.duplicates).toBe(2);
  await restoreLocalProgress(text, preview.fingerprint);
  db.close();
  vi.stubGlobal("indexedDB", new IDBFactory());
  db = await openProgressDatabase();
  const empty = await previewLocalRestore(text);
  await restoreLocalProgress(text, empty.fingerprint);
  expect((await loadReviewQueue(db, REVIEW_DAY * 2))[0]).toMatchObject({
    attempts: 1,
    recalledLater: true,
  });
  await db.put("metadata", {
    id: `learning-review-attempt:${crypto.randomUUID()}`,
    schemaVersion: 1,
    kind: "learning-review-attempt",
    payload: {
      seedId: item.id,
      previous: "",
      answer: "wrong",
      answeredAt: REVIEW_DAY * 2 + 1,
    },
  });
  await expect(previewLocalRestore(text)).rejects.toThrow(/Conflicting review/);
});
it("retains unknown future review formats and fails closed", async () => {
  await db.put("metadata", {
    id: "learning-review-seed:future",
    schemaVersion: 2,
    kind: "learning-review-seed",
    payload: {},
  });
  await expect(loadReviewQueue(db)).rejects.toThrow();
  expect(
    (await db.get("metadata", "learning-review-seed:future"))?.schemaVersion,
  ).toBe(2);
});
it("keeps the queue readable when the device clock moves back after a review", async () => {
  await complete();
  const [item] = await loadReviewQueue(db, REVIEW_DAY * 2);
  await recordReview(
    db,
    {
      id: item.id,
      revision: item.revision,
      answer: item.question.correctAnswer,
      requestId: crypto.randomUUID(),
    },
    REVIEW_DAY * 2,
  );
  expect(await loadReviewQueue(db, REVIEW_DAY * 2 - 60_000)).toMatchObject([
    { attempts: 1, dueAt: REVIEW_DAY * 5 },
  ]);
});
