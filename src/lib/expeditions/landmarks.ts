import type { Expedition } from "./contracts";
import { restoreJourney, type Journey } from "./journey";
import {
  LANDMARK_KINDS,
  type GlobeLandmarkRecord,
} from "../globe/globe-landmark.types";

/** Ordered, validated attempts are the only authority for scene visibility. */
export function journeyLandmarks(
  pack: Expedition,
  journey: Journey,
  owner: string,
): GlobeLandmarkRecord[] {
  if (pack.id !== "wonders-of-the-world") return [];
  const restored = restoreJourney(pack, owner, journey.checkpoint);
  if (restored.status !== "ready") return [];
  const count = restored.journey.checkpoint.attempts.length;
  if (
    (journey.phase === "feedback" && count === 0) ||
    (journey.phase === "complete" && count !== pack.stops.length) ||
    (journey.phase === "answering" && count === pack.stops.length)
  )
    return [];
  return pack.stops.slice(0, count).flatMap((stop) => {
    const kind = LANDMARK_KINDS.find((kind) => kind === stop.id);
    return kind
      ? [
          {
            id: stop.id,
            kind,
            latitude: stop.camera.latitude,
            longitude: stop.camera.longitude,
          },
        ]
      : [];
  });
}
