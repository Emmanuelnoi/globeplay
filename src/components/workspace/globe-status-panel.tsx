"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { GlobeLoadProgress } from "@/lib/globe/globe-geography.types";

export type GlobeStatus =
  "loading" | "ready" | "degraded" | "recovering" | "unavailable" | "error";
export const loadStageLabels: Record<GlobeLoadProgress["stage"], string> = {
  starting: "Starting globe",
  textures: "Loading map textures",
  fetching: "Preparing country boundaries",
  parsing: "Preparing country boundaries",
  building: "Building globe geometry",
  fallback: "Preparing country boundaries",
  ready: "Preparing globe",
};
export function GlobeStatusPanel({
  status,
  progress,
  onRetry,
}: {
  status: GlobeStatus;
  progress: GlobeLoadProgress | null;
  onRetry: () => void;
}) {
  if (status === "ready" || status === "degraded") return null;
  const failed = status === "unavailable" || status === "error";
  const label = failed
    ? status === "unavailable"
      ? "3D globe unavailable"
      : "Could not load globe"
    : status === "recovering"
      ? "Restoring globe"
      : progress
        ? loadStageLabels[progress.stage]
        : "Starting globe";
  const value =
    status === "recovering" || !progress
      ? undefined
      : Math.round(progress.progress * 100);
  return (
    <div
      id="globe-loading-status"
      className="globe-status-panel"
      role="region"
      aria-label="Globe initialization"
      tabIndex={0}
    >
      {failed ? <Icon icon={TriangleAlert} size={24} /> : null}
      <h2 aria-live="polite">{label}</h2>
      {failed ? (
        <>
          <p>
            {status === "unavailable"
              ? "This browser could not start WebGL. Check that hardware acceleration and 3D graphics are available, then retry."
              : "Globe initialization failed. Retry to prepare the 3D view again."}
          </p>
          <Button variant="primary" onClick={onRetry}>
            Retry globe
          </Button>
          <p>Country search, facts and comparison below remain available.</p>
        </>
      ) : (
        <>
          <div
            className="globe-progress"
            role="progressbar"
            aria-label="Globe setup progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
          >
            <span
              style={{ width: value === undefined ? "25%" : `${value}%` }}
            />
          </div>
          <p className="globe-progress-meta">
            {value === undefined
              ? "Preparing the 3D view"
              : `${value}% · resource and geometry setup`}
          </p>
          <p>
            Country search and comparison remain available while the globe
            prepares.
          </p>
        </>
      )}
    </div>
  );
}
