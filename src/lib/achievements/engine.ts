import type { Achievement, Discovery, Session } from "@/lib/storage/schemas";
import {
  achievementSchema,
  discoverySchema,
  sessionSchema,
} from "@/lib/storage/schemas";
import type { ProgressConnection } from "@/lib/storage/database";
import { z } from "zod";

/** Versioned geography-only definitions. Historical bird awards remain archived. */
export const ACHIEVEMENTS = [
  [
    "first-country",
    "First discovery",
    "Explore 1 country",
    "discovery",
    "bronze",
    "countries",
    1,
  ],
  [
    "ten-countries",
    "World observer",
    "Explore 10 countries",
    "discovery",
    "silver",
    "countries",
    10,
  ],
  [
    "fifty-countries",
    "World explorer",
    "Explore 50 countries",
    "discovery",
    "gold",
    "countries",
    50,
  ],
  [
    "hundred-countries",
    "World navigator",
    "Explore 100 countries",
    "discovery",
    "platinum",
    "countries",
    100,
  ],
  [
    "first-quiz",
    "First field test",
    "Complete 1 non-practice quiz",
    "quiz",
    "bronze",
    "quizzes",
    1,
  ],
  [
    "ten-quizzes",
    "Quiz regular",
    "Complete 10 non-practice quizzes",
    "quiz",
    "silver",
    "quizzes",
    10,
  ],
  [
    "fifty-quizzes",
    "Quiz veteran",
    "Complete 50 non-practice quizzes",
    "quiz",
    "gold",
    "quizzes",
    50,
  ],
  [
    "perfect-quiz",
    "Perfect field test",
    "Answer every question correctly in a quiz",
    "quiz",
    "silver",
    "perfect",
    1,
  ],
  [
    "five-streak",
    "Five in sequence",
    "Reach a 5-answer streak",
    "quiz",
    "bronze",
    "streak",
    5,
  ],
  [
    "ten-streak",
    "Ten in sequence",
    "Reach a 10-answer streak",
    "quiz",
    "gold",
    "streak",
    10,
  ],
  [
    "all-formats",
    "Versatile learner",
    "Complete all 4 current quiz formats",
    "quiz",
    "gold",
    "formats",
    4,
  ],
  [
    "three-days",
    "Learning rhythm",
    "Learn on 3 different UTC days",
    "milestone",
    "bronze",
    "days",
    3,
  ],
  [
    "seven-days",
    "Learning habit",
    "Learn on 7 different UTC days",
    "milestone",
    "silver",
    "days",
    7,
  ],
  [
    "thousand-points",
    "Thousand-point learner",
    "Earn 1,000 non-practice quiz points",
    "milestone",
    "gold",
    "points",
    1000,
  ],
] as const;

/** Deterministic, idempotent evaluation; no clock-based fabricated unlock dates. */
export function evaluateAchievements(
  sessions: Session[],
  discoveries: Discovery[],
  previous: Achievement[] = [],
): Achievement[] {
  const quizzes = [...new Map(sessions.map((s) => [s.id, s])).values()].filter(
    (s) =>
      s.data.completed &&
      s.data.configuration.practice !== true &&
      s.data.questions.length > 0 &&
      s.data.results.length === s.data.questions.length,
  );
  const countries = [...new Map(discoveries.map((d) => [d.id, d])).values()];
  const days = new Set([
    ...quizzes.map((s) =>
      new Date(s.data.endTime ?? s.data.startTime).toISOString().slice(0, 10),
    ),
    ...countries.map((d) =>
      new Date(d.data.firstDiscoveredAt).toISOString().slice(0, 10),
    ),
  ]);
  const measures = {
    countries: countries.length,
    quizzes: quizzes.length,
    perfect: quizzes.filter((s) => s.data.results.every((r) => r.isCorrect))
      .length,
    streak: quizzes.reduce((n, s) => Math.max(n, s.data.bestStreak), 0),
    formats: new Set(
      quizzes
        .map((s) => s.data.configuration.mode)
        .filter((m) => m !== "explore-learn"),
    ).size,
    days: days.size,
    points: quizzes.reduce((n, s) => n + s.data.finalScore, 0),
  };
  const saved = new Map(
    previous.filter((a) => !a.archived).map((a) => [a.id, a]),
  );
  const current = ACHIEVEMENTS.map(
    ([id, name, description, category, tier, metric, max]): Achievement => {
      const canonicalId = `gp6:${id}`;
      const prior = saved.get(canonicalId);
      const progress = Math.min(
        max,
        Math.max(measures[metric], prior?.data.progress ?? 0),
      );
      return {
        schemaVersion: 1,
        id: canonicalId,
        archived: false,
        data: {
          id: canonicalId,
          name,
          description,
          category,
          tier,
          progress,
          progressMax: max,
          isUnlocked: prior?.data.isUnlocked === true || progress >= max,
          ...(prior?.data.unlockedAt
            ? { unlockedAt: prior.data.unlockedAt }
            : {}),
        },
      };
    },
  );
  return [
    ...current,
    ...previous.filter(
      (a) => a.archived || !ACHIEVEMENTS.some(([id]) => `gp6:${id}` === a.id),
    ),
  ];
}

