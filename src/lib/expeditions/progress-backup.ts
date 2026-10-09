import { z } from "zod";
import { envelopeSchema, stampSchema } from "./progress-repository";

const progress = envelopeSchema.superRefine((value, context) => {
  if (
    value.owner !== value.checkpoint.owner ||
    value.packId !== value.checkpoint.packId ||
    value.contentVersion !== value.checkpoint.contentVersion ||
    value.scoringVersion !== value.checkpoint.scoringVersion ||
    value.completedStops !== value.checkpoint.attempts.length ||
    value.completedStops > value.totalStops ||
    new Set(value.currentHints).size !== value.currentHints.length ||
    (value.phase === "complete" && value.completedStops !== value.totalStops) ||
    (value.phase === "answering" &&
      value.completedStops === value.totalStops) ||
    (value.phase !== "answering" && value.currentHints.length) ||
    (value.phase === "feedback" && value.completedStops === 0)
  )
    context.addIssue({
      code: "custom",
      message: "Inconsistent expedition checkpoint",
    });
});
const rowSchema = z.strictObject({
  id: z.string(),
  schemaVersion: z.literal(1),
  kind: z.enum(["expedition-progress", "expedition-stamp"]),
  payload: z.unknown(),
});
export type ExpeditionMetadata = z.infer<typeof rowSchema>;

/** Backup boundary rejects unknown versions instead of silently dropping journey state. */
export function expeditionMetadataScope(
  raw: unknown,
): "device" | "account" | null {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("id" in raw) ||
    typeof raw.id !== "string" ||
    !/^expedition-(progress|stamp):/.test(raw.id)
  )
    return null;
  const kind = raw.id.startsWith("expedition-progress:")
    ? "expedition-progress"
    : "expedition-stamp";
  const prefix = `${kind}:`;
  // Stamp identities have two fields; progress identities have three.
  const identity =
    kind === "expedition-stamp"
      ? z
          .tuple([z.string(), z.string()])
          .parse(JSON.parse(raw.id.slice(prefix.length)))
      : z
          .tuple([z.string(), z.string(), z.number().int().positive()])
          .parse(JSON.parse(raw.id.slice(prefix.length)));
  if (!identity || !/^(device|account:[a-f0-9-]{36})$/.test(identity[0]))
    throw new Error("Invalid expedition owner");
  // Account-private metadata is excluded even when a newer app wrote its format.
  // Unknown device formats fail closed, retaining both database and backup.
  if (identity[0] !== "device") return "account";
  const row = rowSchema.parse(raw);
  if (row.kind !== kind)
    throw new Error("Mismatched expedition metadata identity");
  if (row.kind === "expedition-progress") {
    const value = progress.parse(row.payload);
    if (
      identity[0] !== value.owner ||
      identity[1] !== value.packId ||
      identity[2] !== value.contentVersion
    )
      throw new Error("Mismatched expedition checkpoint identity");
  } else {
    const value = stampSchema.parse(row.payload);
    if (identity[1] !== value.id) throw new Error("Mismatched stamp identity");
  }
  return identity[0] === "device" ? "device" : "account";
}
