import { z } from "zod";
import { openProgressDatabase } from "../storage/database";
import { generateDailyChallenge, type DailyChallenge } from "./challenge";
import {
  dailyDateSchema,
  dailyOwnerSchema,
  dailyVersionsSchema,
} from "./contracts";
import {
  dailyCheckpointSchema,
  restoreDailyJourney,
  type DailyJourney,
} from "./journey";

const elapsedSchema = z.number().int().min(0).max(86_400_000);
const bestRecordSchema = z.strictObject({
  runId: z.uuid(),
  checkpoint: dailyCheckpointSchema,
  activeMilliseconds: elapsedSchema,
});
export const dailyEnvelopeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  owner: dailyOwnerSchema,
  date: dailyDateSchema,
  ...dailyVersionsSchema.shape,
  revision: z.number().int().positive(),
  runId: z.uuid(),
  checkpoint: dailyCheckpointSchema,
  activeMilliseconds: elapsedSchema,
  best: bestRecordSchema.optional(),
});
type Envelope = z.infer<typeof dailyEnvelopeSchema>;
export type DailyBest = {
  score: number;
  correctAnswers: number;
  activeMilliseconds: number;
};
export type DailyProgress = {
  revision: number;
  runId: string;
  journey: DailyJourney;
  activeMilliseconds: number;
  best?: DailyBest;
};
export type DailyProgressSummary = {
  date: string;
  contentVersion: 1;
  generatorVersion: 1;
  scoringVersion: 1;
  completed: boolean;
  completedStages: number;
  phase: DailyJourney["checkpoint"]["phase"];
  best?: DailyBest;
};
export type DailyProgressResult =
  | { status: "ready"; record: DailyProgress }
  | { status: "empty" | "incompatible" | "invalid" | "conflict" };

export function dailyProgressKey(
  owner: string,
  challenge: Pick<
    DailyChallenge,
    "date" | "contentVersion" | "generatorVersion" | "scoringVersion"
  >,
) {
  dailyOwnerSchema.parse(owner);
  dailyDateSchema.parse(challenge.date);
  dailyVersionsSchema.parse({
    contentVersion: challenge.contentVersion,
    generatorVersion: challenge.generatorVersion,
    scoringVersion: challenge.scoringVersion,
  });
  return `daily-progress:${JSON.stringify([owner, challenge.date, challenge.contentVersion, challenge.generatorVersion, challenge.scoringVersion])}`;
}

function hydrate(
  challenge: DailyChallenge,
  owner: string,
  raw: unknown,
): DailyProgressResult {
  const parsed = dailyEnvelopeSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid" };
  const value = parsed.data;
  if (
    value.owner !== owner ||
    value.date !== challenge.date ||
    value.contentVersion !== challenge.contentVersion ||
    value.generatorVersion !== challenge.generatorVersion ||
    value.scoringVersion !== challenge.scoringVersion
  )
    return { status: "incompatible" };
  const restored = restoreDailyJourney(challenge, owner, value.checkpoint);
  if (restored.status !== "ready") return restored;
  let best: DailyBest | undefined;
  if (value.best) {
    const previous = restoreDailyJourney(
      challenge,
      owner,
      value.best.checkpoint,
    );
    if (
      previous.status !== "ready" ||
      previous.journey.checkpoint.phase !== "complete"
    )
      return { status: "invalid" };
    best = {
      score: previous.journey.result.score,
      correctAnswers: previous.journey.result.correctAnswers,
      activeMilliseconds: value.best.activeMilliseconds,
    };
  }
  if (restored.journey.checkpoint.phase === "complete" && !best)
    return { status: "invalid" };
  return {
    status: "ready",
    record: {
      revision: value.revision,
      runId: value.runId,
      journey: restored.journey,
      activeMilliseconds: value.activeMilliseconds,
      best,
    },
  };
}

