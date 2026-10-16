"use client";

import { useEffect, useRef } from "react";
import { Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useFlightStore } from "@/stores/flight-store";
import {
  flightStopLabel,
  ILLUSTRATIVE_FLIGHT_SPEED_KMH,
} from "@/lib/expeditions/flight-pilot";

export function ExpeditionFlight() {
  const command = useFlightStore((state) => state.command);
  const snapshot = useFlightStore((state) => state.snapshot);
  const skipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    skipRef.current
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
  }, [command?.id]);
  if (!command) return null;
  const progress = snapshot?.progress ?? 0;
  const remainingKm = Math.round(command.distanceKm * (1 - progress));
  const minutes = Math.round(
    (command.distanceKm / ILLUSTRATIVE_FLIGHT_SPEED_KMH) * 60,
  );
  const phase = snapshot?.phase ?? "departing";
  return (
    <div
      className="expedition-flight"
      ref={skipRef}
      data-flight-id={command.id}
      data-phase={phase}
    >
      <div className="expedition-flight-heading">
        <Icon icon={Plane} size={22} />
        <div>
          <p className="expedition-flight-caption">Next wonder</p>
          <h3>
            <span className="expedition-flight-title-wide">
              {flightStopLabel(command.from.title)} →{" "}
              {flightStopLabel(command.to.title)}
            </span>
            <span className="expedition-flight-title-compact">
              {flightStopLabel(command.to.title)}
            </span>
          </h3>
        </div>
        <Button
          onClick={() =>
            window.dispatchEvent(new Event("globeplay:skip-flight"))
          }
        >
          Skip travel
        </Button>
      </div>
      <p role="status" className="sr-only">
        Flying to {flightStopLabel(command.to.title)}. Your next stop is saved.
        You can skip travel.
      </p>
      <dl className="expedition-flight-measurements">
        <div>
          <dt>Distance remaining</dt>
          <dd>{remainingKm.toLocaleString("en-US")} km</dd>
        </div>
        <div>
          <dt>Flight estimate · 850 km/h</dt>
          <dd>
            {Math.floor(minutes / 60)} h {minutes % 60} min
          </dd>
        </div>
      </dl>
      <progress
        aria-label="Journey animation progress"
        max={1}
        value={progress}
      />
      <div className="expedition-flight-footer">
        <span>
          {phase === "departing"
            ? "Departing"
            : phase === "arriving"
              ? "Arriving"
              : "In flight"}{" "}
          · {command.durationMs / 1000}-second animation
          {snapshot?.following === false ? " · Camera released" : ""}
        </span>
      </div>
      <p className="expedition-flight-note">
        Illustrative direct distance, not a scheduled flight.
      </p>
    </div>
  );
}
