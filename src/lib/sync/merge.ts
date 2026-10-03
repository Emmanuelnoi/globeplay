import { encodeStoredValue } from "@/lib/storage/checksum";
import {
  achievementSchema,
  discoverySchema,
  sessionSchema,
  type Achievement,
  type Discovery,
  type Session,
} from "@/lib/storage/schemas";

function sameIdentity(a: { id: string }, b: { id: string }) {
  if (a.id !== b.id)
    throw new Error("Progress identity mismatch; records retained");
}

/** Completed sessions are immutable; ambiguous history must never be discarded. */
export function mergeSessions(first: Session, second: Session): Session {
  const a = sessionSchema.parse(first),
    b = sessionSchema.parse(second);
  sameIdentity(a, b);
  if (encodeStoredValue(a) === encodeStoredValue(b)) return a;
  if (
    encodeStoredValue(a.data.configuration) !==
      encodeStoredValue(b.data.configuration) ||
    encodeStoredValue(a.data.questions) !==
      encodeStoredValue(b.data.questions) ||
    a.data.startTime !== b.data.startTime
  )
    throw new Error("Conflicting session definition; records retained");
  if (a.data.completed && b.data.completed)
    throw new Error("Conflicting completed session; records retained");
  const shorter = a.data.results.length < b.data.results.length ? a : b;
  const longer = shorter === a ? b : a;
  if (
    encodeStoredValue(shorter.data.results) !==
      encodeStoredValue(
        longer.data.results.slice(0, shorter.data.results.length),
      ) ||
    (shorter.data.completed &&
      !longer.data.completed &&
      shorter.data.results.length < longer.data.results.length)
  )
    throw new Error("Conflicting session answers; records retained");
  if (a.data.results.length === b.data.results.length) {
    const completed = a.data.completed ? a : b.data.completed ? b : null;
    const unfinished = completed === a ? b : a;
    if (completed) {
      if (
        completed.data.finalScore < unfinished.data.finalScore ||
        completed.data.bestStreak < unfinished.data.bestStreak
      )
        throw new Error("Session progress regressed; records retained");
      return completed;
    }
    // Same answers with inconsistent score metadata are not a valid revision.
    throw new Error("Ambiguous unfinished session; records retained");
  }
  if (
    longer.data.finalScore < shorter.data.finalScore ||
    longer.data.bestStreak < shorter.data.bestStreak
  )
    throw new Error("Session progress regressed; records retained");
  return longer;
}

/** Overlapping legacy snapshots lack event IDs: use a lower bound, never sum. */
export function mergeDiscoveries(
  first: Discovery,
  second: Discovery,
): Discovery {
  const a = discoverySchema.parse(first),
    b = discoverySchema.parse(second);
  sameIdentity(a, b);
  const order =
    Date.parse(a.data.firstDiscoveredAt) - Date.parse(b.data.firstDiscoveredAt);
  const earliest =
    order < 0 || (order === 0 && encodeStoredValue(a) < encodeStoredValue(b))
      ? a
      : b;
  return discoverySchema.parse({
    ...earliest,
    data: {
      ...earliest.data,
      firstDiscoveredAt: new Date(
        Math.min(
          Date.parse(a.data.firstDiscoveredAt),
          Date.parse(b.data.firstDiscoveredAt),
        ),
      ).toISOString(),
      lastInteractedAt: new Date(
        Math.max(
          Date.parse(a.data.lastInteractedAt),
          Date.parse(b.data.lastInteractedAt),
        ),
      ).toISOString(),
      interactionCount: Math.max(
        a.data.interactionCount,
        b.data.interactionCount,
      ),
    },
  });
}

/** Never change the meaning of an earned achievement or archive during sync. */
export function mergeAchievements(
  first: Achievement,
  second: Achievement,
): Achievement {
  const a = achievementSchema.parse(first),
    b = achievementSchema.parse(second);
  sameIdentity(a, b);
  for (const field of [
    "name",
    "description",
    "category",
    "tier",
    "progressMax",
    "icon",
    "reward",
  ] as const) {
    if (a.data[field] !== b.data[field])
      throw new Error("Achievement definition conflict; records retained");
  }
  if (a.archived !== b.archived)
    throw new Error("Achievement archive conflict; records retained");
  const progress = Math.max(a.data.progress, b.data.progress);
  const times = [a, b]
    .filter((value) => value.data.isUnlocked && value.data.unlockedAt)
    .map((value) => Date.parse(value.data.unlockedAt!));
  const unlocked =
    a.data.isUnlocked ||
    b.data.isUnlocked ||
    (a.data.progressMax > 0 && progress >= a.data.progressMax);
  const base = encodeStoredValue(a) < encodeStoredValue(b) ? a : b;
  const data = { ...base.data };
  delete data.unlockedAt;
  return achievementSchema.parse({
    ...base,
    data: {
      ...data,
      progress,
      isUnlocked: unlocked,
      ...(times.length
        ? { unlockedAt: new Date(Math.min(...times)).toISOString() }
        : {}),
    },
  });
}
