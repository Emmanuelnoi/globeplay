import { describe, expect, it } from "vitest";

import { resolveGlobeCapabilities } from "./globe-capabilities";

describe("resolveGlobeCapabilities", () => {
  it("protects constrained touch devices", () => {
    expect(
      resolveGlobeCapabilities({
        devicePixelRatio: 3,
        deviceMemory: 2,
        hardwareConcurrency: 4,
        mobile: true,
      }),
    ).toEqual({
      tier: "low",
      pixelRatio: 1,
      sphereSegments: 48,
      sphereRows: 32,
      starCount: 320,
      antialias: false,
    });
  });

  it("caps balanced devices below native DPR", () => {
    const capabilities = resolveGlobeCapabilities({
      devicePixelRatio: 2.5,
      deviceMemory: 4,
      hardwareConcurrency: 8,
      mobile: false,
    });

    expect(capabilities.tier).toBe("balanced");
    expect(capabilities.pixelRatio).toBe(1.5);
  });

  it("uses the high tier without exceeding a 2x DPR", () => {
    const capabilities = resolveGlobeCapabilities({
      devicePixelRatio: 3,
      deviceMemory: 16,
      hardwareConcurrency: 12,
      mobile: false,
    });

    expect(capabilities.tier).toBe("high");
    expect(capabilities.pixelRatio).toBe(2);
    expect(capabilities.sphereSegments).toBe(96);
  });
});
