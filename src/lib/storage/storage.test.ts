// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { openDB } from "idb";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { checksum, encodeStoredValue } from "./checksum";
import {
  openProgressDatabase,
  PROGRESS_DATABASE,
  type ProgressConnection,
} from "./database";
import { LEGACY_DATABASES, readLegacySnapshots } from "./legacy-adapter";
import { initializeLocalProgress } from "./local-progress";
import { migrateLegacyProgress } from "./migration";
import { normalizeLegacyRecord } from "./legacy-normalization";
import {
  createProgressRepositories,
  createSettingsRepository,
  SETTINGS_KEY,
  LEGACY_COLLAPSE_KEY,
} from "./repositories";
import { sessionSchema, outboxSchema, type Discovery } from "./schemas";

// Synthetic records shaped like the Angular stores; no real user data.
const first = new Date("2025-10-01T12:00:00.000Z");
const last = new Date("2025-10-02T12:00:00.000Z");
const session = {
  id: "fixture-session-1",
  configuration: {
    mode: "capital-match",
    difficulty: "easy",
    questionCount: 1,
    seed: "fixture",
  },
  questions: [
    {
      id: "q1",
      type: "capital-match",
      prompt: "Capital of France?",
      correctAnswer: "Paris",
      choices: ["Paris", "Rome"],
      metadata: { countryId: "FRA", custom: "preserved" },
    },
  ],
  results: [
    {
      questionId: "q1",
      selectedAnswer: "Paris",
      correctAnswer: "Paris",
      isCorrect: true,
      timeSpent: 2.5,
      pointsEarned: 125,
      streakAtTime: 1,
    },
  ],
  startTime: first,
  endTime: last,
  finalScore: 125,
  bestStreak: 1,
  completed: true,
  customLegacyField: "preserved",
};
const modeStats = {
  gamesPlayed: 0,
  totalScore: 0,
  averageScore: 0,
  bestScore: 0,
  bestStreak: 0,
};
const stats = {
  id: "user_stats_v1",
  data: {
    version: 1,
    totalGames: 1,
    totalScore: 125,
    averageScore: 125,
    bestScore: 125,
    bestStreak: 1,
    gamesByMode: {
      "find-country": modeStats,
      "capital-match": {
        ...modeStats,
        gamesPlayed: 1,
        totalScore: 125,
        averageScore: 125,
        bestScore: 125,
        bestStreak: 1,
      },
      "flag-id": modeStats,
      "facts-guess": modeStats,
      "explore-learn": modeStats,
    },
    lastUpdated: last,
  },
};
const discovery = {
  countryCode: "FR",
  countryName: "France",
  discoveryMethod: "click",
  firstDiscoveredAt: first,
  lastInteractedAt: last,
  interactionCount: 3,
};
const achievement = {
  id: "bird-watcher",
  name: "Bird Watcher",
  description: "View 5 bird migration paths",
  category: "exploration",
  tier: "bronze",
  progress: 5,
  progressMax: 5,
  isUnlocked: true,
  unlockedAt: last,
};
let connections: ProgressConnection[] = [];
beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  connections = [];
});
afterEach(() => {
  for (const db of connections) db.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function destination() {
  const db = await openProgressDatabase();
  connections.push(db);
  return db;
}
async function seedLegacy() {
  for (const source of LEGACY_DATABASES) {
    const db = await openDB(source.name, 1, {
      upgrade(db) {
        for (const store of Object.keys(source.stores))
          db.createObjectStore(store, {
            keyPath: store === "discoveries" ? "countryCode" : "id",
          });
      },
    });
    if (source.name === "quiz-stats-db") {
      await db.put("sessions", session);
      await db.put("meta", stats);
    }
    if (source.name === "country-discoveries-db")
      await db.put("discoveries", discovery);
    if (source.name === "achievements-db")
      await db.put("achievements", achievement);
    db.close();
  }
}
async function discoverySnapshot() {
  await seedLegacy();
  return (await readLegacySnapshots()).filter(
    (snapshot) => snapshot.destination === "discoveries",
  );
}

describe("preserve-first migration", () => {
  it.each([
    ["US", "USA"],
    ["MX", "MEX"],
    ["CZ", "CZE"],
    ["CD", "COD"],
    ["CG", "COG"],
    ["KR", "KOR"],
    ["KP", "PRK"],
    ["CI", "CIV"],
    ["UNK", "XKX"],
    ["XK", "XKX"],
    ["PR", "PRI"],
  ])(
    "normalizes legacy identity %s to %s through the shared catalog",
    (code, expected) => {
      expect(
        normalizeLegacyRecord("discoveries", code, {
          ...discovery,
          countryCode: code,
        }).id,
      ).toBe(expected);
    },
  );
  it("retains a future migration journal rather than interpreting it as pending", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    await migrateLegacyProgress(db, snapshots);
    const [journal] = await db.getAll("migrations");
    await db.put("migrations", {
      ...journal,
      schemaVersion: 2,
    } as unknown as typeof journal);
    await expect(migrateLegacyProgress(db, snapshots)).rejects.toThrow();
    expect((await db.getAll("migrations"))[0].schemaVersion).toBe(2);
    expect(await db.count("archive")).toBe(1);
  });
  it("migrates all stores, retaining source records, dates, unknown fields, and historical unlock IDs", async () => {
    await seedLegacy();
    const before = await readLegacySnapshots();
    const progress = await initializeLocalProgress();
    try {
      expect(progress.migrations).toHaveLength(4);
      expect(
        progress.migrations.every(
          (item) =>
            item.status === "complete" &&
            item.sourceCount === 1 &&
            item.acceptedCount === 1,
        ),
      ).toBe(true);
      const migrated = await progress.repositories.sessions.get(session.id);
      expect(migrated?.data).toMatchObject({
        finalScore: 125,
        startTime: first.toISOString(),
        customLegacyField: "preserved",
      });
      expect(migrated?.data.questions[0].metadata).toEqual(
        session.questions[0].metadata,
      );
      expect(
        (await progress.repositories.stats.get(stats.id))?.data,
      ).toMatchObject({ totalGames: 1, totalScore: 125 });
      expect(
        (await progress.repositories.discoveries.get("FRA"))?.data,
      ).toMatchObject({
        interactionCount: 3,
        countryId: "FRA",
        firstDiscoveredAt: first.toISOString(),
      });
      expect(
        await progress.repositories.achievements.get("bird-watcher"),
      ).toMatchObject({
        id: "bird-watcher",
        archived: true,
        data: { isUnlocked: true, unlockedAt: last.toISOString() },
      });
      expect(
        await progress.repositories.achievements.get("first-expedition"),
      ).toBeUndefined();
      expect(await readLegacySnapshots()).toEqual(before);
      const db = await destination();
      expect(await db.count("archive")).toBe(4);
      expect(
        (await db.getAll("archive")).find(
          (record) => record.destinationStore === "sessions",
        )?.raw,
      ).toEqual(session);
      expect(await db.count("outbox")).toBe(0);
    } finally {
      progress.close();
    }
  });
  it("replays migrations without duplicate destinations or archives", async () => {
    await seedLegacy();
    const snapshots = await readLegacySnapshots();
    const db = await destination();
    const original = await migrateLegacyProgress(db, snapshots);
    expect(await migrateLegacyProgress(db, snapshots)).toEqual(original);
    expect(await db.count("archive")).toBe(4);
    expect(await db.count("sessions")).toBe(1);
  });
  it.each(["journaled", "committed", "verified"] as const)(
    "resumes after interruption at %s and a closed connection",
    async (checkpoint) => {
      const snapshots = await discoverySnapshot();
      const db = await destination();
      await expect(
        migrateLegacyProgress(db, snapshots, {
          onCheckpoint(stage) {
            if (stage === checkpoint) throw new Error("interrupted");
          },
        }),
      ).rejects.toThrow("interrupted");
      db.close();
      const reopened = await destination();
      expect((await migrateLegacyProgress(reopened, snapshots))[0].status).toBe(
        "complete",
      );
      expect(await reopened.count("discoveries")).toBe(1);
      expect(await reopened.count("archive")).toBe(1);
    },
  );
  it("rolls back destination and archive writes on quota failure, then retries", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    const original = IDBObjectStore.prototype.add;
    const failure = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(function (this: IDBObjectStore, ...args) {
        if (this.name === "archive")
          throw new DOMException("Test quota", "QuotaExceededError");
        return original.apply(this, args);
      });
    await expect(migrateLegacyProgress(db, snapshots)).rejects.toThrow(
      "Test quota",
    );
    expect(await db.count("discoveries")).toBe(0);
    expect(await db.count("archive")).toBe(0);
    expect((await db.getAll("migrations"))[0].status).toBe("pending");
    failure.mockRestore();
    expect((await migrateLegacyProgress(db, snapshots))[0].status).toBe(
      "complete",
    );
  });
  it("deduplicates alpha-2/alpha-3 history with earliest/latest dates and conservative interaction counts", async () => {
    const snapshots = await discoverySnapshot();
    snapshots[0].records.push({
      key: "FRA",
      value: {
        ...discovery,
        countryCode: "FRA",
        firstDiscoveredAt: new Date("2025-09-01T00:00:00Z"),
        interactionCount: 5,
      },
    });
    const db = await destination();
    const [journal] = await migrateLegacyProgress(db, snapshots);
    expect(journal).toMatchObject({
      sourceCount: 2,
      acceptedCount: 2,
      destinationCount: 1,
    });
    expect((await db.get("discoveries", "FRA"))?.data).toMatchObject({
      interactionCount: 5,
      firstDiscoveredAt: "2025-09-01T00:00:00.000Z",
      lastInteractedAt: last.toISOString(),
    });
    expect(await db.count("archive")).toBe(2);
  });
  it("archives malformed and unresolved records without losing their original values", async () => {
    const snapshots = await discoverySnapshot();
    const unknown = {
      ...discovery,
      countryCode: "ZZ",
      privateNote: "retained locally",
    };
    snapshots[0].records.push(
      { key: "ZZ", value: unknown },
      {
        key: "DE",
        value: { ...discovery, countryCode: "DE", interactionCount: -1 },
      },
    );
    const db = await destination();
    expect((await migrateLegacyProgress(db, snapshots))[0]).toMatchObject({
      sourceCount: 3,
      acceptedCount: 1,
      rejectedCount: 2,
    });
    expect(
      (await db.getAll("archive")).find((item) => item.sourceKey === "ZZ")?.raw,
    ).toEqual(unknown);
    expect(await db.count("discoveries")).toBe(1);
  });
  it("never overwrites newer destination progress with legacy records", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    const existing = normalizeLegacyRecord(
      "discoveries",
      "FR",
      discovery,
    ) as Discovery;
    existing.data.interactionCount = 20;
    await db.put("discoveries", existing);
    expect((await migrateLegacyProgress(db, snapshots))[0]).toMatchObject({
      conflictCount: 1,
      acceptedCount: 0,
      destinationCount: 0,
    });
    expect(await db.get("discoveries", "FRA")).toEqual(existing);
    expect((await db.getAll("archive"))[0]).toMatchObject({
      disposition: "conflict",
      raw: discovery,
    });
  });
  it("refuses changed legacy data after cutover instead of silently replacing progress", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    await migrateLegacyProgress(db, snapshots);
    snapshots[0].records[0].value = { ...discovery, interactionCount: 99 };
    await expect(migrateLegacyProgress(db, snapshots)).rejects.toThrow(
      "source changed",
    );
    expect((await db.get("discoveries", "FRA"))?.data.interactionCount).toBe(3);
  });
  it("detects source-archive corruption before reporting a completed migration", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    await migrateLegacyProgress(db, snapshots);
    const [record] = await db.getAll("archive");
    record.raw = { changed: true };
    await db.put("archive", record);
    await expect(migrateLegacyProgress(db, snapshots)).rejects.toThrow(
      "checksum mismatch",
    );
  });
  it("detects destination corruption when resuming a committed migration", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    await expect(
      migrateLegacyProgress(db, snapshots, {
        onCheckpoint(stage) {
          if (stage === "committed") throw new Error("interrupted");
        },
      }),
    ).rejects.toThrow("interrupted");
    await db.delete("discoveries", "FRA");
    await expect(migrateLegacyProgress(db, snapshots)).rejects.toThrow(
      "destination checksum mismatch",
    );
    expect((await db.getAll("migrations"))[0].status).toBe("committed");
  });
  it("allows local progress to evolve after a verified migration", async () => {
    const snapshots = await discoverySnapshot();
    const db = await destination();
    await migrateLegacyProgress(db, snapshots);
    const record = (await db.get("discoveries", "FRA"))!;
    record.data.interactionCount = 8;
    await db.put("discoveries", record);
    expect((await migrateLegacyProgress(db, snapshots))[0].status).toBe(
      "complete",
    );
    expect((await db.get("discoveries", "FRA"))?.data.interactionCount).toBe(8);
  });
  it("concurrent migrators serialize writes without duplicating progress", async () => {
    const snapshots = await discoverySnapshot();
    const a = await destination();
    const b = await destination();
    await Promise.all([
      migrateLegacyProgress(a, snapshots),
      migrateLegacyProgress(b, snapshots),
    ]);
    expect(await a.count("archive")).toBe(1);
    expect(await a.count("discoveries")).toBe(1);
  });
});

