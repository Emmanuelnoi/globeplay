"use client";

import { useEffect, useRef } from "react";
import type { Expedition } from "@/lib/expeditions/contracts";
import type { Journey } from "@/lib/expeditions/journey";
import { journeyRoutePresentation } from "@/lib/expeditions/route-presentation";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";

export function ExpeditionRoute({
  pack,
  journey,
  owner,
  runId,
  flightId,
}: {
  pack: Expedition;
  journey: Journey;
  owner: string;
  runId: string;
  flightId?: string;
}) {
  const lease = useRef(Symbol("expedition-route"));
  const previous = useRef<{
    scope: string;
    count: number;
    current: string | null;
    focusAt?: number;
  } | null>(null);
  useEffect(() => {
    const token = lease.current;
    useExpeditionRouteStore.getState().claimRoute(token);
    return () => {
      previous.current = null;
      useExpeditionRouteStore.getState().releaseRoute(token);
    };
  }, []);
  useEffect(() => {
    const presentation = journeyRoutePresentation(pack, journey, owner, runId);
    const scene = presentation?.scene ?? null;
    if (scene) {
      const prior = previous.current;
      scene.focusAt =
        prior?.scope === scene.scope &&
        prior.count === scene.stops.length &&
        prior.current === scene.currentStopId
          ? prior.focusAt
          : prior?.scope === scene.scope &&
              prior.count < scene.stops.length &&
              journey.phase === "feedback"
            ? performance.now()
            : undefined;
      scene.flightId = flightId;
      // The aircraft owns the camera during post-answer travel. Publishing the
      // now-authorized endpoint must not snap there before the plane departs.
      if (flightId) scene.focusOnChange = false;
      previous.current = {
        scope: scene.scope,
        count: scene.stops.length,
        current: scene.currentStopId,
        focusAt: scene.focusAt,
      };
    } else previous.current = null;
    useExpeditionRouteStore.getState().publishRoute(lease.current, scene);
  }, [pack, journey, owner, runId, flightId]);
  return null;
}
