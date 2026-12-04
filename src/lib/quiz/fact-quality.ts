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

/**
 * Saved questions may have been written from placeholder values that the catalog
 * has since corrected. Keep one only if today's values still support its answer.
 */
export function isOutdatedFactQuestion(question: QuizQuestion): boolean {
  const { factType, factValue, direction } = question.metadata;
  if (
    question.type !== "facts-guess" ||
    !factType ||
    !Object.hasOwn(INDICATOR_BY_FACT, factType)
  )
    return false;
  const key = INDICATOR_BY_FACT[factType as keyof typeof INDICATOR_BY_FACT];
  const answer = countryByName.get(question.correctAnswer)?.[key];
  // The stored explanation quotes this value, so it must match exactly.
  if (!direction || typeof answer !== "number" || answer !== factValue)
    return true;
  return (question.choices ?? []).some((name) => {
    if (name === question.correctAnswer) return false;
    const value = countryByName.get(name)?.[key];
    return (
      typeof value !== "number" ||
      (direction === "highest" ? value >= answer : value <= answer)
    );
  });
}
