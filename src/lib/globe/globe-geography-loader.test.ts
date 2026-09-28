import { afterEach, describe, expect, it, vi } from "vitest";

import { loadGlobeBoundaries } from "./globe-geography-loader";

afterEach(() => vi.unstubAllGlobals());

describe("loadGlobeBoundaries", () => {
  it("falls back to main-thread parsing when workers are unavailable", async () => {
    vi.stubGlobal("Worker", undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              {
                geometry: {
                  type: "Polygon",
                  coordinates: [
                    [
                      [0, 0],
                      [5, 0],
                    ],
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
    const progress: string[] = [];

    const result = await loadGlobeBoundaries({
      url: "/countries.geojson",
      radius: 2,
      signal: new AbortController().signal,
      onProgress: ({ stage }) => progress.push(stage),
    });

    expect(result.source).toBe("geojson");
    expect(result.segmentCount).toBe(1);
    expect(progress).toEqual(["fallback", "parsing", "building"]);
  });
});
