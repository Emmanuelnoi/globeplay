import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  GeographyLayers,
  GeographyLayerControls,
} from "./geography-layer-controls";
import { useGeographyLayerStore as store } from "@/stores/geography-layer-store";
import equator from "@/lib/geography/data/equator";
import time from "@/lib/geography/data/time";

beforeEach(() =>
  store.setState({
    selected: [],
    layers: {
      equator: { status: "ready", data: equator },
      time: { status: "ready", data: time },
    },
    expanded: true,
    rendering: "ready",
    storageUnavailable: false,
  }),
);
describe("geography layer text controls", () => {
  it("keeps checkbox focus, exposes complete text without WebGL and clears the active legend", () => {
    store.setState({ rendering: "unavailable" });
    render(<GeographyLayers />);
    expect(screen.getByText(/Globe rendering unavailable/)).toBeVisible();
    const checkbox = screen.getByRole("checkbox", { name: "Equator" });
    checkbox.focus();
    fireEvent.click(checkbox);
    expect(checkbox).toHaveFocus();
    expect(
      screen.getByRole("table", { name: "Equator · 0° latitude" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "Time zones" }));
    const table = screen.getByRole("table", {
      name: "Illustrative solar-time bands",
    });
    expect(within(table).getByText("UTC−12")).toBeVisible();
    expect(within(table).getByText("UTC+12")).toBeVisible();
    expect(screen.getByText(/not civil time-zone boundaries/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear layers" }));
    expect(
      screen.queryByRole("region", { name: "Active geography layer legend" }),
    ).toBeNull();
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveFocus();
  });
  it("retains independent loading/error controls and offers an actionable retry", () => {
    store.setState({
      selected: ["equator", "climate", "mountains"],
      layers: {
        equator: { status: "ready", data: equator },
        climate: { status: "loading" },
        mountains: { status: "error" },
      },
    });
    render(<GeographyLayers />);
    expect(screen.getByText("Loading climate zones…")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Retry mountain ranges" }),
    ).toBeEnabled();
    expect(screen.getByRole("checkbox", { name: "Equator" })).toBeEnabled();
    expect(screen.getByRole("table")).toBeVisible();
  });
  it("explains suppression without rendering dead controls or revealing tables", () => {
    render(
      <GeographyLayerControls
        selected={["equator"]}
        available={["equator"]}
        layers={{ equator: { status: "ready", data: equator } }}
        expanded
        rendering="ready"
        suppressionReason="Explore layers after answering."
        onExpanded={() => {}}
        onToggle={() => {}}
        onClear={() => {}}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByText("Explore layers after answering.")).toBeVisible();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
