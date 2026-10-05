"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  accountErrorMessage,
  signOutThisBrowser,
  startGoogleSignIn,
  submitAccountForm,
  updateDisplayName,
  type AccountForm,
} from "@/lib/auth/account";
import { useAccount } from "./use-account";
import { AccountProgress } from "./account-progress";

const labels = {
  "sign-in": "Sign in",
  "sign-up": "Create account",
  reset: "Send reset link",
};

export function AccountPanel() {
  const account = useAccount();
  return (
    <AccountPanelContent
      key={`${account.status}:${account.user?.id ?? "guest"}`}
      account={account}
    />
  );
}

function AccountPanelContent({
  account,
}: {
  account: ReturnType<typeof useAccount>;
}) {
  const { status, client, user, refresh } = account;
  const [form, setForm] = useState<AccountForm>("sign-in");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const locked = useRef(false);
  async function run(action: () => Promise<string>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback({ message: await action(), error: false });
    } catch (error) {
      setFeedback({ message: accountErrorMessage(error), error: true });
    } finally {
      locked.current = false;
      setBusy(false);
      requestAnimationFrame(() =>
        messageRef.current?.focus({ preventScroll: true }),
      );
    }
  }
  return (
    <section
      className="account-panel"
      aria-label="Account connection"
      aria-busy={busy || status === "loading"}
    >
      {status === "loading" ? (
        <p role="status">Checking account connection…</p>
      ) : null}
      {status === "disabled" ? (
        <p>
          Accounts aren’t configured on this installation. You can keep
          exploring and playing locally.
        </p>
      ) : null}
      {status === "error" ? (
        <>
          <p role="alert">
            Account connection is unavailable. Your local progress is safe.
          </p>
          <Button variant="secondary" onClick={refresh}>
            Retry account connection
          </Button>
        </>
      ) : null}
      {status === "ready" && client ? (
        user ? (
          <>
            <h3>Signed in as {user.displayName}</h3>
            <p className="account-email">{user.email}</p>
            <form
              key={`profile:${user.id}`}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  await updateDisplayName(
                    user.id,
                    String(data.get("displayName") ?? ""),
                  );
                  refresh();
                  return "Display name saved.";
                });
              }}
            >
              <label>
                Display name
                <input
                  name="displayName"
                  defaultValue={user.displayName}
                  required
                  minLength={2}
                  maxLength={40}
                  autoComplete="nickname"
                  disabled={busy}
                />
              </label>
              <Button disabled={busy} type="submit">
                Save display name
              </Button>
            </form>
            <AccountProgress
              key={`progress:${user.id}`}
              ownerId={user.id}
              client={client}
            />
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await signOutThisBrowser(client);
                  refresh();
                  return "Signed out of this browser. Your local progress is still here.";
                })
              }
            >
              Sign out of this browser
            </Button>
          </>
        ) : (
          <>
            <div
              className="account-form-options"
              role="group"
              aria-label="Account action"
            >
              {(["sign-in", "sign-up", "reset"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  aria-pressed={form === value}
                  onClick={() => {
                    setForm(value);
                    setFeedback(null);
                  }}
                >
                  {value === "reset" ? "Reset password" : labels[value]}
                </button>
              ))}
            </div>
            <form
              key={form}
              onSubmit={(event) => {
                event.preventDefault();
                const element = event.currentTarget;
                const data = new FormData(element);
                void run(async () => {
                  try {
                    const message = await submitAccountForm(
                      client,
                      form,
                      String(data.get("email") ?? ""),
                      String(data.get("password") ?? ""),
                      window.location.origin,
                    );
                    if (form !== "reset") refresh();
                    return message;
                  } finally {
                    const password = element.elements.namedItem("password");
                    if (password instanceof HTMLInputElement)
                      password.value = "";
                  }
                });
              }}
            >
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  disabled={busy}
                />
              </label>
              {form !== "reset" ? (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete={
                      form === "sign-up" ? "new-password" : "current-password"
                    }
                    minLength={form === "sign-up" ? 12 : 1}
                    maxLength={form === "sign-up" ? 128 : 1024}
                    disabled={busy}
                    aria-describedby={
                      form === "sign-up" ? "account-password-hint" : undefined
                    }
                  />
                </label>
              ) : null}
              {form === "sign-up" ? (
                <p id="account-password-hint">
                  Use 12–128 characters. You may need to confirm your email.
                </p>
              ) : null}
              <Button type="submit" disabled={busy}>
                {busy ? "Please wait…" : labels[form]}
              </Button>
            </form>
            {form !== "reset" ? (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await startGoogleSignIn(client, window.location.origin);
                    return "Opening Google sign-in…";
                  })
                }
              >
                Continue with Google
              </Button>
            ) : null}
          </>
        )
      ) : null}
      {feedback ? (
        <p
          ref={messageRef}
          tabIndex={-1}
          className={feedback.error ? "account-error" : "account-feedback"}
          role={feedback.error ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      ) : null}
      <p className="account-local-note">
        Signing in does not upload or merge your progress. Review cloud sync to
        select your own history and explicitly enable future uploads.
      </p>
    </section>
  );
}
