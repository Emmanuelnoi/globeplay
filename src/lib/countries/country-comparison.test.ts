import { describe, expect, it } from "vitest";
import { COUNTRY_CATALOG } from "./country-catalog";
import {
  readComparisonUrl,
  formatComparisonMetric,
  sortComparedCountries,
  writeComparisonUrl,
} from "./country-comparison";
describe("comparison URL and ordering", () => {
  it("preserves real zeros and formats currency and missing values distinctly", () => {
    expect(formatComparisonMetric(0)).toBe("0.0");
    expect(formatComparisonMetric(0, 0, true)).toBe("$0");
    expect(formatComparisonMetric(null)).toBe("Not available");
    expect(formatComparisonMetric(0.903, 3)).toBe("0.903");
    expect(formatComparisonMetric(1, 3)).toBe("1.000");
    expect(formatComparisonMetric(82, 1)).toBe("82.0");
  });
  it("accepts only codes, canonicalizes aliases and rejects oversized/untrusted input", () => {
    const state = readComparisonUrl(
      new URL(
        "https://example.com/?compare=FR,FRA,JP,invalid,France,US,DE,BR,AU&country=UNK&sort=hdi&direction=desc",
      ),
    );
    expect(state).toEqual({
      countryIds: ["FRA", "JPN", "USA", "DEU", "BRA"],
      selectedCountryId: "XKX",
      sort: "hdi",
      direction: "desc",
    });
    const url = writeComparisonUrl(
      new URL("https://example.com/?mode=quiz&keep=yes"),
      state,
    );
    expect(url.searchParams.get("compare")).toBe("FR,JP,US,DE,BR");
    expect(url.searchParams.get("mode")).toBe("quiz");
    expect(readComparisonUrl(url)).toEqual(state);
    expect(
      readComparisonUrl(
        new URL(
          `https://example.com/?compare=${"FR,".repeat(100)}&country=France&sort=script`,
        ),
      ),
    ).toEqual({
      countryIds: [],
      selectedCountryId: null,
      sort: "name",
      direction: "asc",
    });
  });
  it("orders numeric values and keeps unavailable indicators last in either direction", () => {
    const missing = COUNTRY_CATALOG.find((country) => country.hdi === null)!;
    for (const direction of ["asc", "desc"] as const) {
      const countries = sortComparedCountries(
        ["FRA", missing.id, "JPN", "invalid"],
        "hdi",
        direction,
      );
      expect(countries.at(-1)?.id).toBe(missing.id);
      expect(countries).toHaveLength(3);
    }
    expect(
      sortComparedCountries(["FRA", "USA", "JPN"], "population", "desc")[0].id,
    ).toBe("USA");
  });
});
