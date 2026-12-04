import { expect, it } from "vitest";
import { COUNTRY_DATA } from "@/data/country-data";
import { SOURCED_INDICATORS } from "@/data/sourced-indicators";
import { COUNTRY_CATALOG, getCountryById } from "./country-catalog";
import { indicatorObservation } from "./indicator-observations";

it("replaces an estimate with a dated, linked World Bank value", () => {
  const bosnia = getCountryById("BIH")!;
  const [value, year] = SOURCED_INDICATORS.BIH.lifeExpectancy!;
  expect(bosnia.lifeExpectancy).toBe(value);
  expect(bosnia.lifeExpectancyFormatted).toBe(`${value.toFixed(1)} years`);
  expect(indicatorObservation(bosnia, "lifeExpectancy")).toMatchObject({
    quality: "verified",
    referenceYear: year,
    sourceUrl: "https://data.worldbank.org/indicator/SP.DYN.LE00.IN",
  });
});
it("shows nothing where no recent observation exists", () => {
  const vatican = getCountryById("VAT")!;
  expect(vatican.gdpPerCapita).toBeNull();
  expect(vatican.lifeExpectancy).toBeNull();
  expect(indicatorObservation(vatican, "gdpPerCapita").quality).toBe("unknown");
});
it("covers Kosovo, removes every estimate, and leaves curated values alone", () => {
  expect(getCountryById("XKX")!.gdpPerCapita).toBe(
    SOURCED_INDICATORS.XKX.gdpPerCapita![0],
  );
  for (const country of COUNTRY_CATALOG) {
    expect(country.dataSource).not.toContain("estimated-");
    const source = COUNTRY_DATA.find(
      (record) => record.id === (country.id === "XKX" ? "UNK" : country.id),
    )!;
    if (!source.dataSource.includes("estimated-gdp"))
      expect(country.gdpPerCapita).toBe(source.gdpPerCapita);
    if (!source.dataSource.includes("estimated-life"))
      expect(country.lifeExpectancy).toBe(source.lifeExpectancy);
    for (const value of [country.lifeExpectancy])
      if (value !== null) {
        expect(value).toBeGreaterThan(45);
        expect(value).toBeLessThan(90);
      }
  }
});
