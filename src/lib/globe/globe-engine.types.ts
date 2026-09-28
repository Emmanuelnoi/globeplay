export interface GlobeViewSnapshot {
  latitude: number;
  longitude: number;
  distance: number;
}

export interface GlobeEngineOptions {
  reducedMotion: boolean;
  onReady?: () => void;
  onViewChange?: (view: GlobeViewSnapshot) => void;
}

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
