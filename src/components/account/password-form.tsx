"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { accountErrorMessage, updatePassword } from "@/lib/auth/account";
import { useAccount } from "./use-account";

export function PasswordForm() {
  const { status, user, client, refresh } = useAccount();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  return (
    <section className="account-panel" aria-label="Password update">
      {status === "loading" ? (
        <p role="status">Checking your sign-in…</p>
      ) : null}
      {status !== "loading" && !user ? (
        <p>
          Open a fresh password reset link in the same browser where you
          requested it, or sign in from Account first.
        </p>
      ) : null}
      {status === "error" ? (
        <Button onClick={refresh} variant="secondary">
          Retry account connection
        </Button>
      ) : null}
      {status === "ready" && user && client ? (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (locked.current) return;
            const element = event.currentTarget;
            const data = new FormData(element);
            const password = String(data.get("password") ?? "");
            const confirm = String(data.get("confirm") ?? "");
            if (password !== confirm) {
              setFeedback({
                message: "The passwords do not match.",
                error: true,
              });
              requestAnimationFrame(() => messageRef.current?.focus());
              return;
            }
            locked.current = true;
            setBusy(true);
            try {
              await updatePassword(user.id, password);
              setFeedback({
                message: "Password updated. You can return to GlobePlay.",
                error: false,
              });
            } catch (error) {
              setFeedback({ message: accountErrorMessage(error), error: true });
            } finally {
              element.reset();
              locked.current = false;
              setBusy(false);
              requestAnimationFrame(() => messageRef.current?.focus());
            }
          }}
        >
          <label>
            New password
            <input
              type="password"
              name="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              disabled={busy}
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              name="confirm"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              disabled={busy}
            />
          </label>
          <p>
            Use 12–128 characters. Your local learning progress is unaffected.
          </p>
          <Button type="submit" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </Button>
        </form>
      ) : null}
      {feedback ? (
        <p
          ref={messageRef}
          tabIndex={-1}
          role={feedback.error ? "alert" : "status"}
          className={feedback.error ? "account-error" : "account-feedback"}
        >
          {feedback.message}
        </p>
      ) : null}
    </section>
  );
}
