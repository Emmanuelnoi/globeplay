import { z } from "zod";
import { generateDailyChallenge, dailyPublicView } from "../daily/challenge";
import { dailyDateSchema } from "../daily/contracts";
import {
  restoreDailyJourney,
  startDailyJourney,
  revealDailyHint,
  submitDailyAnswer,
  continueDailyJourney,
  dailyCheckpointSchema,
  type DailyCheckpoint,
} from "../daily/journey";

/** Server application contract. Identity is supplied by verified authentication,
 * never by the action body. No local/imported checkpoint is an accepted input.
 * The store implementation must perform CAS, receipts and acceptance atomically.
 */
export const dailyRunSchema = z.strictObject({
  id: z.uuid(),
  ownerId: z.uuid(),
  date: dailyDateSchema,
  revision: z.number().int().positive(),
  checkpoint: dailyCheckpointSchema,
});
export type DailyRun = z.infer<typeof dailyRunSchema>;
export const dailyActionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("hint"),
    stageId: z.enum(["locate", "compare", "route"]),
  }),
  z.strictObject({
    type: z.literal("answer"),
    stageId: z.enum(["locate", "compare", "route"]),
    answer: z.string().min(1).max(80),
  }),
  z.strictObject({ type: z.literal("continue") }),
]);
export type DailyAction = z.infer<typeof dailyActionSchema>;

export function initialRankedDailyCheckpoint(ownerId: string, date: string) {
  z.uuid().parse(ownerId);
  return startDailyJourney(generateDailyChallenge(date), `account:${ownerId}`)
    .checkpoint;
}

/** Reconstruct from stored answers before any transition; ignore stored scores.
 * Hint use is retained server-side, and cannot be removed by a later answer.
 */
export function advanceRankedDailyRun(
  rawRun: unknown,
  verifiedOwnerId: string,
  rawAction: unknown,
) {
  const parsed = dailyRunSchema.safeParse(rawRun);
  const action = dailyActionSchema.safeParse(rawAction);
  if (
    !parsed.success ||
    !action.success ||
    parsed.data.ownerId !== verifiedOwnerId
  )
    return null;
  const run = parsed.data;
  const challenge = generateDailyChallenge(run.date);
  const restored = restoreDailyJourney(
    challenge,
    `account:${verifiedOwnerId}`,
    run.checkpoint,
  );
  if (restored.status !== "ready") return null;
  const journey = restored.journey;
  let next = journey;
  if (action.data.type === "continue")
    next = continueDailyJourney(challenge, journey);
  else {
    const stage = challenge.stages[journey.checkpoint.attempts.length];
    if (
      journey.checkpoint.phase !== "answering" ||
      stage?.id !== action.data.stageId
    )
      return null;
    next =
      action.data.type === "hint"
        ? revealDailyHint(challenge, journey, 0)
        : submitDailyAnswer(challenge, journey, action.data.answer);
  }
  if (next === journey) return null;
  return {
    checkpoint: next.checkpoint,
    acceptance:
      next.checkpoint.phase === "complete"
        ? {
            score: next.result.score,
            correctAnswers: next.result.correctAnswers,
          }
        : null,
  };
}

/** Only the reached task is exposed. Answer keys, future tasks and unrevealed
 * hints remain on the server; feedback appears only after a persisted answer.
 */
export function rankedDailyRunView(rawRun: DailyRun) {
  const run = dailyRunSchema.parse(rawRun);
  const challenge = generateDailyChallenge(run.date);
  const restored = restoreDailyJourney(
    challenge,
    `account:${run.ownerId}`,
    run.checkpoint,
  );
  if (restored.status !== "ready") throw new Error("Invalid issued Daily run");
  const { checkpoint, result } = restored.journey;
  const publicChallenge = dailyPublicView(challenge);
  const stageIndex =
    checkpoint.phase === "feedback"
      ? checkpoint.attempts.length - 1
      : checkpoint.attempts.length;
  const stage = publicChallenge.stages[stageIndex];
  const answeredSourceIds = new Set(
    challenge.stages
      .slice(0, checkpoint.attempts.length)
      .flatMap((answered) => answered.task.sourceIds),
  );
  let task = null;
  if (stage && checkpoint.phase === "answering") {
    const { hints: _hints, ...publicTask } = stage.task;
    void _hints;
    task = {
      id: stage.id,
      // Source IDs and titles can name the answer before it is submitted.
      task: { ...publicTask, sourceIds: [] },
      hint: checkpoint.currentHints.length ? stage.task.hints[0].text : null,
    };
  }
  return {
    id: run.id,
    date: run.date,
    revision: run.revision,
    contentVersion: 1,
    generatorVersion: 1,
    scoringVersion: 1,
    phase: checkpoint.phase,
    completedStages: checkpoint.attempts.length,
    task,
    sources: challenge.sources.filter((source) =>
      answeredSourceIds.has(source.id),
    ),
    feedback:
      checkpoint.phase === "feedback"
        ? {
            ...result.evaluations.at(-1),
            explanation: challenge.stages[stageIndex].task.explanation,
          }
        : null,
    result:
      checkpoint.phase === "complete"
        ? {
            score: result.score,
            correctAnswers: result.correctAnswers,
            totalQuestions: 3,
          }
        : null,
  };
}

export type DailyRunView = ReturnType<typeof rankedDailyRunView>;

export type DailyRunCommit = {
  runId: string;
  ownerId: string;
  expectedRevision: number;
  requestId: string;
  fingerprint: string;
  checkpoint: DailyCheckpoint;
  acceptance: { score: number; correctAnswers: number } | null;
};
