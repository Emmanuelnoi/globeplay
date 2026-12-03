"use client";

import type { IndicatorObservation } from "@/lib/countries/indicator-observations";

export function IndicatorEvidence({
  observation,
}: {
  observation: IndicatorObservation;
}) {
  return (
    <details
      className="indicator-evidence"
      onToggle={(event) => {
        const element = event.currentTarget;
        if (element.open)
          requestAnimationFrame(() => {
            if (element.isConnected)
              element.scrollIntoView?.({ block: "start" });
          });
      }}
    >
      <summary aria-label={`${observation.label} source and year`}>
        Source &amp; year
      </summary>
      <dl>
        <div>
          <dt>Reference year</dt>
          <dd>{observation.referenceYear ?? "Unknown"}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>
            {observation.sourceUrl && observation.sourceTitle ? (
              <a href={observation.sourceUrl} target="_blank" rel="noreferrer">
                {observation.sourceTitle}
              </a>
            ) : (
              (observation.sourceTitle ?? "Original source not recorded")
            )}
          </dd>
        </div>
        <div>
          <dt>Quality</dt>
          <dd>
            {observation.value === null
              ? "Unavailable"
              : observation.quality === "unknown"
                ? "Unverified"
                : observation.quality}
          </dd>
        </div>
        <div>
          <dt>Unit</dt>
          <dd>{observation.unit}</dd>
        </div>
      </dl>
      <p>
        {observation.curation}. Packaged {observation.snapshot}; this is not the
        observation year.
      </p>
    </details>
  );
}