export async function loadDailyProgress(
  owner: string,
  challenge: DailyChallenge,
): Promise<DailyProgressResult> {
  const key = dailyProgressKey(owner, challenge);
  const db = await openProgressDatabase();
  try {
    const row = await db.get("metadata", key);
    if (row)
      return row.kind === "daily-progress" && row.schemaVersion === 1
        ? hydrate(challenge, owner, row.payload)
        : { status: "invalid" };
    // Look at identity rather than interpreting a newer app's unknown payload.
    const previous = (await db.getAllKeys("metadata")).some((id) => {
      if (!id.startsWith("daily-progress:")) return false;
      try {
        const identity: unknown = JSON.parse(
          id.slice("daily-progress:".length),
        );
        return (
          Array.isArray(identity) &&
          identity[0] === owner &&
          identity[1] === challenge.date
        );
      } catch {
        return false;
      }
    });
    return { status: previous ? "incompatible" : "empty" };
  } finally {
    db.close();
  }
}

function bestValue(
  challenge: DailyChallenge,
  owner: string,
  value: z.infer<typeof bestRecordSchema>,
): DailyBest | null {
  const restored = restoreDailyJourney(challenge, owner, value.checkpoint);
  return restored.status === "ready" &&
    restored.journey.checkpoint.phase === "complete"
    ? {
        score: restored.journey.result.score,
        correctAnswers: restored.journey.result.correctAnswers,
        activeMilliseconds: value.activeMilliseconds,
      }
    : null;
}
function improves(next: DailyBest, previous?: DailyBest) {
  return (
    !previous ||
    next.score > previous.score ||
    (next.score === previous.score &&
      (next.correctAnswers > previous.correctAnswers ||
        (next.correctAnswers === previous.correctAnswers &&
          next.activeMilliseconds < previous.activeMilliseconds)))
  );
}

/** Local CAS only. These checkpoints, clocks and scores are never competitive proof. */
export async function saveDailyProgress(
  owner: string,
  challenge: DailyChallenge,
  journey: DailyJourney,
  options: {
    expectedRevision: number;
    runId: string;
    activeMilliseconds: number;
  },
): Promise<DailyProgressResult> {
  const key = dailyProgressKey(owner, challenge);
  if (
    !Number.isInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  )
    return { status: "invalid" };
  const candidate = dailyEnvelopeSchema.safeParse({
    schemaVersion: 1,
    owner,
    date: challenge.date,
    contentVersion: challenge.contentVersion,
    generatorVersion: challenge.generatorVersion,
    scoringVersion: challenge.scoringVersion,
    revision: options.expectedRevision + 1,
    runId: options.runId,
    checkpoint: journey.checkpoint,
    activeMilliseconds: options.activeMilliseconds,
  });
  if (
    !candidate.success ||
    restoreDailyJourney(challenge, owner, candidate.data.checkpoint).status !==
      "ready"
  )
    return { status: "invalid" };
  const db = await openProgressDatabase();
  const tx = db.transaction("metadata", "readwrite");
  void tx.done.catch(() => {});
  try {
    const store = tx.objectStore("metadata");
    const row = await store.get(key);
    const parsed = row ? dailyEnvelopeSchema.safeParse(row.payload) : null;
    if (
      row &&
      (!parsed?.success ||
        row.kind !== "daily-progress" ||
        row.schemaVersion !== 1)
    ) {
      await tx.done;
      return { status: "invalid" };
    }
    const previous: Envelope | undefined = parsed?.success
      ? parsed.data
      : undefined;
    if ((previous?.revision ?? 0) !== options.expectedRevision) {
      await tx.done;
      return { status: "conflict" };
    }
    const next = candidate.data;
    const current = next.checkpoint;
    if (previous) {
      if (hydrate(challenge, owner, previous).status !== "ready") {
        await tx.done;
        return { status: "invalid" };
      }
      const prior = previous.checkpoint;
      if (previous.runId === next.runId) {
        if (
          next.activeMilliseconds < previous.activeMilliseconds ||
          !prior.attempts.every(
            (attempt, index) =>
              JSON.stringify(attempt) ===
              JSON.stringify(current.attempts[index]),
          ) ||
          (prior.phase === "complete" && current.phase !== "complete") ||
          (prior.phase === "answering" &&
            current.attempts.length === prior.attempts.length &&
            prior.currentHints.some(
              (hint) => !current.currentHints.includes(hint),
            )) ||
          (prior.phase === "answering" &&
            current.attempts.length > prior.attempts.length &&
            prior.currentHints.some(
              (hint) =>
                !current.attempts[prior.attempts.length]?.hintIndices.includes(
                  hint,
                ),
            ))
        ) {
          await tx.done;
          return { status: "invalid" };
        }
      } else if (
        prior.phase !== "complete" ||
        current.attempts.length !== 0 ||
        current.phase !== "answering" ||
        current.currentHints.length !== 0 ||
        next.activeMilliseconds !== 0
      ) {
        await tx.done;
        return { status: "invalid" };
      }
      next.best = previous.best;
    } else if (current.phase !== "answering" || current.attempts.length !== 0) {
      await tx.done;
      return { status: "invalid" };
    }
    if (
      current.phase === "complete" &&
      !(
        previous?.runId === next.runId &&
        previous.checkpoint.phase === "complete"
      )
    ) {
      const completed = {
        runId: next.runId,
        checkpoint: current,
        activeMilliseconds: next.activeMilliseconds,
      };
      const result = bestValue(challenge, owner, completed);
      const best = next.best
        ? bestValue(challenge, owner, next.best)
        : undefined;
      if (!result || best === null)
        throw new Error("Invalid daily completion retained");
      if (improves(result, best)) next.best = completed;
    }
    const hydrated = hydrate(challenge, owner, next);
    if (hydrated.status !== "ready") {
      await tx.done;
      return { status: "invalid" };
    }
    await store.put({
      id: key,
      schemaVersion: 1,
      kind: "daily-progress",
      payload: next,
    });
    await tx.done;
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("globeplay:daily-saved"));
    return hydrated;
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    throw error;
  } finally {
    db.close();
  }
}

