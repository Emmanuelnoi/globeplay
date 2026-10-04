// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openProgressDatabase, type ProgressConnection } from "./database";
import {
  createOutboxRepository,
  createProgressWriter,
} from "./progress-writer";
import { createOutboxRunner, retryDelay } from "./outbox-runner";

const intent = {
  countryId: "FRA",
  firstDiscoveredAt: "2026-10-01T00:00:00.000Z",
  source: "search" as const,
};
let connections: ProgressConnection[] = [];
beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  connections = [];
});
afterEach(() => {
  connections.forEach((db) => db.close());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
async function connection() {
  const db = await openProgressDatabase();
  connections.push(db);
  return db;
}

describe("atomic local discovery writes", () => {
  it("retains future cloud permissions and still saves a device discovery", async () => {
    const db = await connection();
    const ownerId = "11111111-1111-4111-8111-111111111111";
    const row = {
      id: `cloud-permission:${ownerId}`,
      schemaVersion: 2,
      kind: "cloud-permission",
      payload: {},
    };
    await db.put("metadata", row);
    await createProgressWriter(db).recordDiscovery({
      ...intent,
      accountOwnerId: ownerId,
    });
    expect(await db.get("discoveries", "FRA")).toBeDefined();
    expect(await db.get("metadata", row.id)).toEqual(row);
    expect(
      (await db.getAll("metadata")).filter((r) =>
        r.id.startsWith("cloud-operation:"),
      ),
    ).toEqual([]);
  });
  it("commits discovery and stable queued operation together and restores both after reload", async () => {
    const db = await connection();
    const { record, queued } =
      await createProgressWriter(db).recordDiscovery(intent);
    expect(queued).toBe(1);
    expect(record.data.interactionCount).toBe(1);
    const [operation] = await createOutboxRepository(db).list();
    expect(operation).toMatchObject({
      entityId: "FRA",
      payload: record,
      attempts: 0,
    });
    expect(operation.idempotencyKey).toBe(`anonymous:${operation.id}`);
    db.close();
    const reopened = await connection();
    expect(await createProgressWriter(reopened).snapshot()).toEqual({
      discoveries: [record],
      queued: 1,
    });
    expect(await createOutboxRepository(reopened).list()).toEqual([operation]);
  });
  it("deduplicates repeated and concurrent selection without resetting first discovery", async () => {
    const a = await connection();
    const b = await connection();
    await Promise.all([
      createProgressWriter(a).recordDiscovery(intent),
      createProgressWriter(b).recordDiscovery(intent),
    ]);
    const later = await createProgressWriter(a).recordDiscovery({
      ...intent,
      firstDiscoveredAt: "2026-10-02T00:00:00.000Z",
      source: "facts",
    });
    expect(later.record.data.firstDiscoveredAt).toBe(intent.firstDiscoveredAt);
    expect(await a.count("discoveries")).toBe(1);
    expect(await a.count("outbox")).toBe(1);
  });
  it("rolls back the discovery when its queue write fails and safely retries", async () => {
    const db = await connection();
    const original = IDBObjectStore.prototype.add;
    const failure = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(function (this: IDBObjectStore, ...args) {
        if (this.name === "outbox")
          throw new DOMException("Quota", "QuotaExceededError");
        return original.apply(this, args);
      });
    await expect(
      createProgressWriter(db).recordDiscovery(intent),
    ).rejects.toThrow("Quota");
    expect(await db.count("discoveries")).toBe(0);
    expect(await db.count("outbox")).toBe(0);
    failure.mockRestore();
    expect(
      (await createProgressWriter(db).recordDiscovery(intent)).queued,
    ).toBe(1);
  });
  it("rejects invalid country IDs and preserves existing legacy interaction history", async () => {
    const db = await connection();
    const writer = createProgressWriter(db);
    await expect(
      writer.recordDiscovery({ ...intent, countryId: "FR" }),
    ).rejects.toThrow("Unknown country");
    const { record } = await writer.recordDiscovery(intent);
    record.data.interactionCount = 20;
    await db.put("discoveries", record);
    expect(
      (await writer.recordDiscovery(intent)).record.data.interactionCount,
    ).toBe(20);
    expect(await db.count("outbox")).toBe(1);
  });
});

describe("durable outbox runner contract", () => {
  it("does not send offline or without authenticated transport eligibility", async () => {
    const db = await connection();
    await createProgressWriter(db).recordDiscovery(intent);
    let available = false;
    const send = vi.fn();
    const runner = createOutboxRunner(createOutboxRepository(db), {
      isAvailable: () => available,
      send,
    });
    await runner.wake();
    expect(send).not.toHaveBeenCalled();
    runner.setOnline(true);
    await runner.wake();
    expect(send).not.toHaveBeenCalled();
    available = true;
    runner.setOnline(false);
    await runner.wake();
    expect(send).not.toHaveBeenCalled();
    expect(await db.count("outbox")).toBe(1);
    runner.dispose();
  });
  it("only acknowledges a matching receipt and leaves the discovery intact", async () => {
    const db = await connection();
    await createProgressWriter(db).recordDiscovery(intent);
    const repo = createOutboxRepository(db);
    const [operation] = await repo.list();
    await expect(repo.acknowledge(operation, "wrong")).rejects.toThrow(
      "Unmatched delivery receipt",
    );
    expect(await db.count("outbox")).toBe(1);
    await repo.acknowledge(operation, operation.idempotencyKey);
    expect(await db.count("outbox")).toBe(0);
    expect(await db.count("discoveries")).toBe(1);
  });
  it("does not remove a changed operation while an old receipt is in flight", async () => {
    const db = await connection();
    await createProgressWriter(db).recordDiscovery(intent);
    const repo = createOutboxRepository(db);
    const [operation] = await repo.list();
    await db.put("outbox", { ...operation, localVersion: 2 });
    await expect(
      repo.acknowledge(operation, operation.idempotencyKey),
    ).rejects.toThrow("operation changed");
    expect(await db.count("outbox")).toBe(1);
  });
  it("retries with bounded backoff, retains terminal failures, and stops its timer on disposal", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const db = await connection();
    await createProgressWriter(db).recordDiscovery(intent);
    const repo = createOutboxRepository(db);
    let time = Date.parse(intent.firstDiscoveredAt);
    const send = vi.fn().mockRejectedValue(new Error("secret remote response"));
    const runner = createOutboxRunner(
      repo,
      { isAvailable: () => true, send },
      { now: () => time },
    );
    runner.setOnline(true);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await vi.waitFor(async () =>
      expect((await repo.list())[0].attempts).toBe(1),
    );
    for (let attempt = 1; attempt < 5; attempt++) {
      time += retryDelay(attempt);
      await vi.advanceTimersByTimeAsync(retryDelay(attempt));
      await vi.waitFor(async () =>
        expect((await repo.list())[0].attempts).toBe(attempt + 1),
      );
    }
    await vi.advanceTimersByTimeAsync(500_000);
    expect(send).toHaveBeenCalledTimes(5);
    const [retained] = await repo.list();
    expect(retained.nextAttemptAt).toBeNull();
    expect(retained.lastError).not.toContain("secret");
    expect(await db.count("discoveries")).toBe(1);
    runner.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(retryDelay(20)).toBe(300_000);
  });
});
