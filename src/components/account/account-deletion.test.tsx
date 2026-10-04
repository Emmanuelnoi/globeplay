import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { BrowserAccountProgress } from "@/lib/sync/browser-account-progress";
import { AccountDeletion } from "./account-deletion";
const policy = vi.fn();
const remove = vi.fn();
const controller = {
  deletionPolicy: policy,
  deleteAccount: remove,
} as unknown as BrowserAccountProgress;
beforeEach(() => {
  vi.resetAllMocks();
  policy.mockResolvedValue({
    available: true,
    scope: "shared-account",
    confirmation: "DELETE SHARED ACCOUNT",
    requiresPassword: true,
  });
  remove.mockResolvedValue({ deleted: true, deviceCleanup: true });
});
it("fails closed by default and never invokes deletion while reading availability", async () => {
  policy.mockResolvedValue({ available: false });
  render(<AccountDeletion controller={controller} />);
  expect(await screen.findByText(/Deletion is unavailable/)).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(remove).not.toHaveBeenCalled();
});
it("requires exact typed confirmation, password and unchecked impact consent; cancel is inert", async () => {
  render(<AccountDeletion controller={controller} />);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Review shared account deletion",
    }),
  );
  const submit = screen.getByRole("button", {
    name: "Permanently delete shared account",
  });
  expect(submit).toBeDisabled();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.change(screen.getByLabelText("Type DELETE SHARED ACCOUNT"), {
    target: { value: "DELETE SHARED ACCOUNT" },
  });
  fireEvent.change(screen.getByLabelText("Current account password"), {
    target: { value: "synthetic-test-password" },
  });
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(submit).toBeEnabled();
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel deletion" }));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Review shared account deletion" }),
  );
  expect(screen.getByLabelText("Current account password")).toHaveValue("");
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});
it("single-flights deletion, clears password after failure and suppresses raw server details", async () => {
  let reject: (reason: unknown) => void = () => {};
  remove.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  render(<AccountDeletion controller={controller} />);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Review shared account deletion",
    }),
  );
  fireEvent.change(screen.getByLabelText("Type DELETE SHARED ACCOUNT"), {
    target: { value: "DELETE SHARED ACCOUNT" },
  });
  fireEvent.change(screen.getByLabelText("Current account password"), {
    target: { value: "synthetic-test-password" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Permanently delete shared account" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Permanently delete shared account" }),
  );
  expect(remove).toHaveBeenCalledOnce();
  await act(async () => reject(new Error("raw private token")));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Deletion could not be confirmed",
  );
  expect(screen.getByLabelText("Current account password")).toHaveValue("");
  expect(screen.queryByText(/raw private token/)).not.toBeInTheDocument();
});
it("reports failed cached account cleanup without claiming the whole device was cleared", async () => {
  remove.mockResolvedValue({ deleted: true, deviceCleanup: false });
  render(<AccountDeletion controller={controller} />);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Review shared account deletion",
    }),
  );
  fireEvent.change(screen.getByLabelText("Type DELETE SHARED ACCOUNT"), {
    target: { value: "DELETE SHARED ACCOUNT" },
  });
  fireEvent.change(screen.getByLabelText("Current account password"), {
    target: { value: "synthetic-test-password" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Permanently delete shared account" }),
  );
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "cached account files may remain",
    ),
  );
});
