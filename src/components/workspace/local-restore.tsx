"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import type { RestorePreview } from "@/lib/storage/recovery-import";

export function LocalRestore() {
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const status = useLocalProgressStore((state) => state.status);
  const unsaved = useLocalProgressStore((state) => state.unsaved);
  const dirty = usePreferencesStore(
    (state) => Object.keys(state.dirty).length > 0,
  );
  const canRestore =
    status !== "saving" && status !== "loading" && unsaved === 0 && !dirty;
  const totals = preview
    ? Object.values(preview.counts).reduce(
        (sum, value) => ({
          added: sum.added + value.added,
          duplicates: sum.duplicates + value.duplicates,
          conflicts: sum.conflicts + value.conflicts,
        }),
        { added: 0, duplicates: 0, conflicts: 0 },
      )
    : null;
  return (
    <section className="local-restore" aria-label="Restore local progress">
      <label htmlFor="progress-backup">
        Choose a GlobePlay backup to preview
      </label>
      <input
        id="progress-backup"
        type="file"
        accept="application/json,.json"
        disabled={busy}
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = event.target.files?.[0];
          setPreview(null);
          setText("");
          setMessage("");
          if (!file) return;
          setBusy(true);
          try {
            const { previewLocalRestore, MAX_BACKUP_BYTES } =
              await import("@/lib/storage/recovery-import");
            if (file.size > MAX_BACKUP_BYTES) throw new Error("Too large");
            const contents = await file.text();
            const prepared = await previewLocalRestore(contents);
            setText(contents);
            setPreview(prepared);
          } catch {
            setMessage(
              "This backup is invalid, unsupported, or larger than 12 MB. Nothing was changed.",
            );
          } finally {
            setBusy(false);
            input.value = "";
          }
        }}
      />
      {preview && totals ? (
        <div className="local-restore-preview">
          <p>
            {totals.added} new records · {totals.duplicates} duplicates skipped
            · {totals.conflicts} conflicts kept unchanged.
          </p>
          <ul>
            {Object.entries(preview.counts).map(([store, count]) => (
              <li key={store}>
                {store}: {count.added} to add
              </li>
            ))}
          </ul>
          <p>
            Only supported progress and eligible anonymous queued changes are
            restored. Current preferences, migration journals, and legacy
            databases are never overwritten. {preview.retained}{" "}
            archived/unsupported entries remain in your backup.
          </p>
          <p>
            {preview.ownership.added} quiz ownership markers to preserve ·{" "}
            {preview.ownership.conflicts} ownership conflicts. Cloud history,
            account queues and upload consent are not restored.
            {preview.excludedAccountEntries > 0
              ? ` ${preview.excludedAccountEntries} account entries in this older backup will be skipped.`
              : ""}
          </p>
          <p>
            Device expedition checkpoints and stamps:{" "}
            {preview.expeditions?.added ?? 0} to add ·{" "}
            {preview.expeditions?.duplicates ?? 0} duplicates ·{" "}
            {preview.expeditions?.conflicts ?? 0} conflicts kept unchanged.
            Account-owned expedition progress is excluded.
          </p>
          <p>
            Device daily checkpoints: {preview.daily?.added ?? 0} to add ·{" "}
            {preview.daily?.duplicates ?? 0} duplicates ·{" "}
            {preview.daily?.conflicts ?? 0} conflicts kept unchanged.
            Account-owned daily progress is excluded.
          </p>
          <p>
            Device review records: {preview.reviews?.added ?? 0} to add ·{" "}
            {preview.reviews?.duplicates ?? 0} duplicates. Conflicting review
            histories block restore.
          </p>
          {preview.ownership.conflicts > 0 ? (
            <p role="alert">
              This backup assigns a quiz differently from this device. Restore
              is blocked to keep account ownership unchanged.
            </p>
          ) : null}
          {!canRestore ? (
            <p>Save your current local changes before restoring.</p>
          ) : null}
          <Button
            variant="secondary"
            disabled={
              busy ||
              !canRestore ||
              preview.ownership.conflicts > 0 ||
              (totals.added === 0 &&
                preview.ownership.added === 0 &&
                (preview.expeditions?.added ?? 0) === 0 &&
                (preview.daily?.added ?? 0) === 0 &&
                (preview.reviews?.added ?? 0) === 0)
            }
            onClick={async () => {
              setBusy(true);
              setMessage("");
              const previous = useLocalProgressStore.getState().status;
              useLocalProgressStore.setState({ status: "saving" });
              try {
                const { restoreLocalProgress } =
                  await import("@/lib/storage/recovery-import");
                await restoreLocalProgress(text, preview.fingerprint);
                setPreview(null);
                setText("");
                setMessage(
                  "Progress restored. Existing records were kept unchanged.",
                );
                window.dispatchEvent(new Event("globeplay:progress-restored"));
              } catch {
                useLocalProgressStore.setState({ status: previous });
                setPreview(null);
                setText("");
                setMessage(
                  "Restore was not applied. Storage may be unavailable or progress changed in another tab. Select the backup again to preview.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm restore of missing progress
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setPreview(null);
              setText("");
            }}
          >
            Cancel restore
          </Button>
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
