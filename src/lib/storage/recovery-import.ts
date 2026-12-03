import { z } from "zod";
import {
  parseReviewMetadata,
  assertReviewHistory,
  type ReviewMetadata,
} from "../learning/review";
import { dailyMetadataScope } from "../daily/progress-backup";
import type { DailyMetadata } from "../daily/progress-repository";
import {
  expeditionMetadataScope,
  type ExpeditionMetadata,
} from "../expeditions/progress-backup";
import { encodeStoredValue } from "./checksum";
import { captureDatabase } from "./recovery";
import {
  ENTITY_STORES,
  PROGRESS_DATABASE,
  openProgressDatabase,
} from "./database";
import {
  entitySchemas,
  type EntityStore,
  type EntityRecords,
  type OutboxOperation,
} from "./schemas";
import { LEGACY_DATABASES } from "./legacy-adapter";
import {
  isAccountMetadata,
  isGuestOwnershipMarker,
  guestOwnershipMarkerSchema,
  type GuestOwnershipMarker,
} from "./account-ownership";
import {
  normalizeLegacyRecord,
  mergeLegacyDiscoveries,
} from "./legacy-normalization";

export const MAX_BACKUP_BYTES = 12 * 1024 * 1024;
type Rows = Record<EntityStore, EntityRecords[EntityStore][]>;
export interface RestoreCount {
  added: number;
  duplicates: number;
  conflicts: number;
}
export interface RestorePreview {
  fingerprint: string;
  counts: Record<EntityStore, RestoreCount>;
  retained: number;
  ownership: RestoreCount;
  excludedAccountEntries: number;
  expeditions: RestoreCount;
  daily: RestoreCount;
  reviews: RestoreCount;
}
const emptyRows = (): Rows => ({
  sessions: [],
  stats: [],
  discoveries: [],
  achievements: [],
  outbox: [],
});

