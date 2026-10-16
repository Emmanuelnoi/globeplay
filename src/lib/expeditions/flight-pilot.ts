import type {
  GlobeFlightCommand,
  FlightLocation,
} from "../globe/globe-flight.types";
import type { Expedition } from "./contracts";

export const FLIGHT_PILOT_DURATION_MS = 4_000;
export const ILLUSTRATIVE_FLIGHT_SPEED_KMH = 850;

export function greatCircleDistanceKm(
  from: FlightLocation,
  to: FlightLocation,
) {
  const radians = Math.PI / 180;
  const a = from.latitude * radians;
  const b = to.latitude * radians;
  const deltaLat = b - a;
  const deltaLon = (to.longitude - from.longitude) * radians;
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(a) * Math.cos(b) * Math.sin(deltaLon / 2) ** 2;
  return 6_371 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}

export function isFlightPilotLeg(pack: Expedition, fromIndex: number) {
  return (
    pack.id === "wonders-of-the-world" &&
    Number.isInteger(fromIndex) &&
    fromIndex >= 0 &&
    fromIndex < pack.stops.length - 1
  );
}

export function createFlightPilot(
  pack: Expedition,
  fromIndex: number,
): GlobeFlightCommand | null {
  if (!isFlightPilotLeg(pack, fromIndex)) return null;
  const location = (index: number): FlightLocation => ({
    id: pack.stops[index].id,
    title: pack.stops[index].title,
    latitude: pack.stops[index].camera.latitude,
    longitude: pack.stops[index].camera.longitude,
  });
  const from = location(fromIndex);
  const to = location(fromIndex + 1);
  return {
    id: crypto.randomUUID(),
    from,
    to,
    durationMs: FLIGHT_PILOT_DURATION_MS,
    distanceKm: greatCircleDistanceKm(from, to),
  };
}

/** Landmark-only label keeps controls compact without exposing the next country answer. */
export function flightStopLabel(title: string) {
  return title.split(",")[0].trim();
}
