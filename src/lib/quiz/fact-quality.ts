import type { Country } from "@/lib/countries/country-catalog";
import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";
import { indicatorObservation } from "@/lib/countries/indicator-observations";
import type { QuizQuestion } from "./contracts";

const INDICATOR_BY_FACT = {
  gdp: "gdpPerCapita",
  lifeExpectancy: "lifeExpectancy",
  hdi: "hdi",
  happiness: "happiness",
} as const;
const countryByName = new Map(
  COUNTRY_CATALOG.map((country) => [country.name, country]),
);

/** Estimated catalog values are placeholders, never a basis for a correct answer. */
export function hasEstimatedFact(country: Country, factType: string): boolean {
  if (!Object.hasOwn(INDICATOR_BY_FACT, factType)) return false;
  const key = INDICATOR_BY_FACT[factType as keyof typeof INDICATOR_BY_FACT];
  return indicatorObservation(country, key).quality === "estimated";
}

/** Saved questions may predate the generator's estimate filter. */
export function questionUsesEstimate(question: QuizQuestion): boolean {
  const { factType } = question.metadata;
  if (question.type !== "facts-guess" || !factType) return false;
  return (question.choices ?? []).some((name) => {
    const country = countryByName.get(name);
    return country !== undefined && hasEstimatedFact(country, factType);
  });
}
