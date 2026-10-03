import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { z } from "zod";
import type { EntityRecords, EntityStore } from "./schemas";

export const PROGRESS_DATABASE = "globeplay-local-progress";
export const DATABASE_VERSION = 1;
export const ENTITY_STORES = [
  "sessions",
  "stats",
  "discoveries",
  "achievements",
  "outbox",
] as const;
export interface MigrationJournal {
  id: string;
  schemaVersion: 1;
  status: "pending" | "committed" | "complete";
  checksum: string;
  sourceCount: number;
  acceptedCount: number;
  rejectedCount: number;
  conflictCount: number;
  destinationCount: number;
}
const nonnegativeCount = z.number().int().nonnegative();
export const migrationJournalSchema = z
  .object({
    id: z.string().min(1),
    schemaVersion: z.literal(1),
    status: z.enum(["pending", "committed", "complete"]),
    checksum: z.string().regex(/^[a-f0-9]{64}$/),
    sourceCount: nonnegativeCount,
    acceptedCount: nonnegativeCount,
    rejectedCount: nonnegativeCount,
    conflictCount: nonnegativeCount,
    destinationCount: nonnegativeCount,
  })
  .refine(
    (value) =>
      value.status === "pending" ||
      (value.acceptedCount + value.rejectedCount + value.conflictCount ===
        value.sourceCount &&
        value.destinationCount <= value.acceptedCount),
    "Inconsistent migration counts",
  );
export interface ArchivedRecord {
  id: string;
  migrationId: string;
  sourceKey: IDBValidKey;
  raw: unknown;
  checksum: string;
  disposition: "accepted" | "invalid" | "conflict";
  destinationStore: EntityStore;
  destinationId?: string;
  destinationChecksum?: string;
}
type EntityTables = {
  [K in EntityStore]: { key: string; value: EntityRecords[K] };
};
export interface ProgressDatabase extends DBSchema, EntityTables {
  metadata: {
    key: string;
    value: {
      id: string;
      schemaVersion: number;
      payload?: unknown;
      kind?: string;
    };
  };
  migrations: { key: string; value: MigrationJournal };
  archive: {
    key: string;
    value: ArchivedRecord;
    indexes: { "by-migration": string };
  };
}
export type ProgressConnection = IDBPDatabase<ProgressDatabase>;

/** Reject blocked opens promptly; a late successful connection is always closed. */
export async function openProgressDatabase(): Promise<ProgressConnection> {
  if (!globalThis.indexedDB) throw new Error("IndexedDB is unavailable");
  let abandoned = false;
  let rejectBlocked: (reason: Error) => void = () => {};
  const blocked = new Promise<never>((_, reject) => {
    rejectBlocked = reject;
  });
  const opening = openDB<ProgressDatabase>(
    PROGRESS_DATABASE,
    DATABASE_VERSION,
    {
      upgrade(db, _oldVersion, _newVersion, transaction) {
        void transaction.done.catch(() => {});
        for (const store of ENTITY_STORES)
          db.createObjectStore(store, { keyPath: "id" });
        db.createObjectStore("migrations", { keyPath: "id" });
        db.createObjectStore("archive", { keyPath: "id" }).createIndex(
          "by-migration",
          "migrationId",
        );
        db.createObjectStore("metadata", { keyPath: "id" });
        void transaction
          .objectStore("metadata")
          .put({ id: "schema", schemaVersion: 1 })
          .catch(() => {});
      },
      blocked() {
        abandoned = true;
        rejectBlocked(
          new Error(
            "Storage upgrade blocked by another tab; close it and retry",
          ),
        );
      },
      blocking() {
        void opening.then((db) => db.close());
      },
    },
  );
  void opening.then(
    (db) => {
      if (abandoned) db.close();
    },
    () => {},
  );
  const db = await Promise.race([opening, blocked]);
  try {
    const header = await db.get("metadata", "schema");
    if (header?.schemaVersion !== 1)
      throw new Error("Unsupported progress schema; data retained");
    for (const store of [...ENTITY_STORES, "archive", "migrations"] as const) {
      if (!db.objectStoreNames.contains(store))
        throw new Error("Incomplete progress schema; data retained");
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
