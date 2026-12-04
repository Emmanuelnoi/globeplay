import type {
  CountryDataRecord,
  IndicatorEvidence,
} from "@/data/country.types";
import {
  SOURCED_INDICATORS,
  SOURCED_INDICATORS_RETRIEVED,
} from "@/data/sourced-indicators";

const REPLACED = {
  gdpPerCapita: {
    tag: "gdp",
    code: "NY.GDP.PCAP.CD",
    title: "World Bank: GDP per capita (current US$)",
    format: (value: number) => `$${value.toLocaleString("en-US")}`,
  },
  lifeExpectancy: {
    tag: "life",
    code: "SP.DYN.LE00.IN",
    title: "World Bank: Life expectancy at birth",
    format: (value: number) => `${value.toFixed(1)} years`,
  },
} as const;

/**
 * The legacy catalog filled gaps with invented estimates. Replace each with a
 * sourced observation, or with null so every view says "Not available".
 */
export function withSourcedIndicators(
  record: CountryDataRecord,
  id: string,
): CountryDataRecord {
  let result = record;
  for (const key of ["gdpPerCapita", "lifeExpectancy"] as const) {
    const { tag, code, title, format } = REPLACED[key];
    const tags = result.dataSource.split(",");
    if (!tags.includes(`estimated-${tag}`)) continue;
    const [value, referenceYear] = SOURCED_INDICATORS[id]?.[key] ?? [];
    const evidence: IndicatorEvidence | undefined =
      referenceYear === undefined
        ? undefined
        : {
            referenceYear,
            sourceTitle: title,
            sourceUrl: `https://data.worldbank.org/indicator/${code}`,
            quality: "verified",
            retrievedOn: SOURCED_INDICATORS_RETRIEVED,
          };
    result = {
      ...result,
      [key]: value ?? null,
      [`${key}Formatted`]: value === undefined ? "N/A" : format(value),
      dataSource: tags
        .flatMap((item) =>
          item !== `estimated-${tag}`
            ? [item]
            : evidence
              ? [`worldbank-${tag}`]
              : [],
        )
        .join(","),
      ...(evidence
        ? {
            indicatorEvidence: { ...result.indicatorEvidence, [key]: evidence },
          }
        : {}),
    };
  }
  return result;
}
