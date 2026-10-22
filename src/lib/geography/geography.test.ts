import { describe, expect, it } from "vitest";
import {
  GEOGRAPHY_LAYER_IDS,
  geographyLayerSchema,
  parseLayerPreferences,
} from "./contracts";
import { loadGeographyLayer } from "./loader";

describe("bundled geography teaching data", () => {
  it.each(GEOGRAPHY_LAYER_IDS)(
    "validates finite bounded %s data and source provenance",
    async (id) => {
      const data = await loadGeographyLayer(id);
      expect(data.id).toBe(id);
      expect(
        data.sources.every(
          (source) =>
            source.accessed === "2026-10-21" && /^https:\/\//.test(source.url),
        ),
      ).toBe(true);
      expect(
        geographyLayerSchema.safeParse({
          ...data,
          lines: [
            {
              name: "invalid",
              points: [
                [NaN, 0],
                [0, 181],
              ],
            },
          ],
        }).success,
      ).toBe(false);
    },
  );
  it("keeps equator at zero and adjacent climate bands at rounded tropic/polar boundaries", async () => {
    const equator = await loadGeographyLayer("equator");
    expect(equator.lines[0].points.every(([latitude]) => latitude === 0)).toBe(
      true,
    );
    const climate = await loadGeographyLayer("climate");
    expect(climate.lines.map((line) => line.points[0][0])).toEqual([
      66.5, 23.5, -23.5, -66.5,
    ]);
    expect(climate.bands.map(({ south, north }) => [south, north])).toEqual([
      [-90, -66.5],
      [-66.5, -23.5],
      [-23.5, 23.5],
      [23.5, 66.5],
      [66.5, 90],
    ]);
    expect(climate.description).toContain("not a Köppen");
  });
  it("centers illustrative UTC+0 on Greenwich and splits the 180° band into adjacent dates", async () => {
    const time = await loadGeographyLayer("time");
    expect(time.lines).toHaveLength(24);
    const longitudes = time.lines.map((line) => line.points[0][1]);
    expect(longitudes[0]).toBe(-172.5);
    expect(longitudes[23]).toBe(172.5);
    expect(
      longitudes.every((lon, i) => i === 0 || lon - longitudes[i - 1] === 15),
    ).toBe(true);
    expect(time.rows).toContainEqual(["UTC+0", "7.5° W–7.5° E"]);
    expect(time.rows[0][0]).toBe("UTC−12");
    expect(time.rows.at(-1)?.[0]).toBe("UTC+12");
    expect(time.description).toContain("adjacent dates");
    expect(time.description).toContain("not civil");
  });
  it.each([
    null,
    "equator",
    { version: 2, selected: ["equator"] },
    { version: 1, selected: "time" },
  ])("ignores malformed preference envelopes: %j", (value) => {
    expect(parseLayerPreferences(value)).toEqual([]);
  });
  it("salvages valid flags and removes duplicates/unknown entries", () => {
    expect(
      parseLayerPreferences({
        version: 1,
        selected: ["mountains", "unknown", null, "equator", "equator", {}],
      }),
    ).toEqual(["equator", "mountains"]);
  });
});
