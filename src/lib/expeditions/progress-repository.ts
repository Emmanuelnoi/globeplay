import { z } from "zod";
import { openProgressDatabase } from "../storage/database";
import type { Expedition } from "./contracts";
import { completionKey } from "./contracts";
import { checkpointSchema, restoreJourney, type Journey } from "./journey";

const ownerSchema = z.string().regex(/^(device|account:[a-f0-9-]{36})$/);
const bestSchema = z.strictObject({
  score: z.number().int().nonnegative(),
  accuracy: z.number().min(0).max(100),
  activeMilliseconds: z.number().int().nonnegative().max(86_400_000),
});
export const stampSchema = z.strictObject({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(4000),
  earnedAt: z.iso.datetime(),
  description: z.string().min(1).max(4000).optional(),
  mark: z.enum(["landmark", "capital", "border", "climate", "time"]).optional(),
});
export const envelopeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  owner: ownerSchema,
  packId: z.string().min(1).max(80),
  contentVersion: z.number().int().positive(),
  scoringVersion: z.literal(1),
  revision: z.number().int().positive(),
  runId: z.uuid(),
  checkpoint: checkpointSchema,
  phase: z.enum(["answering", "feedback", "complete"]),
  currentHints: z.array(z.number().int().min(0).max(2)).max(3),
  activeMilliseconds: bestSchema.shape.activeMilliseconds,
  completedRunId: z.uuid().optional(),
  completedStops: z.number().int().min(0).max(8),
  totalStops: z.number().int().min(3).max(8),
  best: bestSchema.optional(),
  stamp: stampSchema.optional(),
});
type Envelope = z.infer<typeof envelopeSchema>;
export type ExpeditionBest = z.infer<typeof bestSchema>;
export type ExpeditionStamp = z.infer<typeof stampSchema>;
export type ExpeditionProgress = {
  revision: number;
  runId: string;
  journey: Journey;
  activeMilliseconds: number;
  best?: ExpeditionBest;
  stamp?: ExpeditionStamp;
  /** Completion lineage belongs to this exact content-version envelope. */
  completedRunId?: string;
};
export type ExpeditionProgressSummary = {
  packId: string;
  contentVersion: number;
  completedStops: number;
  totalStops: number;
  completed: boolean;
  bestScore?: number;
  stamp?: ExpeditionStamp;
};
export type ProgressResult =
  | { status: "ready"; record: ExpeditionProgress }
  | { status: "empty" | "incompatible" | "invalid" | "conflict" };

export function expeditionProgressKey(
  owner: string,
  pack: Pick<Expedition, "id" | "contentVersion">,
) {
  ownerSchema.parse(owner);
  return `expedition-progress:${completionKey(owner, pack)}`;
}
const stampKey = (owner: string, stampId: string) =>
  `expedition-stamp:${JSON.stringify([owner, stampId])}`;

function hydrate(
  pack: Expedition,
  owner: string,
  raw: unknown,
): ProgressResult {
  const parsed = envelopeSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid" };
  const value = parsed.data;
  if (
    value.owner !== owner ||
    value.packId !== pack.id ||
    value.contentVersion !== pack.contentVersion ||
    value.scoringVersion !== pack.scoringVersion
  )
    return { status: "incompatible" };
  const restored = restoreJourney(pack, owner, value.checkpoint);
  if (restored.status !== "ready") return restored;
  const attempts = restored.journey.checkpoint.attempts.length;
  if (
    value.totalStops !== pack.stops.length ||
    value.completedStops !== attempts ||
    new Set(value.currentHints).size !== value.currentHints.length ||
    (value.phase === "complete" && attempts !== pack.stops.length) ||
    (value.phase === "feedback" &&
      (attempts === 0 || value.currentHints.length > 0)) ||
    (value.phase === "answering" &&
      (attempts === pack.stops.length ||
        value.currentHints.some(
          (index) => index >= pack.stops[attempts].task.hints.length,
        ))) ||
    (value.phase === "complete" && value.currentHints.length > 0)
  )
    return { status: "invalid" };
  return {
    status: "ready",
    record: {
      revision: value.revision,
      runId: value.runId,
      journey: {
        ...restored.journey,
        phase: value.phase,
        currentHints: value.currentHints,
      },
      activeMilliseconds: value.activeMilliseconds,
      best: value.best,
      stamp: value.stamp,
      completedRunId: value.completedRunId,
    },
  };
}

export async function loadExpeditionProgress(
  owner: string,
  pack: Expedition,
): Promise<ProgressResult> {
  const key = expeditionProgressKey(owner, pack);
  const db = await openProgressDatabase();
  try {
    const row = await db.get("metadata", key);
    if (row)
      return row.kind === "expedition-progress" && row.schemaVersion === 1
        ? hydrate(pack, owner, row.payload)
        : { status: "invalid" };
    const previous = (await db.getAll("metadata")).some((item) => {
      const parsed = envelopeSchema.safeParse(item.payload);
      return (
        item.kind === "expedition-progress" &&
        parsed.success &&
        parsed.data.owner === owner &&
        parsed.data.packId === pack.id
      );
    });
    return { status: previous ? "incompatible" : "empty" };
  } finally {
    db.close();
  }
}

function improves(next: ExpeditionBest, previous?: ExpeditionBest) {
  return (
    !previous ||
    next.score > previous.score ||
    (next.score === previous.score &&
      (next.accuracy > previous.accuracy ||
        (next.accuracy === previous.accuracy &&
          next.activeMilliseconds < previous.activeMilliseconds)))
  );
}

