import { beforeEach, describe, expect, it, vi } from "vitest";

import { captureProductEvent, configureObservability } from ".";

describe("privacy-safe observability", () => {
  beforeEach(() => configureObservability());

  it("is disabled by default", () => {
    expect(() =>
      captureProductEvent({ name: "workspace_mode_changed", mode: "quiz" }),
    ).not.toThrow();
  });

  it("forwards only validated product events", () => {
    const captureEvent = vi.fn();
    configureObservability({ captureEvent, captureError: vi.fn() });

    captureProductEvent({ name: "workspace_mode_changed", mode: "rankings" });

    expect(captureEvent).toHaveBeenCalledWith({
      name: "workspace_mode_changed",
      mode: "rankings",
    });
  });
});
