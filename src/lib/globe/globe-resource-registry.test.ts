import { describe, expect, it, vi } from "vitest";

import { GlobeResourceRegistry } from "./globe-resource-registry";

describe("GlobeResourceRegistry", () => {
  it("disposes shared resources exactly once and is idempotent", () => {
    const registry = new GlobeResourceRegistry();
    const resource = { dispose: vi.fn() };

    registry.track(resource);
    registry.track(resource);
    registry.dispose();
    registry.dispose();

    expect(resource.dispose).toHaveBeenCalledTimes(1);
  });

  it("continues cleanup after a resource throws", () => {
    const registry = new GlobeResourceRegistry();
    const cleanup = vi.fn();
    const healthyResource = { dispose: vi.fn() };
    const failingResource = {
      dispose: vi.fn(() => {
        throw new Error("dispose failed");
      }),
    };

    registry.addCleanup(cleanup);
    registry.track(healthyResource);
    registry.track(failingResource);

    expect(registry.dispose()).toHaveLength(1);
    expect(cleanup).toHaveBeenCalledOnce();
    expect(healthyResource.dispose).toHaveBeenCalledOnce();
    expect(failingResource.dispose).toHaveBeenCalledOnce();
  });
});
