export type GlobeLoadStage =
  | "starting"
  | "textures"
  | "fetching"
  | "parsing"
  | "building"
  | "fallback"
  | "ready";

export interface GlobeLoadProgress {
  stage: GlobeLoadStage;
  progress: number;
}

export interface GlobeBoundaryData {
  positions: Float32Array;
  countryCount: number;
  segmentCount: number;
  source: "topojson" | "geojson";
  countries: GlobeCountryGeometry[];
}

export type GlobePosition = [longitude: number, latitude: number];
export interface GlobeCountryGeometry {
  name: string;
  identity?: string;
  polygons: GlobePosition[][][];
}

export interface GlobePerformanceSample {
  mode: "active" | "idle" | "suspended";
  framesPerSecond: number;
  lastActiveFramesPerSecond: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  qualityTier: string;
}

export type GeographyWorkerRequest = {
  type: "load";
  url: string;
  radius: number;
};

export type GeographyWorkerResponse =
  | ({ type: "progress" } & GlobeLoadProgress)
  | ({ type: "result" } & Omit<GlobeBoundaryData, "positions"> & {
        positions: ArrayBuffer;
      })
  | { type: "error"; message: string };
