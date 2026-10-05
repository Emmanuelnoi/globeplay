import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { GlobeWorkspace } from "./globe-workspace";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
vi.mock("./use-local-progress", () => ({ useLocalProgress: () => {} }));
vi.mock("./use-comparison-url", () => ({ useComparisonUrl: () => {} }));
vi.mock("./globe-stage", () => ({ GlobeStage: () => <div>Globe</div> }));
vi.mock("./mode-workbench", () => ({
  ModeWorkbench: () => <div>Workbench</div>,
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
