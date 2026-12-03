// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deriveDevicePassport, readPassportSnapshot } from "./device-passport";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import {
  sessionSchema,
  discoverySchema,
  achievementSchema,
  type Session,
} from "@/lib/storage/schemas";

let db: ProgressConnection;
beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  db = await openProgressDatabase();
});
afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
});
function session(id: string, practice = false, completed = true): Session {
  return sessionSchema.parse({
    schemaVersion: 1,
    id,
    data: {
      id,
      configuration: {
        mode: "capital-match",
        difficulty: "easy",
        questionCount: 1,
        practice,
      },
      questions: [
        {
          id: "q1",
          type: "capital-match",
          prompt: "Capital of France?",
          correctAnswer: "Paris",
        },
      ],
      results: [
        {
          questionId: "q1",
          selectedAnswer: "Paris",
          correctAnswer: "Paris",
          isCorrect: true,
          timeSpent: 2,
          pointsEarned: 125,
          streakAtTime: 1,
        },
      ],
      startTime: "2026-10-01T12:00:00Z",
      endTime: "2026-10-01T12:01:00Z",
      finalScore: 125,
      bestStreak: 1,
      completed,
    },
  });
}
const discovery = discoverySchema.parse({
  schemaVersion: 1,
  id: "FRA",
  data: {
    countryId: "FRA",
    countryName: "France",
    discoveryMethod: "search",
    firstDiscoveredAt: "2026-10-02T12:00:00Z",
    lastInteractedAt: "2026-10-02T12:00:00Z",
    interactionCount: 1,
  },
});
it("deduplicates canonical sessions/countries and excludes practice and unfinished games", () => {
  const normal = session("normal");
  const result = deriveDevicePassport(
    [
      normal,
      normal,
      session("practice", true),
      session("stopped", false, false),
    ],
    [discovery, discovery],
    [],
  );
  expect(result).toMatchObject({
    completedQuizzes: 1,
    totalScore: 125,
    bestScore: 125,
    bestStreak: 1,
    countryCount: 1,
    learningDays: 2,
  });
  expect(
    result.modes.find((mode) => mode.id === "capital-match"),
  ).toMatchObject({ games: 1, correct: 1, accuracy: 100 });
});
it("provides meaningful zero-state goals without inventing mastery", () => {
  const result = deriveDevicePassport([], [], []);
  expect(result.nextGoal).toBe("Explore your first country.");
  expect(result.nextAction).toBe("explore");
  expect(deriveDevicePassport([], [discovery], []).nextAction).toBe("quiz");
  expect(
    deriveDevicePassport([session("normal")], [discovery], []).nextAction,
  ).toBe("explore");
  expect(result.modes.every((mode) => mode.accuracy === null)).toBe(true);
  expect(deriveDevicePassport([], [discovery], []).nextGoal).toBe(
    "Complete your first quiz.",
  );
});
it("preserves historical earned bird achievements as archived, not new definitions", () => {
  const bird = achievementSchema.parse({
    schemaVersion: 1,
    id: "bird-watcher",
    archived: true,
    data: {
      id: "bird-watcher",
      name: "Bird Watcher",
      description: "Historical bird paths",
      category: "exploration",
      tier: "bronze",
      progress: 5,
      progressMax: 5,
      isUnlocked: true,
      unlockedAt: "2025-10-01T12:00:00Z",
    },
  });
  const result = deriveDevicePassport([], [], [bird]);
  expect(result.achievements).toEqual([]);
  expect(result.archivedAchievements[0].id).toBe("bird-watcher");
});
it("reads a consistent committed snapshot without writing or mutating stored aggregates", async () => {
  await db.put("sessions", session("normal"));
  await db.put("discoveries", discovery);
  const before = await db.getAll("sessions");
  expect(await readPassportSnapshot(db)).toMatchObject({
    completedQuizzes: 1,
    countryCount: 1,
    totalScore: 125,
  });
  expect(await db.getAll("sessions")).toEqual(before);
  expect(await db.count("stats")).toBe(0);
  expect(await db.count("outbox")).toBe(0);
});
it("rejects damaged progress without deleting it or displaying false zero totals", async () => {
  const damaged = { ...session("damaged"), schemaVersion: 99 };
  await db.put("sessions", damaged as unknown as Session);
  await expect(readPassportSnapshot(db)).rejects.toThrow();
  expect(await db.get("sessions", "damaged")).toEqual(damaged);
});
