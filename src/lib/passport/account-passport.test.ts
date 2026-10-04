// @vitest-environment node
import { expect, it } from "vitest";
import { deriveAccountPassport } from "./account-passport";
import { cloudSnapshotSchema } from "@/lib/sync/account-store";
const owner = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const snapshot = cloudSnapshotSchema.parse({
  schemaVersion: 1,
  ownerId: owner,
  fetchedAt: "2026-10-03T00:00:00Z",
  discoveries: [],
  quizzes: [
    {
      schemaVersion: 1,
      id,
      source: "legacy",
      summary: {
        id,
        mode: "capital-match",
        score: 500,
        bestStreak: 5,
        completed: true,
        questionCount: null,
        correctAnswers: 0,
        incorrectAnswers: 0,
        timeTaken: null,
        results: null,
        startTime: "2026-10-01T00:00:00Z",
        endTime: "2026-10-01T00:01:00Z",
        difficulty: null,
        questions: null,
        practice: null,
      },
    },
  ],
});
it("reports legacy totals separately without inventing modern mastery or achievements", () => {
  const result = deriveAccountPassport(snapshot, owner);
  expect(result.importedQuizzes).toBe(1);
  expect(result.importedScore).toBe(500);
  expect(result.completedQuizzes).toBe(0);
  expect(result.bestScore).toBe(0);
  expect(result.modes.every((m) => m.accuracy === null)).toBe(true);
  expect(result.achievements.every((a) => !a.isUnlocked)).toBe(true);
});
it("refuses another account's cached Passport", () => {
  expect(() => deriveAccountPassport(snapshot, id)).toThrow(
    "Passport account mismatch",
  );
});
