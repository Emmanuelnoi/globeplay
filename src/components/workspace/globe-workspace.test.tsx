import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useWorkspaceStore } from "@/stores/workspace-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { useQuizStore } from "@/stores/quiz-store";

import { GlobeWorkspace } from "./globe-workspace";

describe("GlobeWorkspace", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    window.localStorage.clear();
    usePreferencesStore.setState({
      collapsed: {},
      dirty: {},
      status: "loading",
    });
    useWorkspaceStore.setState({ activeMode: "explore", announcement: "" });
    useExpeditionRouteStore.setState({ active: false, unsaved: false });
    useDiscoveryStore.setState({ records: {} });
    useQuizStore.setState({ session: null, recoveries: [], history: [] });
  });

  it("changes modes without replacing the globe stage", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    const globe = screen.getByRole("group", {
      name: "Globe exploration",
    });

    fireEvent.click(screen.getByRole("button", { name: "Quiz Arcade" }));

    expect(
      await screen.findByRole("heading", { name: "Quiz Arcade" }),
    ).toBeVisible();
    expect(screen.getByRole("group", { name: "Globe exploration" })).toBe(
      globe,
    );
    expect(window.location.search).toBe("?mode=quiz");
    await act(async () => {
      window.dispatchEvent(new Event("globeplay:open-explore"));
    });
    expect(
      await screen.findByRole("heading", { name: "Explore & Compare" }),
    ).toBeVisible();
    expect(screen.getByRole("group", { name: "Globe exploration" })).toBe(
      globe,
    );
    expect(window.location.search).toBe("");
  });

  it("guards new learning entries until the expedition checkpoint is saved", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    act(() => useExpeditionRouteStore.getState().setProgressState(true, true));
    fireEvent.click(screen.getByRole("button", { name: "Your learning" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Preview journey" }));
    expect(window.location.search).toBe("");
    expect(
      screen.getByText(
        /Save your expedition checkpoint before opening another/,
      ),
    ).toBeInTheDocument();
    act(() => useExpeditionRouteStore.getState().setProgressState(true, false));
    fireEvent.click(screen.getByRole("button", { name: "Quick quiz" }));
    expect(
      await screen.findByRole("heading", { name: "Quiz Arcade" }),
    ).toBeVisible();
    expect(window.location.search).toBe("?mode=quiz");
  });

  it("restores the URL mode even when the offline shell defaults to explore", async () => {
    window.history.replaceState({}, "", "/?mode=quiz");
    render(<GlobeWorkspace initialMode="explore" />);
    expect(
      await screen.findByRole("heading", { name: "Quiz Arcade" }),
    ).toBeVisible();
  });

  it("restores validated mode state from browser history", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    window.history.pushState({}, "", "/?mode=expeditions");
    await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));

    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "World Expeditions" }),
      ).toBeVisible(),
    );
  });

  it("remembers collapsed workbench state independently for each mode", async () => {
    render(<GlobeWorkspace initialMode="explore" />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Collapse Explore & Compare workbench",
      }),
    );
    expect(
      screen.getByRole("button", {
        name: "Expand Explore & Compare workbench",
      }),
    ).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: "Quiz Arcade" }));
    expect(
      await screen.findByRole(
        "button",
        {
          name: "Collapse Quiz Arcade workbench",
        },
        { timeout: 10_000 },
      ),
    ).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: "Explore & Compare" }));
    expect(
      await screen.findByRole("button", {
        name: "Expand Explore & Compare workbench",
      }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("returns restored country dismissal to the globe without expanding the dock", async () => {
    window.history.replaceState({}, "", "/?country=FR");
    render(<GlobeWorkspace initialMode="explore" />);
    const card = await screen.findByRole("region", {
      name: "Selected country",
    });
    expect(card.closest(".globe-viewport")).not.toBeNull();
    expect(card.closest(".explore-workbench")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Collapse Explore & Compare workbench",
      }),
    );
    expect(card).toBeVisible();
    fireEvent.keyDown(screen.getByRole("button", { name: "More" }), {
      key: "Escape",
    });
    expect(
      screen.queryByRole("region", { name: "Selected country" }),
    ).toBeNull();
    expect(
      screen.getByRole("group", { name: "Globe exploration" }),
    ).toHaveFocus();
    expect(
      screen.getByRole("button", {
        name: "Expand Explore & Compare workbench",
      }),
    ).toBeVisible();
  });

  it("returns search-origin dismissal to search, reopening a collapsed dock", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Collapse Explore & Compare workbench",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Clear country selection" }),
    );
    await waitFor(() => expect(input).toHaveFocus());
    expect(
      screen.getByRole("button", {
        name: "Collapse Explore & Compare workbench",
      }),
    ).toBeVisible();
  });
});
