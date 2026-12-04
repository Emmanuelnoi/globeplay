import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { RankingsWorkbench } from "./rankings-workbench";
import { usePreferencesStore } from "@/stores/preferences-store";
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  read: vi.fn(),
  account: { status: "disabled", user: null as { id: string } | null },
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => mocks.account,
}));
vi.mock("@/lib/rankings/browser-rankings", () => ({
  fetchRankings: mocks.fetch,
  readPublicRankings: mocks.read,
}));
const row = {
  rank: 1,
  displayName: "Explorer ABCD1234",
  score: 300,
  correctAnswers: 3,
  totalQuestions: 3,
  durationMilliseconds: 12000,
  isOwn: false,
};
beforeEach(() => {
  mocks.account.status = "disabled";
  mocks.account.user = null;
  mocks.read.mockReset().mockReturnValue(null);
  mocks.fetch.mockReset().mockImplementation(async (query) => ({
    status: "ready",
    snapshot: { query, rows: [row], ownRank: null, participants: 1 },
    fetchedAt: new Date().toISOString(),
    cached: true,
  }));
  usePreferencesStore.setState({ collapsed: {} });
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});
it("lets anonymous visitors read real public rows and explains units and UTC periods", async () => {
  render(<RankingsWorkbench />);
  await screen.findByRole("table");
  expect(screen.getByText("Explorer ABCD1234")).toBeInTheDocument();
  expect(
    screen.getByRole("columnheader", { name: "Server time (seconds)" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/UTC/, { selector: ".rankings-context" }),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Ranking details", { selector: "summary" }));
  expect(
    screen.getByText(/UTC/, { selector: ".rankings-context" }),
  ).toBeVisible();
  expect(screen.getByText(/00:00 UTC.*end exclusive/)).toBeVisible();
  expect(screen.getAllByRole("combobox")).toHaveLength(1);
  expect(screen.queryByText(/Your position/)).not.toBeInTheDocument();
});
it("retains public rows on refresh failure even when local cache is unavailable", async () => {
  render(<RankingsWorkbench />);
  await screen.findByRole("table");
  mocks.fetch.mockRejectedValueOnce(new Error("Offline"));
  fireEvent.click(screen.getByRole("button", { name: "Refresh rankings" }));
  await screen.findByText(/could not refresh.*snapshot is retained/);
  expect(screen.getByText("Explorer ABCD1234")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Retry rankings" })).toBeEnabled();
});
it("clears own rank and own labels immediately when the verified account changes", async () => {
  mocks.account.status = "ready";
  mocks.account.user = { id: "actor-a" };
  mocks.fetch.mockImplementationOnce(async (query) => ({
    status: "ready",
    snapshot: {
      query,
      rows: [{ ...row, isOwn: true }],
      ownRank: { ...row, isOwn: true },
      participants: 1,
    },
    fetchedAt: new Date().toISOString(),
    cached: true,
  }));
  const view = render(<RankingsWorkbench />);
  await screen.findByText(/Your position: rank 1/);
  expect(screen.getByText("Explorer ABCD1234 (you)")).toBeInTheDocument();
  mocks.fetch.mockImplementationOnce(() => new Promise(() => {}));
  mocks.account.status = "loading";
  mocks.account.user = null;
  view.rerender(<RankingsWorkbench />);
  expect(screen.queryByText(/Your position/)).not.toBeInTheDocument();
  expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument();
});
it("does not confuse unavailable deployment with an empty ranking table", async () => {
  mocks.fetch.mockResolvedValue({ status: "unavailable" });
  render(<RankingsWorkbench />);
  await screen.findByText("Rankings unavailable");
  expect(screen.queryByRole("group", { name: "Ranking period" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Mode" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Refresh rankings" })).toBeNull();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Practice Daily World Challenge" }),
  ).toBeEnabled();
});
it("shows dated offline public snapshots without fetching or exposing private rank", async () => {
  const date = new Date().toISOString().slice(0, 10);
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: false,
  });
  mocks.read.mockReturnValue({
    snapshot: {
      query: {
        mode: "daily-world",
        period: "daily",
        date,
        contentVersion: 1,
        generatorVersion: 1,
        scoringVersion: 1,
        limit: 50,
      },
      rows: [row],
      ownRank: null,
      participants: 1,
    },
    fetchedAt: "2026-10-05T00:00:00.000Z",
  });
  render(<RankingsWorkbench />);
  await screen.findByText(/Offline.*saved public snapshot/);
  expect(
    screen.getByText(/Public snapshot fetched Oct 5, 2026/),
  ).toBeInTheDocument();
  expect(mocks.fetch).not.toHaveBeenCalled();
});
it("ignores stale filter responses without showing unrelated rows", async () => {
  let first: ((value: unknown) => void) | undefined;
  mocks.fetch.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        first = resolve;
      }),
  );
  mocks.fetch.mockImplementationOnce(async (query) => ({
    status: "ready",
    snapshot: { query, rows: [], ownRank: null, participants: 0 },
    fetchedAt: new Date().toISOString(),
    cached: true,
  }));
  render(<RankingsWorkbench />);
  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledOnce());
  const old = mocks.fetch.mock.calls[0][0];
  fireEvent.click(screen.getByRole("radio", { name: "Weekly" }));
  await screen.findByText("No accepted results in this period yet.");
  first!({
    status: "ready",
    snapshot: { query: old, rows: [row], ownRank: null, participants: 1 },
    fetchedAt: new Date().toISOString(),
    cached: true,
  });
  await waitFor(() =>
    expect(screen.queryByText("Explorer ABCD1234")).not.toBeInTheDocument(),
  );
});
