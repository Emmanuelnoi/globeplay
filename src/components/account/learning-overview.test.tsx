import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useQuizStore } from "@/stores/quiz-store";
import { LearningOverview } from "./learning-overview";

const mocks = vi.hoisted(() => ({ read: vi.fn(), journeys: vi.fn() }));
const account = vi.hoisted(() => ({
  status: "disabled",
  user: null as null | { id: string },
}));
vi.mock("./use-account", () => ({ useAccount: () => account }));
vi.mock("@/lib/passport/device-passport", () => ({
  readDevicePassport: mocks.read,
}));
vi.mock("@/lib/expeditions/progress-repository", () => ({
  listExpeditionProgress: mocks.journeys,
}));
beforeEach(() => {
  account.status = "disabled";
  account.user = null;
  mocks.read.mockReset().mockResolvedValue({
    countryCount: 0,
    countryTotal: 239,
    completedQuizzes: 0,
    nextGoal: "Explore your first country.",
    nextAction: "explore",
  });
  mocks.journeys.mockReset().mockResolvedValue([]);
  useQuizStore.setState({
    initialize: vi.fn().mockResolvedValue(undefined),
    recoveries: [],
    history: [],
    session: null,
  });
});

it("does not advertise device journey recovery into a signed-in account's route space", async () => {
  account.status = "ready";
  account.user = { id: "account-a" };
  mocks.journeys.mockResolvedValue([
    { packId: "capital-relay", contentVersion: 2, completed: false },
  ]);
  render(<LearningOverview onNavigate={vi.fn()} onOpenPassport={vi.fn()} />);
  await screen.findByRole("button", { name: "Explore a country" });
  expect(
    screen.queryByRole("button", { name: "Continue Capital Relay" }),
  ).toBeNull();
});

it("offers a useful guest first step without account prompts or combined totals", async () => {
  const navigate = vi.fn();
  render(<LearningOverview onNavigate={navigate} onOpenPassport={vi.fn()} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Explore a country" }),
  );
  expect(navigate).toHaveBeenCalledWith({ kind: "explore" });
  expect(mocks.journeys).toHaveBeenCalledWith("device");
  expect(screen.getByText("0/239")).toBeVisible();
  expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
});

it("only advertises compatible unfinished device journeys and opens their existing recovery flow", async () => {
  mocks.journeys.mockResolvedValue([
    { packId: "wonders-of-the-world", contentVersion: 1, completed: false },
    { packId: "capital-relay", contentVersion: 2, completed: false },
  ]);
  const navigate = vi.fn();
  render(<LearningOverview onNavigate={navigate} onOpenPassport={vi.fn()} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Continue Capital Relay" }),
  );
  expect(navigate).toHaveBeenCalledWith({
    kind: "expedition",
    id: "capital-relay",
  });
  expect(screen.queryByText(/Continue Wonders/)).toBeNull();
});

it("removes stale next-step claims after refresh failure and supports retry without deleting history", async () => {
  render(<LearningOverview onNavigate={vi.fn()} onOpenPassport={vi.fn()} />);
  await screen.findByRole("button", { name: "Explore a country" });
  mocks.read.mockRejectedValueOnce(new Error("Storage unavailable"));
  act(() => window.dispatchEvent(new Event("globeplay:progress-restored")));
  await screen.findByRole("alert");
  expect(
    screen.queryByRole("button", { name: "Explore a country" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry learning progress" }),
  );
  expect(
    await screen.findByRole("button", { name: "Explore a country" }),
  ).toBeVisible();
});
