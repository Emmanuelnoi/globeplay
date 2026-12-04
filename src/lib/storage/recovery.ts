import { openDB } from "idb";
import { encodeStoredValue } from "./checksum";
import { PROGRESS_DATABASE, ENTITY_STORES } from "./database";
import { LEGACY_DATABASES } from "./legacy-adapter";
import { parseReviewMetadata } from "../learning/review";
import { SETTINGS_KEY, LEGACY_COLLAPSE_KEY } from "./repositories";
import {
  isAccountMetadata,
  isGuestOwnershipMarker,
  guestOwnershipMarkerSchema,
} from "./account-ownership";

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
): Promise<{
  name: string;
  version: number | null;
  stores: Record<string, Array<{ key: unknown; value: unknown }>>;
}> {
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
  const { expeditionMetadataScope } =
    await import("../expeditions/progress-backup");
  const { dailyMetadataScope } = await import("../daily/progress-backup");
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
  // Device recovery never exports another account's cloud history/queue/preferences.
  // Preserve minimal claim markers so restoring guest history cannot erase its owner.
  let excludedAccountEntries = 0;
  let ownershipMarkers = 0;
  const own = databases.find((db) => db.name === PROGRESS_DATABASE);
  if (own?.stores.metadata) {
    own.stores.metadata = own.stores.metadata.filter((entry) => {
      const review = parseReviewMetadata(entry.value);
      if (review && entry.key !== review.id)
        throw new Error("Review backup identity mismatch");
      if (
        expeditionMetadataScope(entry.value) === "account" ||
        dailyMetadataScope(entry.value) === "account"
      ) {
        excludedAccountEntries++;
        return false;
      }
      if (
        isGuestOwnershipMarker(entry.value) ||
        (typeof entry.key === "string" &&
          /^cloud-(guest-quiz|quiz-origin):/.test(entry.key))
      ) {
        const marker = guestOwnershipMarkerSchema.parse(entry.value);
        if (entry.key !== marker.id)
          throw new Error("Invalid ownership marker; backup refused");
        ownershipMarkers++;
        return true;
      }
      if (
        isAccountMetadata(entry.value) ||
        (typeof entry.key === "string" && entry.key.startsWith("cloud-"))
      ) {
        excludedAccountEntries++;
        return false;
      }
      return true;
    });
  }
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
    accountRecovery: {
      policy: "device-only-v1",
      ownershipMarkers,
      excludedAccountEntries,
    },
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
