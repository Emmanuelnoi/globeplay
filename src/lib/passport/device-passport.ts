import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";
import type { Achievement, Discovery, Session } from "@/lib/storage/schemas";
import {
  achievementSchema,
  discoverySchema,
  sessionSchema,
} from "@/lib/storage/schemas";
import type { ProgressConnection } from "@/lib/storage/database";

const modeNames = {
  "find-country": "Find country",
  "capital-match": "Capital match",
  "flag-id": "Flag identification",
  "facts-guess": "Country facts",
  "explore-learn": "Explore learning (legacy)",
};

/** Read model only: canonical sessions, never the cached aggregate stats row. */
export function deriveDevicePassport(
  sessions: Session[],
  discoveries: Discovery[],
  achievements: Achievement[],
) {
  const completed = [
    ...new Map(sessions.map((session) => [session.id, session])).values(),
  ].filter(
    (session) =>
      session.data.completed && session.data.configuration.practice !== true,
  );
  const countries = [
    ...new Map(
      discoveries.map((discovery) => [discovery.id, discovery]),
    ).values(),
  ].sort((a, b) => a.data.countryName.localeCompare(b.data.countryName));
  const days = new Set<string>();
  for (const session of completed)
    days.add(
      new Date(session.data.endTime ?? session.data.startTime)
        .toISOString()
        .slice(0, 10),
    );
  for (const discovery of countries)
    days.add(
      new Date(discovery.data.firstDiscoveredAt).toISOString().slice(0, 10),
    );
  const modes = Object.entries(modeNames)
    .map(([id, name]) => {
      const records = completed.filter(
        (session) => session.data.configuration.mode === id,
      );
      const results = records.flatMap((session) => session.data.results);
      const correct = results.filter((result) => result.isCorrect).length;
      return {
        id,
        name,
        games: records.length,
        answered: results.length,
        correct,
        accuracy: results.length
          ? Math.round((correct / results.length) * 100)
          : null,
        bestScore: records.reduce(
          (best, session) => Math.max(best, session.data.finalScore),
          0,
        ),
      };
    })
    .filter((mode) => mode.id !== "explore-learn" || mode.games > 0);
  const nextGoal = !countries.length
    ? "Explore your first country."
    : !completed.length
      ? "Complete your first quiz."
      : countries.length < 10
        ? `Explore ${10 - countries.length} more ${countries.length === 9 ? "country" : "countries"} to reach 10.`
        : modes.some((mode) => mode.games === 0)
          ? `Try ${modes.find((mode) => mode.games === 0)!.name.toLowerCase()}.`
          : "Revisit a quiz format and improve your personal best.";
  return {
    completedQuizzes: completed.length,
    totalScore: completed.reduce(
      (total, session) => total + session.data.finalScore,
      0,
    ),
    bestScore: completed.reduce(
      (best, session) => Math.max(best, session.data.finalScore),
      0,
    ),
    bestStreak: completed.reduce(
      (best, session) => Math.max(best, session.data.bestStreak),
      0,
    ),
    learningDays: days.size,
    countryCount: countries.length,
    countryTotal: COUNTRY_CATALOG.length,
    countryNames: countries.map((country) => country.data.countryName),
    modes,
    achievements: achievements
      .filter((achievement) => !achievement.archived)
      .map((achievement) => achievement.data),
    archivedAchievements: achievements
      .filter(
        (achievement) => achievement.archived && achievement.data.isUnlocked,
      )
      .map((achievement) => achievement.data),
    nextGoal,
    nextAction: (!countries.length ||
    (completed.length > 0 && countries.length < 10)
      ? "explore"
      : "quiz") as "explore" | "quiz",
  };
}

export type DevicePassport = ReturnType<typeof deriveDevicePassport>;

export async function readPassportSnapshot(
  db: ProgressConnection,
): Promise<DevicePassport> {
  const tx = db.transaction(
    ["sessions", "discoveries", "achievements"],
    "readonly",
  );
  const [sessions, discoveries, achievements] = await Promise.all([
    tx.objectStore("sessions").getAll(),
    tx.objectStore("discoveries").getAll(),
    tx.objectStore("achievements").getAll(),
  ]);
  await tx.done;
  return deriveDevicePassport(
    sessions.map((record) => sessionSchema.parse(record)),
    discoveries.map((record) => discoverySchema.parse(record)),
    achievements.map((record) => achievementSchema.parse(record)),
  );
}

export async function readDevicePassport(): Promise<DevicePassport> {
  const { initializeLocalProgress } =
    await import("@/lib/storage/local-progress");
  const local = await initializeLocalProgress();
  local.close();
  const { openProgressDatabase } = await import("@/lib/storage/database");
  const db = await openProgressDatabase();
  try {
    const { awardDeviceAchievements } =
      await import("@/lib/achievements/engine");
    await awardDeviceAchievements(db);
    return await readPassportSnapshot(db);
  } finally {
    db.close();
  }
}
