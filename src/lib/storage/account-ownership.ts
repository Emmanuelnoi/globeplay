import { z } from "zod";

/** A local transfer guard, not proof of server ownership or upload consent. */
export const guestBindingSchema = z
  .object({
    ownerId: z.uuid(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export const guestOwnershipMarkerSchema = z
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
export type GuestOwnershipMarker = z.infer<typeof guestOwnershipMarkerSchema>;

export function isAccountMetadata(row: unknown): boolean {
  if (!row || typeof row !== "object") return false;
  return (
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
      row.id.startsWith("cloud-guest-quiz:")) ||
    ("kind" in row && row.kind === "cloud-guest-binding")
  );
}
