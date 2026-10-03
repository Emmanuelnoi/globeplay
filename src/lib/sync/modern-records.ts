import { z } from "zod";
import { getCountryById } from "@/lib/countries/country-catalog";
import {
  gameModeSchema,
  sessionSchema,
  timestampSchema,
} from "@/lib/storage/schemas";

const count = z.number().int().nonnegative();
export const completedCloudSessionSchema = sessionSchema.superRefine(
  (session, ctx) => {
    const d = session.data;
    if (
      !z.uuid().safeParse(session.id).success ||
      !d.completed ||
      !d.endTime ||
      Date.parse(d.endTime) < Date.parse(d.startTime) ||
      d.questions.length < 1 ||
      d.questions.length > 100 ||
      d.configuration.questionCount !== d.questions.length ||
      d.results.length !== d.questions.length ||
      (d.configuration.practice !== undefined &&
        typeof d.configuration.practice !== "boolean") ||
      new Set(d.questions.map((q) => q.id)).size !== d.questions.length ||
      d.results.some(
        (r, i) =>
          r.questionId !== d.questions[i].id ||
          r.correctAnswer !== d.questions[i].correctAnswer,
      ) ||
      d.finalScore !== d.results.reduce((total, r) => total + r.pointsEarned, 0)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid completed cloud quiz snapshot",
      });
    }
  },
);
export const quizRecordSchema = z.discriminatedUnion("source", [
  z.object({
    schemaVersion: z.literal(1),
    id: z.uuid(),
    source: z.literal("native"),
    contentVersion: z.string().min(1).max(100),
    scoringVersion: z.string().min(1).max(100),
    session: completedCloudSessionSchema,
  }),
  z.object({
    schemaVersion: z.literal(1),
    id: z.uuid(),
    source: z.literal("legacy"),
    summary: z.object({
      id: z.uuid(),
      mode: gameModeSchema,
      score: count,
      bestStreak: count,
      completed: z.boolean(),
      questionCount: count.nullable(),
      correctAnswers: count,
      incorrectAnswers: count,
      timeTaken: z.number().nonnegative().nullable(),
      results: z.array(z.unknown()).nullable(),
      startTime: timestampSchema,
      endTime: timestampSchema.nullable(),
      difficulty: z.null(),
      questions: z.null(),
      practice: z.null(),
    }),
  }),
]);
export const modernQuizRowSchema = z.object({
  owner_id: z.uuid(),
  quiz_id: z.uuid(),
  model_version: z.literal(1),
  record: quizRecordSchema,
});
export const modernDiscoveryRowSchema = z
  .object({
    owner_id: z.uuid(),
    country_id: z
      .string()
      .refine((id) => Boolean(getCountryById(id)), "Unknown country"),
    first_discovered_at: timestampSchema,
    last_interacted_at: timestampSchema,
    legacy_count: count,
    event_count: count,
  })
  .refine(
    (row) =>
      Date.parse(row.last_interacted_at) >= Date.parse(row.first_discovered_at),
    "Invalid discovery timeline",
  );
export function readModernQuiz(raw: unknown, ownerId: string) {
  const row = modernQuizRowSchema.parse(raw);
  const record = row.record;
  const nestedId =
    record.source === "native" ? record.session.id : record.summary.id;
  if (
    row.owner_id !== ownerId ||
    row.quiz_id !== record.id ||
    nestedId !== record.id
  )
    throw new Error("Cloud quiz identity mismatch");
  return record;
}
export function readModernDiscovery(raw: unknown, ownerId: string) {
  const row = modernDiscoveryRowSchema.parse(raw);
  if (row.owner_id !== ownerId)
    throw new Error("Cloud discovery owner mismatch");
  return {
    countryId: row.country_id,
    countryName: getCountryById(row.country_id)!.name,
    firstDiscoveredAt: row.first_discovered_at,
    lastInteractedAt: row.last_interacted_at,
    legacyCount: row.legacy_count,
    eventCount: row.event_count,
    interactionCount: row.legacy_count + row.event_count,
  };
}