/** Awards and notification receipts commit together before any UI acknowledgement. */
export async function awardDeviceAchievements(db: ProgressConnection) {
  const tx = db.transaction(
    ["sessions", "discoveries", "achievements", "metadata"],
    "readwrite",
  );
  void tx.done.catch(() => undefined);
  try {
    const [sessions, discoveries, saved] = await Promise.all([
      tx.objectStore("sessions").getAll(),
      tx.objectStore("discoveries").getAll(),
      tx.objectStore("achievements").getAll(),
    ]);
    const previous = saved.map((v) => achievementSchema.parse(v));
    const awards = evaluateAchievements(
      sessions.map((v) => sessionSchema.parse(v)),
      discoveries.map((v) => discoverySchema.parse(v)),
      previous,
    );
    const unlocked: string[] = [];
    for (const award of awards) {
      await tx.objectStore("achievements").put(award);
      if (
        award.data.isUnlocked &&
        !award.archived &&
        !previous.some((p) => p.id === award.id && p.data.isUnlocked)
      ) {
        const id = `achievement-unlock:${award.id}`;
        if (!(await tx.objectStore("metadata").get(id))) {
          await tx.objectStore("metadata").put({
            id,
            schemaVersion: 1,
            kind: "achievement-unlock",
            payload: { achievementId: award.id, acknowledged: false },
          });
          unlocked.push(award.id);
        }
      }
    }
    await tx.done;
    return unlocked;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* A failed request may already have aborted. */
    }
    await tx.done.catch(() => undefined);
    throw error;
  }
}

const unlockReceipt = z.object({
  id: z.string(),
  schemaVersion: z.literal(1),
  kind: z.literal("achievement-unlock"),
  payload: z.object({ achievementId: z.string(), acknowledged: z.boolean() }),
});
export async function readDeviceAchievementNotices() {
  const { openProgressDatabase } = await import("@/lib/storage/database");
  const db = await openProgressDatabase();
  try {
    const records = await db.getAll("metadata");
    return records
      .filter((r) => r.id.startsWith("achievement-unlock:"))
      .map((r) => unlockReceipt.parse(r))
      .filter((r) => !r.payload.acknowledged)
      .flatMap((r) => {
        const definition = ACHIEVEMENTS.find(
          ([id]) => `gp6:${id}` === r.payload.achievementId,
        );
        return definition
          ? [{ id: r.payload.achievementId, name: definition[1] }]
          : [];
      });
  } finally {
    db.close();
  }
}
export async function acknowledgeDeviceAchievementNotices(ids: string[]) {
  const { openProgressDatabase } = await import("@/lib/storage/database");
  const db = await openProgressDatabase();
  try {
    const tx = db.transaction("metadata", "readwrite");
    void tx.done.catch(() => {});
    try {
      for (const id of new Set(ids)) {
        if (!ACHIEVEMENTS.some(([key]) => `gp6:${key}` === id))
          throw new Error("Unknown achievement receipt");
        const raw = await tx.store.get(`achievement-unlock:${id}`);
        if (!raw) continue;
        const receipt = unlockReceipt.parse(raw);
        if (receipt.payload.achievementId !== id)
          throw new Error("Achievement receipt mismatch");
        await tx.store.put({
          ...receipt,
          payload: { ...receipt.payload, acknowledged: true },
        });
      }
      await tx.done;
    } catch (error) {
      tx.abort();
      await tx.done.catch(() => undefined);
      throw error;
    }
  } finally {
    db.close();
  }
}
