// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import {
  createAccountStore,
  mergeCloudSnapshots,
  type CloudSnapshot,
} from "./account-store";
import { createAccountSync } from "./account-sync";
import { DeliveryError } from "./delivery-error";
import type { createModernProgressRepository } from "./modern-repository";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const time = "2026-10-03T12:00:00.000Z";
const session = {
  schemaVersion: 1,
  id,
  data: {
    id,
    configuration: {
      mode: "capital-match",
      difficulty: "easy",
      questionCount: 1,
      practice: true,
    },
    questions: [
      {
        id: "q1",
        type: "capital-match",
        prompt: "Capital?",
        correctAnswer: "Paris",
      },
    ],
    results: [
      {
        questionId: "q1",
        selectedAnswer: "Paris",
        correctAnswer: "Paris",
        isCorrect: true,
        timeSpent: 2,
        pointsEarned: 100,
        streakAtTime: 1,
      },
    ],
    completed: true,
    finalScore: 100,
    bestStreak: 1,
    startTime: time,
    endTime: time,
  },
};
const event = {
  eventId: id,
  countryId: "FRA",
  source: "search" as const,
  occurredAt: time,
};
let db: ProgressConnection;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  db = await openProgressDatabase();
});
afterEach(() => {
  db.close();
});
function fixture(writesEnabled = true) {
  const store = createAccountStore(db, a);
  const verifiedOwner = vi.fn().mockResolvedValue(a);
  const remote = {
    ownerId: a,
    quizPage: vi.fn().mockResolvedValue({ quizzes: [], next: null }),
    discoveryPage: vi.fn().mockResolvedValue({ discoveries: [], next: null }),
    saveQuiz: vi
      .fn()
      .mockResolvedValue({ ownerId: a, deliveryKey: "quiz:key" }),
    recordDiscovery: vi
      .fn()
      .mockResolvedValue({ ownerId: a, deliveryKey: `discovery:${id}` }),
    profile: vi.fn(),
  };
  const sync = createAccountSync({
    ownerId: a,
    store,
    remote: remote as unknown as ReturnType<
      typeof createModernProgressRepository
    >,
    verifiedOwner,
    writesEnabled,
    now: () => Date.parse(time),
  });
  return { store, verifiedOwner, remote, sync };
}
function snapshot(ownerId = a): CloudSnapshot {
  return {
    schemaVersion: 1,
    ownerId,
    fetchedAt: time,
    quizzes: [],
    discoveries: [
      {
        countryId: "FRA",
        countryName: "France",
        firstDiscoveredAt: time,
        lastInteractedAt: time,
        legacyCount: 2,
        eventCount: 1,
        interactionCount: 3,
      },
    ],
  };
}
it("isolates queues and leaves the ownerless device outbox untouched", async () => {
  const f = fixture();
  await db.put("outbox", {
    schemaVersion: 1,
    id: "old",
    entity: "session",
    entityId: "old",
    operation: "upsert",
    localVersion: 1,
    createdAt: time,
    attempts: 0,
    lastError: null,
    nextAttemptAt: null,
    idempotencyKey: "old",
    payload: {},
  });
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  expect(await createAccountStore(db, b).list()).toEqual([]);
  await f.sync.deliver();
  expect(await f.store.list()).toEqual([]);
  expect(await db.get("outbox", "old")).toBeDefined();
  expect(f.remote.recordDiscovery).toHaveBeenCalledExactlyOnceWith(event);
});
it("claims only the explicitly chosen guest quiz once and retains the guest original", async () => {
  await db.put("sessions", session as never);
  const store = createAccountStore(db, a);
  const first = await store.adoptGuestQuiz(id, "v1", "v1");
  expect((await store.adoptGuestQuiz(id, "v1", "v1")).key).toBe(first.key);
  await expect(
    createAccountStore(db, b).adoptGuestQuiz(id, "v1", "v1"),
  ).rejects.toThrow(/already assigned/);
  expect(await createAccountStore(db, b).list()).toEqual([]);
  expect(await db.get("sessions", id)).toEqual(session);
  expect(await store.list()).toHaveLength(1);
});
it("rejects event/key mismatches, reused keys with different payloads and wrong receipts", async () => {
  const f = fixture();
  await expect(
    f.store.enqueue({ entity: "discovery", event }, "wrong"),
  ).rejects.toThrow(/stable event/);
  const operation = await f.store.enqueue(
    { entity: "discovery", event },
    `discovery:${id}`,
  );
  await expect(
    f.store.enqueue(
      { entity: "discovery", event: { ...event, countryId: "CAN" } },
      operation.key,
    ),
  ).rejects.toThrow(/reused/);
  await expect(
    f.store.update(operation, { ownerId: b, deliveryKey: operation.key }),
  ).rejects.toThrow(/Receipt mismatch/);
  expect(await f.store.list()).toHaveLength(1);
});
it("defaults to disabled delivery even when eligible operations exist", async () => {
  const f = fixture(false);
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  expect(await f.sync.deliver()).toBe("disabled");
  expect(f.remote.recordDiscovery).not.toHaveBeenCalled();
  expect(await f.store.list()).toHaveLength(1);
});
it("does not acknowledge a write after an account switch and can safely retry later", async () => {
  const f = fixture();
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  f.remote.recordDiscovery.mockImplementation(async () => {
    f.verifiedOwner.mockResolvedValue(b);
    return { ownerId: a, deliveryKey: `discovery:${id}` };
  });
  await expect(f.sync.deliver()).rejects.toThrow(/Account changed/);
  expect((await f.store.list())[0].attempts).toBe(0);
  f.verifiedOwner.mockResolvedValue(a);
  f.remote.recordDiscovery.mockResolvedValue({
    ownerId: a,
    deliveryKey: `discovery:${id}`,
  });
  await f.sync.deliver();
  expect(await f.store.list()).toEqual([]);
});
it("retains failed operations with backoff and blocks immutable conflicts", async () => {
  const f = fixture();
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  f.remote.recordDiscovery.mockRejectedValue(new DeliveryError("temporary"));
  await f.sync.deliver();
  const first = (await f.store.list())[0];
  expect(first).toMatchObject({
    attempts: 1,
    state: "pending",
    nextAttemptAt: "2026-10-03T12:00:01.000Z",
  });
  await f.sync.deliver();
  expect(f.remote.recordDiscovery).toHaveBeenCalledTimes(1);
  await f.store.update({ ...first, nextAttemptAt: null });
  f.remote.recordDiscovery.mockRejectedValue(new DeliveryError("conflict"));
  await f.sync.deliver();
  expect((await f.store.list())[0]).toMatchObject({
    attempts: 2,
    state: "blocked",
    nextAttemptAt: null,
  });
  await f.sync.deliver();
  expect(f.remote.recordDiscovery).toHaveBeenCalledTimes(2);
});
it("does not count auth outages as payload failures", async () => {
  const f = fixture();
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  f.remote.recordDiscovery.mockRejectedValue(new DeliveryError("auth"));
  await expect(f.sync.deliver()).rejects.toThrow(/Account changed/);
  expect((await f.store.list())[0].attempts).toBe(0);
});
it("manual retry resets only exhausted temporary failures, never immutable conflicts", async () => {
  const f = fixture();
  const operation = await f.store.enqueue(
    { entity: "discovery", event },
    `discovery:${id}`,
  );
  await f.store.update({
    ...operation,
    state: "blocked",
    attempts: 5,
    failureKind: "temporary",
  });
  await f.sync.deliver();
  expect(f.remote.recordDiscovery).not.toHaveBeenCalled();
  await f.store.retryTemporaryFailures();
  expect((await f.store.list())[0]).toMatchObject({
    state: "pending",
    attempts: 0,
    nextAttemptAt: null,
  });
  const restored = (await f.store.list())[0];
  await f.store.update({
    ...restored,
    state: "blocked",
    attempts: 1,
    failureKind: "conflict",
  });
  await f.store.retryTemporaryFailures();
  expect((await f.store.list())[0]).toMatchObject({
    state: "blocked",
    attempts: 1,
    failureKind: "conflict",
  });
});
it("keeps cached history intact when one remote page fails", async () => {
  const f = fixture();
  await f.store.saveSnapshot(snapshot());
  f.remote.discoveryPage.mockRejectedValue(new Error("offline"));
  await expect(f.sync.reconcile()).rejects.toThrow("offline");
  expect(await f.store.readSnapshot()).toEqual(snapshot());
  expect(await createAccountStore(db, b).readSnapshot()).toBeNull();
});
it("unions cache pages without dropping records or inflating split discovery counts", async () => {
  const first = snapshot();
  const second = snapshot();
  second.discoveries[0] = {
    ...second.discoveries[0],
    legacyCount: 1,
    eventCount: 2,
    interactionCount: 3,
  };
  expect(mergeCloudSnapshots(first, second).discoveries[0]).toMatchObject({
    legacyCount: 1,
    eventCount: 2,
    interactionCount: 3,
  });
  expect(
    mergeCloudSnapshots(first, { ...second, discoveries: [] }).discoveries,
  ).toHaveLength(1);
  expect(() => mergeCloudSnapshots(first, snapshot(b))).toThrow(
    /different accounts/,
  );
});
it("stops before committing a fetched snapshot when the account changes", async () => {
  const f = fixture();
  f.remote.discoveryPage.mockImplementation(async () => {
    f.verifiedOwner.mockResolvedValue(b);
    return { discoveries: [], next: null };
  });
  await expect(f.sync.reconcile()).rejects.toThrow(/Account changed/);
  expect(await f.store.readSnapshot()).toBeNull();
});
it("refuses repeated cursors and cross-account dependencies", async () => {
  const f = fixture();
  f.remote.quizPage.mockResolvedValue({ quizzes: [], next: id } as never);
  await expect(f.sync.reconcile()).rejects.toThrow(/cursor/);
  expect(() =>
    createAccountSync({
      ownerId: b,
      store: f.store,
      remote: f.remote as never,
      verifiedOwner: f.verifiedOwner,
    }),
  ).toThrow(/different accounts/);
});
it("disposal prevents queued deliveries without deleting data", async () => {
  const f = fixture();
  await f.store.enqueue({ entity: "discovery", event }, `discovery:${id}`);
  f.sync.dispose();
  expect(await f.sync.deliver()).toBe("idle");
  expect(f.remote.recordDiscovery).not.toHaveBeenCalled();
  expect(await f.store.list()).toHaveLength(1);
});
it("preserves rich native cache records and refuses conflicting completed snapshots", async () => {
  const f = fixture();
  const native = {
    schemaVersion: 1,
    id,
    source: "native",
    contentVersion: "v1",
    scoringVersion: "v1",
    session,
  };
  const first = { ...snapshot(), quizzes: [native] } as CloudSnapshot;
  await f.store.saveSnapshot(first);
  const changed = structuredClone(first);
  if (changed.quizzes[0].source === "native")
    changed.quizzes[0].session.data.questions[0].prompt = "Conflicting prompt";
  await expect(f.store.saveSnapshot(changed)).rejects.toThrow(
    /Conflicting completed/,
  );
  expect(await f.store.readSnapshot()).toEqual(first);
  expect(
    mergeCloudSnapshots(first, { ...snapshot(), quizzes: [] }).quizzes,
  ).toHaveLength(1);
});
it("does not overwrite future metadata versions or silently discard invalid queued data", async () => {
  const f = fixture();
  await db.put("metadata", {
    id: `cloud-snapshot:${a}`,
    schemaVersion: 99,
    kind: "cloud-snapshot",
    payload: snapshot(),
  });
  await expect(f.store.readSnapshot()).rejects.toThrow(/Unsupported/);
  await expect(f.store.saveSnapshot(snapshot())).rejects.toThrow(/Unsupported/);
  expect((await db.get("metadata", `cloud-snapshot:${a}`))?.schemaVersion).toBe(
    99,
  );
  await db.put("metadata", {
    id: `cloud-operation:${a}:bad`,
    schemaVersion: 1,
    kind: "cloud-operation",
    payload: {},
  });
  await expect(f.sync.deliver()).rejects.toThrow();
  expect(f.remote.saveQuiz).not.toHaveBeenCalled();
  expect(f.remote.recordDiscovery).not.toHaveBeenCalled();
});
