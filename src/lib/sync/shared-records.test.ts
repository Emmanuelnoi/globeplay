// @vitest-environment node
import { expect, it } from "vitest";
import { sessionSchema } from "@/lib/storage/schemas";
import {
  encodeSharedQuiz,
  readSharedDiscovery,
  readSharedProfile,
  readSharedQuiz,
} from "./shared-records";
import { deriveSharedProgress } from "./shared-repository";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const time = "2026-10-02T12:00:00Z";
const result = {
  questionId: "q1",
  selectedAnswer: "Paris",
  correctAnswer: "Paris",
  isCorrect: true,
  timeSpent: 2,
  pointsEarned: 100,
  streakAtTime: 1,
};
const quiz = {
  id,
  user_id: owner,
  mode: "capital-match",
  score: 100,
  total_questions: 1,
  correct_answers: 1,
  incorrect_answers: 0,
  best_streak: 1,
  time_taken: 2,
  completed: true,
  start_time: time,
  end_time: time,
  results: [result],
};
const discovery = {
  id,
  user_id: owner,
  country_code: "FR",
  country_name: "Legacy France name",
  discovery_method: "search",
  first_discovered_at: time,
  last_interacted_at: time,
  interaction_count: 1,
};
it("reads Angular history without inventing prompts, difficulty, or practice status", () => {
  const summary = readSharedQuiz(quiz, owner);
  expect(summary).toMatchObject({
    score: 100,
    correctAnswers: 1,
    difficulty: null,
    questions: null,
    practice: null,
  });
  expect(
    readSharedQuiz({ ...quiz, results: null, total_questions: 0 }, owner),
  ).toMatchObject({ results: null, questionCount: null });
});
it("rejects cross-account and malformed rows instead of reporting false zero progress", () => {
  expect(() => readSharedQuiz(quiz, other)).toThrow(/account/);
  expect(() => readSharedQuiz({ ...quiz, score: null }, owner)).toThrow();
  expect(() => readSharedDiscovery(discovery, other)).toThrow(/account/);
  expect(() =>
    readSharedDiscovery({ ...discovery, country_code: "not-a-country" }, owner),
  ).toThrow(/identity/);
  expect(() =>
    readSharedProfile(
      { id: other, display_name: "Other", avatar_url: null },
      owner,
    ),
  ).toThrow(/account/);
});
it.each([
  ["US", "USA"],
  ["CZE", "CZE"],
  ["CD", "COD"],
  ["CG", "COG"],
  ["KR", "KOR"],
  ["KP", "PRK"],
  ["CI", "CIV"],
  ["XK", "XKX"],
])("maps shared country code %s to canonical %s", (wire, canonical) => {
  expect(
    readSharedDiscovery({ ...discovery, country_code: wire }, owner).id,
  ).toBe(canonical);
});
it("encodes the exact Angular quiz columns and leaves creation time untouched", () => {
  const session = sessionSchema.parse({
    schemaVersion: 1,
    id,
    data: {
      id,
      configuration: {
        mode: "capital-match",
        difficulty: "easy",
        questionCount: 1,
      },
      questions: [
        {
          id: "q1",
          type: "capital-match",
          prompt: "Capital?",
          correctAnswer: "Paris",
        },
      ],
      results: [result],
      finalScore: 100,
      bestStreak: 1,
      completed: true,
      startTime: time,
      endTime: time,
    },
  });
  expect(encodeSharedQuiz(session, owner)).toEqual(quiz);
  expect("created_at" in encodeSharedQuiz(session, owner)).toBe(false);
  const practice = structuredClone(session);
  practice.data.configuration.practice = true;
  expect(() => encodeSharedQuiz(practice, owner)).toThrow(/practice/);
  const unfinished = structuredClone(session);
  unfinished.data.completed = false;
  expect(() => encodeSharedQuiz(unfinished, owner)).toThrow(/completed/);
});
it("derives account totals by stable identity without summing local caches or aliases", () => {
  const summary = readSharedQuiz(quiz, owner);
  const first = readSharedDiscovery(discovery, owner);
  const alias = readSharedDiscovery(
    { ...discovery, country_code: "FRA", interaction_count: 3 },
    owner,
  );
  expect(deriveSharedProgress([summary, summary], [first, alias])).toEqual({
    completedQuizzes: 1,
    totalScore: 100,
    bestScore: 100,
    bestStreak: 1,
    countryCount: 1,
    practiceClassificationAvailable: false,
  });
  expect(() =>
    deriveSharedProgress([summary, { ...summary, score: 900 }], []),
  ).toThrow(/Conflicting/);
});
