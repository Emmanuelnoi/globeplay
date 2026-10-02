import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlobeStatusPanel } from "./globe-status-panel";

describe("globe loading and terminal feedback", () => {
  it("shows measured resource progress without a fake globe", () => {
    const { container } = render(
      <GlobeStatusPanel
        status="loading"
        progress={{ stage: "textures", progress: 0.25 }}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(screen.getByRole("heading")).toHaveTextContent(
      "Loading map textures",
    );
    expect(
      screen.getByRole("region", { name: "Globe initialization" }),
    ).toHaveAttribute("tabindex", "0");
    expect(container.querySelector(".globe-fallback")).toBeNull();
  });
  it("uses unknown progress for startup and context recovery", () => {
    const { rerender } = render(
      <GlobeStatusPanel status="loading" progress={null} onRetry={vi.fn()} />,
    );
    expect(screen.getByRole("progressbar")).not.toHaveAttribute(
      "aria-valuenow",
    );
    rerender(
      <GlobeStatusPanel
        status="recovering"
        progress={{ stage: "ready", progress: 1 }}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Restoring globe");
    expect(screen.getByRole("progressbar")).not.toHaveAttribute(
      "aria-valuenow",
    );
  });
  it("distinguishes WebGL unavailability from unexpected errors and offers retry", () => {
    const retry = vi.fn();
    const { rerender } = render(
      <GlobeStatusPanel status="unavailable" progress={null} onRetry={retry} />,
    );
    expect(screen.getByRole("heading")).toHaveTextContent(
      "3D globe unavailable",
    );
    expect(screen.queryByRole("progressbar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry globe" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(
      <GlobeStatusPanel status="error" progress={null} onRetry={retry} />,
    );
    expect(screen.getByRole("heading")).toHaveTextContent(
      "Could not load globe",
    );
    rerender(
      <GlobeStatusPanel status="degraded" progress={null} onRetry={retry} />,
    );
    expect(screen.queryByRole("region")).toBeNull();
  });
});
