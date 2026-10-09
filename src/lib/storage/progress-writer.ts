import { getCountryById } from "@/lib/countries/country-catalog";
import { encodeStoredValue } from "./checksum";
import type { ProgressConnection } from "./database";
import type { DiscoveryIntent } from "./discovery-intent";
import { readProgressPermission } from "@/lib/sync/progress-permission";
import { z } from "zod";
import {
  discoverySchema,
  outboxSchema,
  type Discovery,
  type OutboxOperation,
} from "./schemas";

export interface ProgressSnapshot {
  discoveries: Discovery[];
  queued: number;
}
export interface ProgressWriter {
  snapshot(): Promise<ProgressSnapshot>;
  recordDiscovery(
    intent: DiscoveryIntent,
  ): Promise<{ record: Discovery; queued: number }>;
}
export interface OutboxRepository {
  list(): Promise<OutboxOperation[]>;
  acknowledge(operation: OutboxOperation, receipt: string): Promise<void>;
  fail(operation: OutboxOperation, nextAttemptAt: string | null): Promise<void>;
}

export function createProgressWriter(db: ProgressConnection): ProgressWriter {
  return {
    async snapshot() {
      const tx = db.transaction(["discoveries", "outbox"], "readonly");
      void tx.done.catch(() => {});
      const [records, queued] = await Promise.all([
        tx.objectStore("discoveries").getAll(),
        tx.objectStore("outbox").count(),
      ]);
      await tx.done;
      return {
        discoveries: records.map((value) => discoverySchema.parse(value)),
        queued,
      };
    },
    async recordDiscovery(intent) {
      const country = getCountryById(intent.countryId);
      if (!country) throw new Error("Unknown country discovery");
      const candidate = discoverySchema.parse({
        schemaVersion: 1,
        id: country.id,
        data: {
          countryId: country.id,
          countryName: country.name,
          discoveryMethod: intent.source,
          firstDiscoveredAt: intent.firstDiscoveredAt,
          lastInteractedAt: intent.firstDiscoveredAt,
          interactionCount: 1,
        },
      });
      const operationId = crypto.randomUUID();
      const operation = outboxSchema.parse({
        schemaVersion: 1,
        id: operationId,
        entity: "discovery",
        entityId: country.id,
        operation: "upsert",
        localVersion: 1,
        createdAt: candidate.data.firstDiscoveredAt,
        attempts: 0,
        lastError: null,
        nextAttemptAt: null,
        idempotencyKey: `anonymous:${operationId}`,
        payload: candidate,
      });
      let permission = false;
      if (
        intent.accountOwnerId &&
        z.uuid().safeParse(intent.accountOwnerId).success
      ) {
        try {
          permission = await readProgressPermission(db, intent.accountOwnerId);
        } catch {
          /* Corrupt/future cloud settings never block device exploration. */
        }
      }
      const tx = db.transaction(
        ["discoveries", "outbox", "metadata"],
        "readwrite",
      );
      void tx.done.catch(() => {});
      try {
        const existing = await tx.objectStore("discoveries").get(country.id);
        const record =
          existing === undefined ? candidate : discoverySchema.parse(existing);
        if (existing === undefined) {
          await tx.objectStore("discoveries").add(record);
          await tx.objectStore("outbox").add(operation);
          if (permission && intent.accountOwnerId) {
            // One actual first-discovery interaction, not a historical aggregate.
            const event = {
              eventId: operationId,
              countryId: country.id,
              source: intent.source,
              occurredAt: candidate.data.firstDiscoveredAt,
            };
            const key = `discovery:${operationId}`;
            await tx.objectStore("metadata").add({
              id: `cloud-operation:${intent.accountOwnerId}:${key}`,
              schemaVersion: 1,
              kind: "cloud-operation",
              payload: {
                schemaVersion: 1,
                ownerId: intent.accountOwnerId,
                key,
                payload: { entity: "discovery", event },
                attempts: 0,
                state: "pending",
                nextAttemptAt: null,
              },
            });
          }
        }
        const queued = await tx.objectStore("outbox").count();
        await tx.done;
        void import("@/lib/achievements/engine")
          .then(({ awardDeviceAchievements }) => awardDeviceAchievements(db))
          .then(() => {
            if (typeof window !== "undefined")
              window.dispatchEvent(new Event("globeplay:achievements-changed"));
          })
          .catch(() => {
            /* Canonical discovery already committed; awards can retry. */
          });
        if (typeof window !== "undefined")
          window.dispatchEvent(new Event("globeplay:discovery-saved"));
        return { record, queued };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          /* Already closed/aborted. */
        }
        throw error;
      }
    },
  };
}

function sameOperation(a: OutboxOperation, b: OutboxOperation) {
  // Attempt metadata can change while another tab waits for a receipt.
  return (
    a.idempotencyKey === b.idempotencyKey &&
    a.localVersion === b.localVersion &&
    a.entity === b.entity &&
    a.entityId === b.entityId &&
    encodeStoredValue(a.payload) === encodeStoredValue(b.payload)
  );
}
export function createOutboxRepository(
  db: ProgressConnection,
): OutboxRepository {
  async function update(
    operation: OutboxOperation,
    receipt: string | null,
    nextAttemptAt: string | null,
  ) {
    if (receipt !== null && receipt !== operation.idempotencyKey)
      throw new Error("Unmatched delivery receipt; operation retained");
    const tx = db.transaction("outbox", "readwrite");
    void tx.done.catch(() => {});
    try {
      const raw = await tx.store.get(operation.id);
      if (raw !== undefined) {
        const current = outboxSchema.parse(raw);
        if (!sameOperation(current, operation))
          throw new Error("Outbox operation changed; operation retained");
        if (receipt !== null) await tx.store.delete(current.id);
        else
          await tx.store.put(
            outboxSchema.parse({
              ...current,
              attempts: Math.min(5, current.attempts + 1),
              nextAttemptAt: current.attempts + 1 >= 5 ? null : nextAttemptAt,
              lastError: "Delivery failed; operation retained for retry",
            }),
          );
      }
      await tx.done;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* Already closed/aborted. */
      }
      throw error;
    }
  }
  return {
    async list() {
      return (await db.getAll("outbox")).map((value) =>
        outboxSchema.parse(value),
      );
    },
    acknowledge: (operation, receipt) => update(operation, receipt, null),
    fail: (operation, nextAttemptAt) => update(operation, null, nextAttemptAt),
  };
}
