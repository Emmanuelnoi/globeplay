// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import {
  ACHIEVEMENTS,
  awardDeviceAchievements,
  evaluateAchievements,
  readDeviceAchievementNotices,
  acknowledgeDeviceAchievementNotices,
} from "./engine";
import { openProgressDatabase } from "@/lib/storage/database";
import { discoverySchema, sessionSchema } from "@/lib/storage/schemas";

const discovery = discoverySchema.parse({
  schemaVersion: 1,
  id: "FRA",
  data: {
    countryId: "FRA",
    countryName: "France",
    discoveryMethod: "search",
    firstDiscoveredAt: "2026-10-01T00:00:00Z",
    lastInteractedAt: "2026-10-01T00:00:00Z",
    interactionCount: 1,
  },
});
const quiz = sessionSchema.parse({
  schemaVersion: 1,
  id: "quiz",
  data: {
    id: "quiz",
    configuration: {
      mode: "capital-match",
      difficulty: "easy",
      questionCount: 1,
    },
    questions: [
      {
        id: "q",
        type: "capital-match",
        prompt: "Capital?",
        correctAnswer: "Paris",
      },
    ],
    results: [
      {
        questionId: "q",
        selectedAnswer: "Paris",
        correctAnswer: "Paris",
        isCorrect: true,
        timeSpent: 1,
        pointsEarned: 100,
        streakAtTime: 1,
      },
    ],
    startTime: "2026-10-01T00:00:00Z",
    endTime: "2026-10-01T00:01:00Z",
    completed: true,
    finalScore: 100,
    bestStreak: 1,
  },
});
it("has 14 distinct geography definitions and deterministic zero progress", () => {
  expect(ACHIEVEMENTS).toHaveLength(14);
  expect(new Set(ACHIEVEMENTS.map(([id]) => id)).size).toBe(14);
  expect(evaluateAchievements([], []).every((a) => !a.data.isUnlocked)).toBe(
    true,
  );
});
it("deduplicates canonicals, excludes practice, preserves existing unlocks", () => {
  const practice = structuredClone(quiz);
  practice.data.configuration.practice = true;
  expect(
    evaluateAchievements([practice], []).find((a) => a.id === "gp6:first-quiz")
      ?.data.progress,
  ).toBe(0);
  const awards = evaluateAchievements([quiz, quiz], [discovery, discovery]);
  expect(awards.find((a) => a.id === "gp6:ten-quizzes")?.data.progress).toBe(1);
  expect(awards.find((a) => a.id === "gp6:perfect-quiz")?.data.isUnlocked).toBe(
    true,
  );
  expect(evaluateAchievements([], [], awards)).toEqual(awards);
  expect(awards.every((a) => a.data.unlockedAt === undefined)).toBe(true);
});
it("persists awards and notification receipts once, never writes cloud/ownerless outbox", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  const db = await openProgressDatabase();
  try {
    await db.put("discoveries", discovery);
    expect(await awardDeviceAchievements(db)).toEqual(["gp6:first-country"]);
    expect(await awardDeviceAchievements(db)).toEqual([]);
    expect(await db.count("achievements")).toBe(14);
    expect(
      (await db.getAll("metadata")).filter((m) =>
        m.id.startsWith("achievement-unlock:"),
      ),
    ).toHaveLength(1);
    expect(await db.count("outbox")).toBe(0);
    expect(await readDeviceAchievementNotices()).toEqual([
      { id: "gp6:first-country", name: "First discovery" },
    ]);
    await acknowledgeDeviceAchievementNotices(["gp6:first-country"]);
    expect(await readDeviceAchievementNotices()).toEqual([]);
    expect(await awardDeviceAchievements(db)).toEqual([]);
    expect(await db.count("achievements")).toBe(14);
  } finally {
    db.close();
    vi.unstubAllGlobals();
  }
});
