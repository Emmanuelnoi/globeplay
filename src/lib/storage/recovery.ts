import { openDB } from "idb";
import { encodeStoredValue } from "./checksum";
import { PROGRESS_DATABASE, ENTITY_STORES } from "./database";
import { LEGACY_DATABASES } from "./legacy-adapter";
import { SETTINGS_KEY, LEGACY_COLLAPSE_KEY } from "./repositories";

export const CHECKPOINT_KEY = "globeplay-progress-checkpoint-v1";
export interface StorageHealth {
  pressure: boolean;
  persistent: boolean | null;
  usage: number | null;
  quota: number | null;
  missingProgress: boolean;
}
export async function inspectStorage(
  storage: Pick<StorageManager, "estimate" | "persisted"> | undefined,
): Promise<Omit<StorageHealth, "missingProgress">> {
  const [estimate, persistent] = await Promise.all([
    storage?.estimate?.().catch(() => undefined),
    storage?.persisted?.().catch(() => undefined),
  ]);
  const usage = Number.isFinite(estimate?.usage) ? estimate!.usage! : null;
  const quota =
    Number.isFinite(estimate?.quota) && estimate!.quota! > 0
      ? estimate!.quota!
      : null;
  return {
    usage,
    quota,
    persistent: persistent ?? null,
    pressure: usage !== null && quota !== null && usage / quota >= 0.8,
  };
}
/** A hint, not an eviction detector: localStorage may itself be cleared. */
export function checkpointDiscoveryCount(
  storage: Pick<Storage, "getItem" | "setItem">,
  count: number,
): boolean {
  try {
    const raw = storage.getItem(CHECKPOINT_KEY);
    const checkpoint = raw === null ? null : JSON.parse(raw);
    const missing =
      checkpoint?.schemaVersion === 1 &&
      Number.isInteger(checkpoint.discoveries) &&
      checkpoint.discoveries > 0 &&
      count === 0;
    if (count > 0)
      storage.setItem(
        CHECKPOINT_KEY,
        JSON.stringify({ schemaVersion: 1, discoveries: count }),
      );
    return missing;
  } catch {
    return false;
  }
}
export async function captureDatabase(
  name: string,
  allowed: readonly string[],
) {
  let missing = false;
  const db = await openDB(name, undefined, {
    upgrade(_db, oldVersion, _newVersion, tx) {
      if (oldVersion === 0) missing = true;
      void tx.done.catch(() => {});
      tx.abort();
    },
    blocking() {
      db?.close();
    },
  }).catch((error: unknown) => {
    if (missing && error instanceof DOMException && error.name === "AbortError")
      return undefined;
    throw error;
  });
  if (!db) return { name, version: null, stores: {} };
  try {
    const names = allowed.filter((store) =>
      db.objectStoreNames.contains(store),
    );
    const stores: Record<string, Array<{ key: unknown; value: unknown }>> = {};
    if (names.length) {
      const tx = db.transaction(names, "readonly");
      void tx.done.catch(() => {});
      await Promise.all(
        names.map(async (name) => {
          const store = tx.objectStore(name);
          const [keys, values] = await Promise.all([
            store.getAllKeys(),
            store.getAll(),
          ]);
          stores[name] = keys.map((key, index) => ({
            key,
            value: values[index],
          }));
        }),
      );
      await tx.done;
    }
    return { name, version: db.version, stores };
  } finally {
    db.close();
  }
}
/** Read-only recovery capture, including unsupported records retained by migration. */
export async function exportLocalProgress(storage: Pick<Storage, "getItem">) {
  const databases = await Promise.all([
    captureDatabase(PROGRESS_DATABASE, [
      ...ENTITY_STORES,
      "metadata",
      "migrations",
      "archive",
    ]),
    ...LEGACY_DATABASES.map((source) =>
      captureDatabase(source.name, Object.keys(source.stores)),
    ),
  ]);
  const settings = Object.fromEntries(
    [SETTINGS_KEY, LEGACY_COLLAPSE_KEY].map((key) => [
      key,
      storage.getItem(key),
    ]),
  );
  return {
    format: "globeplay-local-recovery",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    encoding: "type-tagged-v1",
    // Counts/version only: diagnostics never expose profile/token/raw record data.
    diagnostics: databases.map((db) => ({
      name: db.name,
      version: db.version,
      counts: Object.fromEntries(
        Object.entries(db.stores).map(([name, values]) => [
          name,
          values.length,
        ]),
      ),
    })),
    data: JSON.parse(encodeStoredValue({ databases, settings })) as unknown,
  };
}
