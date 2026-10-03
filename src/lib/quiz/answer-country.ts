import {
  COUNTRY_CATALOG,
  getCountryById,
  resolveCountry,
} from "@/lib/countries/country-catalog";
import type { QuizQuestion } from "./contracts";

/** Never reveal the target before selection. Capital labels can be shared by territories. */
export function answerCountry(
  question: QuizQuestion,
  answer: string | null,
): string | null {
  if (!answer) return null;
  if (question.type === "find-country")
    return getCountryById(answer)?.id ?? null;
  if (question.type !== "capital-match")
    return resolveCountry(answer)?.id ?? null;
  const matches = COUNTRY_CATALOG.filter(
    (country) => country.capital === answer,
  );
  if (answer === question.correctAnswer) return question.metadata.countryId;
  return matches.length === 1 ? matches[0].id : null;
}
