export interface FlightLocation {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
}
export interface GlobeFlightCommand {
  id: string;
  from: FlightLocation;
  to: FlightLocation;
  durationMs: number;
  distanceKm: number;
  journey?: { scope: string; ordinal: number; total: number };
}
export type FlightEndReason =
  | "arrived"
  | "skipped"
  | "reduced-motion"
  | "unavailable"
  | "context-lost"
  | "interrupted"
  | "instant"
  | "cancelled";
export interface GlobeFlightSnapshot {
  id: string;
  progress: number;
  following: boolean;
  phase: "departing" | "flying" | "arriving";
}
export interface FlightResources {
  geometries: number;
  textures: number;
  drawCalls: number;
}
export interface GlobeFlightReport {
  id: string;
  reason: FlightEndReason;
  following: boolean;
  elapsedMs: number;
  frameSamples: number;
  frameIntervalMs: { median: number; p95: number; worst: number };
  cpuFrameMs: { median: number; p95: number; worst: number };
  before: FlightResources;
  during: FlightResources;
  after: FlightResources;
}

export interface FlightArrival {
  id: string;
  scope: string;
  stopId: string;
  ordinal: number;
  total: number;
  at: number;
}
