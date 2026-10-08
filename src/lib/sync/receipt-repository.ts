import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { encodeStoredValue } from "@/lib/storage/checksum";
import {
  achievementSchema,
  discoverySchema,
  outboxSchema,
  sessionSchema,
  timestampSchema,
  type OutboxOperation,
} from "@/lib/storage/schemas";
import type { CloudDatabase, Json } from "./database-contract";

const recordSchemas = {
  session: sessionSchema,
  discovery: discoverySchema,
  achievement: achievementSchema,
};
const eventSchema = z.object({
  owner_id: z.uuid(),
  idempotency_key: z.string().min(1).max(512),
  entity: z.enum(["session", "discovery", "achievement"]),
  entity_id: z.string().min(1).max(512),
  schema_version: z.literal(1),
  payload: z.unknown(),
  created_at: timestampSchema,
});
export type CloudEvent = z.infer<typeof eventSchema>;
function parseEvent(raw: unknown, ownerId: string) {
  const event = eventSchema.parse(raw);
  if (event.owner_id !== ownerId)
    throw new Error("Account scope mismatch; cloud data ignored");
  const payload = recordSchemas[event.entity].parse(event.payload);
  if (payload.id !== event.entity_id)
    throw new Error("Cloud progress identity mismatch");
  return { ...event, payload };
}

/** Unwired receipt-ledger prototype; NOT the shared progress source or transport. */
export function createProgressReceiptRepository(
  client: SupabaseClient<CloudDatabase>,
  ownerId: string,
) {
  z.uuid().parse(ownerId);
  async function verifyOwner() {
    try {
      const { data, error } = await client.auth.getUser();
      if (!error && data.user?.id === ownerId) return;
    } catch {
      // Never return raw provider details or session credentials to callers.
    }
    throw new Error("Account changed or unavailable; local progress retained");
  }
  return {
    async append(raw: OutboxOperation) {
      const operation = outboxSchema.parse(raw);
      const payload = recordSchemas[operation.entity].parse(operation.payload);
      if (payload.id !== operation.entityId)
        throw new Error("Queued progress identity mismatch");
      z.string().max(512).parse(operation.idempotencyKey);
      z.string().max(512).parse(operation.entityId);
      // Roundtrip ensures persisted data is JSON, without silently dropping undefined.
      const json = JSON.parse(JSON.stringify(payload)) as Json;
      if (encodeStoredValue(operation.payload) !== encodeStoredValue(json))
        throw new Error("Non-JSON progress payload; operation retained");
      if (new TextEncoder().encode(JSON.stringify(json)).byteLength > 500_000)
        throw new Error("Progress payload too large; operation retained");
      await verifyOwner();
      const { error } = await client
        .from("globeplay_next_progress_events")
        .upsert(
          {
            owner_id: ownerId,
            idempotency_key: operation.idempotencyKey,
            entity: operation.entity,
            entity_id: operation.entityId,
            schema_version: 1,
            payload: json,
          },
          { onConflict: "owner_id,idempotency_key", ignoreDuplicates: true },
        );
      if (error)
        throw new Error("Cloud progress unavailable; operation retained");
      const receipt = await client
        .from("globeplay_next_progress_events")
        .select("*")
        .eq("owner_id", ownerId)
        .eq("idempotency_key", operation.idempotencyKey)
        .single();
      if (receipt.error)
        throw new Error("Cloud receipt unavailable; operation retained");
      const saved = parseEvent(receipt.data, ownerId);
      if (
        saved.idempotency_key !== operation.idempotencyKey ||
        saved.entity !== operation.entity ||
        saved.entity_id !== operation.entityId ||
        encodeStoredValue(saved.payload) !== encodeStoredValue(payload)
      )
        throw new Error("Conflicting cloud receipt; operation retained");
      await verifyOwner();
      return { idempotencyKey: operation.idempotencyKey, ownerId };
    },
    /** Bounded keyset pagination avoids silently truncating progress at API limits. */
    async listPage(after?: string): Promise<CloudEvent[]> {
      if (after !== undefined) z.string().min(1).max(512).parse(after);
      await verifyOwner();
      let query = client
        .from("globeplay_next_progress_events")
        .select("*")
        .eq("owner_id", ownerId)
        .order("idempotency_key", { ascending: true })
        .limit(100);
      if (after) query = query.gt("idempotency_key", after);
      const result = await query;
      if (result.error)
        throw new Error("Cloud progress unavailable; local data retained");
      const events = (result.data ?? []).map((row) => parseEvent(row, ownerId));
      await verifyOwner();
      return events;
    },
  };
}
