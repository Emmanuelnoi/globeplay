import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { AccountClient } from "@/lib/auth/account";
import { SyncStatus } from "./sync-status";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  status: vi.fn(),
  save: vi.fn(),
  close: vi.fn(),
}));
vi.mock("@/lib/sync/browser-status", () => ({
  openBrowserSyncStatus: mocks.open,
}));
const client = {} as AccountClient;
const state = {
  consent: false,
  pending: 2,
  blocked: 1,
  writesEnabled: false as const,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.status.mockResolvedValue(state);
  mocks.save.mockResolvedValue({ ...state, consent: true });
  mocks.open.mockResolvedValue({
    status: mocks.status,
    setConsent: mocks.save,
    close: mocks.close,
  });
});
it("defaults unchecked and only saves a preference after an explicit change", async () => {
  render(<SyncStatus ownerId="a" client={client} />);
  const checkbox = await screen.findByRole("checkbox");
  expect(checkbox).not.toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent(
    "2 pending · 1 need attention",
  );
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.click(checkbox);
  await waitFor(() => expect(checkbox).toBeChecked());
  expect(mocks.save).toHaveBeenCalledExactlyOnceWith(true);
  expect(screen.getByText(/not permission to upload/)).toBeVisible();
});
it("prevents duplicate changes while saving and never shows provider details", async () => {
  let reject: (reason: unknown) => void = () => {};
  mocks.save.mockReturnValue(
    new Promise((_done, fail) => {
      reject = fail;
    }),
  );
  render(<SyncStatus ownerId="a" client={client} />);
  const checkbox = await screen.findByRole("checkbox");
  fireEvent.click(checkbox);
  expect(checkbox).toBeDisabled();
  fireEvent.click(checkbox);
  expect(mocks.save).toHaveBeenCalledOnce();
  await act(async () => reject(new Error("private token")));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /couldn’t be verified/,
  );
  expect(screen.queryByText(/private token/)).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry sync settings" }));
  expect(await screen.findByRole("checkbox")).not.toBeChecked();
});
it("closes a controller that finishes opening after unmount", async () => {
  let resolve: (value: unknown) => void = () => {};
  mocks.open.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { unmount } = render(<SyncStatus ownerId="a" client={client} />);
  await waitFor(() => expect(mocks.open).toHaveBeenCalledOnce());
  unmount();
  await act(async () =>
    resolve({
      status: mocks.status,
      setConsent: mocks.save,
      close: mocks.close,
    }),
  );
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.status).not.toHaveBeenCalled();
});
it("ignores an old account’s delayed result after a keyed account switch", async () => {
  let resolve: (value: unknown) => void = () => {};
  mocks.status.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { rerender } = render(
    <SyncStatus key="a" ownerId="a" client={client} />,
  );
  await waitFor(() => expect(mocks.status).toHaveBeenCalledOnce());
  mocks.status.mockResolvedValue({ ...state, pending: 0, blocked: 0 });
  rerender(<SyncStatus key="b" ownerId="b" client={client} />);
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("0 pending"),
  );
  await act(async () => resolve({ ...state, pending: 99 }));
  expect(screen.getByRole("status")).not.toHaveTextContent("99");
  expect(mocks.close).toHaveBeenCalledOnce();
});
