// @vitest-environment node
import { expect, it } from "vitest";
import { QUIZ_MODES } from "../quiz/contracts";
import {
  createRankedQuizQuestions,
  rankedQuizActionSchema,
  rankedQuizRunSchema,
  rankedQuizRunView,
  type RankedQuizRun,
} from "./quiz-acceptance";

const ownerId = "11111111-1111-4111-8111-111111111111";
function run(mode: (typeof QUIZ_MODES)[number]): RankedQuizRun {
  return rankedQuizRunSchema.parse({
    id: "22222222-2222-4222-8222-222222222222",
    ownerId,
    mode,
    date: "2026-10-05",
    revision: 1,
    phase: "answering",
    index: 0,
    score: 0,
    correctAnswers: 0,
    questionStartedAt: "2026-10-05T12:00:00Z",
    serverNow: "2026-10-05T12:00:15Z",
    questions: createRankedQuizQuestions(mode),
    feedback: null,
  });
}

it("issues all four medium-ten modes without exposing answer keys or future questions", () => {
  for (const mode of QUIZ_MODES) {
    const view = rankedQuizRunView(run(mode));
    expect(view.mode).toBe(mode);
    expect(view.totalQuestions).toBe(10);
    expect(view.remainingMilliseconds).toBe(30_000);
    expect(view.question?.type).toBe(mode);
    const serialized = JSON.stringify(view);
    for (const privateField of [
      "ownerId",
      "questions",
      "correctAnswer",
      "explanation",
      "concept",
      "metadata",
    ])
      expect(serialized).not.toContain(privateField);
  }
});

it("exposes accepted feedback only in feedback and clamps the database-derived clock", () => {
  const issued = run("capital-match");
  expect(
    rankedQuizRunView({
      ...issued,
      serverNow: "2026-10-05T12:01:00Z",
    }).remainingMilliseconds,
  ).toBe(0);
  const feedback = {
    answer: "Ottawa",
    correctAnswer: "Ottawa",
    isCorrect: true,
    pointsEarned: 250,
    explanation: "Ottawa is the capital of Canada.",
    countryId: "CAN",
  };
  const view = rankedQuizRunView({
    ...issued,
    revision: 2,
    phase: "feedback",
    feedback,
  });
  expect(view.question).toBeNull();
  expect(view.feedback).toEqual(feedback);
  expect(view.result).toBeNull();
});

it("strictly rejects caller timing, scores, owners and action metadata", () => {
  for (const action of [
    { type: "answer", answer: "Canada", timestamp: 1 },
    { type: "answer", answer: "Canada", score: 300 },
    { type: "skip", elapsed: 0 },
    { type: "continue", ownerId },
  ])
    expect(rankedQuizActionSchema.safeParse(action).success).toBe(false);
  expect(
    rankedQuizRunSchema.safeParse({ ...run("flag-id"), privateSeed: "x" })
      .success,
  ).toBe(false);
});
