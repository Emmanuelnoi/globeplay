import { openDB } from "idb";
import type { EntityStore } from "./schemas";

export const LEGACY_DATABASES = [
  { name: "quiz-stats-db", stores: { sessions: "sessions", meta: "stats" } },
  { name: "country-discoveries-db", stores: { discoveries: "discoveries" } },
  { name: "achievements-db", stores: { achievements: "achievements" } },
] as const;
export interface LegacySnapshot {
  id: string;
  destination: EntityStore;
  records: Array<{ key: IDBValidKey; value: unknown }>;
}

/** Open without a version: never upgrade, downgrade, clear, or create a source DB. */
export async function readLegacySnapshots(): Promise<LegacySnapshot[]> {
  const snapshots: LegacySnapshot[] = [];
  for (const source of LEGACY_DATABASES) {
    let missing = false;
    const opening = openDB(source.name, undefined, {
      upgrade(_db, oldVersion, _newVersion, transaction) {
        if (oldVersion === 0) missing = true;
        void transaction.done.catch(() => {});
        transaction.abort();
      },
      blocking() {
        void opening.then((db) => db.close());
      },
    });
    const db = await opening.catch((error: unknown) => {
      if (
        missing &&
        error instanceof DOMException &&
        error.name === "AbortError"
      )
        return undefined;
      throw error;
    });
    if (!db) continue;
    try {
      if (db.version !== 1)
        throw new Error(
          `Unsupported legacy version: ${source.name}; data retained`,
        );
      const stores = Object.keys(source.stores);
      for (const store of stores) {
        if (!db.objectStoreNames.contains(store))
          throw new Error(`Missing legacy store: ${source.name}/${store}`);
      }
      const tx = db.transaction(stores, "readonly");
      void tx.done.catch(() => {});
      // All stores in a source database are captured in the same readonly transaction.
      const captured = await Promise.all(
        Object.entries(source.stores).map(async ([store, destination]) => {
          const objectStore = tx.objectStore(store);
          const [keys, values] = await Promise.all([
            objectStore.getAllKeys(),
            objectStore.getAll(),
          ]);
          return {
            id: `${source.name}/${store}`,
            destination,
            records: keys.map((key, index) => ({
              key,
              value: values[index] as unknown,
            })),
          };
        }),
      );
      await tx.done;
      snapshots.push(...captured);
    } finally {
      db.close();
    }
  }
  return snapshots;
}
