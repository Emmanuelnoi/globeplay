import { z } from "zod";
import { QUIZ_MODES } from "../quiz/contracts";
import { dailyDateSchema } from "../daily/contracts";

export const RANKING_MODES = ["daily-world", ...QUIZ_MODES] as const;
export const rankingQuerySchema = z.strictObject({
  mode: z.enum(RANKING_MODES),
  period: z.enum(["daily", "weekly", "monthly", "all-time"]),
  date: dailyDateSchema,
  contentVersion: z.literal(1),
  generatorVersion: z.literal(1),
  scoringVersion: z.literal(1),
  limit: z.number().int().min(1).max(100).default(50),
});
export type RankingQuery = z.infer<typeof rankingQuerySchema>;

/** Shape of an internal row read from the future protected acceptance store.
 * Parsing is NOT evidence of verification; never parse a client/legacy record
 * here and treat its `verification` label as authorization to insert it.
 */
export const acceptedResultSchema = z
  .strictObject({
    id: z.uuid(),
    ownerId: z.uuid(),
    // Assigned by the protected store, not copied from an email/profile field.
    displayName: z.string().regex(/^Explorer [A-Z0-9]{8}$/),
    verification: z.literal("server-v1"),
    mode: z.enum(RANKING_MODES),
    contentVersion: z.literal(1),
    generatorVersion: z.literal(1),
    scoringVersion: z.literal(1),
    playedOn: dailyDateSchema,
    acceptedAt: z.iso.datetime(),
    score: z.number().int().min(0).max(3000),
    correctAnswers: z.number().int().min(0).max(10),
    totalQuestions: z.union([z.literal(3), z.literal(10)]),
    serverDurationMilliseconds: z.number().int().min(0).max(86_400_000),
    format: z.enum(["daily-three-stage", "quiz-medium-ten"]),
  })
  .superRefine((row, context) => {
    const daily = row.mode === "daily-world";
    if (
      row.totalQuestions !== (daily ? 3 : 10) ||
      row.format !== (daily ? "daily-three-stage" : "quiz-medium-ten") ||
      row.correctAnswers > row.totalQuestions ||
      row.score > row.correctAnswers * (daily ? 100 : 300) ||
      row.acceptedAt.slice(0, 10) < row.playedOn
    )
      context.addIssue({
        code: "custom",
        message: "Invalid ranked result format",
      });
  });
export type AcceptedResult = z.infer<typeof acceptedResultSchema>;

export const rankingRowSchema = z.strictObject({
  rank: z.number().int().positive(),
  displayName: z.string().regex(/^Explorer [A-Z0-9]{8}$/),
  score: z.number().int().min(0).max(3000),
  correctAnswers: z.number().int().min(0).max(10),
  totalQuestions: z.union([z.literal(3), z.literal(10)]),
  durationMilliseconds: z.number().int().min(0).max(86_400_000),
  isOwn: z.boolean(),
});
export type RankingRow = z.infer<typeof rankingRowSchema>;
export const rankingSnapshotSchema = z.strictObject({
  query: rankingQuerySchema,
  rows: z.array(rankingRowSchema).max(100),
  ownRank: rankingRowSchema.nullable(),
  participants: z.number().int().min(0),
});
export type RankingSnapshot = z.infer<typeof rankingSnapshotSchema>;

export type RankingsState =
  | { status: "unavailable"; reason: "deployment-required" }
  | { status: "loading" }
  | {
      status: "ready";
      snapshot: RankingSnapshot;
      fetchedAt: string;
      offline: boolean;
    }
  | { status: "error"; previous: RankingSnapshot | null };
