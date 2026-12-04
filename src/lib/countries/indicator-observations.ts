import type {
  CountryDataRecord,
  IndicatorEvidence,
  IndicatorKey,
} from "@/data/country.types";

export const INDICATORS = {
  population: { label: "Population", unit: "people", tag: "population" },
  area: { label: "Area", unit: "km²", tag: "area" },
  gdpPerCapita: {
    label: "GDP per capita",
    unit: "USD (basis unspecified)",
    tag: "gdp",
  },
  lifeExpectancy: { label: "Life expectancy", unit: "years", tag: "life" },
  hdi: { label: "HDI", unit: "0–1", tag: "hdi" },
  happiness: { label: "Happiness", unit: "0–10", tag: "happiness" },
} as const;
export type IndicatorObservation = IndicatorEvidence & {
  value: number | null;
  unit: string;
  label: string;
  snapshot: string;
  curation: string;
};
/** Legacy curation tags identify a method, not a publisher or a reference year. */
export function indicatorObservation(
  country: Pick<
    CountryDataRecord,
    IndicatorKey | "indicatorEvidence" | "dataSource"
  >,
  key: IndicatorKey,
): IndicatorObservation {
  const definition = INDICATORS[key],
    raw = country[key];
  const evidence = country.indicatorEvidence?.[key];
  const tag = country.dataSource
    .split(",")
    .find((part) => part.trim().endsWith(`-${definition.tag}`))
    ?.trim();
  const year = evidence?.referenceYear;
  const referenceYear =
    typeof year === "number" &&
    Number.isInteger(year) &&
    year >= 1800 &&
    year <= 2100
      ? year
      : null;
  const sourceTitle = evidence?.sourceTitle?.trim() || null;
  const sourceUrl =
    evidence?.sourceUrl && /^https:\/\/[^\s]+$/.test(evidence.sourceUrl)
      ? evidence.sourceUrl
      : null;
  return {
    value: typeof raw === "number" && Number.isFinite(raw) ? raw : null,
    label: definition.label,
    unit: definition.unit,
    snapshot: evidence?.retrievedOn ?? "October 2025",
    referenceYear,
    sourceTitle,
    sourceUrl,
    quality:
      evidence?.quality === "verified" &&
      sourceTitle &&
      sourceUrl &&
      referenceYear !== null
        ? "verified"
        : evidence?.quality === "estimated" || tag?.startsWith("estimated-")
          ? "estimated"
          : "unknown",
    curation: evidence?.retrievedOn
      ? "Copied from the linked source"
      : tag?.startsWith("manual-")
        ? "Manually curated legacy value"
        : tag || "Legacy catalog value; method unspecified",
  };
}
