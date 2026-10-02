import type { GlobeLoadProgress } from "./globe-geography.types";

/** Four equal setup tasks, not byte-download progress. No task advances on time. */
export class GlobeInitializationProgress {
  private textureCount = 0;
  private boundaries = 0;
  private sceneReady = false;
  private boundaryStage: GlobeLoadProgress["stage"] = "fetching";
  constructor(
    private readonly publish: (progress: GlobeLoadProgress) => void,
  ) {}
  start() {
    this.publish({ stage: "starting", progress: 0 });
  }
  textureSettled() {
    this.textureCount = Math.min(2, this.textureCount + 1);
    this.emit();
  }
  boundaryProgress(progress: GlobeLoadProgress) {
    this.boundaries = Math.max(
      this.boundaries,
      Math.min(1, Math.max(0, progress.progress)),
    );
    this.boundaryStage = progress.stage;
    this.emit();
  }
  boundariesSettled() {
    this.boundaries = 1;
    this.emit();
  }
  ready() {
    this.sceneReady = true;
    this.emit();
  }
  private emit() {
    this.publish({
      stage: this.sceneReady
        ? "ready"
        : this.boundaries < 1
          ? this.boundaryStage
          : this.textureCount < 2
            ? "textures"
            : "building",
      progress:
        (this.textureCount + this.boundaries + Number(this.sceneReady)) / 4,
    });
  }
}
