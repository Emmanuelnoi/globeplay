"use client";
import { Button } from "@/components/ui/button";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { LocalRecoveryTools } from "./local-recovery-tools";

export function LocalProgressStatus() {
  const status = useLocalProgressStore((state) => state.status);
  const online = useLocalProgressStore((state) => state.online);
  const queued = useLocalProgressStore((state) => state.queued);
  const unsaved = useLocalProgressStore((state) => state.unsaved);
  const explored = useDiscoveryStore(
    (state) => Object.keys(state.records).length,
  );
  const preferencesError = usePreferencesStore(
    (state) => state.status === "error",
  );
  const message =
    status === "loading"
      ? "Opening local progress…"
      : status === "saving"
        ? "Saving on this device…"
        : status === "error"
          ? unsaved
            ? "Progress not fully saved. Keep this tab open and retry."
            : "Local saving unavailable. Exploration still works in this tab."
          : `${explored ? "Saved on this device" : "Local storage ready"} · ${explored} explored.`;
  return (
    <div
      className="local-progress-status"
      data-save-status={status}
      data-queued-count={queued}
      data-unsaved-count={unsaved}
    >
      <div
        role="status"
        aria-label="Local progress"
        aria-live="polite"
        aria-atomic="true"
      >
        <p>
          {online === false ? "Offline · " : ""}
          {message}
        </p>
        {preferencesError ? (
          <p className="local-progress-warning">
            Dock preferences are not saved.
          </p>
        ) : null}
      </div>
      <LocalRecoveryTools />
      {status === "error" || preferencesError ? (
        <Button
          variant="secondary"
          onClick={() =>
            window.dispatchEvent(new Event("globeplay:retry-local-progress"))
          }
        >
          Retry local save
        </Button>
      ) : null}
    </div>
  );
}
