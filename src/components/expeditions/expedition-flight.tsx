"use client";

import { useEffect, useRef } from "react";
import { Crosshair, Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useFlightStore } from "@/stores/flight-store";
import {
  flightStopLabel,
  ILLUSTRATIVE_FLIGHT_SPEED_KMH,
} from "@/lib/expeditions/flight-pilot";

export const ARRIVAL_CONFIRMATION_MS = 180;

export function ExpeditionFlight({
  scope,
  stopId,
}: {
  scope: string;
  stopId: string;
}) {
  const command = useFlightStore((state) => state.command);
  const snapshot = useFlightStore((state) => state.snapshot);
  const arrival = useFlightStore((state) => state.arrival);
  const arrivalId =
    arrival?.scope === scope && arrival.stopId === stopId
      ? arrival.id
      : undefined;
  const arrivalAt = arrival?.at;
  const skipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!arrivalId || arrivalAt === undefined) return;
    const dismiss = () => useFlightStore.getState().dismissArrival(arrivalId);
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const remaining = ARRIVAL_CONFIRMATION_MS - (performance.now() - arrivalAt);
    if (remaining <= 0 || document.hidden || motion?.matches) {
      dismiss();
      return;
    }
    const timer = window.setTimeout(dismiss, remaining);
    const visibility = () => {
      if (document.hidden) dismiss();
    };
    document.addEventListener("visibilitychange", visibility);
    motion?.addEventListener("change", dismiss);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
      motion?.removeEventListener("change", dismiss);
      dismiss();
    };
  }, [arrivalId, arrivalAt]);
  useEffect(() => {
    skipRef.current
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
  }, [command?.id]);
  if (command && command.journey?.scope !== scope) return null;
  if (!command)
    return arrivalId ? (
      <p
        className="expedition-flight-footer expedition-arrival"
        aria-hidden="true"
        data-arrival-id={arrivalId}
      >
        <Icon icon={Crosshair} size={16} /> Location revealed
      </p>
    ) : null;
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
          <p className="expedition-flight-caption">
            Answer saved · location reveal
          </p>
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
            window.dispatchEvent(
              new CustomEvent("globeplay:skip-flight", {
                detail: { id: command.id },
              }),
            )
          }
        >
          Skip travel
        </Button>
      </div>
      <p role="status" className="sr-only">
        {command.journey
          ? `Travelling to stop ${command.journey.ordinal} of ${command.journey.total}.`
          : "Travelling to the answered location."}{" "}
        Your answer is saved. You can skip travel to see feedback.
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
      <div className="expedition-flight-footer" aria-hidden="true">
        <span>
          {phase === "departing"
            ? "Departing"
            : phase === "arriving"
              ? "Revealing location"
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
