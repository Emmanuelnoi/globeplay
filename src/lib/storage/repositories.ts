import { z } from "zod";
import { encodeStoredValue } from "./checksum";
import type { ProgressConnection } from "./database";
import {
  entitySchemas,
  settingsSchema,
  type EntityRecords,
  type EntityStore,
  type Settings,
} from "./schemas";

export interface Repository<T> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<T[]>;
  /** Insert-only. Replaying identical data is safe; overwriting progress is not. */
  insert(value: T): Promise<boolean>;
}
export type ProgressRepositories = {
  [K in EntityStore]: Repository<EntityRecords[K]>;
};
const repositorySchemas: {
  [K in EntityStore]: z.ZodType<EntityRecords[K]>;
} = entitySchemas;

function createRepository<K extends EntityStore>(
  db: ProgressConnection,
  store: K,
): Repository<EntityRecords[K]> {
  const schema = repositorySchemas[store];
  return {
    async get(id) {
      const value = await db.get(store, id);
      return value === undefined ? undefined : schema.parse(value);
    },
    async list() {
      return (await db.getAll(store)).map((value) => schema.parse(value));
    },
    async insert(value) {
      const parsed = schema.parse(value);
      const tx = db.transaction(store, "readwrite");
      // Observe abort rejections even when validation/conflict handling throws first.
      void tx.done.catch(() => {});
      try {
        const existing = await tx.store.get(parsed.id);
        if (existing !== undefined) {
          schema.parse(existing);
          if (encodeStoredValue(existing) !== encodeStoredValue(parsed)) {
            throw new Error(
              `Existing ${store} record differs; overwrite refused`,
            );
          }
          await tx.done;
          return false;
        }
        await tx.store.add(parsed);
        await tx.done;
        return true;
      } catch (error) {
        try {
          tx.abort();
        } catch {
          /* The transaction may already have aborted. */
        }
        throw error;
      }
    },
  };
}

export function createProgressRepositories(
  db: ProgressConnection,
): ProgressRepositories {
  return {
    sessions: createRepository(db, "sessions"),
    stats: createRepository(db, "stats"),
    discoveries: createRepository(db, "discoveries"),
    achievements: createRepository(db, "achievements"),
    outbox: createRepository(db, "outbox"),
  };
}

export interface SettingsRepository {
  read(): Settings;
  write(settings: Settings): void;
}
export const SETTINGS_KEY = "globeplay-settings-v1";
export const LEGACY_COLLAPSE_KEY = "globeplay-workbench-collapse-v1";

/** Explicit dependency injection keeps browser storage out of server imports. */
export function createSettingsRepository(
  storage: Pick<Storage, "getItem" | "setItem">,
): SettingsRepository {
  return {
    read() {
      const current = storage.getItem(SETTINGS_KEY);
      if (current !== null) return settingsSchema.parse(JSON.parse(current));
      const legacy = storage.getItem(LEGACY_COLLAPSE_KEY);
      return settingsSchema.parse({
        schemaVersion: 1,
        workbenchCollapsed: legacy === null ? {} : JSON.parse(legacy),
      });
    },
    write(settings) {
      // Do not allow an older build to replace a newer/malformed settings envelope.
      const existing = storage.getItem(SETTINGS_KEY);
      if (existing !== null) settingsSchema.parse(JSON.parse(existing));
      storage.setItem(
        SETTINGS_KEY,
        JSON.stringify(settingsSchema.parse(settings)),
      );
      // Retain the old key for rollback. No broad localStorage.clear().
    },
  };
}
