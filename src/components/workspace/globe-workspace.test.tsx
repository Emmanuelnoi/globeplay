import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useWorkspaceStore } from "@/stores/workspace-store";

import { GlobeWorkspace } from "./globe-workspace";

describe("GlobeWorkspace", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    useWorkspaceStore.setState({ activeMode: "explore", announcement: "" });
  });

  it("changes modes without replacing the globe stage", async () => {
    render(<GlobeWorkspace initialMode="explore" />);
    const globe = screen.getByRole("img", {
      name: /globe engine placeholder/i,
    });

    fireEvent.click(screen.getByRole("button", { name: "Quiz Arcade" }));

    expect(
      await screen.findByRole("heading", { name: "Quiz Arcade" }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: /globe engine placeholder/i })).toBe(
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
});
