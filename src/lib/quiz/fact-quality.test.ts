import { expect, it } from "vitest";
import {
  COUNTRY_CATALOG,
  getCountryById,
} from "@/lib/countries/country-catalog";
import type { QuizQuestion } from "./contracts";
import { hasEstimatedFact, isOutdatedFactQuestion } from "./fact-quality";
import { generateQuiz } from "./question-generator";

const bosnia = getCountryById("BIH")!;
function saved(metadata: Partial<QuizQuestion["metadata"]>, answer = "Japan") {
  return {
    id: "facts_lifeExpectancy_1",
    type: "facts-guess",
    prompt: "Which of these countries has the highest life expectancy?",
    correctAnswer: answer,
    choices: ["Bosnia and Herzegovina", "Japan"],
    explanation: "Older packaged value.",
    concept: "facts:lifeExpectancy",
    metadata: {
      countryId: "JPN",
      countryName: "Japan",
      factType: "lifeExpectancy",
      direction: "highest",
      ...metadata,
    },
  } as QuizQuestion;
}

it("leaves no estimated value in the catalog but still recognizes one", () => {
  for (const country of COUNTRY_CATALOG)
    for (const fact of ["gdp", "lifeExpectancy", "hdi", "happiness"])
      expect(hasEstimatedFact(country, fact)).toBe(false);
  expect(
    hasEstimatedFact(
      { ...bosnia, dataSource: "estimated-life", indicatorEvidence: {} },
      "lifeExpectancy",
    ),
  ).toBe(true);
});
it("accepts every newly generated facts question", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const)
    for (let seed = 0; seed < 40; seed++)
      for (const question of generateQuiz({
        mode: "facts-guess",
        difficulty,
        questionCount: 10,
        seed: `estimates-${seed}`,
      }).questions)
        expect(isOutdatedFactQuestion(question)).toBe(false);
});
it("rejects saved questions that corrected values no longer support", () => {
  const japan = getCountryById("JPN")!.lifeExpectancy!;
  expect(isOutdatedFactQuestion(saved({ factValue: japan }))).toBe(false);
  expect(isOutdatedFactQuestion(saved({ factValue: japan + 1 }))).toBe(true);
  expect(isOutdatedFactQuestion(saved({}))).toBe(true);
  // The old placeholder made Bosnia the answer, with a life expectancy of 91.
  expect(
    isOutdatedFactQuestion(saved({ factValue: 91 }, "Bosnia and Herzegovina")),
  ).toBe(true);
});
