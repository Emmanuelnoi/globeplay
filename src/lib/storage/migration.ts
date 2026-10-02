import { checksum, compareStoredKeys, encodeStoredValue } from "./checksum";
import type {
  ArchivedRecord,
  MigrationJournal,
  ProgressConnection,
} from "./database";
import { migrationJournalSchema } from "./database";
import type { LegacySnapshot } from "./legacy-adapter";
import {
  mergeLegacyDiscoveries,
  normalizeLegacyRecord,
} from "./legacy-normalization";
import {
  discoverySchema,
  type EntityRecords,
  type EntityStore,
} from "./schemas";

export type MigrationCheckpoint = "journaled" | "committed" | "verified";
export interface MigrationOptions {
  /** Progress reporting; thrown errors model a cancelled/interrupted migration. */
  onCheckpoint?: (
    checkpoint: MigrationCheckpoint,
    migrationId: string,
  ) => void | Promise<void>;
}
const journalPrefix = "angular-v1:";

async function verifyMigration(
  db: ProgressConnection,
  journal: MigrationJournal,
  verifyDestinations: boolean,
): Promise<void> {
  const archived = await db.getAllFromIndex(
    "archive",
    "by-migration",
    journal.id,
  );
  if (archived.length !== journal.sourceCount)
    throw new Error("Migration archive count mismatch; originals retained");
  const source = archived
    .map((record) => ({ key: record.sourceKey, value: record.raw }))
    .sort((a, b) => compareStoredKeys(a.key, b.key));
  if ((await checksum(source)) !== journal.checksum)
    throw new Error("Migration archive checksum mismatch; originals retained");
  const imported = new Map<string, ArchivedRecord>();
  for (const [disposition, expected] of [
    ["accepted", journal.acceptedCount],
    ["invalid", journal.rejectedCount],
    ["conflict", journal.conflictCount],
  ] as const) {
    if (
      archived.filter((record) => record.disposition === disposition).length !==
      expected
    ) {
      throw new Error(
        "Migration disposition count mismatch; originals retained",
      );
    }
  }
  for (const record of archived) {
    if (
      (await checksum({ key: record.sourceKey, value: record.raw })) !==
      record.checksum
    ) {
      throw new Error("Migration record checksum mismatch; originals retained");
    }
    if (record.disposition === "accepted" && record.destinationId)
      imported.set(record.destinationId, record);
  }
  if (imported.size !== journal.destinationCount)
    throw new Error("Migration destination count mismatch");
  if (verifyDestinations) {
    for (const [id, record] of imported) {
      const stored = await db.get(record.destinationStore, id);
      if (
        stored === undefined ||
        (await checksum(stored)) !== record.destinationChecksum
      ) {
        throw new Error(
          "Migration destination checksum mismatch; originals retained",
        );
      }
    }
  }
}

