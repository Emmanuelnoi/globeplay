// @vitest-environment node
import "fake-indexeddb/auto";
import { openDB, deleteDB } from "idb";
import { beforeEach, expect, it } from "vitest";
import {
  checkpointDiscoveryCount,
  CHECKPOINT_KEY,
  exportLocalProgress,
  inspectStorage,
} from "./recovery";
import { openProgressDatabase, PROGRESS_DATABASE } from "./database";
import { LEGACY_DATABASES } from "./legacy-adapter";
import { SETTINGS_KEY } from "./repositories";

beforeEach(async () => {
  await Promise.all(
    [PROGRESS_DATABASE, ...LEGACY_DATABASES.map((source) => source.name)].map(
      (name) => deleteDB(name),
    ),
  );
});
it("reports pressure without assuming storage estimates guarantee persistence", async () => {
  expect(
    await inspectStorage({
      estimate: async () => ({ usage: 81, quota: 100 }),
      persisted: async () => false,
    }),
  ).toEqual({ usage: 81, quota: 100, persistent: false, pressure: true });
  expect(await inspectStorage(undefined)).toEqual({
    usage: null,
    quota: null,
    persistent: null,
    pressure: false,
  });
  expect(
    (
      await inspectStorage({
        estimate: async () => {
          throw new Error("denied");
        },
        persisted: async () => {
          throw new Error("denied");
        },
      })
    ).pressure,
  ).toBe(false);
});
it("detects missing previously saved discoveries as a hint and never resets the marker", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  expect(checkpointDiscoveryCount(storage, 0)).toBe(false);
  expect(checkpointDiscoveryCount(storage, 3)).toBe(false);
  expect(checkpointDiscoveryCount(storage, 0)).toBe(true);
  expect(JSON.parse(values.get(CHECKPOINT_KEY)!).discoveries).toBe(3);
  values.set(CHECKPOINT_KEY, "malformed");
  expect(checkpointDiscoveryCount(storage, 0)).toBe(false);
});
it("exports raw retained records, unknown schemas and dated legacy data without mutation or unrelated credentials", async () => {
  const db = await openProgressDatabase();
  await db.put("metadata", { id: "schema", schemaVersion: 99 });
  db.close();
  const legacy = await openDB("country-discoveries-db", 2, {
    upgrade(db) {
      db.createObjectStore("discoveries");
    },
  });
  const record = {
    id: "FR",
    firstDiscoveredAt: new Date("2020-01-01T00:00:00Z"),
    extra: undefined,
  };
  await legacy.put("discoveries", record, "France");
  legacy.close();
  const accessed: string[] = [];
  const backup = await exportLocalProgress({
    getItem(key) {
      accessed.push(key);
      return key === SETTINGS_KEY ? '{"schemaVersion":99}' : null;
    },
  });
  expect(accessed).not.toContain("supabase-auth-token");
  expect(
    backup.diagnostics.find((item) => item.name === "country-discoveries-db"),
  ).toMatchObject({ version: 2, counts: { discoveries: 1 } });
  expect(JSON.stringify(backup.data)).toContain('"date",1577836800000');
  expect(JSON.stringify(backup.data)).toContain('"undefined"');
  const reopened = await openDB(PROGRESS_DATABASE);
  expect((await reopened.get("metadata", "schema")).schemaVersion).toBe(99);
  reopened.close();
  const untouched = await openDB("country-discoveries-db");
  expect(await untouched.get("discoveries", "France")).toEqual(record);
  untouched.close();
});
it("does not create missing legacy databases during export", async () => {
  const backup = await exportLocalProgress({ getItem: () => null });
  expect(backup.diagnostics.every((item) => item.version === null)).toBe(true);
  expect(await indexedDB.databases()).toEqual([]);
});
