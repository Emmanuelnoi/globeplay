"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { BrowserAccountProgress } from "@/lib/sync/browser-account-progress";

export function AccountDeletion({
  controller,
}: {
  controller: BrowserAccountProgress;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [understood, setUnderstood] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const active = useRef(true);
  const generation = useRef(0);
  const locked = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    active.current = true;
    const current = ++generation.current;
    let disposed = false;
    void controller
      .deletionPolicy()
      .then((policy) => {
        if (!disposed)
          setAvailable(
            policy.available === true &&
              policy.scope === "shared-account" &&
              policy.confirmation === "DELETE SHARED ACCOUNT" &&
              policy.requiresPassword === true,
          );
      })
      .catch(() => {
        if (!disposed) setAvailable(false);
      });
    return () => {
      disposed = true;
      active.current = false;
      generation.current = current + 1;
    };
  }, [controller]);
  async function remove() {
    if (
      locked.current ||
      available !== true ||
      !understood ||
      confirmation !== "DELETE SHARED ACCOUNT" ||
      !password
    )
      return;
    locked.current = true;
    const current = generation.current;
    setBusy(true);
    setMessage(null);
    setFailed(false);
    try {
      const result = await controller.deleteAccount({ confirmation, password });
      if (active.current && generation.current === current) {
        setReview(false);
        setMessage(
          result.deviceCleanup
            ? "The shared account was deleted. Device-local guest progress was not cleared."
            : "The shared account was deleted, but private cached account files may remain on this device. Device-local guest progress was not cleared.",
        );
      }
    } catch {
      if (active.current && generation.current === current) {
        setFailed(true);
        setMessage(
          "Deletion could not be confirmed. Check your account connection and password before trying again. Device-local progress was not cleared.",
        );
      }
    } finally {
      locked.current = false;
      if (active.current && generation.current === current) {
        setPassword("");
        setBusy(false);
        requestAnimationFrame(() =>
          feedback.current?.focus({ preventScroll: true }),
        );
      }
    }
  }
  return (
    <section
      className="account-data-deletion"
      aria-label="Shared account deletion"
      aria-busy={busy}
    >
      <h4>Shared account deletion</h4>
      {message ? (
        <p role={failed ? "alert" : "status"} tabIndex={-1} ref={feedback}>
          {message}
        </p>
      ) : null}
      {available === null ? (
        <p role="status">Checking deletion availability…</p>
      ) : available === false ? (
        <p>
          Deletion is unavailable until the owner approves its scope and deploys
          the protected operation. It stays disabled by default.
        </p>
      ) : review ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void remove();
          }}
        >
          <p>
            This permanently removes your shared Supabase login and its account
            learning history from both Angular and Next.js. You will lose access
            in both apps. Device-local quizzes, discoveries and private backups
            are not automatically cleared. Export account history first if you
            need to keep it.
          </p>
          <label>
            Type DELETE SHARED ACCOUNT
            <input
              required
              value={confirmation}
              disabled={busy}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label>
            Current account password
            <input
              type="password"
              required
              maxLength={1024}
              value={password}
              disabled={busy}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <p>
            Fresh password verification is required. A Google-only account needs
            a password before this operation can be used.
          </p>
          <label className="account-sync-consent">
            <input
              type="checkbox"
              checked={understood}
              disabled={busy}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            I understand this deletes the shared login and cloud history for
            both apps, not just Next.js.
          </label>
          <Button
            className="account-delete-button"
            disabled={
              busy ||
              !understood ||
              confirmation !== "DELETE SHARED ACCOUNT" ||
              !password
            }
            type="submit"
          >
            Permanently delete shared account
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setReview(false);
              setUnderstood(false);
              setConfirmation("");
              setPassword("");
            }}
          >
            Cancel deletion
          </Button>
        </form>
      ) : (
        <>
          <p>
            This operation affects both Angular and Next.js, not only this app.
          </p>
          <Button
            className="account-delete-button"
            onClick={() => {
              setUnderstood(false);
              setConfirmation("");
              setPassword("");
              setReview(true);
            }}
          >
            Review shared account deletion
          </Button>
        </>
      )}
    </section>
  );
}
