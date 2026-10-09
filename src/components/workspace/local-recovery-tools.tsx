"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useOfflineStore } from "@/stores/offline-store";
import { useStorageHealthStore } from "@/stores/storage-health-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { LocalRestore } from "./local-restore";
import { useQuizStore } from "@/stores/quiz-store";

export function LocalRecoveryTools() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const offline = useOfflineStore();
  const health = useStorageHealthStore();
  const saveStatus = useLocalProgressStore((state) => state.status);
  const unsaved = useLocalProgressStore((state) => state.unsaved);
  const queued = useLocalProgressStore((state) => state.queued);
  const unsavedQuiz = useQuizStore((state) =>
    Boolean(
      state.session &&
      (!["completed", "stopped"].includes(state.session.status) ||
        state.saveStatus !== "saved"),
    ),
  );
  const dirtySettings = usePreferencesStore(
    (state) => Object.keys(state.dirty).length > 0,
  );
  const canUpdate =
    saveStatus === "ready" && unsaved === 0 && !dirtySettings && !unsavedQuiz;
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch {
      setMessage("Could not complete this action. Existing progress was kept.");
    } finally {
      setBusy(false);
    }
  }
  const exportProgress = () =>
    run(async () => {
      const { exportLocalProgress } = await import("@/lib/storage/recovery");
      const backup = await exportLocalProgress(window.localStorage);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(backup, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `globeplay-progress-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage(
        unsavedQuiz
          ? "Backup contains saved local progress and committed quiz checkpoints. Any unsaved in-tab answers are not included."
          : unsaved
            ? "Backup downloaded. Unsaved changes in this tab are not included; retry saving first."
            : "Backup downloaded. Keep it private; it includes your learning history.",
      );
    });
  return (
    <div className="local-recovery-tools">
      {health.pressure ? (
        <p className="local-progress-warning" role="status">
          Device storage is nearly full. Export your progress before clearing
          replaceable map files.
        </p>
      ) : null}
      {health.missingProgress ? (
        <p className="local-progress-warning" role="status">
          Previously saved progress is missing on this device. Keep any backups
          for recovery.
        </p>
      ) : null}
      {offline.update ? (
        <div className="local-update-notice">
          <p>A GlobePlay update is ready. Your saved progress will be kept.</p>
          <Button
            variant="secondary"
            disabled={busy || !canUpdate}
            onClick={() =>
              run(async () => {
                const { applyOfflineUpdate } =
                  await import("@/lib/offline/browser-runtime");
                await applyOfflineUpdate();
              })
            }
          >
            Update and reload
          </Button>
          {!canUpdate ? (
            <p>
              Finish or stop your quiz and save local changes before updating.
            </p>
          ) : null}
        </div>
      ) : null}
      <details>
        <summary>Local data &amp; offline tools</summary>
        <p>
          {queued} device recovery changes queued locally. This device queue is
          separate from account uploads, which require explicit permission in
          Account.
        </p>
        <p>
          {offline.ready
            ? "Offline globe ready on this device."
            : offline.status === "starting" &&
                offline.downloadState === "waiting"
              ? "Offline download starts after initial loading."
              : "Offline globe not ready. Open online to download its files."}
        </p>
        {offline.total > 0 ? (
          <div className="offline-download-progress">
            <label htmlFor="offline-download">
              {offline.downloadState === "complete"
                ? "Offline files downloaded"
                : offline.downloadState === "failed"
                  ? "Offline download interrupted"
                  : "Downloading offline files"}{" "}
              · {offline.completed}/{offline.total}
            </label>
            <progress
              id="offline-download"
              aria-label="Offline download progress"
              max={offline.total}
              value={offline.completed}
            />
            <p>Progress counts completed files, not estimated time.</p>
          </div>
        ) : null}
        {offline.downloadState === "failed" ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const { retryOfflineDownload } =
                  await import("@/lib/offline/browser-runtime");
                await retryOfflineDownload();
              })
            }
          >
            Retry offline download
          </Button>
        ) : null}
        <p>
          {health.persistent === true
            ? "Persistent storage granted."
            : "Device storage can be cleared by the browser. Keep a backup."}
        </p>
        <p>
          Export is read-only. Recovery files preserve records and migration
          diagnostics. Restore previews missing progress before you confirm it.
        </p>
        <p>
          Keep backups private: they include device learning history and account
          IDs for previously assigned quizzes. Cloud history, account upload
          queues and sync preferences are excluded. Restore keeps quiz ownership
          markers and never authorizes uploads.
        </p>
        <div className="local-recovery-actions">
          <Button variant="secondary" disabled={busy} onClick={exportProgress}>
            Export local progress
          </Button>
          <Button
            variant="secondary"
            disabled={busy || health.persistent === true}
            onClick={() =>
              run(async () => {
                const granted = await navigator.storage?.persist?.();
                useStorageHealthStore.setState({ persistent: granted ?? null });
                setMessage(
                  granted
                    ? "Persistent storage granted. Backups are still recommended."
                    : "Persistent storage was not granted. Keep a backup of your progress.",
                );
              })
            }
          >
            Protect device storage
          </Button>
          {offline.status === "ready" ? (
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const { manageOfflineMaps } =
                      await import("@/lib/offline/browser-runtime");
                    await manageOfflineMaps("CLEAR_MAPS");
                  })
                }
              >
                Clear downloaded map files
              </Button>
              {!offline.ready ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const { manageOfflineMaps } =
                        await import("@/lib/offline/browser-runtime");
                      await manageOfflineMaps("DOWNLOAD_MAPS");
                    })
                  }
                >
                  Download offline map
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
        <LocalRestore />
      </details>
      {message || offline.message ? (
        <p role="status" aria-live="polite">
          {message || offline.message}
        </p>
      ) : null}
    </div>
  );
}
