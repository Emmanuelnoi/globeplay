export interface GlobeViewSnapshot {
  latitude: number;
  longitude: number;
  distance: number;
}

export interface GlobeEngineOptions {
  reducedMotion: boolean;
  onReady?: () => void;
  onLifecycleChange?: (state: GlobeLifecycleState) => void;
  onLoadProgress?: (progress: GlobeLoadProgress) => void;
  onPerformanceSample?: (sample: GlobePerformanceSample) => void;
  onViewChange?: (view: GlobeViewSnapshot) => void;
}

export type GlobeLifecycleState = "ready" | "context-lost" | "recovering";

export interface GlobeEngineController {
  initialize(): Promise<void>;
  dispose(): void;
  resize(): void;
  resetView(): void;
  setAutoRotate(enabled: boolean): void;
  zoomBy(factor: number): void;
}

export class WebGLUnavailableError extends Error {
  constructor() {
    super("WebGL is unavailable in this browser");
    this.name = "WebGLUnavailableError";
  }
}
import type {
  GlobeLoadProgress,
  GlobePerformanceSample,
} from "./globe-geography.types";
