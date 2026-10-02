import { describe, expect, it } from "vitest";
import { GlobeInitializationProgress } from "./globe-initialization-progress";
import type { GlobeLoadProgress } from "./globe-geography.types";

describe("globe initialization progress", () => {
  it("cannot complete while textures or scene preparation remain pending", () => {
    const output: GlobeLoadProgress[] = [];
    const tracker = new GlobeInitializationProgress((value) =>
      output.push(value),
    );
    tracker.start();
    tracker.boundariesSettled();
    expect(output.at(-1)).toEqual({ stage: "textures", progress: 0.25 });
    tracker.textureSettled();
    expect(output.at(-1)?.progress).toBe(0.5);
    tracker.textureSettled();
    expect(output.at(-1)).toEqual({ stage: "building", progress: 0.75 });
    tracker.ready();
    expect(output.at(-1)).toEqual({ stage: "ready", progress: 1 });
  });
  it("stays monotonic across worker fallback and counts settled optional failures", () => {
    const output: GlobeLoadProgress[] = [];
    const tracker = new GlobeInitializationProgress((value) =>
      output.push(value),
    );
    tracker.textureSettled();
    tracker.textureSettled();
    tracker.boundaryProgress({ stage: "building", progress: 0.8 });
    tracker.boundaryProgress({ stage: "fallback", progress: 0.2 });
    expect(output.at(-1)?.progress).toBe(0.7);
    tracker.boundariesSettled();
    tracker.ready();
    tracker.boundaryProgress({ stage: "fetching", progress: 0.1 });
    expect(output.at(-1)).toEqual({ stage: "ready", progress: 1 });
    expect(output.map(({ progress }) => progress)).toEqual(
      [...output.map(({ progress }) => progress)].sort((a, b) => a - b),
    );
  });
});
