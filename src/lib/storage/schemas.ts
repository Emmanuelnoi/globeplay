import { z } from "zod";
import { getCountryById } from "@/lib/countries/country-catalog";

export const STORAGE_SCHEMA_VERSION = 1;
const version = z.literal(STORAGE_SCHEMA_VERSION);
const id = z.string().min(1);
const count = z.number().int().nonnegative();
const amount = z.number().nonnegative();
export const timestampSchema = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString() : value),
  z.iso.datetime({ offset: true }),
);
export const gameModeSchema = z.enum([
  "find-country",
  "capital-match",
  "flag-id",
  "facts-guess",
  "explore-learn",
]);
const questionSchema = z
  .object({
    id,
    type: gameModeSchema,
    prompt: z.string(),
    correctAnswer: z.string(),
    choices: z.array(z.string()).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();
const resultSchema = z
  .object({
    questionId: id,
    selectedAnswer: z.string(),
    correctAnswer: z.string(),
    isCorrect: z.boolean(),
    timeSpent: amount,
    pointsEarned: amount,
    streakAtTime: count,
  })
  .passthrough();
export const sessionDataSchema = z
  .object({
    id,
    configuration: z
      .object({
        mode: gameModeSchema,
        difficulty: z.enum(["easy", "medium", "hard"]),
        questionCount: count.positive(),
        seed: z.string().optional(),
      })
      .passthrough(),
    questions: z.array(questionSchema),
    results: z.array(resultSchema),
    startTime: timestampSchema,
    endTime: timestampSchema.optional(),
    finalScore: amount,
    bestStreak: count,
    completed: z.boolean(),
  })
  .passthrough();
const modeStatsSchema = z
  .object({
    gamesPlayed: count,
    totalScore: amount,
    averageScore: amount,
    bestScore: amount,
    bestStreak: count,
  })
  .passthrough();
export const statsDataSchema = z
  .object({
    version: z.literal(1),
    totalGames: count,
    totalScore: amount,
    averageScore: amount,
    bestScore: amount,
    bestStreak: count,
    gamesByMode: z
      .object({
        "find-country": modeStatsSchema,
        "capital-match": modeStatsSchema,
        "flag-id": modeStatsSchema,
        "facts-guess": modeStatsSchema,
        "explore-learn": modeStatsSchema,
      })
      .passthrough(),
    lastUpdated: timestampSchema,
  })
  .passthrough();
export const discoveryMethodSchema = z.enum([
  "click",
  "hover",
  "search",
  "comparison",
  "migration",
  "quiz",
  "globe",
  "facts",
]);
export const discoveryDataSchema = z
  .object({
    countryId: id.refine(
      (value) => Boolean(getCountryById(value)),
      "Unknown canonical country ID",
    ),
    countryName: z.string().min(1),
    discoveryMethod: discoveryMethodSchema,
    firstDiscoveredAt: timestampSchema,
    lastInteractedAt: timestampSchema,
    interactionCount: count,
  })
  .passthrough()
  .refine(
    (value) =>
      Date.parse(value.lastInteractedAt) >= Date.parse(value.firstDiscoveredAt),
    "Last interaction precedes discovery",
  );
export const achievementDataSchema = z
  .object({
    id,
    name: z.string(),
    description: z.string(),
    category: z.enum([
      "quiz",
      "discovery",
      "exploration",
      "social",
      "milestone",
    ]),
    tier: z.enum(["bronze", "silver", "gold", "platinum", "diamond"]),
    progress: amount,
    progressMax: amount,
    isUnlocked: z.boolean(),
    unlockedAt: timestampSchema.optional(),
    icon: z.string().optional(),
    reward: z.string().optional(),
  })
  .passthrough();
export const sessionSchema = z
  .object({ schemaVersion: version, id, data: sessionDataSchema })
  .refine((value) => value.id === value.data.id, "Session identity mismatch");
export const statsSchema = z.object({
  schemaVersion: version,
  id,
  data: statsDataSchema,
});
export const discoverySchema = z
  .object({ schemaVersion: version, id, data: discoveryDataSchema })
  .refine(
    (value) => value.id === value.data.countryId,
    "Discovery identity mismatch",
  );
export const achievementSchema = z
  .object({
    schemaVersion: version,
    id,
    data: achievementDataSchema,
    archived: z.boolean(),
  })
  .refine(
    (value) => value.id === value.data.id,
    "Achievement identity mismatch",
  );
export const settingsSchema = z
  .object({
    schemaVersion: version,
    expeditionTravel: z.enum(["animated", "instant"]).optional(),
    workbenchCollapsed: z
      .object({
        explore: z.boolean().optional(),
        quiz: z.boolean().optional(),
        expeditions: z.boolean().optional(),
        rankings: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();
export const outboxSchema = z.object({
  schemaVersion: version,
  id,
  entity: z.enum(["session", "discovery", "achievement"]),
  entityId: id,
  operation: z.literal("upsert"),
  localVersion: count.positive(),
  createdAt: timestampSchema,
  attempts: count,
  lastError: z.string().nullable(),
  nextAttemptAt: timestampSchema.nullable(),
  idempotencyKey: id,
  payload: z.unknown(),
});

export type Session = z.infer<typeof sessionSchema>;
export type Stats = z.infer<typeof statsSchema>;
export type Discovery = z.infer<typeof discoverySchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type OutboxOperation = z.infer<typeof outboxSchema>;
export const entitySchemas = {
  sessions: sessionSchema,
  stats: statsSchema,
  discoveries: discoverySchema,
  achievements: achievementSchema,
  outbox: outboxSchema,
};
export interface EntityRecords {
  sessions: Session;
  stats: Stats;
  discoveries: Discovery;
  achievements: Achievement;
  outbox: OutboxOperation;
}
export type EntityStore = keyof EntityRecords;
