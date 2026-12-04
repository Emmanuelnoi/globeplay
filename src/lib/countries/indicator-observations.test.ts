import { expect, it } from "vitest";
import { COUNTRY_CATALOG } from "./country-catalog";
import { indicatorObservation } from "./indicator-observations";
it("does not turn a legacy curation method or snapshot date into verified source/year evidence", () => {
  const country = COUNTRY_CATALOG.find((entry) => entry.id === "USA")!;
  expect(indicatorObservation(country, "gdpPerCapita")).toMatchObject({
    value: country.gdpPerCapita,
    referenceYear: null,
    sourceTitle: null,
    sourceUrl: null,
    quality: "unknown",
  });
  expect(
    indicatorObservation({ ...country, hdi: null }, "hdi").value,
  ).toBeNull();
  expect(
    indicatorObservation({ ...country, population: 0 }, "population").value,
  ).toBe(0);
  expect(
    indicatorObservation(
      {
        ...country,
        indicatorEvidence: {
          hdi: {
            referenceYear: 2022,
            sourceTitle: "Example publisher",
            sourceUrl: "https://example.org/report",
            quality: "verified",
          },
        },
      },
      "hdi",
    ),
  ).toMatchObject({ referenceYear: 2022, quality: "verified" });
});
