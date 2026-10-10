import { afterEach, expect, it, vi } from "vitest";
import {
  competitiveStatus,
  dailyRunViewSchema,
  quizRunViewSchema,
  sendCompetitiveRequest,
  competitivePointerKey,
  saveCompetitivePointer,
  readCompetitivePointer,
} from "./browser-competitive";
import {
  initialRankedDailyCheckpoint,
  rankedDailyRunView,
} from "./daily-acceptance";
import {
  createRankedQuizQuestions,
  rankedQuizRunSchema,
  rankedQuizRunView,
} from "./quiz-acceptance";
const owner = "00000000-0000-4000-8000-000000000001";
export const dailyFixture = () =>
  rankedDailyRunView({
    id: "00000000-0000-4000-8000-000000000002",
    ownerId: owner,
    date: "2026-10-05",
    revision: 1,
    checkpoint: initialRankedDailyCheckpoint(owner, "2026-10-05"),
  });
afterEach(() => vi.unstubAllGlobals());
it("validates spoiler-free public Daily DTO and rejects owner/answer extras", () => {
  const run = dailyFixture();
  expect(dailyRunViewSchema.safeParse(run).success).toBe(true);
  expect(dailyRunViewSchema.safeParse({ ...run, ownerId: owner }).success).toBe(
    false,
  );
  expect(
    dailyRunViewSchema.safeParse({
      ...run,
      task: {
        ...run.task,
        task: { ...run.task!.task, answerCountryId: "USA" },
      },
    }).success,
  ).toBe(false);
  expect(
    dailyRunViewSchema.safeParse({ ...run, phase: "complete" }).success,
  ).toBe(false);
});
it("validates quiz phase and does not accept future answer metadata", () => {
  const run = {
    id: owner,
    mode: "find-country",
    date: "2026-10-05",
    revision: 1,
    phase: "answering",
    index: 0,
    totalQuestions: 10,
    remainingMilliseconds: 45000,
    question: {
      id: "fixture",
      type: "find-country",
      prompt: "Synthetic question",
    },
    feedback: null,
    result: null,
  };
  expect(quizRunViewSchema.safeParse(run).success).toBe(true);
  expect(
    quizRunViewSchema.safeParse({
      ...run,
      question: { ...run.question, correctAnswer: "USA" },
    }).success,
  ).toBe(false);
  expect(
    quizRunViewSchema.safeParse({ ...run, remainingMilliseconds: 45001 })
      .success,
  ).toBe(false);
  expect(
    quizRunViewSchema.safeParse({
      ...run,
      phase: "complete",
      index: 9,
      question: null,
      result: { score: 301, correctAnswers: 1, totalQuestions: 10 },
    }).success,
  ).toBe(false);
  expect(
    quizRunViewSchema.safeParse({
      ...run,
      phase: "complete",
      index: 0,
      question: null,
      result: { score: 0, correctAnswers: 0, totalQuestions: 10 },
    }).success,
  ).toBe(false);
});
it.each(["find-country", "capital-match", "flag-id", "facts-guess"] as const)(
  "validates actual server-issued %s projection",
  (mode) => {
    const now = new Date().toISOString();
    const raw = {
      id: owner,
      ownerId: owner,
      mode,
      date: "2026-10-05",
      revision: 1,
      phase: "answering" as const,
      index: 0,
      score: 0,
      correctAnswers: 0,
      questionStartedAt: now,
      serverNow: now,
      questions: createRankedQuizQuestions(mode),
      feedback: null,
    };
    const publicRun = rankedQuizRunView(rankedQuizRunSchema.parse(raw));
    expect(quizRunViewSchema.safeParse(publicRun).success).toBe(true);
    expect(publicRun).not.toHaveProperty("ownerId");
    expect(publicRun.question).not.toHaveProperty("metadata");
    expect(publicRun.question).not.toHaveProperty("correctAnswer");
  },
);
it("uses private requests and validates source plus original run identity", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(
        JSON.stringify({ source: "server-daily-v1", run: dailyFixture() }),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  await sendCompetitiveRequest("daily", {
    operation: "issue",
    consent: true,
    expectedUserId: owner,
  });
  expect(fetcher.mock.calls[0][1]).toMatchObject({
    cache: "no-store",
    credentials: "same-origin",
    referrerPolicy: "no-referrer",
  });
  await expect(
    sendCompetitiveRequest("daily", { operation: "resume", runId: owner }),
  ).rejects.toThrow();
});
it("availability is strictly validated and cannot infer readiness from a partial response", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ daily: true }))),
  );
  await expect(competitiveStatus()).rejects.toThrow();
});
it("stores only an ID pointer scoped to verified actor and format", () => {
  sessionStorage.clear();
  const key = competitivePointerKey(owner, "quiz", "find-country:2026-10-05");
  expect(saveCompetitivePointer(key, owner)).toBe(true);
  expect(readCompetitivePointer(key)).toBe(owner);
  expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({ runId: owner });
  expect(
    readCompetitivePointer(
      competitivePointerKey(
        "00000000-0000-4000-8000-000000000003",
        "quiz",
        "find-country:2026-10-05",
      ),
    ),
  ).toBeNull();
});
