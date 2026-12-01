import { z } from "zod";

/** A local transfer guard, not proof of server ownership or upload consent. */
export const guestBindingSchema = z
  .object({
    ownerId: z.uuid(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
const completedOwnershipMarkerSchema = z
  .object({
    id: z
      .string()
      .refine(
        (id) =>
          id.startsWith("cloud-guest-quiz:") &&
          z.uuid().safeParse(id.slice("cloud-guest-quiz:".length)).success,
      ),
    schemaVersion: z.literal(1),
    kind: z.literal("cloud-guest-binding"),
    payload: guestBindingSchema,
  })
  .strict();
export const quizOriginPayloadSchema = z
  .object({
    ownerId: z.uuid(),
    contentVersion: z.string().min(1).max(100),
    scoringVersion: z.string().min(1).max(100),
  })
  .strict();
const originOwnershipMarkerSchema = z
  .object({
    id: z
      .string()
      .refine(
        (id) =>
          id.startsWith("cloud-quiz-origin:") &&
          z.uuid().safeParse(id.slice("cloud-quiz-origin:".length)).success,
      ),
    schemaVersion: z.literal(1),
    kind: z.literal("cloud-quiz-origin"),
    payload: quizOriginPayloadSchema,
  })
  .strict();
export const guestOwnershipMarkerSchema = z.union([
  completedOwnershipMarkerSchema,
  originOwnershipMarkerSchema,
]);
export type GuestOwnershipMarker = z.infer<typeof guestOwnershipMarkerSchema>;

export function isAccountMetadata(row: unknown): boolean {
  if (!row || typeof row !== "object") return false;
  return (
    ("id" in row &&
      typeof row.id === "string" &&
      row.id.startsWith("custom-journey:account:")) ||
    ("kind" in row &&
      row.kind === "custom-journey" &&
      "payload" in row &&
      row.payload !== null &&
      typeof row.payload === "object" &&
      "owner" in row.payload &&
      typeof row.payload.owner === "string" &&
      row.payload.owner.startsWith("account:")) ||
    ("id" in row &&
      typeof row.id === "string" &&
      row.id.startsWith("cloud-")) ||
    ("kind" in row &&
      typeof row.kind === "string" &&
      row.kind.startsWith("cloud-"))
  );
}
export function isGuestOwnershipMarker(row: unknown): boolean {
  if (!row || typeof row !== "object") return false;
  return (
    ("id" in row &&
      typeof row.id === "string" &&
      (row.id.startsWith("cloud-guest-quiz:") ||
        row.id.startsWith("cloud-quiz-origin:"))) ||
    ("kind" in row &&
      (row.kind === "cloud-guest-binding" || row.kind === "cloud-quiz-origin"))
  );
}
