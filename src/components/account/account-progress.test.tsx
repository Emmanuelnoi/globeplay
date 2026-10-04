import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { AccountClient } from "@/lib/auth/account";
import { AccountProgress } from "./account-progress";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  status: vi.fn(),
  preview: vi.fn(),
  grant: vi.fn(),
  pause: vi.fn(),
  refresh: vi.fn(),
  syncNow: vi.fn(),
  exportData: vi.fn(),
  close: vi.fn(),
  deletionPolicy: vi.fn(),
  deleteAccount: vi.fn(),
  retryFailed: vi.fn(),
}));
vi.mock("@/lib/sync/browser-account-progress", () => ({
  openBrowserAccountProgress: mocks.open,
}));
const client = {} as AccountClient;
const state = {
  enabled: false,
  pending: 0,
  blocked: 0,
  online: true,
  snapshot: null,
  phase: "paused",
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.status.mockResolvedValue(state);
  mocks.deletionPolicy.mockResolvedValue({ available: false });
  mocks.preview.mockResolvedValue({
    quizzes: [
      {
        sessionId: "quiz-a",
        mode: "capital-match",
        completedAt: "2026-10-03T00:00:00Z",
        questionCount: 10,
        practice: false,
      },
    ],
    unsupported: 1,
    assignedElsewhere: 2,
  });
  mocks.open.mockResolvedValue({ ...mocks });
});
it("never adopts on mount or selection and requires explicit unchecked consent", async () => {
  render(<AccountProgress ownerId="a" client={client} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Review cloud sync" }),
  );
  const boxes = await screen.findAllByRole("checkbox");
  expect(boxes.every((b) => !(b as HTMLInputElement).checked)).toBe(true);
  const confirm = screen.getByRole("button", {
    name: "Enable sync and add selected quizzes",
  });
  expect(confirm).toBeDisabled();
  fireEvent.click(boxes[0]);
  expect(mocks.grant).not.toHaveBeenCalled();
  fireEvent.click(boxes[1]);
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(mocks.grant).toHaveBeenCalledExactlyOnceWith({
      sessionIds: ["quiz-a"],
      confirmFutureProgress: true,
    }),
  );
  expect(mocks.refresh).not.toHaveBeenCalled();
});
it("cancel review leaves permission and local history untouched", async () => {
  render(<AccountProgress ownerId="a" client={client} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Review cloud sync" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Cancel review" }));
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(mocks.grant).not.toHaveBeenCalled();
  expect(mocks.pause).not.toHaveBeenCalled();
});
it("status events do not start uploads or fetch account history", async () => {
  render(<AccountProgress ownerId="a" client={client} />);
  await screen.findByRole("button", { name: "Review cloud sync" });
  await act(async () =>
    window.dispatchEvent(new Event("globeplay:account-progress-changed")),
  );
  expect(mocks.status).toHaveBeenCalledTimes(2);
  expect(mocks.refresh).not.toHaveBeenCalled();
  expect(mocks.syncNow).not.toHaveBeenCalled();
});
it("closes late controllers and ignores previous account results", async () => {
  let done: (value: unknown) => void = () => {};
  mocks.open.mockReturnValueOnce(
    new Promise((resolve) => {
      done = resolve;
    }),
  );
  const view = render(<AccountProgress ownerId="a" client={client} />);
  await waitFor(() => expect(mocks.open).toHaveBeenCalledOnce());
  view.rerender(<AccountProgress ownerId="b" client={client} />);
  await screen.findByRole("button", { name: "Review cloud sync" });
  await act(async () => done({ ...mocks }));
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.status).toHaveBeenCalledOnce();
});
it("account Passport never substitutes guest totals or unknown legacy accuracy", async () => {
  render(<AccountProgress ownerId="a" client={client} passportOnly />);
  expect(
    await screen.findByText(/No cached account history yet/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Review cloud sync" }),
  ).not.toBeInTheDocument();
});
it("only retries failed uploads after an explicit action and warns conflicts are not overwritten", async () => {
  mocks.status.mockResolvedValue({
    ...state,
    enabled: true,
    blocked: 2,
    phase: "attention",
  });
  render(<AccountProgress ownerId="a" client={client} />);
  const retry = await screen.findByRole("button", {
    name: "Retry failed uploads",
  });
  expect(mocks.retryFailed).not.toHaveBeenCalled();
  expect(
    screen.getByText(/Conflicting saved records are not overwritten/),
  ).toBeVisible();
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.retryFailed).toHaveBeenCalledOnce());
});
