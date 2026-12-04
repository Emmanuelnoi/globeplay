import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ReviewWorkbench } from "./review-workbench";
import { useQuizStore } from "@/stores/quiz-store";
import { usePreferencesStore } from "@/stores/preferences-store";
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  record: vi.fn(),
  close: vi.fn(),
}));
vi.mock("@/lib/learning/review", () => ({
  readDeviceReview: mocks.read,
  recordReview: mocks.record,
}));
vi.mock("@/lib/storage/database", () => ({
  openProgressDatabase: async () => ({ close: mocks.close }),
}));
const item = {
  id: "fixture",
  concept: "capital:FRA",
  completedAt: 1000,
  dueAt: 2000,
  revision: "",
  attempts: 0,
  recalledLater: false,
  question: {
    id: "q1",
    type: "capital-match",
    prompt: "What is the capital of France?",
    choices: ["Paris", "Lyon"],
    correctAnswer: "Paris",
    explanation: "Paris is the capital of France.",
    concept: "capital:FRA",
    metadata: { countryId: "FRA", countryName: "France" },
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue([item]);
  mocks.record.mockResolvedValue({
    correct: true,
    item: { ...item, recalledLater: true, dueAt: Date.now() + 86400000 },
  });
  useQuizStore.setState({ session: null });
  usePreferencesStore.setState({ collapsed: {} });
});
it("retains the same answer/receipt on retry and reveals feedback only after a committed review", async () => {
  mocks.record.mockRejectedValueOnce(new Error("Quota"));
  render(<ReviewWorkbench onExit={vi.fn()} />);
  fireEvent.click(await screen.findByRole("radio", { name: "Paris" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm review answer" }),
  );
  await screen.findByRole("alert");
  expect(screen.queryByText("Correct recall")).toBeNull();
  expect(screen.getByRole("radio", { name: "Lyon" })).toBeDisabled();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Confirm review answer" }),
    ).toBeEnabled(),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm review answer" }),
  );
  expect(await screen.findByText("Correct recall")).toBeVisible();
  expect(mocks.record.mock.calls[0][1]).toEqual(mocks.record.mock.calls[1][1]);
  expect(screen.getByText("Paris is the capital of France.")).toBeVisible();
  expect(mocks.close).toHaveBeenCalledTimes(2);
});
it("offers a safe retry when the queue cannot load", async () => {
  mocks.read.mockRejectedValueOnce(new Error("Storage"));
  render(<ReviewWorkbench onExit={vi.fn()} />);
  await screen.findByRole("alert");
  expect(
    screen.queryByRole("button", { name: "Confirm review answer" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Refresh review queue" }));
  expect(await screen.findByRole("radio", { name: "Paris" })).toBeVisible();
});
