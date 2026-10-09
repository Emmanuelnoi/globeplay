// @vitest-environment node
import "fake-indexeddb/auto";
import { deleteDB, openDB } from "idb";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { openProgressDatabase, PROGRESS_DATABASE } from "./database";
import { LEGACY_DATABASES } from "./legacy-adapter";
import { createProgressWriter } from "./progress-writer";
import { exportLocalProgress } from "./recovery";
import {
  decodeRecoveryValue,
  previewLocalRestore,
  restoreLocalProgress,
} from "./recovery-import";
import { encodeStoredValue } from "./checksum";
import { entitySchemas } from "./schemas";
import {
  ACHIEVEMENTS,
  awardDeviceAchievements,
} from "@/lib/achievements/engine";
beforeEach(async () => {
  await Promise.all(
    [PROGRESS_DATABASE, ...LEGACY_DATABASES.map((source) => source.name)].map(
      (name) => deleteDB(name),
    ),
  );
});
afterEach(() => vi.restoreAllMocks());
async function savedBackup() {
  const db = await openProgressDatabase();
  await createProgressWriter(db).recordDiscovery({
    countryId: "FRA",
    firstDiscoveredAt: "2020-01-01T00:00:00.000Z",
    source: "search",
  });
  await db.put(
    "sessions",
    entitySchemas.sessions.parse({
      schemaVersion: 1,
      id: "saved-session",
      data: {
        id: "saved-session",
        configuration: {
          mode: "capital-match",
          difficulty: "easy",
          questionCount: 1,
        },
        questions: [],
        results: [],
        startTime: "2020-01-01T00:00:00.000Z",
        finalScore: 0,
        bestStreak: 0,
        completed: false,
      },
    }),
  );
  const modeStats = {
    gamesPlayed: 0,
    totalScore: 0,
    averageScore: 0,
    bestScore: 0,
    bestStreak: 0,
  };
  await db.put(
    "stats",
    entitySchemas.stats.parse({
      schemaVersion: 1,
      id: "user_stats_v1",
      data: {
        version: 1,
        totalGames: 0,
        totalScore: 0,
        averageScore: 0,
        bestScore: 0,
        bestStreak: 0,
        gamesByMode: Object.fromEntries(
          [
            "find-country",
            "capital-match",
            "flag-id",
            "facts-guess",
            "explore-learn",
          ].map((name) => [name, modeStats]),
        ),
        lastUpdated: "2020-01-01T00:00:00.000Z",
      },
    }),
  );
  await db.put(
    "achievements",
    entitySchemas.achievements.parse({
      schemaVersion: 1,
      id: "first-discovery",
      archived: false,
      data: {
        id: "first-discovery",
        name: "First discovery",
        description: "Explore a country",
        category: "discovery",
        tier: "bronze",
        progress: 1,
        progressMax: 1,
        isUnlocked: true,
        unlockedAt: "2020-01-01T00:00:00.000Z",
      },
    }),
  );
  // Include the derived geography awards deterministically before capturing.
  await awardDeviceAchievements(db);
  db.close();
  return JSON.stringify(await exportLocalProgress({ getItem: () => null }));
}
it("previews without creating storage, restores atomically and deduplicates replay", async () => {
  const text = await savedBackup();
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  expect(await indexedDB.databases()).toEqual([]);
  expect(preview.counts.discoveries.added).toBe(1);
  expect(preview.counts.outbox.added).toBe(1);
  await restoreLocalProgress(text, preview.fingerprint);
  const replay = await previewLocalRestore(text);
  expect(replay.counts.discoveries.duplicates).toBe(1);
  await restoreLocalProgress(text, replay.fingerprint);
  const db = await openProgressDatabase();
  expect(await db.count("discoveries")).toBe(1);
  expect(await db.count("outbox")).toBe(1);
  expect(await db.count("sessions")).toBe(1);
  expect(await db.count("stats")).toBe(1);
  expect(await db.count("achievements")).toBe(1 + ACHIEVEMENTS.length);
  expect(
    (await db.get("achievements", "first-discovery"))?.data.unlockedAt,
  ).toBe("2020-01-01T00:00:00.000Z");
  expect((await db.get("discoveries", "FRA"))?.data.firstDiscoveredAt).toBe(
    "2020-01-01T00:00:00.000Z",
  );
  db.close();
});
it("keeps conflicting current progress and never restores its stale queued payload", async () => {
  const text = await savedBackup();
  await deleteDB(PROGRESS_DATABASE);
  const db = await openProgressDatabase();
  await createProgressWriter(db).recordDiscovery({
    countryId: "FRA",
    firstDiscoveredAt: "2024-01-01T00:00:00.000Z",
    source: "globe",
  });
  db.close();
  const preview = await previewLocalRestore(text);
  expect(preview.counts.discoveries.conflicts).toBe(1);
  expect(preview.counts.outbox.conflicts).toBe(1);
  await restoreLocalProgress(text, preview.fingerprint);
  const current = await openProgressDatabase();
  expect(
    (await current.get("discoveries", "FRA"))?.data.firstDiscoveredAt,
  ).toContain("2024");
  expect(await current.count("outbox")).toBe(1);
  current.close();
});
it("does not queue a second operation for identical progress with a different operation UUID", async () => {
  const text = await savedBackup();
  await deleteDB(PROGRESS_DATABASE);
  const db = await openProgressDatabase();
  await createProgressWriter(db).recordDiscovery({
    countryId: "FRA",
    firstDiscoveredAt: "2020-01-01T00:00:00.000Z",
    source: "search",
  });
  db.close();
  const preview = await previewLocalRestore(text);
  expect(preview.counts.outbox.duplicates).toBe(1);
  await restoreLocalProgress(text, preview.fingerprint);
  const check = await openProgressDatabase();
  expect(await check.count("outbox")).toBe(1);
  check.close();
});
it("refuses a stale preview after another tab commits", async () => {
  const text = await savedBackup();
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  const db = await openProgressDatabase();
  await createProgressWriter(db).recordDiscovery({
    countryId: "JPN",
    firstDiscoveredAt: "2024-01-01T00:00:00.000Z",
    source: "search",
  });
  db.close();
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "changed since preview",
  );
  const check = await openProgressDatabase();
  expect(await check.get("discoveries", "FRA")).toBeUndefined();
  expect(await check.count("discoveries")).toBe(1);
  check.close();
});
it("rolls back every inserted record if a queued operation hits quota", async () => {
  const text = await savedBackup();
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  const original = IDBObjectStore.prototype.add;
  vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ) {
    if (this.name === "outbox")
      throw new DOMException("Quota", "QuotaExceededError");
    return original.call(this, value, key);
  });
  await expect(
    restoreLocalProgress(text, preview.fingerprint),
  ).rejects.toThrow();
  const check = await openProgressDatabase();
  expect(await check.count("discoveries")).toBe(0);
  expect(await check.count("outbox")).toBe(0);
  expect(await check.count("sessions")).toBe(0);
  expect(await check.count("stats")).toBe(0);
  expect(await check.count("achievements")).toBe(0);
  check.close();
});
it("rejects unsafe encoding and unknown versions before any destination writes", async () => {
  expect(() =>
    decodeRecoveryValue(["object", [["__proto__", ["string", "polluted"]]]]),
  ).toThrow();
  expect(() => decodeRecoveryValue(["function", "run"])).toThrow();
  const backup = JSON.parse(await savedBackup());
  await deleteDB(PROGRESS_DATABASE);
  backup.formatVersion = 99;
  await expect(previewLocalRestore(JSON.stringify(backup))).rejects.toThrow();
  expect(await indexedDB.databases()).toEqual([]);
});
it("refuses newer current schema and account-scoped queue entries", async () => {
  const text = await savedBackup();
  const db = await openProgressDatabase();
  await db.put("metadata", { id: "schema", schemaVersion: 99 });
  db.close();
  await expect(previewLocalRestore(text)).rejects.toThrow("schema");
  await deleteDB(PROGRESS_DATABASE);
  const envelope = JSON.parse(text);
  const decoded = decodeRecoveryValue(envelope.data) as {
    databases: Array<{
      name: string;
      stores: Record<string, Array<{ value: { idempotencyKey: string } }>>;
    }>;
  };
  decoded.databases.find(
    (item) => item.name === PROGRESS_DATABASE,
  )!.stores.outbox[0].value.idempotencyKey = "user:private-account";
  envelope.data = JSON.parse(encodeStoredValue(decoded));
  await expect(previewLocalRestore(JSON.stringify(envelope))).rejects.toThrow(
    "queue",
  );
});
it("supports legacy-only discovery backups without writing original legacy databases", async () => {
  const legacy = await openDB("country-discoveries-db", 1, {
    upgrade(db) {
      db.createObjectStore("discoveries", { keyPath: "countryCode" });
    },
  });
  await legacy.put("discoveries", {
    countryCode: "FRA",
    countryName: "France",
    discoveryMethod: "search",
    firstDiscoveredAt: new Date("2020-01-01"),
    lastInteractedAt: new Date("2020-01-01"),
    interactionCount: 3,
  });
  legacy.close();
  const text = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  const preview = await previewLocalRestore(text);
  expect(preview.counts.discoveries.added).toBe(1);
  await restoreLocalProgress(text, preview.fingerprint);
  const unchanged = await openDB("country-discoveries-db");
  expect(await unchanged.count("discoveries")).toBe(1);
  unchanged.close();
});
