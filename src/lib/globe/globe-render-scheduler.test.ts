import { describe, expect, it, vi } from "vitest";

import { GlobeRenderScheduler } from "./globe-render-scheduler";

describe("GlobeRenderScheduler", () => {
  it("renders once when invalidated and then becomes idle", () => {
    const frames: FrameRequestCallback[] = [];
    const render = vi.fn(() => false);
    const scheduler = new GlobeRenderScheduler(render, (callback) => {
      frames.push(callback);
      return frames.length;
    });

    scheduler.invalidate();
    scheduler.invalidate();
    expect(frames).toHaveLength(1);

    frames.shift()?.(16);
    expect(render).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(0);
  });

  it("continues only while the frame callback requests animation", () => {
    const frames: FrameRequestCallback[] = [];
    const render = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const scheduler = new GlobeRenderScheduler(render, (callback) => {
      frames.push(callback);
      return frames.length;
    });

    scheduler.invalidate();
    frames.shift()?.(16);
    expect(frames).toHaveLength(1);
    frames.shift()?.(32);
    expect(render).toHaveBeenCalledTimes(2);
    expect(frames).toHaveLength(0);
  });

  it("cancels pending work while suspended and resumes with one frame", () => {
    const frames: FrameRequestCallback[] = [];
    const cancelFrame = vi.fn();
    const scheduler = new GlobeRenderScheduler(
      () => false,
      (callback) => {
        frames.push(callback);
        return 42;
      },
      cancelFrame,
    );

    scheduler.invalidate();
    scheduler.setSuspended(true);
    expect(cancelFrame).toHaveBeenCalledWith(42);

    scheduler.setSuspended(false);
    expect(frames).toHaveLength(2);
  });
});
