import { z } from "zod";
import type { ProgressConnection } from "@/lib/storage/database";

const permissionSchema = z
  .object({
    ownerId: z.uuid(),
    enabled: z.boolean(),
    version: z.literal(1),
    grantedAt: z.iso.datetime(),
  })
  .strict();
export async function readProgressPermission(
  db: ProgressConnection,
  ownerId: string,
) {
  const row = await db.get("metadata", `cloud-permission:${ownerId}`);
  if (!row) return false;
  if (row.schemaVersion !== 1 || row.kind !== "cloud-permission")
    throw new Error("Unsupported upload permission");
  const value = permissionSchema.parse(row.payload);
  if (value.ownerId !== ownerId) throw new Error("Permission owner mismatch");
  return value.enabled;
}
export async function writeProgressPermission(
  db: ProgressConnection,
  ownerId: string,
  enabled: boolean,
) {
  z.uuid().parse(ownerId);
  const tx = db.transaction("metadata", "readwrite");
  void tx.done.catch(() => {});
  try {
    const id = `cloud-permission:${ownerId}`;
    const old = await tx.store.get(id);
    if (
      old &&
      (old.schemaVersion !== 1 ||
        old.kind !== "cloud-permission" ||
        permissionSchema.parse(old.payload).ownerId !== ownerId)
    )
      throw new Error("Unsupported upload permission; retained");
    await tx.store.put({
      id,
      schemaVersion: 1,
      kind: "cloud-permission",
      payload: permissionSchema.parse({
        ownerId,
        enabled,
        version: 1,
        grantedAt: new Date().toISOString(),
      }),
    });
    await tx.done;
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    throw error;
  }
}
