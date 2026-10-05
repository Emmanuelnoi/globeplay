// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import { expeditionSchema } from "./contracts";
import {
  continueJourney,
  revealJourneyHint,
  startJourney,
  submitJourneyAnswer,
} from "./journey";
import {
  expeditionProgressKey,
  listExpeditionProgress,
  loadExpeditionProgress,
  saveExpeditionProgress,
} from "./progress-repository";
import { openProgressDatabase } from "../storage/database";
import { expeditionMetadataScope } from "./progress-backup";
import { exportLocalProgress } from "../storage/recovery";
import {
  previewLocalRestore,
  restoreLocalProgress,
} from "../storage/recovery-import";

const pack = expeditionSchema.parse({
  schemaVersion: 1,
  id: "test-route",
  contentVersion: 1,
  title: "Synthetic route",
  learningObjective: "Verify local storage",
  topic: "testing",
  difficulty: "introductory",
  durationMinutes: 5,
  locale: "en",
  review: { status: "draft" },
  sources: [
    {
      id: "fixture",
      title: "Synthetic source",
      url: "https://example.com",
      accessedOn: "2026-10-04",
    },
  ],
  prerequisiteIds: [],
  scoringVersion: 1,
  completionRule: "all-stops",
  stamp: {
    id: "test-stamp",
    title: "Synthetic stamp",
    description: "Synthetic stamp description",
    mark: "capital",
  },
  offlineAssets: [],
  stops: ["one", "two", "three"].map((id) => ({
    id,
    countryId: "USA",
    title: "Synthetic stop",
    story: "Synthetic story",
    camera: { latitude: 0, longitude: 0, distance: 6.5 },
    task: {
      version: 1,
      type: "locate-country",
      answerCountryId: "USA",
      prompt: "Synthetic task",
      accessiblePrompt: "Select by name",
      explanation: "Synthetic answer",
      sourceIds: ["fixture"],
      points: 100,
      hints: [{ text: "Synthetic hint", cost: 20 }],
    },
  })),
});
const runId = "00000000-0000-4000-8000-000000000001";
const run2 = "00000000-0000-4000-8000-000000000002";
const account = "account:00000000-0000-4000-8000-000000000010";
beforeEach(() => {
  vi.restoreAllMocks();
  globalThis.indexedDB = new IDBFactory();
});
const complete = (owner = "device") => {
  let journey = startJourney(pack, owner);
  for (let index = 0; index < pack.stops.length; index++)
    journey = continueJourney(pack, submitJourneyAnswer(pack, journey, "USA"));
  return journey;
};
it("saves hints before answer and feedback before continuation across refresh", async () => {
  expect(await loadExpeditionProgress("device", pack)).toEqual({
    status: "empty",
  });
  const hinted = revealJourneyHint(pack, startJourney(pack, "device"), 0);
  expect(
    await saveExpeditionProgress("device", pack, hinted, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 100,
    }),
  ).toMatchObject({
    status: "ready",
    record: { revision: 1, journey: { currentHints: [0] } },
  });
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: { journey: { currentHints: [0], phase: "answering" } },
  });
  const feedback = submitJourneyAnswer(pack, hinted, "USA");
  await saveExpeditionProgress("device", pack, feedback, {
    expectedRevision: 1,
    runId,
    activeMilliseconds: 200,
  });
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: {
      journey: { phase: "feedback", evaluations: [{ earnedPoints: 80 }] },
    },
  });
});
it("serializes simultaneous tab CAS writes without losing accepted checkpoints", async () => {
  const initial = startJourney(pack, "device");
  const results = await Promise.all([
    saveExpeditionProgress("device", pack, initial, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 0,
    }),
    saveExpeditionProgress(
      "device",
      pack,
      revealJourneyHint(pack, initial, 0),
      { expectedRevision: 0, runId, activeMilliseconds: 1 },
    ),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "conflict",
    "ready",
  ]);
});
it("retains original version and never adopts another owner history", async () => {
  await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  expect(await loadExpeditionProgress(account, pack)).toEqual({
    status: "empty",
  });
  expect(await listExpeditionProgress(account)).toEqual([]);
  expect(
    await loadExpeditionProgress("device", { ...pack, contentVersion: 2 }),
  ).toEqual({ status: "incompatible" });
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
  });
  expect(
    await saveExpeditionProgress(account, pack, complete(), {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 100,
    }),
  ).toEqual({ status: "invalid" });
});
it("awards completion stamp once per lineage and retains best through replay and version", async () => {
  const first = await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  expect(first).toMatchObject({
    status: "ready",
    record: { best: { score: 300, accuracy: 100, activeMilliseconds: 100 } },
  });
  await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 1,
    runId,
    activeMilliseconds: 200,
  });
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: { best: { activeMilliseconds: 100 } },
  });
  await saveExpeditionProgress("device", pack, startJourney(pack, "device"), {
    expectedRevision: 2,
    runId: run2,
    activeMilliseconds: 0,
  });
  await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 3,
    runId: run2,
    activeMilliseconds: 50,
  });
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: { best: { activeMilliseconds: 50 } },
  });
  const updated = { ...pack, contentVersion: 2 };
  const journey = {
    ...complete(),
    checkpoint: { ...complete().checkpoint, contentVersion: 2 },
  };
  const second = await saveExpeditionProgress("device", updated, journey, {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  if (first.status !== "ready" || second.status !== "ready")
    throw new Error("Failed save");
  expect(second.record.stamp).toEqual(first.record.stamp);
  const db = await openProgressDatabase();
  expect(
    (await db.getAll("metadata")).filter(
      (row) => row.kind === "expedition-stamp",
    ),
  ).toHaveLength(1);
  db.close();
});
it("rejects checkpoint regression, elapsed regression, clearing hints, and replay of unfinished run", async () => {
  const hinted = revealJourneyHint(pack, startJourney(pack, "device"), 0);
  await saveExpeditionProgress("device", pack, hinted, {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  const avoidsHintCost = submitJourneyAnswer(
    pack,
    startJourney(pack, "device"),
    "USA",
  );
  expect(
    await saveExpeditionProgress("device", pack, avoidsHintCost, {
      expectedRevision: 1,
      runId,
      activeMilliseconds: 200,
    }),
  ).toEqual({ status: "invalid" });
  for (const options of [
    { runId, activeMilliseconds: 50 },
    { runId: run2, activeMilliseconds: 200 },
    { runId, activeMilliseconds: 200 },
  ]) {
    expect(
      await saveExpeditionProgress(
        "device",
        pack,
        startJourney(pack, "device"),
        { expectedRevision: 1, ...options },
      ),
    ).toEqual({ status: "invalid" });
  }
  await saveExpeditionProgress(
    "device",
    pack,
    submitJourneyAnswer(pack, hinted, "USA"),
    { expectedRevision: 1, runId, activeMilliseconds: 200 },
  );
  expect(
    await saveExpeditionProgress("device", pack, hinted, {
      expectedRevision: 2,
      runId,
      activeMilliseconds: 300,
    }),
  ).toEqual({ status: "invalid" });
});
it("recomputes evaluations instead of trusting supplied scores and preserves unsupported rows", async () => {
  const forged = complete();
  forged.evaluations[0].earnedPoints = 999999;
  expect(
    await saveExpeditionProgress("device", pack, forged, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 100,
    }),
  ).toMatchObject({ status: "ready", record: { best: { score: 300 } } });
  const db = await openProgressDatabase();
  await db.put("metadata", {
    id: expeditionProgressKey(account, pack),
    schemaVersion: 2,
    kind: "expedition-progress",
    payload: { future: true },
  });
  db.close();
  expect(
    await saveExpeditionProgress(account, pack, startJourney(pack, account), {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 0,
    }),
  ).toEqual({ status: "invalid" });
  const check = await openProgressDatabase();
  expect(
    (await check.get("metadata", expeditionProgressKey(account, pack)))
      ?.schemaVersion,
  ).toBe(2);
  check.close();
});
it("write failure rejects and leaves caller in-memory state available for retry", async () => {
  const journey = revealJourneyHint(pack, startJourney(pack, "device"), 0);
  const db = await openProgressDatabase();
  db.close();
  const put = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementationOnce(() => {
      throw new DOMException("Quota", "QuotaExceededError");
    });
  await expect(
    saveExpeditionProgress("device", pack, journey, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 10,
    }),
  ).rejects.toThrow("Quota");
  expect(journey.currentHints).toEqual([0]);
  put.mockRestore();
  expect(await loadExpeditionProgress("device", pack)).toEqual({
    status: "empty",
  });
  expect(
    await saveExpeditionProgress("device", pack, journey, {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 10,
    }),
  ).toMatchObject({ status: "ready" });
});
it("device backup restores checkpoints and stamps without account history", async () => {
  await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  await saveExpeditionProgress(account, pack, complete(account), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 100,
  });
  const backup = await exportLocalProgress({ getItem: () => null });
  expect(backup.accountRecovery.excludedAccountEntries).toBe(2);
  expect(JSON.stringify(backup)).not.toContain(account);
  const text = JSON.stringify(backup);
  globalThis.indexedDB = new IDBFactory();
  const preview = await previewLocalRestore(text);
  expect(preview.expeditions).toEqual({
    added: 2,
    duplicates: 0,
    conflicts: 0,
  });
  await restoreLocalProgress(text, preview.fingerprint);
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: { best: { score: 300 }, stamp: { mark: "capital" } },
  });
  expect(await loadExpeditionProgress(account, pack)).toEqual({
    status: "empty",
  });
});
it("restore never overwrites a newer active checkpoint or personal best", async () => {
  await saveExpeditionProgress("device", pack, startJourney(pack, "device"), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 0,
  });
  const backup = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  await saveExpeditionProgress("device", pack, complete(), {
    expectedRevision: 1,
    runId,
    activeMilliseconds: 100,
  });
  const preview = await previewLocalRestore(backup);
  expect(preview.expeditions.conflicts).toBe(1);
  await restoreLocalProgress(backup, preview.fingerprint);
  expect(await loadExpeditionProgress("device", pack)).toMatchObject({
    status: "ready",
    record: { best: { score: 300 }, journey: { phase: "complete" } },
  });
});
it("restore detects expedition changes since preview atomically", async () => {
  await saveExpeditionProgress("device", pack, startJourney(pack, "device"), {
    expectedRevision: 0,
    runId,
    activeMilliseconds: 0,
  });
  const backup = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  const preview = await previewLocalRestore(backup);
  await saveExpeditionProgress(
    "device",
    pack,
    revealJourneyHint(pack, startJourney(pack, "device"), 0),
    { expectedRevision: 1, runId, activeMilliseconds: 100 },
  );
  await expect(
    restoreLocalProgress(backup, preview.fingerprint),
  ).rejects.toThrow("Progress changed since preview");
});
it("unknown device metadata blocks writes and backup without modifying it", async () => {
  const row = {
    id: expeditionProgressKey("device", pack),
    schemaVersion: 2,
    kind: "expedition-progress",
    payload: { newer: true },
  };
  const db = await openProgressDatabase();
  await db.put("metadata", row);
  db.close();
  await expect(exportLocalProgress({ getItem: () => null })).rejects.toThrow();
  expect(await loadExpeditionProgress("device", pack)).toEqual({
    status: "invalid",
  });
  expect(
    await saveExpeditionProgress("device", pack, startJourney(pack, "device"), {
      expectedRevision: 0,
      runId,
      activeMilliseconds: 0,
    }),
  ).toEqual({ status: "invalid" });
  const check = await openProgressDatabase();
  expect(await check.get("metadata", row.id)).toEqual(row);
  check.close();
});
it("newer account metadata stays private without blocking device recovery", async () => {
  const row = {
    id: expeditionProgressKey(account, pack),
    schemaVersion: 2,
    kind: "expedition-progress",
    payload: { privateNewer: true },
  };
  expect(expeditionMetadataScope(row)).toBe("account");
  const db = await openProgressDatabase();
  await db.put("metadata", row);
  db.close();
  const backup = await exportLocalProgress({ getItem: () => null });
  expect(backup.accountRecovery.excludedAccountEntries).toBe(1);
  expect(JSON.stringify(backup)).not.toContain("privateNewer");
});
it("rejects mismatched device identity and duplicate or invalid checkpoint hints at backup boundary", () => {
  const row = {
    id: expeditionProgressKey("device", pack),
    schemaVersion: 1,
    kind: "expedition-progress",
    payload: {
      schemaVersion: 1,
      owner: "device",
      packId: pack.id,
      contentVersion: 1,
      scoringVersion: 1,
      revision: 1,
      runId,
      checkpoint: startJourney(pack, "device").checkpoint,
      phase: "answering",
      currentHints: [0, 0],
      activeMilliseconds: 0,
      completedStops: 0,
      totalStops: 3,
    },
  };
  expect(() => expeditionMetadataScope(row)).toThrow();
  expect(() =>
    expeditionMetadataScope({
      ...row,
      id: 'expedition-progress:["device","different",1]',
    }),
  ).toThrow();
});
