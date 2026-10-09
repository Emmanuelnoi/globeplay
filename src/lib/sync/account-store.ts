import { z } from "zod";
import type { ProgressConnection } from "@/lib/storage/database";
import { checksum, encodeStoredValue } from "@/lib/storage/checksum";
import {
  discoveryMethodSchema,
  sessionSchema,
  timestampSchema,
} from "@/lib/storage/schemas";
import {
  completedCloudSessionSchema,
  quizRecordSchema,
} from "./modern-records";
import { getCountryById } from "@/lib/countries/country-catalog";
import { guestOwnershipMarkerSchema } from "@/lib/storage/account-ownership";

export const discoveryEventSchema = z
  .object({
    eventId: z.uuid(),
    countryId: z.string().refine((id) => Boolean(getCountryById(id))),
    source: discoveryMethodSchema,
    occurredAt: timestampSchema,
  })
  .strict();
const payloadSchema = z.discriminatedUnion("entity", [
  z
    .object({
      entity: z.literal("quiz"),
      session: completedCloudSessionSchema,
      contentVersion: z.string().min(1).max(100),
      scoringVersion: z.string().min(1).max(100),
    })
    .strict(),
  z
    .object({ entity: z.literal("discovery"), event: discoveryEventSchema })
    .strict(),
]);
export type CloudPayload = z.infer<typeof payloadSchema>;
export const cloudOperationSchema = z
  .object({
    schemaVersion: z.literal(1),
    ownerId: z.uuid(),
    key: z.string().min(1).max(512),
    payload: payloadSchema,
    attempts: z.number().int().min(0).max(5),
    state: z.enum(["pending", "blocked"]),
    nextAttemptAt: timestampSchema.nullable(),
    failureKind: z.enum(["temporary", "conflict"]).optional(),
  })
  .strict();
export type CloudOperation = z.infer<typeof cloudOperationSchema>;
const discoveryStateSchema = z
  .object({
    countryId: z.string().refine((id) => Boolean(getCountryById(id))),
    countryName: z.string(),
    firstDiscoveredAt: timestampSchema,
    lastInteractedAt: timestampSchema,
    legacyCount: z.number().int().nonnegative(),
    eventCount: z.number().int().nonnegative(),
    interactionCount: z.number().int().nonnegative(),
  })
  .refine(
    (v) =>
      v.interactionCount === v.legacyCount + v.eventCount &&
      Date.parse(v.lastInteractedAt) >= Date.parse(v.firstDiscoveredAt),
  );
export const cloudSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    ownerId: z.uuid(),
    fetchedAt: timestampSchema,
    quizzes: z.array(quizRecordSchema),
    discoveries: z.array(discoveryStateSchema),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      new Set(v.quizzes.map((q) => q.id)).size !== v.quizzes.length ||
      new Set(v.discoveries.map((d) => d.countryId)).size !==
        v.discoveries.length ||
      v.quizzes.some(
        (q) => q.id !== (q.source === "native" ? q.session.id : q.summary.id),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Invalid account snapshot identity",
      });
  });