describe("storage compatibility and repository contracts", () => {
  it("does not leave empty legacy databases behind for a new user", async () => {
    expect(await readLegacySnapshots()).toEqual([]);
    expect(await indexedDB.databases()).toEqual([]);
    const progress = await initializeLocalProgress();
    progress.close();
    expect((await indexedDB.databases()).map((db) => db.name)).toEqual([
      PROGRESS_DATABASE,
    ]);
  });
  it("refuses newer legacy versions before writing destination storage", async () => {
    const db = await openDB("country-discoveries-db", 2, {
      upgrade(db) {
        db.createObjectStore("discoveries");
      },
    });
    db.close();
    await expect(initializeLocalProgress()).rejects.toThrow(
      "Unsupported legacy version",
    );
    expect((await indexedDB.databases()).map((item) => item.name)).toEqual([
      "country-discoveries-db",
    ]);
  });
  it("refuses incomplete legacy schemas without deleting them", async () => {
    const db = await openDB("quiz-stats-db", 1, {
      upgrade(db) {
        db.createObjectStore("sessions");
      },
    });
    db.close();
    await expect(initializeLocalProgress()).rejects.toThrow(
      "Missing legacy store",
    );
    expect((await indexedDB.databases())[0].name).toBe("quiz-stats-db");
  });
  it("refuses downgrade from a newer destination database version", async () => {
    const db = await openDB(PROGRESS_DATABASE, 2, {
      upgrade(db) {
        db.createObjectStore("future");
      },
    });
    await db.put("future", "retained", "key");
    db.close();
    await expect(openProgressDatabase()).rejects.toMatchObject({
      name: "VersionError",
    });
    const retained = await openDB(PROGRESS_DATABASE);
    expect(await retained.get("future", "key")).toBe("retained");
    retained.close();
  });
  it("refuses a newer schema envelope even with the same IndexedDB version", async () => {
    const db = await destination();
    await db.put("metadata", { id: "schema", schemaVersion: 2 });
    await expect(openProgressDatabase()).rejects.toThrow(
      "Unsupported progress schema",
    );
    expect((await db.get("metadata", "schema"))?.schemaVersion).toBe(2);
  });
  it("closes its connection when a future build requests an upgrade", async () => {
    await destination();
    const upgraded = await openDB(PROGRESS_DATABASE, 2);
    expect(upgraded.version).toBe(2);
    upgraded.close();
  });
  it("reports unavailable storage instead of falsely claiming a durable save", async () => {
    vi.stubGlobal("indexedDB", undefined);
    await expect(initializeLocalProgress()).rejects.toThrow(
      "IndexedDB is unavailable",
    );
  });
  it("validates writes and reads and makes duplicate session inserts idempotent", async () => {
    const db = await destination();
    const repo = createProgressRepositories(db).sessions;
    const record = sessionSchema.parse({
      schemaVersion: 1,
      id: session.id,
      data: session,
    });
    expect(await repo.insert(record)).toBe(true);
    expect(await repo.insert(record)).toBe(false);
    await expect(
      repo.insert({ ...record, data: { ...record.data, finalScore: 999 } }),
    ).rejects.toThrow("overwrite refused");
    await expect(
      repo.insert({ ...record, schemaVersion: 2 } as unknown as typeof record),
    ).rejects.toThrow();
    expect(await repo.list()).toEqual([record]);
    expect(await repo.get("absent")).toBeUndefined();
    await db.put("sessions", {
      ...record,
      schemaVersion: 2,
    } as unknown as typeof record);
    await expect(repo.get(record.id)).rejects.toThrow();
  });
  it("persists the versioned outbox contract across closed connections without claiming cloud delivery", async () => {
    const db = await destination();
    const operation = outboxSchema.parse({
      schemaVersion: 1,
      id: "op1",
      entity: "discovery",
      entityId: "FRA",
      operation: "upsert",
      localVersion: 1,
      createdAt: first,
      attempts: 0,
      lastError: null,
      nextAttemptAt: null,
      idempotencyKey: "anonymous:op1",
      payload: { countryId: "FRA" },
    });
    await createProgressRepositories(db).outbox.insert(operation);
    db.close();
    expect(
      await createProgressRepositories(await destination()).outbox.list(),
    ).toEqual([operation]);
  });
  it("uses stable, type-aware SHA-256 checksums", async () => {
    expect(await checksum({ b: first, a: 1 })).toBe(
      await checksum({ a: 1, b: first }),
    );
    expect(await checksum(first)).not.toBe(await checksum(first.toISOString()));
    expect(encodeStoredValue({ a: undefined })).not.toBe(encodeStoredValue({}));
    expect(await checksum({ changed: 1 })).not.toBe(
      await checksum({ changed: 2 }),
    );
  });
});