export async function listDailyProgress(
  owner: string,
): Promise<DailyProgressSummary[]> {
  dailyOwnerSchema.parse(owner);
  const db = await openProgressDatabase();
  try {
    return (await db.getAll("metadata"))
      .flatMap((row) => {
        const parsed = dailyEnvelopeSchema.safeParse(row.payload);
        if (
          row.kind !== "daily-progress" ||
          row.schemaVersion !== 1 ||
          !parsed.success ||
          parsed.data.owner !== owner
        )
          return [];
        const value = parsed.data;
        const challenge = generateDailyChallenge(value.date, {
          contentVersion: value.contentVersion,
          generatorVersion: value.generatorVersion,
          scoringVersion: value.scoringVersion,
        });
        if (row.id !== dailyProgressKey(owner, challenge)) return [];
        const hydrated = hydrate(challenge, owner, value);
        if (hydrated.status !== "ready") return [];
        return [
          {
            date: value.date,
            contentVersion: value.contentVersion,
            generatorVersion: value.generatorVersion,
            scoringVersion: value.scoringVersion,
            completed: Boolean(hydrated.record.best),
            completedStages: value.checkpoint.attempts.length,
            phase: value.checkpoint.phase,
            best: hydrated.record.best,
          },
        ];
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  } finally {
    db.close();
  }
}

export const dailyMetadataSchema = z.strictObject({
  id: z.string(),
  schemaVersion: z.literal(1),
  kind: z.literal("daily-progress"),
  payload: dailyEnvelopeSchema,
});
export type DailyMetadata = z.infer<typeof dailyMetadataSchema>;
/** Recovery boundary validates identity and recomputes every supported device result. */
export function parseDailyMetadata(raw: unknown): DailyMetadata {
  const row = dailyMetadataSchema.parse(raw);
  const value = row.payload;
  const challenge = generateDailyChallenge(value.date, {
    contentVersion: value.contentVersion,
    generatorVersion: value.generatorVersion,
    scoringVersion: value.scoringVersion,
  });
  if (
    row.id !== dailyProgressKey(value.owner, challenge) ||
    hydrate(challenge, value.owner, value).status !== "ready"
  )
    throw new Error("Invalid daily recovery metadata");
  return row;
}