/** Transactions are atomic per source store in the destination DB, not across databases. */
export async function migrateLegacyProgress(
  db: ProgressConnection,
  snapshots: LegacySnapshot[],
  options: MigrationOptions = {},
): Promise<MigrationJournal[]> {
  const result: MigrationJournal[] = [];
  for (const snapshot of snapshots) {
    const migrationId = `${journalPrefix}${snapshot.id}`;
    const records = [...snapshot.records].sort((a, b) =>
      compareStoredKeys(a.key, b.key),
    );
    const sourceChecksum = await checksum(records);
    const rawJournal = await db.get("migrations", migrationId);
    const existing =
      rawJournal === undefined
        ? undefined
        : migrationJournalSchema.parse(rawJournal);
    if (
      existing &&
      (existing.schemaVersion !== 1 || existing.checksum !== sourceChecksum)
    ) {
      throw new Error(
        "Legacy source changed or migration schema is unsupported; automatic overwrite refused",
      );
    }
    if (existing?.status === "complete") {
      // Local records can evolve after migration. Only the retained source copy is immutable.
      await verifyMigration(db, existing, false);
      result.push(existing);
      continue;
    }
    if (existing?.status === "committed") {
      await verifyMigration(db, existing, true);
      const complete: MigrationJournal = { ...existing, status: "complete" };
      await db.put("migrations", complete);
      await options.onCheckpoint?.("verified", migrationId);
      result.push(complete);
      continue;
    }
    const candidates = new Map<string, EntityRecords[EntityStore]>();
    const archive: ArchivedRecord[] = [];
    for (const { key, value } of records) {
      const retained: ArchivedRecord = {
        id: `${migrationId}:${encodeStoredValue(key)}`,
        migrationId,
        sourceKey: key,
        raw: value,
        checksum: await checksum({ key, value }),
        disposition: "invalid",
        destinationStore: snapshot.destination,
      };
      try {
        const normalized = normalizeLegacyRecord(
          snapshot.destination,
          key,
          value,
        );
        const previous = candidates.get(normalized.id);
        candidates.set(
          normalized.id,
          previous && snapshot.destination === "discoveries"
            ? mergeLegacyDiscoveries(
                discoverySchema.parse(previous),
                discoverySchema.parse(normalized),
              )
            : normalized,
        );
        retained.disposition = "accepted";
        retained.destinationId = normalized.id;
      } catch {
        // Invalid, unsupported, or unresolved data is copied exactly, never discarded.
      }
      archive.push(retained);
    }
    const digests = new Map(
      await Promise.all(
        [...candidates].map(
          async ([id, value]) => [id, await checksum(value)] as const,
        ),
      ),
    );
    const pending: MigrationJournal = {
      id: migrationId,
      schemaVersion: 1,
      status: "pending",
      checksum: sourceChecksum,
      sourceCount: records.length,
      acceptedCount: 0,
      rejectedCount: archive.filter(
        (record) => record.disposition === "invalid",
      ).length,
      conflictCount: 0,
      destinationCount: 0,
    };
    // Insert journal before writes, without regressing a concurrent migrator's status.
    const prepare = db.transaction("migrations", "readwrite");
    void prepare.done.catch(() => {});
    const current = await prepare.store.get(migrationId);
    if (!current) await prepare.store.add(pending);
    await prepare.done;
    await options.onCheckpoint?.("journaled", migrationId);
    const tx = db.transaction(
      [snapshot.destination, "archive", "migrations"],
      "readwrite",
    );
    void tx.done.catch(() => {});
    let committed: MigrationJournal;
    try {
      const storedJournal = await tx.objectStore("migrations").get(migrationId);
      const journal =
        storedJournal === undefined
          ? undefined
          : migrationJournalSchema.parse(storedJournal);
      if (
        !journal ||
        journal.checksum !== sourceChecksum ||
        journal.schemaVersion !== 1
      ) {
        throw new Error("Migration journal changed; retry required");
      }
      if (journal.status !== "pending") {
        committed = journal;
      } else {
        const target = tx.objectStore(snapshot.destination);
        const conflicts = new Set<string>();
        for (const [id, value] of candidates) {
          const present = await target.get(id);
          if (present === undefined) await target.add(value);
          else if (encodeStoredValue(present) !== encodeStoredValue(value))
            conflicts.add(id);
        }
        for (const record of archive) {
          if (record.destinationId) {
            record.disposition = conflicts.has(record.destinationId)
              ? "conflict"
              : "accepted";
            record.destinationChecksum = digests.get(record.destinationId);
          }
          await tx.objectStore("archive").add(record);
        }
        committed = {
          ...pending,
          status: "committed",
          acceptedCount: archive.filter(
            (record) => record.disposition === "accepted",
          ).length,
          conflictCount: archive.filter(
            (record) => record.disposition === "conflict",
          ).length,
          destinationCount: candidates.size - conflicts.size,
        };
        await tx.objectStore("migrations").put(committed);
      }
      await tx.done;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* Already aborted or completed. */
      }
      throw error;
    }
    await options.onCheckpoint?.("committed", migrationId);
    await verifyMigration(db, committed, true);
    const complete: MigrationJournal = { ...committed, status: "complete" };
    await db.put("migrations", complete);
    await options.onCheckpoint?.("verified", migrationId);
    result.push(complete);
  }
  return result;
}
