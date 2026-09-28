type RequestFrame = (callback: FrameRequestCallback) => number;
type CancelFrame = (handle: number) => void;

export class GlobeRenderScheduler {
  private frame: number | null = null;
  private suspended = false;
  private disposed = false;

  constructor(
    private readonly renderFrame: (time: number) => boolean,
    private readonly requestFrame: RequestFrame = (callback) =>
      requestAnimationFrame(callback),
    private readonly cancelFrame: CancelFrame = (handle) =>
      cancelAnimationFrame(handle),
  ) {}

  invalidate() {
    if (this.disposed || this.suspended || this.frame !== null) return;
    this.frame = this.requestFrame(this.tick);
  }

  setSuspended(suspended: boolean) {
    if (this.disposed || this.suspended === suspended) return;
    this.suspended = suspended;

    if (suspended) {
      if (this.frame !== null) this.cancelFrame(this.frame);
      this.frame = null;
      return;
    }

    this.invalidate();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.frame !== null) this.cancelFrame(this.frame);
    this.frame = null;
  }

  private readonly tick = (time: number) => {
    this.frame = null;
    if (this.disposed || this.suspended) return;
    if (this.renderFrame(time)) this.invalidate();
  };
}
