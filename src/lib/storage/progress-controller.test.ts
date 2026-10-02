// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createProgressController } from "./progress-controller";
import type { DiscoveryIntent } from "./discovery-intent";
import type { ProgressSnapshot, ProgressWriter } from "./progress-writer";
import { discoverySchema } from "./schemas";

const france: DiscoveryIntent = {
  countryId: "FRA",
  firstDiscoveredAt: "2026-10-01T00:00:00.000Z",
  source: "search",
};
const japan: DiscoveryIntent = { ...france, countryId: "JPN" };
function record(intent: DiscoveryIntent) {
  return discoverySchema.parse({
    schemaVersion: 1,
    id: intent.countryId,
    data: {
      countryId: intent.countryId,
      countryName: intent.countryId,
      firstDiscoveredAt: intent.firstDiscoveredAt,
      lastInteractedAt: intent.firstDiscoveredAt,
      interactionCount: 1,
      discoveryMethod: intent.source,
    },
  });
}
function harness(
  initial: DiscoveryIntent[] = [],
  snapshot: ProgressSnapshot = { discoveries: [], queued: 0 },
) {
  const records = Object.fromEntries(
    initial.map((item) => [item.countryId, item]),
  );
  const listeners = new Set<() => void>();
  const publish = vi.fn();
  const close = vi.fn();
  const writer: ProgressWriter = {
    snapshot: vi.fn().mockResolvedValue(snapshot),
    recordDiscovery: vi.fn(async (intent) => ({
      record: record(intent),
      queued: 1,
    })),
  };
  const initialize = vi.fn(async () => ({ writer, close }));
  const hydrate = vi.fn((values: DiscoveryIntent[]) => {
    for (const value of values) records[value.countryId] = value;
    listeners.forEach((listener) => listener());
  });
  const controller = createProgressController({
    initialize,
    records: () => records,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hydrate,
    publish,
  });
  return {
    controller,
    writer,
    initialize,
    publish,
    hydrate,
    close,
    add(value: DiscoveryIntent) {
      records[value.countryId] = value;
      listeners.forEach((listener) => listener());
    },
  };
}
describe("hydration and commit lifecycle", () => {
  it("does not let an older refresh hide a failed save or its retry state", async () => {
    const test = harness();
    await test.controller.start();
    let release!: (value: ProgressSnapshot) => void;
    vi.mocked(test.writer.snapshot).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const refresh = test.controller.refresh();
    vi.mocked(test.writer.recordDiscovery).mockRejectedValueOnce(
      new Error("quota"),
    );
    test.add(france);
    await vi.waitFor(() =>
      expect(test.publish).toHaveBeenLastCalledWith({
        status: "error",
        queued: 0,
        unsaved: 1,
      }),
    );
    release({ discoveries: [], queued: 0 });
    await refresh;
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "error",
      queued: 0,
      unsaved: 1,
    });
    test.controller.dispose();
  });
  it("ignores a stale refresh that resolves after a newer local commit", async () => {
    const test = harness();
    await test.controller.start();
    let release!: (value: ProgressSnapshot) => void;
    vi.mocked(test.writer.snapshot).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const refresh = test.controller.refresh();
    test.add(france);
    await vi.waitFor(() =>
      expect(test.publish).toHaveBeenLastCalledWith({
        status: "ready",
        queued: 1,
        unsaved: 0,
      }),
    );
    release({ discoveries: [], queued: 0 });
    await refresh;
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "ready",
      queued: 1,
      unsaved: 0,
    });
    test.controller.dispose();
  });
  it("keeps already-committed progress ready after a cross-tab/focus refresh", async () => {
    const test = harness([], { discoveries: [record(france)], queued: 1 });
    await test.controller.start();
    await test.controller.refresh();
    expect(test.writer.recordDiscovery).not.toHaveBeenCalled();
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "ready",
      queued: 1,
      unsaved: 0,
    });
    test.controller.dispose();
  });
  it("merges pre-hydration exploration with legacy discoveries without duplicate writes", async () => {
    const legacy = record({
      ...france,
      firstDiscoveredAt: "2025-10-01T00:00:00.000Z",
    });
    const test = harness([france], { discoveries: [legacy], queued: 0 });
    let release!: (value: {
      writer: ProgressWriter;
      close: typeof test.close;
    }) => void;
    test.initialize.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const startup = test.controller.start();
    test.add(japan);
    release({ writer: test.writer, close: test.close });
    await startup;
    expect(test.writer.recordDiscovery).toHaveBeenCalledTimes(1);
    expect(test.writer.recordDiscovery).toHaveBeenCalledWith(japan);
    expect(test.hydrate).toHaveBeenCalledWith([
      expect.objectContaining({
        countryId: "FRA",
        firstDiscoveredAt: "2025-10-01T00:00:00.000Z",
      }),
    ]);
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "ready",
      queued: 1,
      unsaved: 0,
    });
    test.controller.dispose();
  });
  it("does not report saved before a write commits", async () => {
    const test = harness([france]);
    let release!: (value: {
      record: ReturnType<typeof record>;
      queued: number;
    }) => void;
    vi.mocked(test.writer.recordDiscovery).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const startup = test.controller.start();
    await vi.waitFor(() =>
      expect(test.writer.recordDiscovery).toHaveBeenCalled(),
    );
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "saving",
      queued: 0,
      unsaved: 1,
    });
    release({ record: record(france), queued: 1 });
    await startup;
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "ready",
      queued: 1,
      unsaved: 0,
    });
    test.controller.dispose();
  });
  it("retains failed intents and timestamps for an explicit retry", async () => {
    const test = harness([france]);
    vi.mocked(test.writer.recordDiscovery).mockRejectedValueOnce(
      new Error("quota"),
    );
    await test.controller.start();
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "error",
      queued: 0,
      unsaved: 1,
    });
    test.add(japan);
    await test.controller.retry();
    expect(test.writer.recordDiscovery).toHaveBeenNthCalledWith(2, france);
    expect(test.writer.recordDiscovery).toHaveBeenNthCalledWith(3, japan);
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "ready",
      queued: 1,
      unsaved: 0,
    });
    test.controller.dispose();
  });
  it("retains exploration when initialization fails and retries initialization", async () => {
    const test = harness([france]);
    test.initialize.mockRejectedValueOnce(new Error("blocked"));
    await test.controller.start();
    expect(test.publish).toHaveBeenLastCalledWith({
      status: "error",
      queued: 0,
      unsaved: 1,
    });
    await test.controller.retry();
    expect(test.writer.recordDiscovery).toHaveBeenCalledWith(france);
    test.controller.dispose();
  });
  it("closes late initialization without publishing after unmount", async () => {
    const test = harness();
    let release!: (value: {
      writer: ProgressWriter;
      close: typeof test.close;
    }) => void;
    test.initialize.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const startup = test.controller.start();
    test.controller.dispose();
    const published = test.publish.mock.calls.length;
    release({ writer: test.writer, close: test.close });
    await startup;
    expect(test.close).toHaveBeenCalledOnce();
    expect(test.publish).toHaveBeenCalledTimes(published);
    expect(test.hydrate).not.toHaveBeenCalled();
  });
});
