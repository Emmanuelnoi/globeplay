import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ExpeditionStamps } from "./expedition-stamps";

const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/expeditions/progress-repository", () => ({
  listExpeditionProgress: mocks.read,
}));
const summary = {
  packId: "fixture",
  contentVersion: 1,
  completedStops: 3,
  totalStops: 3,
  completed: true,
  stamp: {
    id: "fixture",
    title: "Synthetic stamp",
    mark: "capital",
    description: "Synthetic description",
    earnedAt: "2026-10-05T00:00:00.000Z",
  },
};
beforeEach(() => {
  mocks.read.mockReset();
});
it("shows committed local stamps once per lineage and updates after a journey save", async () => {
  mocks.read.mockResolvedValue([summary, { ...summary, contentVersion: 2 }]);
  render(<ExpeditionStamps owner="device" />);
  expect(
    await screen.findByText("Synthetic stamp · Earned"),
  ).toBeInTheDocument();
  expect(screen.getAllByText("Synthetic stamp · Earned")).toHaveLength(1);
  expect(screen.getByText("Synthetic description")).toBeInTheDocument();
  mocks.read.mockResolvedValue([]);
  act(() => {
    window.dispatchEvent(new Event("globeplay:expedition-saved"));
  });
  expect(
    await screen.findByText(
      "Complete a World Expedition to earn your first stamp.",
    ),
  ).toBeInTheDocument();
});
it("ignores a previous owner's late load after namespace changes", async () => {
  let resolve: (value: unknown[]) => void = () => {};
  mocks.read
    .mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    )
    .mockResolvedValueOnce([]);
  const view = render(<ExpeditionStamps owner="device" />);
  await waitFor(() => expect(mocks.read).toHaveBeenCalledWith("device"));
  view.rerender(
    <ExpeditionStamps owner="account:00000000-0000-4000-8000-000000000001" />,
  );
  expect(
    await screen.findByText(
      "Complete a World Expedition to earn your first stamp.",
    ),
  ).toBeInTheDocument();
  await act(async () => {
    resolve([summary]);
  });
  expect(
    screen.queryByText("Synthetic stamp · Earned"),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/not yet cloud-synced/)).toBeInTheDocument();
});
it("offers a retry without claiming corrupt or unavailable storage is empty", async () => {
  mocks.read.mockRejectedValue(new Error("Unavailable"));
  render(<ExpeditionStamps owner="device" />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Existing progress is retained",
  );
  expect(
    screen.getByRole("button", { name: "Retry stamps" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Complete a World Expedition to earn your first stamp."),
  ).not.toBeInTheDocument();
});
