import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useWorkspaceStore } from "@/stores/workspace-store";

import { GlobeWorkspace } from "./globe-workspace";

describe("GlobeWorkspace", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    window.localStorage.clear();
    useWorkspaceStore.setState({ activeMode: "explore", announcement: "" });
  });

  it("changes modes without replacing the globe stage", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    const globe = screen.getByRole("img", {
      name: /stylized globe preview/i,
    });

    fireEvent.click(screen.getByRole("button", { name: "Quiz Arcade" }));

    expect(
      await screen.findByRole("heading", { name: "Quiz Arcade" }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: /stylized globe preview/i })).toBe(
      globe,
    );
    expect(window.location.search).toBe("?mode=quiz");
  });

  it("restores validated mode state from browser history", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    window.history.pushState({}, "", "/?mode=expeditions");
    window.dispatchEvent(new PopStateEvent("popstate"));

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
      await screen.findByRole("button", {
        name: "Collapse Quiz Arcade workbench",
      }),
    ).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: "Explore & Compare" }));
    expect(
      await screen.findByRole("button", {
        name: "Expand Explore & Compare workbench",
      }),
    ).toHaveAttribute("aria-expanded", "false");
  });
});
