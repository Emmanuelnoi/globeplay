import { z } from "zod";
import { resolveCountry } from "@/lib/countries/country-catalog";
import {
  discoverySchema,
  discoveryMethodSchema,
  gameModeSchema,
  sessionSchema,
  timestampSchema,
  type Session,
} from "@/lib/storage/schemas";

const count = z.number().int().nonnegative();
export const sharedQuizRowSchema = z
  .object({
    id: z.uuid(),
    user_id: z.uuid(),
    mode: gameModeSchema,
    score: count,
    total_questions: count,
    correct_answers: count,
    incorrect_answers: count,
    best_streak: count,
    time_taken: z.number().nonnegative().nullable(),
    completed: z.boolean(),
    start_time: timestampSchema,
    end_time: timestampSchema.nullable(),
    results: z.array(z.unknown()).nullable(),
  })
  .passthrough();
export const sharedDiscoveryRowSchema = z
  .object({
    id: z.uuid(),
    user_id: z.uuid(),
    country_code: z.string().min(1),
    country_name: z.string().min(1),
    discovery_method: discoveryMethodSchema,
    first_discovered_at: timestampSchema,
    last_interacted_at: timestampSchema,
    interaction_count: count,
  })
  .passthrough();
export const sharedProfileRowSchema = z
  .object({
    id: z.uuid(),
    display_name: z.string().nullable(),
    avatar_url: z.string().nullable(),
  })
  .passthrough();
function verifyScope(id: string, ownerId: string) {
  if (id !== ownerId)
    throw new Error("Shared record belongs to another account; ignored");
}

/** Historical summary, NOT a resumable Session. Missing prompts/difficulty stay unknown. */
export function readSharedQuiz(raw: unknown, ownerId: string) {
  const row = sharedQuizRowSchema.parse(raw);
  verifyScope(row.user_id, ownerId);
  return {
    id: row.id,
    mode: row.mode,
    completed: row.completed,
    score: row.score,
    questionCount: row.total_questions || null,
    correctAnswers: row.correct_answers,
    incorrectAnswers: row.incorrect_answers,
    bestStreak: row.best_streak,
    timeTaken: row.time_taken,
    startTime: row.start_time,
    endTime: row.end_time,
    results: row.results,
    difficulty: null,
    questions: null,
    practice: null,
  };
}
export type SharedQuizSummary = ReturnType<typeof readSharedQuiz>;
export function readSharedDiscovery(raw: unknown, ownerId: string) {
  const row = sharedDiscoveryRowSchema.parse(raw);
  verifyScope(row.user_id, ownerId);
  const country = resolveCountry(row.country_code);
  if (!country)
    throw new Error("Unknown shared country identity; source record retained");
  return discoverySchema.parse({
    schemaVersion: 1,
    id: country.id,
    data: {
      countryId: country.id,
      countryName: country.name,
      discoveryMethod: row.discovery_method,
      firstDiscoveredAt: row.first_discovered_at,
      lastInteractedAt: row.last_interacted_at,
      interactionCount: row.interaction_count,
    },
  });
}
export function readSharedProfile(raw: unknown, ownerId: string) {
  const row = sharedProfileRowSchema.parse(raw);
  verifyScope(row.id, ownerId);
  return {
    id: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

/** Mapping only: no network write. Omit created_at so replay cannot reset history. */
export function encodeSharedQuiz(raw: Session, ownerId: string) {
  const session = sessionSchema.parse(raw);
  z.uuid().parse(ownerId);
  z.uuid().parse(session.id);
  if (session.data.configuration.practice === true)
    throw new Error(
      "Legacy shared schema cannot distinguish practice; upload refused",
    );
  if (!session.data.completed || !session.data.endTime)
    throw new Error("Only completed quizzes may enter shared history");
  return sharedQuizRowSchema.parse({
    id: session.id,
    user_id: ownerId,
    mode: session.data.configuration.mode,
    score: session.data.finalScore,
    total_questions: session.data.questions.length,
    correct_answers: session.data.results.filter((result) => result.isCorrect)
      .length,
    incorrect_answers: session.data.results.filter(
      (result) => !result.isCorrect,
    ).length,
    best_streak: session.data.bestStreak,
    time_taken: session.data.results.reduce(
      (total, result) => total + result.timeSpent,
      0,
    ),
    completed: true,
    start_time: session.data.startTime,
    end_time: session.data.endTime,
    results: session.data.results,
  });
}