export type CloudSnapshot = z.infer<typeof cloudSnapshotSchema>;
/** Account cache union: never import into guest/device stores or sum snapshots. */
export function mergeCloudSnapshots(
  previous: CloudSnapshot,
  incoming: CloudSnapshot,
): CloudSnapshot {
  if (previous.ownerId !== incoming.ownerId)
    throw new Error("Cannot merge different accounts");
  const quizzes = new Map(previous.quizzes.map((q) => [q.id, q]));
  for (const next of incoming.quizzes) {
    const old = quizzes.get(next.id);
    if (!old) {
      quizzes.set(next.id, next);
      continue;
    }
    if (encodeStoredValue(old) === encodeStoredValue(next)) continue;
    if (old.source === "native" && next.source === "legacy") continue;
    if (next.source === "native" && old.source === "legacy") {
      quizzes.set(next.id, next);
      continue;
    }
    if (old.source === "legacy" && next.source === "legacy") {
      if (!old.summary.completed) {
        if (
          next.summary.completed ||
          Date.parse(incoming.fetchedAt) >= Date.parse(previous.fetchedAt)
        )
          quizzes.set(next.id, next);
        continue;
      }
      if (!next.summary.completed) continue;
      const { questionCount: oldCount, ...oldFields } = old.summary;
      const { questionCount: newCount, ...newFields } = next.summary;
      if (
        encodeStoredValue(oldFields) === encodeStoredValue(newFields) &&
        (oldCount === null || newCount === null || oldCount === newCount)
      ) {
        if (oldCount === null && newCount !== null) quizzes.set(next.id, next);
        continue;
      }
    }
    throw new Error("Conflicting completed cloud history; cache retained");
  }
  const discoveries = new Map(
    previous.discoveries.map((d) => [d.countryId, d]),
  );
  for (const next of incoming.discoveries) {
    const old = discoveries.get(next.countryId);
    if (!old) {
      discoveries.set(next.countryId, next);
      continue;
    }
    // Keep the counter split from one actual snapshot; maxing baseline/events
    // independently would inflate totals when the bridge reconciles overlap.
    const base =
      next.interactionCount > old.interactionCount ||
      (next.interactionCount === old.interactionCount &&
        next.eventCount >= old.eventCount)
        ? next
        : old;
    discoveries.set(next.countryId, {
      ...base,
      firstDiscoveredAt: new Date(
        Math.min(
          Date.parse(old.firstDiscoveredAt),
          Date.parse(next.firstDiscoveredAt),
        ),
      ).toISOString(),
      lastInteractedAt: new Date(
        Math.max(
          Date.parse(old.lastInteractedAt),
          Date.parse(next.lastInteractedAt),
        ),
      ).toISOString(),
    });
  }
  return cloudSnapshotSchema.parse({
    ...incoming,
    fetchedAt: new Date(
      Math.max(Date.parse(previous.fetchedAt), Date.parse(incoming.fetchedAt)),
    ).toISOString(),
    quizzes: [...quizzes.values()],
    discoveries: [...discoveries.values()],
  });
}
const consentSchema = z
  .object({ ownerId: z.uuid(), enabled: z.boolean() })
  .strict();
function operationId(owner: string, key: string) {
  return `cloud-operation:${owner}:${key}`;
}
function payloadOf(
  row: { schemaVersion: number; kind?: string; payload?: unknown },
  kind: string,
) {
  if (row.schemaVersion !== 1 || row.kind !== kind)
    throw new Error("Unsupported account metadata; data retained");
  return row.payload;
}
function readOperation(raw: unknown, ownerId: string) {
  const value = cloudOperationSchema.parse(raw);
  if (value.ownerId !== ownerId)
    throw new Error("Account queue identity mismatch");
  return value;
}

/** Separate namespace from device/guest progress and the old ownerless outbox.
 * Uses existing metadata store: no destructive IndexedDB upgrade or data adoption.
 */
