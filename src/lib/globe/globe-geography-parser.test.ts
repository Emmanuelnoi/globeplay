import { describe, expect, it } from "vitest";

import { parseGlobeGeography } from "./globe-geography-parser";

describe("parseGlobeGeography", () => {
  it("decodes shared TopoJSON arcs only once", () => {
    const result = parseGlobeGeography(
      {
        type: "Topology",
        transform: { scale: [1, 1], translate: [0, 0] },
        arcs: [
          [
            [0, 0],
            [10, 0],
            [0, 10],
          ],
        ],
        objects: {
          countries: {
            geometries: [{ arcs: [[0]] }, { arcs: [[-1]] }],
          },
        },
      },
      2,
    );

    expect(result.source).toBe("topojson");
    expect(result.countryCount).toBe(2);
    expect(result.segmentCount).toBe(2);
    expect(result.positions).toHaveLength(12);
  });

  it("converts GeoJSON polygon rings into spherical line segments", () => {
    const result = parseGlobeGeography(
      {
        type: "FeatureCollection",
        features: [
          {
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [0, 0],
                  [10, 0],
                  [10, 10],
                  [0, 0],
                ],
              ],
            },
          },
        ],
      },
      2,
    );

    expect(result.source).toBe("geojson");
    expect(result.countryCount).toBe(1);
    expect(result.segmentCount).toBe(3);
    expect(result.positions[0]).toBeCloseTo(2);
  });

  it("rejects unsupported data instead of producing broken geometry", () => {
    expect(() => parseGlobeGeography({ type: "Point" }, 2)).toThrow(
      "Unsupported geography format",
    );
  });
});
