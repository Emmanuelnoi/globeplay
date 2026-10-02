import { openProgressDatabase, type MigrationJournal } from "./database";
import { readLegacySnapshots } from "./legacy-adapter";
import { migrateLegacyProgress, type MigrationOptions } from "./migration";
import {
  createProgressRepositories,
  type ProgressRepositories,
} from "./repositories";

export interface LocalProgress {
  repositories: ProgressRepositories;
  migrations: MigrationJournal[];
  close(): void;
}

/** Explicit browser-only initialization; importing this module never opens storage. */
export async function initializeLocalProgress(
  options: MigrationOptions = {},
): Promise<LocalProgress> {
  if (!globalThis.indexedDB) throw new Error("IndexedDB is unavailable");
  // Validate every legacy database before creating/writing the destination.
  const snapshots = await readLegacySnapshots();
  const db = await openProgressDatabase();
  try {
    const migrations = await migrateLegacyProgress(db, snapshots, options);
    return {
      repositories: createProgressRepositories(db),
      migrations,
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
