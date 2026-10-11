"use client";

import { formatDate } from "@/lib/format-date-time";
import { useEffect, useState } from "react";
import { PassportStamp } from "@/components/expeditions/passport-stamp";
import { Button } from "@/components/ui/button";
import type { ExpeditionProgressSummary } from "@/lib/expeditions/progress-repository";

/** Local stamps only: verified account namespaces never adopt device achievements. */
export function ExpeditionStamps({ owner }: { owner: string }) {
  const [stamps, setStamps] = useState<ExpeditionProgressSummary[] | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let revision = 0;
    const load = () => {
      const current = ++revision;
      void import("@/lib/expeditions/progress-repository")
        .then((module) => module.listExpeditionProgress(owner))
        .then((records) => {
          if (!active || revision !== current) return;
          const seen = new Set<string>();
          setStamps(
            records.filter((record) => {
              if (!record.stamp || seen.has(record.stamp.id)) return false;
              seen.add(record.stamp.id);
              return true;
            }),
          );
          setFailed(false);
        })
        .catch(() => {
          if (active && revision === current) setFailed(true);
        });
    };
    load();
    window.addEventListener("globeplay:expedition-saved", load);
    window.addEventListener("globeplay:progress-restored", load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("globeplay:expedition-saved", load);
      window.removeEventListener("globeplay:progress-restored", load);
      window.removeEventListener("focus", load);
    };
  }, [owner, retry]);
  return (
    <section aria-label="Local expedition stamps">
      <h3>Expedition stamps</h3>
      <p>
        {owner === "device"
          ? "Earned in device journeys."
          : "Earned for this account on this device—not yet cloud-synced."}
      </p>
      {failed ? (
        <>
          <p role="alert">
            We couldn’t read saved stamps. Existing progress is retained.
          </p>
          <Button
            variant="secondary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry stamps
          </Button>
        </>
      ) : stamps === null ? (
        <p role="status">Reading expedition stamps…</p>
      ) : stamps.length ? (
        <ul className="passport-list">
          {stamps.map((record) => {
            return (
              <li key={record.stamp!.id}>
                <PassportStamp mark={record.stamp!.mark} />
                <strong>{record.stamp!.title} · Earned</strong>
                {record.stamp!.description ? (
                  <span>{record.stamp!.description}</span>
                ) : null}
                <span>
                  First earned {formatDate(record.stamp!.earnedAt)} ·{" "}
                  {record.packId} · local progress
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Complete a World Expedition to earn your first stamp.</p>
      )}
    </section>
  );
}
