import { expect, it } from "vitest";
import { answerCountry } from "./answer-country";
import { generateQuiz } from "./question-generator";
import { getCountryById } from "@/lib/countries/country-catalog";
it("maps only selected answers to countries without leaking the target", () => {
  for (const mode of [
    "find-country",
    "flag-id",
    "facts-guess",
    "capital-match",
  ] as const) {
    const { questions } = generateQuiz({
      mode,
      difficulty: "easy",
      questionCount: 5,
      seed: "focus",
    });
    for (const question of questions) {
      expect(answerCountry(question, null)).toBeNull();
      expect(answerCountry(question, question.correctAnswer)).toBe(
        question.metadata.countryId,
      );
      expect(answerCountry(question, "unknown-country-answer")).toBeNull();
      if (mode === "flag-id" || mode === "facts-guess")
        for (const choice of question.choices!)
          expect(
            getCountryById(answerCountry(question, choice)!),
          ).toBeDefined();
    }
  }
});
