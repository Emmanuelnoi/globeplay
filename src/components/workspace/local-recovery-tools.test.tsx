import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useOfflineStore } from "@/stores/offline-store";
import { LocalRecoveryTools } from "./local-recovery-tools";

const initialOffline = useOfflineStore.getState();
afterEach(() => useOfflineStore.setState(initialOffline, true));

it("keeps the progress row mounted when downloads finish or fail so actions do not jump", () => {
  useOfflineStore.setState({
    downloadState: "downloading",
    completed: 3,
    total: 4,
  });
  render(<LocalRecoveryTools />);
  fireEvent.click(screen.getByText("Local data & offline tools"));
  const progress = screen.getByRole("progressbar", {
    name: "Offline download progress",
  });
  const exportButton = screen.getByRole("button", {
    name: "Export local progress",
  });
  act(() =>
    useOfflineStore.setState({ downloadState: "complete", completed: 4 }),
  );
  expect(screen.getByRole("progressbar")).toBe(progress);
  expect(progress).toHaveAttribute("value", "4");
  expect(screen.getByText(/Offline files downloaded/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Export local progress" })).toBe(
    exportButton,
  );
  act(() => useOfflineStore.setState({ downloadState: "failed" }));
  expect(screen.getByRole("progressbar")).toBe(progress);
  expect(screen.getByText(/Offline download interrupted/)).toBeVisible();
});
