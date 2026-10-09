import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { LocalRestore } from "./local-restore";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";

const mocks = vi.hoisted(() => ({ preview: vi.fn(), restore: vi.fn() }));
vi.mock("@/lib/storage/recovery-import", () => ({
  previewLocalRestore: mocks.preview,
  restoreLocalProgress: mocks.restore,
  MAX_BACKUP_BYTES: 12 * 1024 * 1024,
}));
const emptyCounts = Object.fromEntries(
  ["sessions", "stats", "discoveries", "achievements", "outbox"].map((name) => [
    name,
    { added: 0, duplicates: 0, conflicts: 0 },
  ]),
);
beforeEach(() => {
  vi.resetAllMocks();
  useLocalProgressStore.setState({ status: "ready", unsaved: 0 });
  usePreferencesStore.setState({ dirty: {} });
  mocks.preview.mockResolvedValue({
    fingerprint: "preview",
    counts: emptyCounts,
    retained: 0,
    ownership: { added: 1, duplicates: 0, conflicts: 0 },
    excludedAccountEntries: 2,
  });
  mocks.restore.mockResolvedValue(emptyCounts);
});
async function select() {
  const file = new File(["backup"], "backup.json", {
    type: "application/json",
  });
  Object.defineProperty(file, "text", { value: async () => "backup" });
  fireEvent.change(
    screen.getByLabelText("Choose a GlobePlay backup to preview"),
    { target: { files: [file] } },
  );
  return screen.findByRole("button", {
    name: "Confirm restore of missing progress",
  });
}
it("discloses exclusions and permits ownership-only recovery without enabling sync", async () => {
  render(<LocalRestore />);
  const button = await select();
  expect(button).toBeEnabled();
  expect(
    screen.getByText(/2 account entries in this older backup will be skipped/),
  ).toBeVisible();
  expect(screen.getByText(/upload consent are not restored/)).toBeVisible();
  fireEvent.click(button);
  await waitFor(() =>
    expect(mocks.restore).toHaveBeenCalledExactlyOnceWith("backup", "preview"),
  );
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Progress restored",
  );
});
it("blocks confirmation when ownership conflicts exist", async () => {
  mocks.preview.mockResolvedValue({
    fingerprint: "preview",
    counts: emptyCounts,
    retained: 0,
    ownership: { added: 0, duplicates: 0, conflicts: 1 },
    excludedAccountEntries: 0,
  });
  render(<LocalRestore />);
  expect(await select()).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent("Restore is blocked");
  expect(mocks.restore).not.toHaveBeenCalled();
});
it("discards a stale preview on failure without exposing provider details", async () => {
  mocks.restore.mockRejectedValue(new Error("private data"));
  render(<LocalRestore />);
  fireEvent.click(await select());
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Restore was not applied",
  );
  expect(screen.queryByText(/private data/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", {
      name: "Confirm restore of missing progress",
    }),
  ).not.toBeInTheDocument();
  expect(useLocalProgressStore.getState().status).toBe("ready");
});
