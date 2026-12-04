import { expect, it } from "vitest";
import { getCountryById } from "@/lib/countries/country-catalog";
import type { QuizQuestion } from "./contracts";
import { hasEstimatedFact, questionUsesEstimate } from "./fact-quality";
import { generateQuiz } from "./question-generator";

it("identifies estimated values per indicator", () => {
  const bosnia = getCountryById("BIH")!;
  expect(hasEstimatedFact(bosnia, "lifeExpectancy")).toBe(true);
  expect(hasEstimatedFact(bosnia, "hdi")).toBe(false);
  expect(hasEstimatedFact(bosnia, "area")).toBe(false);
});
it("never builds a facts question from an estimated value", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const)
    for (let seed = 0; seed < 40; seed++)
      for (const question of generateQuiz({
        mode: "facts-guess",
        difficulty,
        questionCount: 10,
        seed: `estimates-${seed}`,
      }).questions)
        expect(questionUsesEstimate(question)).toBe(false);
});
it("recognizes older saved questions that used an estimate", () => {
  const question = {
    id: "facts_lifeExpectancy_1",
    type: "facts-guess",
    prompt: "Which of these countries has the highest life expectancy?",
    correctAnswer: "Bosnia and Herzegovina",
    choices: ["Bosnia and Herzegovina", "Japan"],
    explanation: "Older packaged value.",
    concept: "facts:lifeExpectancy",
    metadata: {
      countryId: "BIH",
      countryName: "Bosnia and Herzegovina",
      factType: "lifeExpectancy",
    },
  } as QuizQuestion;
  expect(questionUsesEstimate(question)).toBe(true);
});
