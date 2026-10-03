// @vitest-environment node
import { expect, it } from "vitest";
import {
  achievementSchema,
  discoverySchema,
  sessionSchema,
} from "@/lib/storage/schemas";
import { mergeAchievements, mergeDiscoveries, mergeSessions } from "./merge";

const time = "2026-10-01T12:00:00Z";
function session(completed = false, answers = 1) {
  return sessionSchema.parse({
    schemaVersion: 1,
    id: "session-a",
    data: {
      id: "session-a",
      configuration: {
        mode: "capital-match",
        difficulty: "easy",
        questionCount: 2,
      },
      questions: [1, 2].map((n) => ({
        id: `q${n}`,
        type: "capital-match",
        prompt: "Capital?",
        correctAnswer: "Paris",
      })),
      results: [1, 2].slice(0, answers).map((n) => ({
        questionId: `q${n}`,
        selectedAnswer: "Paris",
        correctAnswer: "Paris",
        isCorrect: true,
        timeSpent: 2,
        pointsEarned: 100,
        streakAtTime: n,
      })),
      startTime: time,
      ...(completed ? { endTime: "2026-10-01T12:01:00Z" } : {}),
      finalScore: answers * 100,
      bestStreak: answers,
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
    firstDiscoveredAt: time,
    lastInteractedAt: time,
    interactionCount: 3,
  },
});
const achievement = achievementSchema.parse({
  schemaVersion: 1,
  id: "bird-watcher",
  archived: true,
  data: {
    id: "bird-watcher",
    name: "Bird Watcher",
    description: "Historical bird paths",
    category: "exploration",
    tier: "bronze",
    progress: 2,
    progressMax: 5,
    isUnlocked: false,
  },
});
it("deduplicates sessions and accepts only monotonic compatible answer prefixes", () => {
  const first = session(),
    done = session(true, 2);
  expect(mergeSessions(first, done)).toEqual(done);
  expect(mergeSessions(done, first)).toEqual(done);
  expect(mergeSessions(done, done)).toEqual(done);
  const changed = structuredClone(done);
  changed.data.results[0].selectedAnswer = "London";
  expect(() => mergeSessions(first, changed)).toThrow(/answers/);
  expect(() => mergeSessions(done, changed)).toThrow(/completed/);
  expect(first.data.completed).toBe(false);
});
it("retains conflicting identity, definitions, score metadata and regressed progress", () => {
  const original = session();
  const identity = structuredClone(original);
  identity.id = identity.data.id = "other";
  expect(() => mergeSessions(original, identity)).toThrow(/identity/);
  const definition = structuredClone(original);
  definition.data.configuration.difficulty = "hard";
  expect(() => mergeSessions(original, definition)).toThrow(/definition/);
  const score = structuredClone(original);
  score.data.finalScore = 90;
  expect(() => mergeSessions(original, score)).toThrow(/Ambiguous/);
  const regression = session(false, 2);
  regression.data.finalScore = 50;
  expect(() => mergeSessions(original, regression)).toThrow(/regressed/);
});
it("never replaces completed history with a later unfinished revision", () => {
  expect(() => mergeSessions(session(true), session(false, 2))).toThrow(
    /answers/,
  );
});
it("rejects score regression when the final answer prefix is identical", () => {
  const done = session(true);
  done.data.finalScore = 50;
  expect(() => mergeSessions(session(), done)).toThrow(/regressed/);
  expect(() => mergeSessions(done, session())).toThrow(/regressed/);
});
it("accepts finalization with unchanged answers without depending on argument order", () => {
  const unfinished = session(false, 2),
    done = session(true, 2);
  expect(mergeSessions(unfinished, done)).toEqual(done);
  expect(mergeSessions(done, unfinished)).toEqual(done);
});
it("merges overlapping discovery snapshots without double counting and converges on replay", () => {
  const later = structuredClone(discovery);
  later.data.firstDiscoveredAt = "2026-10-02T12:00:00Z";
  later.data.lastInteractedAt = "2026-10-03T12:00:00Z";
  later.data.interactionCount = 5;
  const result = mergeDiscoveries(discovery, later);
  expect(result.data).toMatchObject({
    interactionCount: 5,
    firstDiscoveredAt: "2026-10-01T12:00:00.000Z",
    lastInteractedAt: "2026-10-03T12:00:00.000Z",
  });
  expect(mergeDiscoveries(later, discovery)).toEqual(result);
  expect(mergeDiscoveries(result, later)).toEqual(result);
});
it("uses a stable tie-break for simultaneous first discoveries", () => {
  const other = structuredClone(discovery);
  other.data.discoveryMethod = "globe";
  expect(mergeDiscoveries(discovery, other)).toEqual(
    mergeDiscoveries(other, discovery),
  );
});
it("keeps earned archive unlocks, maximum progress and the earliest genuine unlock timestamp", () => {
  const first = structuredClone(achievement),
    later = structuredClone(achievement);
  first.data.progress = 5;
  first.data.isUnlocked = true;
  first.data.unlockedAt = time;
  later.data.progress = 6;
  later.data.isUnlocked = true;
  later.data.unlockedAt = "2026-10-02T12:00:00Z";
  const result = mergeAchievements(first, later);
  expect(result).toMatchObject({
    archived: true,
    data: {
      progress: 6,
      isUnlocked: true,
      unlockedAt: "2026-10-01T12:00:00.000Z",
    },
  });
  expect(mergeAchievements(later, first)).toEqual(result);
  expect(mergeAchievements(result, later)).toEqual(result);
  const locked = mergeAchievements(achievement, achievement);
  expect(locked.data.isUnlocked).toBe(false);
  expect("unlockedAt" in locked.data).toBe(false);
});
it("refuses to silently reinterpret old achievements", () => {
  const renamed = structuredClone(achievement);
  renamed.data.name = "First Expedition";
  expect(() => mergeAchievements(achievement, renamed)).toThrow(/definition/);
  const active = structuredClone(achievement);
  active.archived = false;
  expect(() => mergeAchievements(achievement, active)).toThrow(/archive/);
});
