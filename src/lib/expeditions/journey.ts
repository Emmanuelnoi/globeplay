import { z } from "zod";
import type { Expedition } from "./contracts";
import { evaluateTask, type TaskEvaluation } from "./task-registry";

const savedAttempt = z.strictObject({
  stopId: z.string().min(1).max(80),
  answer: z.union([
    z.string().max(80),
    z.array(z.string().max(80)).min(2).max(8),
  ]),
  hintIndices: z.array(z.number().int().min(0).max(2)).max(3),
});
export const checkpointSchema = z.strictObject({
  schemaVersion: z.literal(1),
  owner: z.string().min(1).max(200),
  packId: z.string().min(1).max(80),
  contentVersion: z.number().int().positive(),
  scoringVersion: z.literal(1),
  attempts: z.array(savedAttempt).max(8),
});
export type JourneyCheckpoint = z.infer<typeof checkpointSchema>;
export type Journey = {
  checkpoint: JourneyCheckpoint;
  evaluations: TaskEvaluation[];
  currentHints: number[];
  phase: "answering" | "feedback" | "complete";
};
export type RestoreResult =
  | { status: "ready"; journey: Journey }
  | { status: "incompatible" | "invalid" };

export function validatedJourneyAttemptCount(
  pack: Expedition,
  journey: Journey,
  owner: string,
): number | null {
  const restored = restoreJourney(pack, owner, journey.checkpoint);
  if (restored.status !== "ready") return null;
  const count = restored.journey.checkpoint.attempts.length;
  if (
    (journey.phase === "feedback" && count === 0) ||
    (journey.phase === "complete" && count !== pack.stops.length) ||
    (journey.phase === "answering" && count === pack.stops.length)
  )
    return null;
  return count;
}

export function startJourney(pack: Expedition, owner: string): Journey {
  const checkpoint = checkpointSchema.parse({
    schemaVersion: 1,
    owner,
    packId: pack.id,
    contentVersion: pack.contentVersion,
    scoringVersion: pack.scoringVersion,
    attempts: [],
  });
  return { checkpoint, evaluations: [], currentHints: [], phase: "answering" };
}

/** Saved scores are never trusted. Recompute from ordered answers against the exact pack. */
export function restoreJourney(
  pack: Expedition,
  owner: string,
  raw: unknown,
): RestoreResult {
  const result = checkpointSchema.safeParse(raw);
  if (!result.success) return { status: "invalid" };
  const checkpoint = result.data;
  if (
    checkpoint.owner !== owner ||
    checkpoint.packId !== pack.id ||
    checkpoint.contentVersion !== pack.contentVersion ||
    checkpoint.scoringVersion !== pack.scoringVersion
  )
    return { status: "incompatible" };
  if (checkpoint.attempts.length > pack.stops.length)
    return { status: "invalid" };
  const evaluations: TaskEvaluation[] = [];
  for (const [index, attempt] of checkpoint.attempts.entries()) {
    const stop = pack.stops[index];
    if (
      stop.id !== attempt.stopId ||
      new Set(attempt.hintIndices).size !== attempt.hintIndices.length
    )
      return { status: "invalid" };
    const evaluation = evaluateTask(
      stop.task,
      attempt.answer,
      attempt.hintIndices,
    );
    if (!evaluation) return { status: "invalid" };
    evaluations.push(evaluation);
  }
  return {
    status: "ready",
    journey: {
      checkpoint,
      evaluations,
      currentHints: [],
      phase:
        evaluations.length === pack.stops.length ? "complete" : "answering",
    },
  };
}

function matches(pack: Expedition, journey: Journey) {
  return (
    journey.checkpoint.packId === pack.id &&
    journey.checkpoint.contentVersion === pack.contentVersion &&
    journey.checkpoint.scoringVersion === pack.scoringVersion
  );
}
export function revealJourneyHint(
  pack: Expedition,
  journey: Journey,
  hintIndex: number,
): Journey {
  if (!matches(pack, journey) || journey.phase !== "answering") return journey;
  const task = pack.stops[journey.checkpoint.attempts.length]?.task;
  if (
    !task ||
    !Number.isInteger(hintIndex) ||
    hintIndex < 0 ||
    hintIndex >= task.hints.length ||
    journey.currentHints.includes(hintIndex)
  )
    return journey;
  return { ...journey, currentHints: [...journey.currentHints, hintIndex] };
}
export function submitJourneyAnswer(
  pack: Expedition,
  journey: Journey,
  answer: unknown,
): Journey {
  if (!matches(pack, journey) || journey.phase !== "answering") return journey;
  const stop = pack.stops[journey.checkpoint.attempts.length];
  if (!stop) return journey;
  const evaluation = evaluateTask(stop.task, answer, journey.currentHints);
  if (!evaluation) return journey;
  return {
    checkpoint: {
      ...journey.checkpoint,
      attempts: [
        ...journey.checkpoint.attempts,
        {
          stopId: stop.id,
          answer: evaluation.answer,
          hintIndices: evaluation.hintIndices,
        },
      ],
    },
    evaluations: [...journey.evaluations, evaluation],
    currentHints: [],
    phase: "feedback",
  };
}
export function continueJourney(pack: Expedition, journey: Journey): Journey {
  if (!matches(pack, journey) || journey.phase !== "feedback") return journey;
  return {
    ...journey,
    phase:
      journey.checkpoint.attempts.length === pack.stops.length
        ? "complete"
        : "answering",
  };
}
