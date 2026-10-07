import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  captureProductError,
  captureProductEvent,
  configureObservability,
  setObservabilityConsent,
} from ".";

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
    setObservabilityConsent(true);

    captureProductEvent({ name: "workspace_mode_changed", mode: "rankings" });

    expect(captureEvent).toHaveBeenCalledWith({
      name: "workspace_mode_changed",
      mode: "rankings",
    });
  });

  it("requires explicit consent, revokes immediately, and resets on adapter replacement", () => {
    const captureEvent = vi.fn();
    configureObservability({ captureEvent, captureError: vi.fn() });
    const event = { name: "workspace_mode_changed", mode: "quiz" } as const;
    captureProductEvent(event);
    expect(captureEvent).not.toHaveBeenCalled();
    setObservabilityConsent(true);
    captureProductEvent(event);
    setObservabilityConsent(false);
    captureProductEvent(event);
    expect(captureEvent).toHaveBeenCalledTimes(1);
    setObservabilityConsent(true);
    configureObservability({ captureEvent, captureError: vi.fn() });
    captureProductEvent(event);
    expect(captureEvent).toHaveBeenCalledTimes(1);
  });

  it.each(["email", "ownerId", "answer", "latitude", "camera", "token"])(
    "rejects extra %s fields instead of leaking or silently stripping them",
    (field) => {
      const captureEvent = vi.fn();
      configureObservability({ captureEvent, captureError: vi.fn() });
      setObservabilityConsent(true);
      expect(() =>
        captureProductEvent({
          name: "daily_journey",
          action: "completed",
          source: "device",
          challengeVersion: 1,
          [field]: "private",
        } as never),
      ).toThrow();
      expect(captureEvent).not.toHaveBeenCalled();
    },
  );

  it("sanitizes exception reports and isolates provider failures", () => {
    const captureError = vi.fn();
    configureObservability({
      captureEvent: () => {
        throw new Error("provider");
      },
      captureError,
    });
    captureProductError(new Error("secret"));
    expect(captureError).not.toHaveBeenCalled();
    setObservabilityConsent(true);
    captureProductError(new Error("secret@example.com token=secret"), {
      boundary: "workspace",
      owner: "secret",
    });
    expect(captureError.mock.calls[0][0].message).toBe(
      "Workspace operation failed",
    );
    expect(captureError.mock.calls[0][1]).toEqual({ boundary: "workspace" });
    expect(() =>
      captureProductEvent({ name: "workspace_mode_changed", mode: "quiz" }),
    ).not.toThrow();
  });
});
