import { z } from "zod";
import { dailyDateSchema, dailyOwnerSchema, freezeDaily } from "./contracts";
import {
  dailyAttemptSchema,
  evaluateDailyAnswers,
  type DailyChallenge,
} from "./challenge";

export const dailyCheckpointSchema = z.strictObject({
  schemaVersion: z.number().int().positive(),
  owner: dailyOwnerSchema,
  date: dailyDateSchema,
  contentVersion: z.number().int().positive(),
  generatorVersion: z.number().int().positive(),
  scoringVersion: z.number().int().positive(),
  attempts: z.array(dailyAttemptSchema).max(3),
  phase: z.enum(["answering", "feedback", "complete"]),
  currentHints: z.array(z.literal(0)).max(1),
});
export type DailyCheckpoint = z.infer<typeof dailyCheckpointSchema>;
export type DailyJourney = {
  checkpoint: DailyCheckpoint;
  result: NonNullable<ReturnType<typeof evaluateDailyAnswers>>;
};
export type DailyRestoreResult =
  | { status: "ready"; journey: DailyJourney }
  | { status: "invalid" | "incompatible" };

export function restoreDailyJourney(
  challenge: DailyChallenge,
  owner: string,
  raw: unknown,
): DailyRestoreResult {
  const parsed = dailyCheckpointSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid" };
  const checkpoint = parsed.data;
  if (
    checkpoint.schemaVersion !== 1 ||
    checkpoint.owner !== owner ||
    checkpoint.date !== challenge.date ||
    checkpoint.contentVersion !== challenge.contentVersion ||
    checkpoint.generatorVersion !== challenge.generatorVersion ||
    checkpoint.scoringVersion !== challenge.scoringVersion
  )
    return { status: "incompatible" };
  const count = checkpoint.attempts.length;
  if (
    (checkpoint.phase === "answering" && count === 3) ||
    (checkpoint.phase === "feedback" && count === 0) ||
    (checkpoint.phase === "complete" && count !== 3) ||
    (checkpoint.phase !== "answering" && checkpoint.currentHints.length !== 0)
  )
    return { status: "invalid" };
  const result = evaluateDailyAnswers(challenge, checkpoint.attempts);
  if (!result) return { status: "invalid" };
  return { status: "ready", journey: freezeDaily({ checkpoint, result }) };
}

export function startDailyJourney(
  challenge: DailyChallenge,
  owner: string,
): DailyJourney {
  dailyOwnerSchema.parse(owner);
  const restored = restoreDailyJourney(challenge, owner, {
    schemaVersion: 1,
    owner,
    date: challenge.date,
    contentVersion: challenge.contentVersion,
    generatorVersion: challenge.generatorVersion,
    scoringVersion: challenge.scoringVersion,
    attempts: [],
    phase: "answering",
    currentHints: [],
  });
  if (restored.status !== "ready")
    throw new Error("Invalid daily challenge identity");
  return restored.journey;
}
function checked(challenge: DailyChallenge, journey: DailyJourney) {
  return restoreDailyJourney(
    challenge,
    journey.checkpoint.owner,
    journey.checkpoint,
  );
}
function changed(
  challenge: DailyChallenge,
  journey: DailyJourney,
  checkpoint: DailyCheckpoint,
) {
  const restored = restoreDailyJourney(
    challenge,
    journey.checkpoint.owner,
    checkpoint,
  );
  return restored.status === "ready" ? restored.journey : journey;
}
export function revealDailyHint(
  challenge: DailyChallenge,
  journey: DailyJourney,
  index: number,
): DailyJourney {
  const restored = checked(challenge, journey);
  if (
    restored.status !== "ready" ||
    restored.journey.checkpoint.phase !== "answering" ||
    index !== 0 ||
    restored.journey.checkpoint.currentHints.includes(0)
  )
    return journey;
  return changed(challenge, journey, {
    ...restored.journey.checkpoint,
    currentHints: [0],
  });
}
export function submitDailyAnswer(
  challenge: DailyChallenge,
  journey: DailyJourney,
  answer: unknown,
): DailyJourney {
  const restored = checked(challenge, journey);
  if (
    restored.status !== "ready" ||
    restored.journey.checkpoint.phase !== "answering"
  )
    return journey;
  const checkpoint = restored.journey.checkpoint;
  const attempt = {
    stageId: challenge.stages[checkpoint.attempts.length].id,
    answer,
    hintIndices: checkpoint.currentHints,
  };
  const parsed = dailyAttemptSchema.safeParse(attempt);
  if (!parsed.success) return journey;
  return changed(challenge, journey, {
    ...checkpoint,
    attempts: [...checkpoint.attempts, parsed.data],
    phase: "feedback",
    currentHints: [],
  });
}
export function continueDailyJourney(
  challenge: DailyChallenge,
  journey: DailyJourney,
): DailyJourney {
  const restored = checked(challenge, journey);
  if (
    restored.status !== "ready" ||
    restored.journey.checkpoint.phase !== "feedback"
  )
    return journey;
  const checkpoint = restored.journey.checkpoint;
  return changed(challenge, journey, {
    ...checkpoint,
    phase: checkpoint.attempts.length === 3 ? "complete" : "answering",
  });
}