describe("versioned settings", () => {
  function memoryStorage(initial: Record<string, string> = {}) {
    const values = new Map(Object.entries(initial));
    return {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    };
  }
  it("reads legacy dock preferences and retains the legacy key on write", () => {
    const storage = memoryStorage({
      [LEGACY_COLLAPSE_KEY]: '{"explore":true}',
    });
    const repo = createSettingsRepository(storage);
    const settings = repo.read();
    expect(settings).toEqual({
      schemaVersion: 1,
      workbenchCollapsed: { explore: true },
    });
    expect(storage.getItem(SETTINGS_KEY)).toBeNull();
    repo.write(settings);
    expect(repo.read()).toEqual(settings);
    expect(storage.getItem(LEGACY_COLLAPSE_KEY)).toBe('{"explore":true}');
  });
  it("returns an empty validated default for a new user", () => {
    expect(createSettingsRepository(memoryStorage()).read()).toEqual({
      schemaVersion: 1,
      workbenchCollapsed: {},
    });
  });
  it.each(['{"schemaVersion":2,"workbenchCollapsed":{}}', "broken-json"])(
    "retains unsupported settings instead of overwriting: %s",
    (raw) => {
      const storage = memoryStorage({ [SETTINGS_KEY]: raw });
      const repo = createSettingsRepository(storage);
      expect(() => repo.read()).toThrow();
      expect(() =>
        repo.write({ schemaVersion: 1, workbenchCollapsed: {} }),
      ).toThrow();
      expect(storage.getItem(SETTINGS_KEY)).toBe(raw);
    },
  );
  it("rejects malformed legacy preferences without changing the source key", () => {
    const storage = memoryStorage({
      [LEGACY_COLLAPSE_KEY]: '{"explore":"yes"}',
    });
    expect(() => createSettingsRepository(storage).read()).toThrow();
    expect(storage.getItem(LEGACY_COLLAPSE_KEY)).toBe('{"explore":"yes"}');
  });
});