/** CAS and stamp/best updates share one IDB transaction. No network or identity adoption. */
export async function saveExpeditionProgress(
  owner: string,
  pack: Expedition,
  journey: Journey,
  options: {
    expectedRevision: number;
    runId: string;
    activeMilliseconds: number;
  },
): Promise<ProgressResult> {
  const key = expeditionProgressKey(owner, pack);
  if (
    !Number.isInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  )
    return { status: "invalid" };
  const candidate = envelopeSchema.safeParse({
    schemaVersion: 1,
    owner,
    packId: pack.id,
    contentVersion: pack.contentVersion,
    scoringVersion: pack.scoringVersion,
    revision: options.expectedRevision + 1,
    runId: options.runId,
    checkpoint: journey.checkpoint,
    phase: journey.phase,
    currentHints: journey.currentHints,
    activeMilliseconds: options.activeMilliseconds,
    completedStops: journey.checkpoint.attempts.length,
    totalStops: pack.stops.length,
  });
  if (
    !candidate.success ||
    hydrate(pack, owner, candidate.data).status !== "ready"
  )
    return { status: "invalid" };
  const db = await openProgressDatabase();
  const tx = db.transaction("metadata", "readwrite");
  void tx.done.catch(() => {});
  try {
    const store = tx.objectStore("metadata");
    const row = await store.get(key);
    const parsed = row ? envelopeSchema.safeParse(row.payload) : null;
    if (
      row &&
      (!parsed?.success ||
        row.schemaVersion !== 1 ||
        row.kind !== "expedition-progress")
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
    if (previous) {
      if (hydrate(pack, owner, previous).status !== "ready") {
        await tx.done;
        return { status: "invalid" };
      }
      if (previous.runId === next.runId) {
        const prior = restoreJourney(pack, owner, previous.checkpoint);
        if (
          prior.status !== "ready" ||
          next.activeMilliseconds < previous.activeMilliseconds ||
          !prior.journey.checkpoint.attempts.every(
            (attempt, index) =>
              JSON.stringify(attempt) ===
              JSON.stringify(journey.checkpoint.attempts[index]),
          ) ||
          (previous.phase === "complete" && next.phase !== "complete") ||
          (previous.phase === "answering" &&
            next.completedStops > previous.completedStops &&
            previous.currentHints.some(
              (hint) =>
                !journey.checkpoint.attempts[
                  previous.completedStops
                ]?.hintIndices.includes(hint),
            )) ||
          (previous.phase === "answering" &&
            previous.completedStops === next.completedStops &&
            previous.currentHints.some(
              (hint) => !next.currentHints.includes(hint),
            ))
        ) {
          await tx.done;
          return { status: "invalid" };
        }
      } else if (
        previous.phase !== "complete" ||
        next.completedStops !== 0 ||
        next.phase !== "answering"
      ) {
        await tx.done;
        return { status: "invalid" };
      }
      next.best = previous.best;
      next.stamp = previous.stamp;
      next.completedRunId = previous.completedRunId;
    }
    if (next.phase === "complete" && next.completedRunId !== next.runId) {
      const restored = hydrate(pack, owner, next);
      if (restored.status !== "ready")
        throw new Error("Invalid expedition completion");
      const evaluations = restored.record.journey.evaluations;
      const result: ExpeditionBest = {
        score: evaluations.reduce((sum, value) => sum + value.earnedPoints, 0),
        accuracy:
          (evaluations.filter((value) => value.correct).length /
            pack.stops.length) *
          100,
        activeMilliseconds: next.activeMilliseconds,
      };
      if (improves(result, next.best)) next.best = result;
      next.completedRunId = next.runId;
      const lineageKey = stampKey(owner, pack.stamp.id);
      const existing = await store.get(lineageKey);
      if (existing) {
        const stamp = stampSchema.safeParse(existing.payload);
        if (
          !stamp.success ||
          existing.kind !== "expedition-stamp" ||
          existing.schemaVersion !== 1
        )
          throw new Error("Unsupported stamp retained");
        next.stamp = stamp.data;
      } else {
        next.stamp = { ...pack.stamp, earnedAt: new Date().toISOString() };
        await store.add({
          id: lineageKey,
          schemaVersion: 1,
          kind: "expedition-stamp",
          payload: next.stamp,
        });
      }
    }
    await store.put({
      id: key,
      schemaVersion: 1,
      kind: "expedition-progress",
      payload: next,
    });
    await tx.done;
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("globeplay:expedition-saved"));
    return hydrate(pack, owner, next);
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    throw error;
  } finally {
    db.close();
  }
}

export async function listExpeditionProgress(
  owner: string,
): Promise<ExpeditionProgressSummary[]> {
  ownerSchema.parse(owner);
  const db = await openProgressDatabase();
  try {
    const rows = await db.getAll("metadata");
    return rows.flatMap((row) => {
      const parsed = envelopeSchema.safeParse(row.payload);
      if (
        row.kind !== "expedition-progress" ||
        row.schemaVersion !== 1 ||
        !parsed.success ||
        parsed.data.owner !== owner ||
        row.id !==
          expeditionProgressKey(owner, {
            id: parsed.data.packId,
            contentVersion: parsed.data.contentVersion,
          })
      )
        return [];
      const value = parsed.data;
      return [
        {
          packId: value.packId,
          contentVersion: value.contentVersion,
          completedStops: value.completedStops,
          totalStops: value.totalStops,
          completed: value.phase === "complete",
          bestScore: value.best?.score,
          stamp: value.stamp,
        },
      ];
    });
  } finally {
    db.close();
  }
}
