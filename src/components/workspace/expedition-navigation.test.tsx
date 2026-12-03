import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { GlobeWorkspace } from "./globe-workspace";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { useGeographyLayerStore } from "@/stores/geography-layer-store";
vi.mock("./use-local-progress", () => ({ useLocalProgress: () => {} }));
vi.mock("./use-comparison-url", () => ({ useComparisonUrl: () => {} }));
vi.mock("./globe-stage", () => ({ GlobeStage: () => <div>Globe</div> }));
vi.mock("./mode-workbench", () => ({
  ModeWorkbench: ({ mode }: { mode: string }) => (
    <div data-rendered-mode={mode}>Workbench</div>
  ),
}));
vi.mock("./account-dialog", () => ({ AccountDialog: () => null }));
vi.mock("../account/account-prompt", () => ({ AccountPrompt: () => null }));
vi.mock("./primary-navigation", () => ({
  PrimaryNavigation: ({
    onModeChange,
  }: {
    onModeChange: (mode: "quiz") => void;
  }) => <button onClick={() => onModeChange("quiz")}>Change mode</button>,
}));
beforeEach(() => {
  window.history.replaceState(
    null,
    "",
    "/?mode=expeditions&expedition=fixture",
  );
  useWorkspaceStore.setState({ activeMode: "expeditions", announcement: "" });
  useExpeditionRouteStore.setState({ active: false, unsaved: false });
  useGeographyLayerStore.setState({ selected: [], expanded: false });
});
it("server-renders the requested mode without mutating another request's client store", () => {
  useWorkspaceStore.setState({ activeMode: "explore" });
  expect(renderToString(<GlobeWorkspace initialMode="quiz" />)).toContain(
    'data-rendered-mode="quiz"',
  );
  expect(
    renderToString(<GlobeWorkspace initialMode="expeditions" />),
  ).toContain('data-rendered-mode="expeditions"');
  expect(useWorkspaceStore.getState().activeMode).toBe("explore");
});
it("opens relevant teaching layers only after the checkpoint is saved", async () => {
  render(<GlobeWorkspace initialMode="expeditions" />);
  act(() => useExpeditionRouteStore.getState().setProgressState(true, true));
  const open = () =>
    window.dispatchEvent(
      new CustomEvent("globeplay:explore-layers", {
        detail: { ids: ["time", "invalid"] },
      }),
    );
  act(open);
  expect(useWorkspaceStore.getState().activeMode).toBe("expeditions");
  expect(useGeographyLayerStore.getState().selected).toEqual([]);
  act(() => useExpeditionRouteStore.getState().setProgressState(true, false));
  await act(async () => {
    open();
  });
  expect(useWorkspaceStore.getState().activeMode).toBe("explore");
  expect(useGeographyLayerStore.getState().selected).toEqual(["time"]);
  expect(useGeographyLayerStore.getState().expanded).toBe(true);
});
it("blocks mode and browser history changes during an unsaved checkpoint, then permits saved exits", () => {
  render(<GlobeWorkspace initialMode="expeditions" />);
  act(() => useExpeditionRouteStore.getState().setProgressState(true, true));
  fireEvent.click(screen.getByRole("button", { name: "Change mode" }));
  expect(useWorkspaceStore.getState().activeMode).toBe("expeditions");
  expect(screen.getByRole("status")).toHaveTextContent("Retry saving");
  act(() => {
    window.history.replaceState(null, "", "/?mode=quiz");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(window.location.search).toContain("expedition=fixture");
  act(() => useExpeditionRouteStore.getState().setProgressState(true, false));
  fireEvent.click(screen.getByRole("button", { name: "Change mode" }));
  expect(useWorkspaceStore.getState().activeMode).toBe("quiz");
});
it("opens Daily instead of a game left in the URL", () => {
  window.history.replaceState(null, "", "/?mode=quiz&game=disaster");
  render(<GlobeWorkspace initialMode="quiz" />);
  act(() => {
    window.dispatchEvent(new CustomEvent("globeplay:open-daily"));
  });
  const query = new URL(window.location.href).searchParams;
  expect(query.get("daily")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(query.has("game")).toBe(false);
});
