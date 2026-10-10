import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AccountPanel } from "./account-panel";
import { PasswordForm } from "./password-form";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  refresh: vi.fn(),
  fetch: vi.fn(),
  status: "ready",
  user: null as null | { id: string; email: string; displayName: string },
}));
vi.mock("./use-account", () => ({
  useAccount: () => ({
    status: mocks.status,
    user: mocks.user,
    refresh: mocks.refresh,
    client: {
      auth: {
        signInWithPassword: mocks.signIn,
        updateUser: mocks.update,
        signOut: mocks.signOut,
        getUser: mocks.getUser,
      },
    },
  }),
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.status = "ready";
  mocks.user = null;
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.fetch.mockResolvedValue(new Response(null, { status: 200 }));
  mocks.signIn.mockResolvedValue({ error: null });
  mocks.update.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.getUser.mockResolvedValue({
    data: {
      user: {
        id: "user-a",
        email: "a@example.test",
        user_metadata: { display_name: "Explorer A" },
      },
    },
    error: null,
  });
});
afterEach(() => vi.unstubAllGlobals());
it("keeps anonymous play available without configured accounts", () => {
  mocks.status = "disabled";
  render(<AccountPanel />);
  expect(screen.getByText(/Accounts aren’t configured/)).toBeVisible();
  expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  expect(screen.getByText(/exploring and playing locally/)).toBeVisible();
});
it("shows labelled account flows and a neutral reset action", () => {
  render(<AccountPanel />);
  expect(screen.getByLabelText("Email")).toBeVisible();
  expect(screen.getByLabelText("Password")).toHaveAttribute(
    "autocomplete",
    "current-password",
  );
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getByLabelText("Password")).toHaveAttribute(
    "autocomplete",
    "new-password",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send reset link" })).toBeVisible();
});
it("blocks duplicate submission, clears passwords, and focuses safe feedback", async () => {
  let resolve: (value: { error: null }) => void = () => {};
  mocks.signIn.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  render(<AccountPanel />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "a@example.test" },
  });
  const password = screen.getByLabelText("Password");
  fireEvent.change(password, { target: { value: "existing-password" } });
  const form = password.closest("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(mocks.signIn).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("button", { name: "Please wait…" })).toBeDisabled();
  resolve({ error: null });
  await waitFor(() => expect(password).toHaveValue(""));
  await waitFor(() => expect(screen.getByRole("status")).toHaveFocus());
});
it("exposes safe errors and lets users retry", async () => {
  mocks.signIn.mockResolvedValue({
    error: { code: "invalid_credentials", message: "private token" },
  });
  render(<AccountPanel />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "a@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "wrong-password" },
  });
  fireEvent.submit(screen.getByLabelText("Password").closest("form")!);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Email or password is incorrect.",
  );
  expect(screen.queryByText(/private token/)).not.toBeInTheDocument();
});
it("renders signed-in account controls and uses local sign-out", async () => {
  mocks.user = {
    id: "user-a",
    email: "a@example.test",
    displayName: "Explorer A",
  };
  render(<AccountPanel />);
  expect(screen.getByRole("heading", { name: "Explorer A" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() =>
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" }),
  );
});
it("uses unique signed-in sibling keys and resets profile edits on account switch", () => {
  const errors = vi.spyOn(console, "error");
  try {
    mocks.user = {
      id: "user-a",
      email: "a@example.test",
      displayName: "Explorer A",
    };
    const { rerender } = render(<AccountPanel />);
    fireEvent.click(screen.getByText("Edit profile"));
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Unsaved A edit" },
    });
    mocks.user = {
      id: "user-b",
      email: "b@example.test",
      displayName: "Explorer B",
    };
    rerender(<AccountPanel />);
    fireEvent.click(screen.getByText("Edit profile"));
    expect(screen.getByLabelText("Display name")).toHaveValue("Explorer B");
    expect(screen.queryByText("a@example.test")).not.toBeInTheDocument();
    expect(
      errors.mock.calls.some((args) =>
        args.some((arg) =>
          String(arg).includes("Encountered two children with the same key"),
        ),
      ),
    ).toBe(false);
  } finally {
    errors.mockRestore();
  }
});
it("password recovery requires a verified user and confirmation before updating", async () => {
  const { rerender } = render(<PasswordForm />);
  expect(screen.getByText(/Open a fresh password reset link/)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Update password" }),
  ).not.toBeInTheDocument();
  mocks.user = {
    id: "user-a",
    email: "a@example.test",
    displayName: "Explorer A",
  };
  rerender(<PasswordForm />);
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: "long-enough-password" },
  });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: "different-password" },
  });
  fireEvent.submit(screen.getByLabelText("New password").closest("form")!);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The passwords do not match.",
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: "long-enough-password" },
  });
  fireEvent.submit(screen.getByLabelText("New password").closest("form")!);
  await waitFor(() =>
    expect(mocks.fetch).toHaveBeenCalledWith(
      "/auth/password/update",
      expect.objectContaining({
        body: JSON.stringify({
          expectedUserId: "user-a",
          value: "long-enough-password",
        }),
      }),
    ),
  );
});
