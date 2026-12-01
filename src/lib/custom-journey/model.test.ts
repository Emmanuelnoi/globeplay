import { describe, expect, it } from "vitest";
import {
  COUNTRY_CATALOG,
  getCountryById,
} from "@/lib/countries/country-catalog";
import {
  capitalLabel,
  comparisonRows,
  customJourneyRoute,
  distanceKm,
  emptyJourney,
  journeyLegs,
  journeyTotal,
  restoreCustomJourney,
} from "./model";
import { validRouteCommand } from "@/lib/globe/globe-route-layer";
const ids = ["FRA", "JPN", "BRA"];
describe("custom geographic journey", () => {
  it("uses finite catalog country reference points and stable spherical distances", () => {
    expect(
      COUNTRY_CATALOG.every((country) => distanceKm(country, country) === 0),
    ).toBe(true);
    expect(
      distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 }),
    ).toBe(0);
    expect(
      distanceKm(
        { latitude: 0, longitude: 179 },
        { latitude: 0, longitude: -179 },
      ),
    ).toBe(222);
    expect(
      distanceKm(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 180 },
      ),
    ).toBe(20015);
    expect(
      distanceKm(
        { latitude: NaN, longitude: 0 },
        { latitude: 0, longitude: 0 },
      ),
    ).toBeNull();
    const legs = journeyLegs(ids);
    expect(journeyTotal(ids)).toBe(legs.reduce((sum, leg) => sum + leg.km!, 0));
    expect(journeyTotal(["FRA", "unknown"])).toBeNull();
  });
  it("retains catalog capital conventions and shows unavailable unsupported values", () => {
    expect(capitalLabel({ capital: "Pretoria, Cape Town, Bloemfontein" })).toBe(
      "Pretoria, Cape Town, Bloemfontein",
    );
    expect(capitalLabel({ capital: " " })).toBe("Capital data unavailable");
    expect(
      comparisonRows({
        ...getCountryById("FRA")!,
        population: NaN,
        area: -1,
        lifeExpectancy: null,
      }).map((row) => row[1]),
    ).toEqual(["Not available", "Not available", "Not available"]);
  });
  it.each([
    { schemaVersion: 2 },
    { countries: ["FRA", "FRA", "unknown", "JPN"] },
    { index: 9 },
    { phase: "complete", index: 0 },
    { phase: "active", countries: ["FRA", "JPN"] },
    { revision: Number.MAX_SAFE_INTEGER },
  ])("salvages safe draft IDs from incompatible state %j", (patch) => {
    const result = restoreCustomJourney(
      { ...emptyJourney("device"), phase: "active", countries: ids, ...patch },
      "device",
    );
    expect(result.repaired).toBe(true);
    expect(result.record.phase).toBe("draft");
    expect(result.record.index).toBe(0);
    expect(new Set(result.record.countries).size).toBe(
      result.record.countries.length,
    );
    expect(result.record.countries.every((id) => getCountryById(id))).toBe(
      true,
    );
  });
  it("restores each phase only for its owner and emits a non-focusing scene command", () => {
    for (const phase of ["draft", "active", "complete"] as const) {
      const record = {
        ...emptyJourney("device"),
        countries: ids,
        phase,
        index: phase === "complete" ? 2 : 0,
      };
      expect(restoreCustomJourney(record, "device")).toEqual({
        record,
        repaired: false,
      });
    }
    const record = {
      ...emptyJourney("device"),
      countries: ids,
      phase: "active" as const,
    };
    expect(
      restoreCustomJourney(
        record,
        "account:11111111-1111-4111-8111-111111111111",
      ).record.countries,
    ).toEqual([]);
    const route = customJourneyRoute(record)!;
    expect(validRouteCommand(route)).toBe(true);
    expect(route.stops.map((stop) => stop.id)).toEqual(ids);
    expect(route.focusOnChange).toBe(false);
    expect(customJourneyRoute({ ...record, phase: "draft" })).toBeNull();
    expect(
      restoreCustomJourney({ ...record, score: 999 }, "device").record,
    ).not.toHaveProperty("score");
  });
});
