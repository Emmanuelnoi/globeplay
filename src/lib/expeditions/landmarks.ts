import type { Expedition } from "./contracts";
import { validatedJourneyAttemptCount, type Journey } from "./journey";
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
  const count = validatedJourneyAttemptCount(pack, journey, owner);
  if (count === null) return [];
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
