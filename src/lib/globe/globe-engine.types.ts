import type {
  GlobeFlightCommand,
  GlobeFlightSnapshot,
  GlobeFlightReport,
  FlightEndReason,
} from "./globe-flight.types";
import type {
  GlobeLoadProgress,
  GlobePerformanceSample,
} from "./globe-geography.types";
import type {
  GlobeLandmarkCommand,
  LandmarkSceneCommand,
} from "./globe-landmark.types";
import type { GeographyLayerData } from "@/lib/geography/contracts";
import type { SceneryCommand, SceneryStatus } from "./globe-environment.types";
import type { GlobeCapabilityTier } from "./globe-capabilities";

export interface GlobeViewSnapshot {
  latitude: number;
  longitude: number;
  distance: number;
}

export interface GlobeEngineOptions {
  reducedMotion: boolean;
  onSceneryStatus?: (status: SceneryStatus, tier: GlobeCapabilityTier) => void;
  onFlightUpdate?: (snapshot: GlobeFlightSnapshot) => void;
  onFlightEnd?: (report: GlobeFlightReport) => void;
  onReady?: () => void;
  onGeographyState?: (state: GlobeGeographyState) => void;
  onLifecycleChange?: (state: GlobeLifecycleState) => void;
  onLoadProgress?: (progress: GlobeLoadProgress) => void;
  onPerformanceSample?: (sample: GlobePerformanceSample) => void;
  onViewChange?: (view: GlobeViewSnapshot) => void;
  onCountrySelect?: (countryId: string | null) => void;
  onCountryHover?: (countryId: string | null) => void;
  onAutoRotateChange?: (enabled: boolean) => void;
  onDiscoverySelect?: (scope: string, id: string) => void;
}

export type GlobeLifecycleState = "ready" | "context-lost" | "recovering";
export type GlobeGeographyState = "loading" | "ready" | "unavailable";

export interface GlobeEngineController {
  initialize(): Promise<void>;
  dispose(): void;
  resize(): void;
  resetView(): void;
  retryGeography(): Promise<void>;
  setAutoRotate(enabled: boolean): void;
  zoomBy(factor: number): void;
  setSelectedCountry(countryId: string | null): void;
  setComparedCountries(countryIds: readonly string[]): void;
  focusCountry(countryId: string, options?: { zoom: "maximum" }): void;
  setCountryInteractionEnabled(enabled: boolean): void;
  setRoute?(route: GlobeRouteCommand | null): void;
  setLandmarks?(command: GlobeLandmarkCommand | null): void;
  setLandmarkScene?(command: LandmarkSceneCommand): void;
  setGeographyLayers?(layers: readonly GeographyLayerData[]): void;
  setScenery?(command: SceneryCommand): void;
  skipRouteAnimation?(): void;
  startFlight?(command: GlobeFlightCommand): void;
  endFlight?(reason: FlightEndReason): void;
}

export interface GlobeRouteCommand {
  scope: string;
  /** Custom learner-chosen routes request focus separately on explicit actions. */
  focusOnChange?: boolean;
  /** Only validated, revealed positions may cross the scene boundary. */
  stops: readonly {
    id: string;
    latitude: number;
    longitude: number;
  }[];
  legs: readonly { fromId: string; toId: string }[];
  currentStopId: string | null;
  progress: { current: number; total: number };
  /** Only a freshly evaluated endpoint requests camera motion. Restores are static. */
  focusAt?: number;
  /** Readiness handshake for the separately authorized flight, without its coordinates. */
  flightId?: string;
}

export class WebGLUnavailableError extends Error {
  constructor() {
    super("WebGL is unavailable in this browser");
    this.name = "WebGLUnavailableError";
  }
}
