import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { WorkspaceNotifications } from "./workspace-notifications";
import { useNotificationStore } from "@/stores/notification-store";
const first = {
  id: "first",
  key: "first",
  title: "Saved learning",
  message: "First saved notice",
  kind: "success" as const,
};
const second = {
  id: "second",
  key: "second",
  title: "Achievement unlocked",
  message: "Second saved notice",
  kind: "achievement" as const,
};
beforeEach(() =>
  useNotificationStore.setState({
    items: [first, second],
    error: null,
    pendingId: null,
    hydrateAchievements: vi.fn().mockResolvedValue(undefined),
    acknowledge: async (id) => {
      useNotificationStore.setState({ pendingId: id });
      await Promise.resolve();
      useNotificationStore.setState((state) => ({
        items: state.items.filter((item) => item.id !== id),
        pendingId: null,
      }));
    },
  }),
);
it("presents one polite notice, retains the queue through mode changes, and acknowledges explicitly", async () => {
  const view = render(
    <div data-mode="explore">
      <WorkspaceNotifications />
    </div>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("First saved notice");
  expect(screen.queryByText("Second saved notice")).not.toBeInTheDocument();
  view.rerender(
    <div data-mode="rankings">
      <WorkspaceNotifications />
    </div>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("First saved notice");
  fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
  await screen.findByText("Second saved notice");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Dismiss notification" }),
    ).toHaveFocus(),
  );
  expect(useNotificationStore.getState().items).toHaveLength(1);
});
it("keeps the visible achievement and exposes retry when durable acknowledgement fails", async () => {
  useNotificationStore.setState({
    items: [second],
    acknowledge: async () => {
      useNotificationStore.setState({ error: "Could not save dismissal." });
    },
  });
  render(<WorkspaceNotifications />);
  fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
  await screen.findByRole("alert");
  expect(screen.getByText("Second saved notice")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("retry");
});
it("hydrates only discrete progress events, not route or camera changes", () => {
  render(<WorkspaceNotifications />);
  const hydrate = useNotificationStore.getState().hydrateAchievements;
  expect(hydrate).toHaveBeenCalledOnce();
  window.dispatchEvent(new Event("globeplay:achievements-changed"));
  window.dispatchEvent(new Event("globeplay:progress-restored"));
  window.dispatchEvent(new Event("globeplay:camera-changed"));
  expect(hydrate).toHaveBeenCalledTimes(3);
});
