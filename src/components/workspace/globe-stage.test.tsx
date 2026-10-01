import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GlobeEngineOptions } from "@/lib/globe/globe-engine.types";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { GlobeStage } from "./globe-stage";

const mock = vi.hoisted(() => ({
  options: [] as GlobeEngineOptions[],
  initialize: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("@/lib/globe/globe-engine", async () => {
  const { WebGLUnavailableError } =
    await import("@/lib/globe/globe-engine.types");
  return {
    WebGLUnavailableError,
    GlobeEngine: class {
      constructor(_host: HTMLElement, options: GlobeEngineOptions) {
        mock.options.push(options);
      }
      initialize = mock.initialize;
      dispose = mock.dispose;
      setCountryInteractionEnabled() {}
      setSelectedCountry() {}
      setComparedCountries() {}
      focusCountry() {}
    },
  };
});
beforeEach(() => {
  mock.options.length = 0;
  mock.initialize.mockReset();
  mock.dispose.mockReset();
  useWorkspaceStore.setState({ activeMode: "explore" });
  useCountryStore.setState({ selectedCountryId: "FRA", focusVersion: 1 });
  useComparisonStore.setState({ countryIds: ["FRA", "JPN"] });
});
describe("globe retry isolation", () => {
  it("only recreates the engine for explicit retry, retaining stores and rejecting stale callbacks", async () => {
    mock.initialize
      .mockRejectedValueOnce(new Error("setup failed"))
      .mockImplementationOnce(() => new Promise(() => {}));
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await screen.findByRole("heading", { name: "Could not load globe" });
    act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
    expect(mock.initialize).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Retry globe" }));
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledTimes(2));
    expect(mock.dispose).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Globe initialization" }),
      ).toHaveFocus(),
    );
    act(() => mock.options[0].onReady?.());
    expect(screen.getByRole("progressbar")).toBeVisible();
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA", "JPN"]);
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    act(() => mock.options[1].onReady?.());
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(
      screen.getByRole("group", { name: "Globe exploration" }),
    ).toHaveFocus();
  });
});
