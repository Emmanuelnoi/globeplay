"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AccountClient } from "@/lib/auth/account";
import type {
  AccountSyncStatus,
  BrowserSyncStatus,
} from "@/lib/sync/browser-status";

export function SyncStatus({
  ownerId,
  client,
}: {
  ownerId: string;
  client: AccountClient;
}) {
  return <SyncStatusContent key={ownerId} ownerId={ownerId} client={client} />;
}

function SyncStatusContent({
  ownerId,
  client,
}: {
  ownerId: string;
  client: AccountClient;
}) {
  const [status, setStatus] = useState<AccountSyncStatus | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const controller = useRef<BrowserSyncStatus | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    let active: BrowserSyncStatus | undefined;
    void import("@/lib/sync/browser-status")
      .then(({ openBrowserSyncStatus }) =>
        openBrowserSyncStatus(ownerId, client),
      )
      .then(async (value) => {
        active = value;
        if (generation.current !== current) {
          value.close();
          return;
        }
        controller.current = value;
        const next = await value.status();
        if (generation.current === current) setStatus(next);
      })
      .catch(() => {
        if (generation.current === current) {
          setStatus(null);
          setError(true);
        }
      });
    return () => {
      generation.current = current + 1;
      controller.current = null;
      active?.close();
    };
  }, [ownerId, client, retry]);
  async function save(enabled: boolean) {
    if (locked.current || !controller.current) return;
    const current = generation.current;
    locked.current = true;
    setBusy(true);
    try {
      const next = await controller.current.setConsent(enabled);
      if (generation.current === current) setStatus(next);
    } catch {
      if (generation.current === current) {
        setStatus(null);
        setError(true);
      }
    } finally {
      locked.current = false;
      if (generation.current === current) setBusy(false);
    }
  }
  return (
    <section
      className="account-sync-status"
      aria-label="Cloud sync"
      aria-busy={busy}
    >
      <h3>Cloud sync · uploads paused</h3>
      <p>
        Signing in does not claim this device’s guest history. Nothing is
        uploaded automatically.
      </p>
      {error ? (
        <>
          <p role="alert">
            Sync settings couldn’t be verified. Your local progress is safe.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setError(false);
              setStatus(null);
              setRetry((value) => value + 1);
            }}
          >
            Retry sync settings
          </Button>
        </>
      ) : status ? (
        <>
          <p role="status">
            {status.pending} pending · {status.blocked} need attention for this
            account on this device. No uploads are running.
          </p>
          <label className="account-sync-consent">
            <input
              type="checkbox"
              checked={status.consent}
              disabled={busy}
              aria-describedby="sync-consent-note"
              onChange={(event) => void save(event.target.checked)}
            />
            Remember my interest in cloud sync for this account
          </label>
          <p id="sync-consent-note">
            This saves a device-only preference, not permission to upload.
            You’ll review which local records to include before uploads can
            start. Turning it off keeps all progress and pending records.
          </p>
        </>
      ) : (
        <p role="status">Checking this account’s sync settings…</p>
      )}
    </section>
  );
}