/** Bounded, data-only decoder. No constructors, eval, or prototype-bearing keys. */
export function decodeRecoveryValue(encoded: unknown): unknown {
  let nodes = 0;
  function decode(value: unknown, depth: number): unknown {
    if (
      ++nodes > 300_000 ||
      depth > 60 ||
      !Array.isArray(value) ||
      typeof value[0] !== "string"
    )
      throw new Error("Invalid backup encoding");
    const [tag, data] = value;
    if (tag === "null" || tag === "undefined") {
      if (value.length !== 1) throw new Error("Invalid backup encoding");
      return tag === "null" ? null : undefined;
    }
    if (value.length !== 2) throw new Error("Invalid backup encoding");
    if (tag === "string" && typeof data === "string") return data;
    if (tag === "boolean" && (data === "true" || data === "false"))
      return data === "true";
    if (
      tag === "number" &&
      typeof data === "string" &&
      /^(?:-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|NaN|Infinity|-Infinity)$/i.test(
        data,
      )
    )
      return Number(data);
    if (tag === "bigint" && typeof data === "string" && /^-?\d+$/.test(data))
      return BigInt(data);
    if (
      tag === "date" &&
      typeof data === "number" &&
      Number.isFinite(new Date(data).getTime())
    )
      return new Date(data);
    if (
      tag === "bytes" &&
      Array.isArray(data) &&
      data.length <= MAX_BACKUP_BYTES &&
      data.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)
    )
      return new Uint8Array(data).buffer;
    if (tag === "array" && Array.isArray(data))
      return data.map((entry) => decode(entry, depth + 1));
    if (tag === "object" && Array.isArray(data)) {
      const result: Record<string, unknown> = {};
      for (const pair of data) {
        if (
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          typeof pair[0] !== "string" ||
          ["__proto__", "constructor", "prototype"].includes(pair[0]) ||
          Object.hasOwn(result, pair[0])
        )
          throw new Error("Unsafe backup key");
        Object.defineProperty(result, pair[0], {
          value: decode(pair[1], depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return result;
    }
    throw new Error("Unsupported backup encoding");
  }
  return decode(encoded, 0);
}
const rowSchema = z.object({ key: z.unknown(), value: z.unknown() });
const capturedSchema = z.object({
  databases: z
    .array(
      z.object({
        name: z.string(),
        version: z.number().int().positive().nullable(),
        stores: z.record(z.string(), z.array(rowSchema).max(10_000)),
      }),
    )
    .max(4),
  settings: z.record(z.string(), z.string().nullable()),
});
function ownershipFromMetadata(
  entries: Array<{ key: unknown; value: unknown }>,
) {
  const ownership: GuestOwnershipMarker[] = [];
  const ids = new Set<string>();
  const owners = new Map<string, string>();
  let excludedAccountEntries = 0;
  const expeditions: ExpeditionMetadata[] = [];
  const daily: DailyMetadata[] = [];
  const reviews: ReviewMetadata[] = [];
  for (const entry of entries) {
    const review = parseReviewMetadata(entry.value);
    if (review) {
      if (
        entry.key !== review.id ||
        reviews.some((row) => row.id === review.id)
      )
        throw new Error("Duplicate or mismatched review metadata");
      reviews.push(review);
      continue;
    }
    const dailyScope = dailyMetadataScope(entry.value);
    if (dailyScope) {
      const row = entry.value as DailyMetadata;
      if (entry.key !== row.id || daily.some((value) => value.id === row.id))
        throw new Error("Duplicate or mismatched daily metadata");
      if (dailyScope === "account") excludedAccountEntries++;
      else daily.push(row);
      continue;
    }
    const scope = expeditionMetadataScope(entry.value);
    if (scope) {
      const row = entry.value as ExpeditionMetadata;
      if (
        entry.key !== row.id ||
        expeditions.some((value) => value.id === row.id)
      )
        throw new Error("Duplicate or mismatched expedition metadata");
      if (scope === "account") excludedAccountEntries++;
      else expeditions.push(row);
      continue;
    }
    if (
      isGuestOwnershipMarker(entry.value) ||
      (typeof entry.key === "string" &&
        /^cloud-(guest-quiz|quiz-origin):/.test(entry.key))
    ) {
      const marker = guestOwnershipMarkerSchema.parse(entry.value);
      if (entry.key !== marker.id || ids.has(marker.id))
        throw new Error("Duplicate or mismatched ownership marker");
      const sessionId = marker.id.slice(marker.id.indexOf(":") + 1);
      if (
        owners.has(sessionId) &&
        owners.get(sessionId) !== marker.payload.ownerId
      )
        throw new Error("Conflicting quiz ownership markers");
      owners.set(sessionId, marker.payload.ownerId);
      ids.add(marker.id);
      ownership.push(marker);
    } else if (
      isAccountMetadata(entry.value) ||
      (typeof entry.key === "string" && entry.key.startsWith("cloud-"))
    )
      excludedAccountEntries++;
  }
  assertReviewHistory(reviews);
  return { ownership, excludedAccountEntries, expeditions, daily, reviews };
}
function parseBackup(text: string) {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw new Error("Backup exceeds 12 MB limit");
  const envelope = z
    .object({
      format: z.literal("globeplay-local-recovery"),
      formatVersion: z.literal(1),
      encoding: z.literal("type-tagged-v1"),
      data: z.unknown(),
    })
    .parse(JSON.parse(text));
  const capture = capturedSchema.parse(decodeRecoveryValue(envelope.data));
  const names = new Set<string>();
  for (const database of capture.databases) {
    if (
      names.has(database.name) ||
      ![
        PROGRESS_DATABASE,
        ...LEGACY_DATABASES.map((source) => source.name),
      ].includes(database.name)
    )
      throw new Error("Unknown or duplicate backup database");
    names.add(database.name);
    if (database.version !== null && database.version !== 1)
      throw new Error("Newer backup database version is unsupported");
  }
  const rows = emptyRows();
  const own = capture.databases.find(
    (database) => database.name === PROGRESS_DATABASE,
  );
  const account = ownershipFromMetadata(own?.stores.metadata ?? []);
  if (own?.version !== null && own !== undefined) {
    const header = own.stores.metadata?.find(
      (entry) => entry.key === "schema",
    )?.value;
    if (
      !header ||
      typeof header !== "object" ||
      !("schemaVersion" in header) ||
      header.schemaVersion !== 1
    )
      throw new Error("Unsupported backup schema");
    for (const store of ENTITY_STORES) {
      if (!own.stores[store]) throw new Error("Incomplete backup stores");
      const ids = new Set<string>();
      for (const entry of own.stores[store]) {
        const record = entitySchemas[store].parse(entry.value);
        if (entry.key !== record.id || ids.has(record.id))
          throw new Error("Duplicate or mismatched record identity");
        ids.add(record.id);
        rows[store].push(record);
      }
    }
  }
  let retained =
    (own?.stores.archive?.length ?? 0) + (own?.stores.migrations?.length ?? 0);
  // Validate/normalize legacy-only progress without ever writing its source DBs.
  for (const source of LEGACY_DATABASES) {
    const backup = capture.databases.find(
      (database) => database.name === source.name,
    );
    if (!backup) continue;
    for (const [name, destination] of Object.entries(source.stores)) {
      const store = destination as EntityStore;
      for (const entry of backup.stores[name] ?? []) {
        try {
          const record = normalizeLegacyRecord(
            store,
            entry.key as IDBValidKey,
            entry.value,
          );
          const existing = rows[store].find((value) => value.id === record.id);
          if (!existing) rows[store].push(record);
          else if (!own?.version && store === "discoveries") {
            const merged = mergeLegacyDiscoveries(
              entitySchemas.discoveries.parse(existing),
              entitySchemas.discoveries.parse(record),
            );
            rows.discoveries = rows.discoveries.map((value) =>
              value.id === record.id ? merged : value,
            );
          }
        } catch {
          retained++;
        }
      }
    }
  }
  for (const raw of rows.outbox) {
    const operation = raw as OutboxOperation;
    const target =
      operation.entity === "discovery"
        ? "discoveries"
        : operation.entity === "session"
          ? "sessions"
          : "achievements";
    const payload = entitySchemas[target].parse(operation.payload);
    if (
      payload.id !== operation.entityId ||
      !(
        /^anonymous:[0-9a-f-]{36}$/i.test(operation.idempotencyKey) ||
        (operation.entity === "session" &&
          z.uuid().safeParse(payload.id).success &&
          operation.id === `quiz:${payload.id}:completed` &&
          operation.idempotencyKey === `anonymous:quiz:${payload.id}:completed`)
      )
    )
      throw new Error("Unsupported or mismatched queue operation");
  }
  return { rows, retained, ...account };
}
function fingerprint(
  rows: Rows,
  ownership: GuestOwnershipMarker[],
  expeditions: ExpeditionMetadata[],
  daily: DailyMetadata[],
  reviews: ReviewMetadata[],
) {
  return encodeStoredValue({ rows, ownership, expeditions, daily, reviews });
}
function mergeMetadata<
  T extends ExpeditionMetadata | DailyMetadata | ReviewMetadata,
>(current: T[], incoming: T[]) {
  const byId = new Map(current.map((value) => [value.id, value]));
  const counts: RestoreCount = { added: 0, duplicates: 0, conflicts: 0 };
  const additions: T[] = [];
  for (const value of incoming) {
    const previous = byId.get(value.id);
    if (!previous) {
      additions.push(value);
      counts.added++;
    } else if (encodeStoredValue(previous) === encodeStoredValue(value))
      counts.duplicates++;
    else counts.conflicts++;
  }
  return { counts, additions };
}
function mergeReviews(current: ReviewMetadata[], incoming: ReviewMetadata[]) {
  const result = mergeMetadata(current, incoming);
  if (result.counts.conflicts)
    throw new Error("Conflicting review records; restore refused");
  assertReviewHistory([...current, ...result.additions]);
  return result;
}
function mergeOwnership(
  current: GuestOwnershipMarker[],
  source: GuestOwnershipMarker[],
  currentRows: Rows,
  sourceRows: Rows,
) {
  const byId = new Map(current.map((marker) => [marker.id, marker]));
  const owners = new Map(
    current.map((marker) => [
      marker.id.slice(marker.id.indexOf(":") + 1),
      marker.payload.ownerId,
    ]),
  );
  const currentSessions = new Map(
    currentRows.sessions.map((session) => [session.id, session]),
  );
  const sourceSessions = new Map(
    sourceRows.sessions.map((session) => [session.id, session]),
  );
  const counts: RestoreCount = { added: 0, duplicates: 0, conflicts: 0 };
  const additions: GuestOwnershipMarker[] = [];
  for (const marker of source) {
    const sessionId = marker.id.slice(marker.id.indexOf(":") + 1);
    const existingSession = currentSessions.get(sessionId);
    const incomingSession = sourceSessions.get(sessionId);
    if (
      owners.has(sessionId) &&
      owners.get(sessionId) !== marker.payload.ownerId
    ) {
      counts.conflicts++;
      continue;
    }
    if (
      existingSession &&
      incomingSession &&
      encodeStoredValue(existingSession) !== encodeStoredValue(incomingSession)
    ) {
      counts.conflicts++;
      continue;
    }
    const old = byId.get(marker.id);
    if (!old) {
      counts.added++;
      additions.push(marker);
      owners.set(sessionId, marker.payload.ownerId);
    } else if (encodeStoredValue(old) === encodeStoredValue(marker))
      counts.duplicates++;
    else counts.conflicts++;
  }
  return { counts, additions };
}
function merge(current: Rows, source: Rows) {
  const counts = Object.fromEntries(
    ENTITY_STORES.map((store) => [
      store,
      { added: 0, duplicates: 0, conflicts: 0 },
    ]),
  ) as RestorePreview["counts"];
  const additions = emptyRows();
  const desired = Object.fromEntries(
    ENTITY_STORES.map((store) => [
      store,
      new Map(current[store].map((record) => [record.id, record])),
    ]),
  ) as Record<EntityStore, Map<string, EntityRecords[EntityStore]>>;
  for (const store of ENTITY_STORES) {
    for (const record of source[store]) {
      const existing = desired[store].get(record.id);
      if (existing) {
        counts[store][
          encodeStoredValue(existing) === encodeStoredValue(record)
            ? "duplicates"
            : "conflicts"
        ]++;
        continue;
      }
      if (store === "outbox") {
        const operation = record as OutboxOperation;
        const target =
          operation.entity === "discovery"
            ? "discoveries"
            : operation.entity === "session"
              ? "sessions"
              : "achievements";
        const entity = desired[target].get(operation.entityId);
        if (
          !entity ||
          encodeStoredValue(entity) !== encodeStoredValue(operation.payload)
        ) {
          counts[store].conflicts++;
          continue;
        }
        const duplicate = [...desired.outbox.values()].some((value) => {
          const queued = value as OutboxOperation;
          return (
            queued.idempotencyKey === operation.idempotencyKey ||
            (queued.entity === operation.entity &&
              queued.entityId === operation.entityId &&
              queued.localVersion === operation.localVersion &&
              encodeStoredValue(queued.payload) ===
                encodeStoredValue(operation.payload))
          );
        });
        if (duplicate) {
          counts[store].duplicates++;
          continue;
        }
      }
      desired[store].set(record.id, record);
      additions[store].push(record);
      counts[store].added++;
    }
  }
  return { counts, additions };
}
/** Preview is read-only, including when no destination database exists yet. */
export async function previewLocalRestore(
  text: string,
): Promise<RestorePreview> {
  const source = parseBackup(text);
  const capture = await captureDatabase(PROGRESS_DATABASE, [
    ...ENTITY_STORES,
    "metadata",
  ]);
  if (capture.version !== null && capture.version !== 1)
    throw new Error("Current database version is unsupported");
  const current = emptyRows();
  const account = ownershipFromMetadata(capture.stores.metadata ?? []);
  if (capture.version !== null) {
    const header = capture.stores.metadata?.find(
      (entry) => entry.key === "schema",
    )?.value;
    if (
      !header ||
      typeof header !== "object" ||
      !("schemaVersion" in header) ||
      header.schemaVersion !== 1
    )
      throw new Error("Current storage schema is unsupported");
    for (const store of ENTITY_STORES)
      current[store] = (capture.stores[store] ?? []).map((entry) =>
        entitySchemas[store].parse(entry.value),
      );
  }
  return {
    fingerprint: fingerprint(
      current,
      account.ownership,
      account.expeditions,
      account.daily,
      account.reviews,
    ),
    counts: merge(current, source.rows).counts,
    retained: source.retained,
    ownership: mergeOwnership(
      account.ownership,
      source.ownership,
      current,
      source.rows,
    ).counts,
    excludedAccountEntries: source.excludedAccountEntries,
    expeditions: mergeMetadata(account.expeditions, source.expeditions).counts,
    daily: mergeMetadata(account.daily, source.daily).counts,
    reviews: mergeReviews(account.reviews, source.reviews).counts,
  };
}
/** One transaction for all supported progress and eligible queue additions. */
export async function restoreLocalProgress(
  text: string,
  expectedFingerprint: string,
) {
  const source = parseBackup(text);
  const db = await openProgressDatabase();
  const tx = db.transaction([...ENTITY_STORES, "metadata"], "readwrite");
  void tx.done.catch(() => {});
  try {
    const header = await tx.objectStore("metadata").get("schema");
    if (header?.schemaVersion !== 1)
      throw new Error("Current schema changed; restore refused");
    const current = emptyRows();
    const account = ownershipFromMetadata(
      (await tx.objectStore("metadata").getAll()).map((value) => ({
        key: value.id,
        value,
      })),
    );
    for (const store of ENTITY_STORES)
      current[store] = (await tx.objectStore(store).getAll()).map((value) =>
        entitySchemas[store].parse(value),
      );
    if (
      fingerprint(
        current,
        account.ownership,
        account.expeditions,
        account.daily,
        account.reviews,
      ) !== expectedFingerprint
    )
      throw new Error(
        "Progress changed since preview. Preview the backup again.",
      );
    const result = merge(current, source.rows);
    const ownership = mergeOwnership(
      account.ownership,
      source.ownership,
      current,
      source.rows,
    );
    if (ownership.counts.conflicts)
      throw new Error("Conflicting account ownership; restore refused");
    for (const store of ENTITY_STORES)
      for (const record of result.additions[store])
        await tx.objectStore(store).add(record);
    for (const marker of ownership.additions)
      await tx.objectStore("metadata").add(marker);
    const expeditions = mergeMetadata(account.expeditions, source.expeditions);
    for (const record of expeditions.additions)
      await tx.objectStore("metadata").add(record);
    const daily = mergeMetadata(account.daily, source.daily);
    for (const record of daily.additions)
      await tx.objectStore("metadata").add(record);
    for (const record of mergeReviews(account.reviews, source.reviews)
      .additions)
      await tx.objectStore("metadata").add(record);
    await tx.done;
    return result.counts;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* Already aborted. */
    }
    throw error;
  } finally {
    db.close();
  }
}
