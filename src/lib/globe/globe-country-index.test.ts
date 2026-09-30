import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GlobeCountryIndex } from "./globe-country-index";
import { parseCountryGeometry } from "./globe-country-geometry";
import type { GlobeCountryGeometry } from "./globe-geography.types";

describe("country polygon index", () => {
  it("preserves polygon holes, multipolygons, and ocean gaps", () => {
    const geometry: GlobeCountryGeometry = {
      name: "France",
      polygons: [
        [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
            [0, 0],
          ],
          [
            [3, 3],
            [7, 3],
            [7, 7],
            [3, 7],
            [3, 3],
          ],
        ],
        [
          [
            [20, 0],
            [22, 0],
            [22, 2],
            [20, 2],
            [20, 0],
          ],
        ],
      ],
    };
    const index = new GlobeCountryIndex([geometry]);
    expect(index.findCountry(1, 1)).toBe("FRA");
    expect(index.findCountry(5, 5)).toBeNull();
    expect(index.findCountry(21, 1)).toBe("FRA");
    expect(index.findCountry(15, 1)).toBeNull();
    expect(index.findCountry(NaN, 0)).toBeNull();
    expect(index.findCountry(1, 95)).toBeNull();
  });

  it("handles antimeridian islands without turning them into global polygons", () => {
    const index = new GlobeCountryIndex([
      {
        name: "Fiji",
        polygons: [
          [
            [
              [179, -20],
              [-179, -20],
              [-179, -16],
              [179, -16],
              [179, -20],
            ],
          ],
        ],
      },
    ]);
    expect(index.findCountry(179.5, -18)).toBe("FJI");
    expect(index.findCountry(-179.5, -18)).toBe("FJI");
    expect(index.findCountry(0, -18)).toBeNull();
  });

  it("uses topology numeric identity to disambiguate Congo", () => {
    const polygon: GlobeCountryGeometry["polygons"] = [
      [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 0],
        ],
      ],
    ];
    expect(
      new GlobeCountryIndex([
        { name: "Congo", identity: "178", polygons: polygon },
      ]).findCountry(8, 2),
    ).toBe("COG");
    expect(
      new GlobeCountryIndex([{ name: "Congo", polygons: polygon }]).findCountry(
        8,
        2,
      ),
    ).toBeNull();
  });

  it("decodes quantized/reversed shared topology arcs into ordered country rings", () => {
    const result = parseCountryGeometry({
      type: "Topology",
      transform: { scale: [1, 1], translate: [0, 0] },
      arcs: [
        [
          [0, 0],
          [10, 0],
          [0, 10],
        ],
        [
          [0, 0],
          [0, 10],
          [10, 0],
        ],
      ],
      objects: {
        countries: {
          geometries: [
            {
              type: "Polygon",
              id: "250",
              properties: { name: "France" },
              arcs: [[0, -2]],
            },
          ],
        },
      },
    });
    expect(result[0].polygons[0][0]).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ]);
    expect(new GlobeCountryIndex(result).findCountry(5, 5)).toBe("FRA");
  });

  it("identifies real packaged country locations across hemispheres", () => {
    const topology: unknown = JSON.parse(
      readFileSync("public/data/world-50m.topo.json", "utf8"),
    );
    const geometries = parseCountryGeometry(topology);
    const index = new GlobeCountryIndex(geometries);
    expect(geometries).toHaveLength(241);
    for (const [longitude, latitude, id] of [
      [2.35, 48.85, "FRA"],
      [-77.04, 38.9, "USA"],
      [139.69, 35.68, "JPN"],
      [151.21, -33.87, "AUS"],
      [-47.88, -15.79, "BRA"],
      [15.28, -4.27, "COG"],
      [21.75, -4.04, "COD"],
      [172.63, -43.53, "NZL"],
      [179.4, -16.65, "FJI"],
    ] as const)
      expect(
        index.findCountry(longitude, latitude),
        `${latitude},${longitude}`,
      ).toBe(id);
    expect(index.findCountry(-30, 0)).toBeNull();
  });
});
