import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { AccountPrompt } from "./account-prompt";
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  user: null as null | { id: string },
}));
vi.mock("./use-account", () => ({
  useAccount: () => ({ status: "ready", user: mocks.user }),
}));
vi.mock("@/lib/passport/device-passport", () => ({
  readDevicePassport: mocks.read,
}));
beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.user = null;
  mocks.read.mockResolvedValue({ completedQuizzes: 1, countryCount: 0 });
});
it("offers a non-blocking optional prompt after a quiz and remembers dismissal", async () => {
  const open = vi.fn();
  const view = render(<AccountPrompt onOpenAccount={open} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Explore account options" }),
  );
  expect(open).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  view.unmount();
  render(<AccountPrompt onOpenAccount={open} />);
  await act(async () => {});
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
});
it("shows the independent ten-country prompt and hides all prompts for verified members", async () => {
  mocks.read.mockResolvedValue({ completedQuizzes: 0, countryCount: 10 });
  const view = render(<AccountPrompt onOpenAccount={vi.fn()} />);
  expect(await screen.findByText(/explored ten countries/)).toBeVisible();
  mocks.user = { id: "a" };
  view.rerender(<AccountPrompt onOpenAccount={vi.fn()} />);
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
});
it("Passport entry does not read or adopt shared device history", async () => {
  render(<AccountPrompt context="passport" onOpenAccount={vi.fn()} />);
  expect(
    await screen.findByText(/Passport works without an account/),
  ).toBeVisible();
  expect(mocks.read).not.toHaveBeenCalled();
});
