// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import wonders from "./content/wonders-of-the-world";
import { startJourney, submitJourneyAnswer, continueJourney } from "./journey";
import { loadWondersDiscoveries } from "./discoveries";
import {
  expeditionProgressKey,
  saveExpeditionProgress,
} from "./progress-repository";
import { openProgressDatabase } from "../storage/database";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
const runId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

it("only committed attempts unlock places; failed saves and another owner cannot promote transient reveals", async () => {
  const journey = submitJourneyAnswer(
    wonders,
    startJourney(wonders, "device"),
    "CAN",
  );
  expect((await loadWondersDiscoveries("device")).items).toEqual([]);
  const failed = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementationOnce(() => {
      throw new Error("Storage denied");
    });
  await expect(
    saveExpeditionProgress("device", wonders, journey, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 0,
    }),
  ).rejects.toThrow("Storage denied");
  failed.mockRestore();
  expect((await loadWondersDiscoveries("device")).items).toEqual([]);
  await saveExpeditionProgress("device", wonders, journey, {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 0,
  });
  const discovered = await loadWondersDiscoveries("device");
  expect(discovered.items.map((item) => item.id)).toEqual(["petra"]);
  expect(discovered.items[0].stamp).toBeUndefined();
  expect(discovered.items[0].sources[0].url).toContain("unesco.org");
  expect(
    (
      await loadWondersDiscoveries(
        "account:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      )
    ).items,
  ).toEqual([]);
});

async function complete() {
  let journey = startJourney(wonders, "device");
  let revision = 0;
  for (const answer of [
    "JOR",
    "tomb",
    "CHN",
    "australia",
    "TZA",
    "pair",
    "peru",
  ]) {
    journey = submitJourneyAnswer(wonders, journey, answer);
    await saveExpeditionProgress("device", wonders, journey, {
      expectedRevision: revision++,
      runId,
      activeMilliseconds: 0,
    });
    journey = continueJourney(wonders, journey);
    await saveExpeditionProgress("device", wonders, journey, {
      expectedRevision: revision++,
      runId,
      activeMilliseconds: 0,
    });
  }
  return revision;
}

it("matching-version earned completion preserves all seven during replay, with no new progress store", async () => {
  const revision = await complete();
  expect((await loadWondersDiscoveries("device")).items).toHaveLength(7);
  await saveExpeditionProgress(
    "device",
    wonders,
    startJourney(wonders, "device"),
    {
      expectedRevision: revision,
      runId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      activeMilliseconds: 0,
    },
  );
  const discovered = await loadWondersDiscoveries("device");
  expect(discovered.items).toHaveLength(7);
  expect(
    discovered.items.every((item) => item.stamp?.id === wonders.stamp.id),
  ).toBe(true);
});

it("stamp summaries, unknown lineage and corrupt checkpoints cannot infer unvalidated locations", async () => {
  await complete();
  const db = await openProgressDatabase();
  const key = expeditionProgressKey("device", wonders);
  const row = (await db.get("metadata", key))!;
  const payload = row.payload as Record<string, unknown>;
  await db.put("metadata", {
    ...row,
    payload: {
      ...payload,
      completedRunId: undefined,
      best: undefined,
      checkpoint: { ...startJourney(wonders, "device").checkpoint },
      phase: "answering",
      completedStops: 0,
    },
  });
  const partial = await loadWondersDiscoveries("device");
  expect(partial.status).toBe("partial");
  expect(partial.items).toHaveLength(0);
  await db.put("metadata", {
    ...row,
    payload: { ...payload, checkpoint: { forged: true } },
  });
  const invalid = await loadWondersDiscoveries("device");
  expect(invalid.status).toBe("unavailable");
  expect(invalid.items).toHaveLength(0);
  await db.delete("metadata", key);
  const oldPack = { ...wonders, contentVersion: 1 };
  await db.put("metadata", {
    ...row,
    id: expeditionProgressKey("device", oldPack),
    payload: {
      ...payload,
      contentVersion: 1,
      checkpoint: { ...(payload.checkpoint as object), contentVersion: 1 },
    },
  });
  const incompatible = await loadWondersDiscoveries("device");
  expect(incompatible.status).toBe("unavailable");
  expect(incompatible.items).toHaveLength(0);
  db.close();
});
