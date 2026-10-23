// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, it } from "vitest";
import { openProgressDatabase, ENTITY_STORES } from "@/lib/storage/database";
import { emptyJourney } from "./model";
import {
  customJourneyKey,
  loadCustomJourney,
  saveCustomJourney,
} from "./repository";
import { createCustomJourneyStore } from "@/stores/custom-journey-store";
import { isAccountMetadata } from "@/lib/storage/account-ownership";
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
it("atomically rejects stale writes, isolates owners and writes no scored or cloud records", async () => {
  const owner = "account:11111111-1111-4111-8111-111111111111";
  const draft = { ...emptyJourney("device"), countries: ["FRA", "JPN", "BRA"] };
  const results = await Promise.all([
    saveCustomJourney(draft, null),
    saveCustomJourney(draft, null),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "conflict",
    "saved",
  ]);
  expect((await loadCustomJourney(owner)).record.countries).toEqual([]);
  await saveCustomJourney({ ...draft, owner }, null);
  const db = await openProgressDatabase();
  const rows = await db.getAll("metadata");
  expect(
    rows.filter((row) => row.id !== "schema").map((row) => row.kind),
  ).toEqual(["custom-journey", "custom-journey"]);
  expect(rows.filter(isAccountMetadata)).toHaveLength(1);
  for (const table of ENTITY_STORES) expect(await db.count(table)).toBe(0);
  db.close();
});
it("repairs a corrupt record as a reviewable draft and replaces it only against its exact token", async () => {
  const db = await openProgressDatabase();
  await db.put("metadata", {
    id: customJourneyKey("device"),
    schemaVersion: 99,
    kind: "custom-journey",
    payload: {
      ...emptyJourney("device"),
      schemaVersion: 9,
      countries: ["FRA", "bad", "FRA", "JPN"],
      phase: "active",
      index: 100,
    },
  });
  db.close();
  const saved = await loadCustomJourney("device");
  expect(saved.repaired).toBe(true);
  expect(saved.record).toMatchObject({
    countries: ["FRA", "JPN"],
    phase: "draft",
    index: 0,
  });
  expect((await saveCustomJourney(saved.record, null)).status).toBe("conflict");
  expect((await saveCustomJourney(saved.record, saved.token)).status).toBe(
    "saved",
  );
});
it("retains an edited route through a cross-tab conflict and offers explicit recovery after reload", async () => {
  const a = createCustomJourneyStore("device"),
    b = createCustomJourneyStore("device");
  await Promise.all([a.getState().load(), b.getState().load()]);
  a.getState().edit(["FRA", "JPN", "BRA"]);
  await import("vitest").then(({ vi }) =>
    vi.waitFor(() => expect(a.getState().status).toBe("saved")),
  );
  b.getState().edit(["CAN", "DEU", "AUS"]);
  await import("vitest").then(({ vi }) =>
    vi.waitFor(() => expect(b.getState().status).toBe("conflict")),
  );
  expect(b.getState().record.countries).toEqual(["CAN", "DEU", "AUS"]);
  await b.getState().reload();
  expect(b.getState().record.countries).toEqual(["FRA", "JPN", "BRA"]);
  expect(b.getState().recovered).toEqual(["CAN", "DEU", "AUS"]);
  b.getState().recover();
  await import("vitest").then(({ vi }) =>
    vi.waitFor(() => expect(b.getState().status).toBe("saved")),
  );
  expect((await loadCustomJourney("device")).record.countries).toEqual([
    "CAN",
    "DEU",
    "AUS",
  ]);
});
