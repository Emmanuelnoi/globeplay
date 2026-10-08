import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  accountErrorMessage,
  readAccount,
  signOutThisBrowser,
  startGoogleSignIn,
  submitAccountForm,
  updateDisplayName,
  updatePassword,
  type AccountClient,
} from "./account";

const auth = {
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signInWithOAuth: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};
const client = { auth } as unknown as AccountClient;
const fetchMock = vi.fn();
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
  auth.getUser.mockResolvedValue({
    data: {
      user: {
        id: "user-a",
        email: "a@example.test",
        user_metadata: { display_name: "Explorer A" },
      },
    },
    error: null,
  });
  for (const key of [
    "signInWithPassword",
    "resetPasswordForEmail",
    "signInWithOAuth",
    "updateUser",
    "signOut",
  ] as const)
    auth[key].mockResolvedValue({ error: null });
  auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
});
it("keeps passwords unchanged and validates email before contacting the provider", async () => {
  await submitAccountForm(
    client,
    "sign-in",
    " a@example.test ",
    " existing password ",
    "https://globe.test",
  );
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: "a@example.test",
    password: " existing password ",
  });
  await expect(
    submitAccountForm(
      client,
      "sign-in",
      "bad",
      "password",
      "https://globe.test",
    ),
  ).rejects.toThrow();
  expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
});
it("requires stronger new passwords without imposing that policy on existing passwords", async () => {
  await expect(
    submitAccountForm(
      client,
      "sign-up",
      "a@example.test",
      "short",
      "https://globe.test",
    ),
  ).rejects.toThrow();
  expect(auth.signUp).not.toHaveBeenCalled();
  await submitAccountForm(
    client,
    "sign-up",
    "a@example.test",
    "long-enough-password",
    "https://globe.test",
  );
  expect(auth.signUp).toHaveBeenCalledWith({
    email: "a@example.test",
    password: "long-enough-password",
    options: { emailRedirectTo: "https://globe.test/auth/callback" },
  });
});
it("uses neutral sign-up and recovery responses without leaking account existence", async () => {
  const created = await submitAccountForm(
    client,
    "sign-up",
    "a@example.test",
    "long-enough-password",
    "https://globe.test",
  );
  auth.signUp.mockResolvedValueOnce({ error: { code: "user_already_exists" } });
  expect(
    await submitAccountForm(
      client,
      "sign-up",
      "a@example.test",
      "long-enough-password",
      "https://globe.test",
    ),
  ).toBe(created);
  expect(
    await submitAccountForm(
      client,
      "reset",
      "a@example.test",
      "",
      "https://globe.test",
    ),
  ).toContain("If this address has an account");
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("a@example.test", {
    redirectTo: "https://globe.test/auth/callback?intent=recovery",
  });
});
it("hands Google login to the provider with the canonical PKCE callback", async () => {
  await startGoogleSignIn(client, "https://globe.test");
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: "https://globe.test/auth/callback" },
  });
});
it("sends validated updates to request-scoped server verification with the expected identity", async () => {
  await updateDisplayName("user-a", " New name ");
  await updatePassword("user-a", "long-enough-password");
  expect(fetchMock.mock.calls[0][0]).toBe("/auth/profile");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    expectedUserId: "user-a",
    value: "New name",
  });
  expect(fetchMock.mock.calls[1][0]).toBe("/auth/password/update");
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it("reports rejected stale/unauthenticated updates safely", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 409 }));
  await expect(updateDisplayName("user-a", "Valid name")).rejects.toMatchObject(
    { code: "account_changed" },
  );
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
  await expect(
    updatePassword("user-a", "long-enough-password"),
  ).rejects.toMatchObject({ code: "sign_in_required" });
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it("signs out only this browser and does not manipulate local progress", async () => {
  window.localStorage.setItem("progress-sentinel", "retained");
  await signOutThisBrowser(client);
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(window.localStorage.getItem("progress-sentinel")).toBe("retained");
});
it("only exposes bounded presentation fields, never session tokens", async () => {
  auth.getUser.mockResolvedValue({
    data: {
      user: {
        id: "user-a",
        email: "a@example.test",
        user_metadata: {
          display_name: "x".repeat(1000),
          access_token: "private",
        },
      },
    },
    error: null,
  });
  expect(await readAccount(client)).toEqual({
    id: "user-a",
    email: "a@example.test",
    displayName: "Explorer",
  });
});
it("maps safe error codes without showing raw provider messages", () => {
  expect(
    accountErrorMessage({
      code: "invalid_credentials",
      message: "private token",
    }),
  ).toBe("Email or password is incorrect.");
  expect(
    accountErrorMessage({
      code: "unknown",
      message: "a@example.test/private-token",
    }),
  ).not.toMatch(/private|example/);
});