export function createAccountStore(db: ProgressConnection, ownerId: string) {
  z.uuid().parse(ownerId);
  async function enqueue(
    payload: CloudPayload,
    key: string,
    guestSessionId?: string,
  ) {
    const parsed = payloadSchema.parse(payload);
    if (
      parsed.entity === "discovery" &&
      key !== `discovery:${parsed.event.eventId}`
    )
      throw new Error("Discovery delivery key must match its stable event ID");
    const fingerprint = await checksum(parsed);
    const json = JSON.stringify(parsed);
    if (encodeStoredValue(JSON.parse(json)) !== encodeStoredValue(parsed))
      throw new Error("Non-JSON cloud payload; local progress retained");
    if (new TextEncoder().encode(json).byteLength > 500000)
      throw new Error("Cloud payload too large; local progress retained");
    const operation = cloudOperationSchema.parse({
      schemaVersion: 1,
      ownerId,
      key,
      payload: parsed,
      attempts: 0,
      state: "pending",
      nextAttemptAt: null,
    });
    const id = operationId(ownerId, key);
    const tx = db.transaction(["metadata", "sessions"], "readwrite");
    void tx.done.catch(() => {});
    try {
      if (guestSessionId) {
        if (parsed.entity !== "quiz" || parsed.session.id !== guestSessionId)
          throw new Error("Guest adoption identity mismatch");
        const guest = sessionSchema.parse(
          await tx.objectStore("sessions").get(guestSessionId),
        );
        if (encodeStoredValue(guest) !== encodeStoredValue(parsed.session))
          throw new Error("Guest history changed; adoption refused");
        const claimId = `cloud-guest-quiz:${guestSessionId}`;
        const existing = await tx.objectStore("metadata").get(claimId);
        if (existing) {
          const marker = guestOwnershipMarkerSchema.parse(existing);
          if (marker.kind !== "cloud-guest-binding")
            throw new Error("Guest claim metadata mismatch");
          const binding = marker.payload;
          if (
            binding.ownerId !== ownerId ||
            binding.fingerprint !== fingerprint
          )
            throw new Error(
              "Guest progress already assigned; never transfer between accounts",
            );
        } else
          await tx.objectStore("metadata").add({
            id: claimId,
            schemaVersion: 1,
            kind: "cloud-guest-binding",
            payload: { ownerId, fingerprint },
          });
      }
      const existing = await tx.objectStore("metadata").get(id);
      if (existing) {
        const queued = readOperation(
          payloadOf(existing, "cloud-operation"),
          ownerId,
        );
        if (encodeStoredValue(queued.payload) !== encodeStoredValue(parsed))
          throw new Error("Delivery key reused; queued history retained");
      } else
        await tx.objectStore("metadata").add({
          id,
          schemaVersion: 1,
          kind: "cloud-operation",
          payload: operation,
        });
      await tx.done;
      return operation;
    } catch (error) {
      try {
        tx.abort();
      } catch {}
      throw error;
    }
  }
  return {
    ownerId,
    enqueue,
    async readConsent() {
      const row = await db.get("metadata", `cloud-consent:${ownerId}`);
      if (!row) return false;
      const consent = consentSchema.parse(payloadOf(row, "cloud-consent"));
      if (consent.ownerId !== ownerId)
        throw new Error("Consent owner mismatch");
      return consent.enabled;
    },
    /** Preference only. Does not claim guest history or enable a transport. */
    async setConsent(enabled: boolean) {
      const tx = db.transaction("metadata", "readwrite");
      void tx.done.catch(() => {});
      try {
        const id = `cloud-consent:${ownerId}`;
        const previous = await tx.store.get(id);
        if (previous) {
          const consent = consentSchema.parse(
            payloadOf(previous, "cloud-consent"),
          );
          if (consent.ownerId !== ownerId)
            throw new Error("Consent owner mismatch");
        }
        await tx.store.put({
          id,
          schemaVersion: 1,
          kind: "cloud-consent",
          payload: consentSchema.parse({ ownerId, enabled }),
        });
        await tx.done;
      } catch (error) {
        try {
          tx.abort();
        } catch {}
        throw error;
      }
    },
    async adoptGuestQuiz(
      sessionId: string,
      contentVersion: string,
      scoringVersion: string,
    ) {
      const session = completedCloudSessionSchema.parse(
        await db.get("sessions", sessionId),
      );
      const payload: CloudPayload = {
        entity: "quiz",
        session,
        contentVersion,
        scoringVersion,
      };
      return enqueue(
        payload,
        `quiz:${sessionId}:${await checksum(payload)}`,
        sessionId,
      );
    },
    async list() {
      const prefix = `cloud-operation:${ownerId}:`;
      const rows = await db.getAll(
        "metadata",
        IDBKeyRange.bound(prefix, `${prefix}\uffff`),
      );
      return rows.map((row) => {
        const operation = readOperation(
          payloadOf(row, "cloud-operation"),
          ownerId,
        );
        if (
          row.id !== operationId(ownerId, operation.key) ||
          row.kind !== "cloud-operation"
        )
          throw new Error("Corrupt account queue; data retained");
        return operation;
      });
    },
    async retryTemporaryFailures() {
      const tx = db.transaction("metadata", "readwrite");
      void tx.done.catch(() => {});
      try {
        const prefix = `cloud-operation:${ownerId}:`;
        for (const row of await tx.store.getAll(
          IDBKeyRange.bound(prefix, `${prefix}\uffff`),
        )) {
          const operation = readOperation(
            payloadOf(row, "cloud-operation"),
            ownerId,
          );
          if (
            operation.state !== "blocked" ||
            operation.failureKind !== "temporary"
          )
            continue;
          if (row.id !== operationId(ownerId, operation.key))
            throw new Error("Corrupt account queue; retained");
          await tx.store.put({
            ...row,
            payload: {
              ...operation,
              attempts: 0,
              state: "pending",
              nextAttemptAt: null,
            },
          });
        }
        await tx.done;
      } catch (error) {
        try {
          tx.abort();
        } catch {}
        throw error;
      }
    },
    async update(
      operation: CloudOperation,
      receipt?: { ownerId: string; deliveryKey: string },
    ) {
      const parsed = readOperation(operation, ownerId);
      const tx = db.transaction("metadata", "readwrite");
      void tx.done.catch(() => {});
      try {
        const id = operationId(ownerId, parsed.key);
        const existing = await tx.store.get(id);
        if (!existing) {
          await tx.done;
          return;
        }
        const saved = readOperation(
          payloadOf(existing, "cloud-operation"),
          ownerId,
        );
        if (
          encodeStoredValue(saved.payload) !== encodeStoredValue(parsed.payload)
        )
          throw new Error("Queued payload changed; data retained");
        if (receipt) {
          if (receipt.ownerId !== ownerId || receipt.deliveryKey !== parsed.key)
            throw new Error("Receipt mismatch; operation retained");
          await tx.store.delete(id);
        } else {
          // Stale cross-tab failures cannot regress a newer retry state.
          if (parsed.attempts < saved.attempts || saved.state === "blocked") {
            await tx.done;
            return;
          }
          await tx.store.put({ ...existing, payload: parsed });
        }
        await tx.done;
      } catch (error) {
        try {
          tx.abort();
        } catch {}
        throw error;
      }
    },
    async readSnapshot() {
      const row = await db.get("metadata", `cloud-snapshot:${ownerId}`);
      if (!row) return null;
      const snapshot = cloudSnapshotSchema.parse(
        payloadOf(row, "cloud-snapshot"),
      );
      if (snapshot.ownerId !== ownerId)
        throw new Error("Snapshot owner mismatch");
      return snapshot;
    },
    async saveSnapshot(raw: CloudSnapshot) {
      const value = cloudSnapshotSchema.parse(raw);
      if (value.ownerId !== ownerId) throw new Error("Snapshot owner mismatch");
      const tx = db.transaction("metadata", "readwrite");
      void tx.done.catch(() => {});
      try {
        const id = `cloud-snapshot:${ownerId}`;
        const previous = await tx.store.get(id);
        const merged = previous
          ? mergeCloudSnapshots(
              cloudSnapshotSchema.parse(payloadOf(previous, "cloud-snapshot")),
              value,
            )
          : value;
        await tx.store.put({
          id,
          schemaVersion: 1,
          kind: "cloud-snapshot",
          payload: merged,
        });
        await tx.done;
        return merged;
      } catch (error) {
        try {
          tx.abort();
        } catch {}
        throw error;
      }
    },
  };
}
export type AccountStore = ReturnType<typeof createAccountStore>;
