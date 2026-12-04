import { describe, expect, it } from "vitest";
import { COUNTRY_DATA } from "@/data/country-data";
import { withSourcedIndicators } from "./sourced-country";
import {
  COUNTRY_CATALOG,
  getCountryById,
  normalizeCountryQuery,
  resolveCountry,
  searchCountries,
} from "./country-catalog";

describe("canonical country catalog", () => {
  it("covers all 239 packaged records with unique canonical and alpha-2 IDs", () => {
    expect(COUNTRY_CATALOG).toHaveLength(239);
    expect(new Set(COUNTRY_CATALOG.map((country) => country.id)).size).toBe(
      239,
    );
    expect(new Set(COUNTRY_CATALOG.map((country) => country.alpha2)).size).toBe(
      239,
    );
    for (const country of COUNTRY_CATALOG) {
      expect(country.id).toMatch(/^[A-Z]{3}$/);
      expect(country.alpha2).toMatch(/^[A-Z]{2}$/);
      expect(country.code).toBe(country.id);
      expect(getCountryById(country.id)).toBe(country);
      expect(resolveCountry(country.id)).toBe(country);
      expect(resolveCountry(country.alpha2)).toBe(country);
      if (country.numericCode)
        expect(resolveCountry(country.numericCode)).toBe(country);
      expect(resolveCountry(country.name)).toBe(country);
      expect(country.latitude).toBeGreaterThanOrEqual(-90);
      expect(country.latitude).toBeLessThanOrEqual(90);
      expect(country.longitude).toBeGreaterThanOrEqual(-180);
      expect(country.longitude).toBeLessThanOrEqual(180);
    }
  });

  it.each([
    ["United States of America", "USA"],
    [" U.S.A. ", "USA"],
    ["us", "USA"],
    ["UK", "GBR"],
    ["Great Britain", "GBR"],
    ["United Mexican States", "MEX"],
    ["Côte d’Ivoire", "CIV"],
    ["cote d'ivoire", "CIV"],
    ["Türkiye", "TUR"],
    ["Czech Republic", "CZE"],
    ["Swaziland", "SWZ"],
    ["Burma", "MMR"],
    ["East Timor", "TLS"],
    ["Republic of Korea", "KOR"],
    ["Democratic People's Republic of Korea", "PRK"],
    ["Congo-Kinshasa", "COD"],
    ["Congo-Brazzaville", "COG"],
    ["Cabo Verde", "CPV"],
    ["UAE", "ARE"],
    ["Sao Tome and Principe", "STP"],
    ["Curacao", "CUW"],
    ["Aland Islands", "ALA"],
    ["UNK", "XKX"],
    ["XK", "XKX"],
    ["Kosovo", "XKX"],
  ])("resolves %s to %s", (input, id) => {
    expect(resolveCountry(input)?.id).toBe(id);
  });

  it("never guesses identities from substrings or ambiguous names", () => {
    for (const input of [
      "",
      " ",
      "-99",
      "Atlantis",
      "Korea",
      "Congo",
      "United",
      "Nigerian",
      "Paris",
    ]) {
      expect(resolveCountry(input)).toBeUndefined();
    }
    expect(resolveCountry("Niger")?.id).toBe("NER");
    expect(resolveCountry("Nigeria")?.id).toBe("NGA");
    expect(resolveCountry("Dominica")?.id).toBe("DMA");
    expect(resolveCountry("Dominican Republic")?.id).toBe("DOM");
    expect(getCountryById("usa")).toBeUndefined();
    expect(getCountryById("UNK")).toBeUndefined();
  });

  it("keeps packaged facts and nullable indicators intact without mutating the source", () => {
    for (const country of COUNTRY_CATALOG) {
      const source = COUNTRY_DATA.find(
        (record) => record.id === (country.id === "XKX" ? "UNK" : country.id),
      );
      expect(source).toBeDefined();
      expect(country).toEqual({
        ...withSourcedIndicators(source!, country.id),
        id: country.id,
        code: country.id,
        alpha2: country.alpha2,
        ...(country.numericCode ? { numericCode: country.numericCode } : {}),
        aliases: country.aliases,
      });
      expect(Object.isFrozen(country)).toBe(true);
      expect(Object.isFrozen(country.aliases)).toBe(true);
      expect(Object.isFrozen(country.timezones)).toBe(true);
      expect(country.timezones).not.toBe(source?.timezones);
    }
    expect(COUNTRY_DATA.find((country) => country.name === "Kosovo")?.id).toBe(
      "UNK",
    );
    expect(Object.isFrozen(COUNTRY_CATALOG)).toBe(true);
  });

  it("normalizes accents, punctuation, whitespace, and case consistently", () => {
    expect(normalizeCountryQuery("  CÔTE d’Ivoire  ")).toBe("cotedivoire");
    expect(normalizeCountryQuery("Re\u0301union")).toBe("reunion");
    expect(normalizeCountryQuery("U. S. A.")).toBe("usa");
  });
});

describe("country search", () => {
  it.each([
    ["Paris", "FRA"],
    ["Tokyo", "JPN"],
    ["Washington DC", "USA"],
    ["CIV", "CIV"],
    ["GB", "GBR"],
    ["Burma", "MMR"],
  ])("matches %s first as %s", (query, id) =>
    expect(searchCountries(query)[0]?.id).toBe(id),
  );

  it("ranks exact before prefix before substring and deduplicates aliases", () => {
    const results = searchCountries("Niger");
    expect(results.slice(0, 2).map((country) => country.id)).toEqual([
      "NER",
      "NGA",
    ]);
    expect(
      searchCountries("United States").filter(
        (country) => country.id === "USA",
      ),
    ).toHaveLength(1);
    expect(searchCountries("Congo").map((country) => country.id)).toEqual(
      expect.arrayContaining(["COD", "COG"]),
    );
    expect(searchCountries("Korea").map((country) => country.id)).toEqual(
      expect.arrayContaining(["KOR", "PRK"]),
    );
  });

  it("is deterministic, bounded, and safe for empty or unknown queries", () => {
    expect(searchCountries("island", 239)).toEqual(
      searchCountries("island", 239),
    );
    expect(searchCountries("island", 2)).toHaveLength(2);
    for (const query of ["", " ", "---", "Atlantis"])
      expect(searchCountries(query)).toEqual([]);
    for (const limit of [0, -1, NaN, Infinity])
      expect(searchCountries("a", limit)).toEqual([]);
  });
});
