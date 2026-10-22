"use client";

import { useEffect, useRef } from "react";
import type { Expedition } from "@/lib/expeditions/contracts";
import type { Journey } from "@/lib/expeditions/journey";
import { journeyLandmarks } from "@/lib/expeditions/landmarks";
import { useLandmarkStore } from "@/stores/landmark-store";

export function ExpeditionLandmarks({
  pack,
  journey,
  owner,
  runId,
}: {
  pack: Expedition;
  journey: Journey;
  owner: string;
  runId: string;
}) {
  const lease = useRef(Symbol("landmark-session"));
  const previous = useRef<{ scope: string; count: number } | null>(null);
  useEffect(() => {
    const token = lease.current;
    useLandmarkStore.getState().claim(token);
    return () => {
      previous.current = null;
      useLandmarkStore.getState().release(token);
    };
  }, []);
  useEffect(() => {
    const landmarks = journeyLandmarks(pack, journey, owner);
    const scope = JSON.stringify([owner, pack.id, pack.contentVersion, runId]);
    const last = previous.current;
    const reveal =
      last?.scope === scope &&
      last.count < landmarks.length &&
      journey.phase === "feedback"
        ? { id: landmarks.at(-1)!.id, at: performance.now() }
        : undefined;
    previous.current = { scope, count: landmarks.length };
    useLandmarkStore
      .getState()
      .publish(lease.current, { scope, landmarks, reveal });
  }, [pack, journey, owner, runId]);
  return null;
}

export function LandmarkFeedback({
  pack,
  journey,
}: {
  pack: Expedition;
  journey: Journey;
}) {
  if (journey.phase !== "feedback") return null;
  const landmarks = journeyLandmarks(pack, journey, journey.checkpoint.owner);
  const last = landmarks.at(-1);
  const stop = pack.stops.find((stop) => stop.id === last?.id);
  return stop ? (
    <p className="expedition-landmark-feedback">
      {stop.title} revealed on the globe as an illustrative miniature.
    </p>
  ) : null;
}
