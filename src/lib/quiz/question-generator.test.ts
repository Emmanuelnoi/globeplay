import { describe, expect, it, vi } from "vitest";
import {
  COUNTRY_CATALOG,
  getCountryById,
} from "@/lib/countries/country-catalog";
import {
  DIFFICULTIES,
  QUESTION_COUNTS,
  QUIZ_MODES,
  type QuizConfiguration,
} from "./contracts";
import { CHOICE_COUNTS } from "./scoring";
import { generateQuiz } from "./question-generator";

const configurations = QUIZ_MODES.flatMap((mode) =>
  DIFFICULTIES.flatMap((difficulty) =>
    QUESTION_COUNTS.map((questionCount) => ({
      mode,
      difficulty,
      questionCount,
      seed: "contract-v1",
    })),
  ),
);
describe("quiz generation contracts", () => {
  it.each(configurations)(
    "$mode/$difficulty/$questionCount has unique questions and valid answers",
    (config) => {
      const { questions } = generateQuiz(config);
      expect(questions).toHaveLength(config.questionCount);
      expect(new Set(questions.map((question) => question.id)).size).toBe(
        config.questionCount,
      );
      expect(
        new Set(questions.map((question) => question.metadata.countryId)).size,
      ).toBe(config.questionCount);
      for (const question of questions) {
        expect(question.type).toBe(config.mode);
        expect(getCountryById(question.metadata.countryId)).toBeDefined();
        expect(question.explanation.length).toBeGreaterThan(15);
        expect(question.concept).toBeTruthy();
        if (config.mode === "find-country") {
          expect(question.choices).toBeUndefined();
          expect(question.correctAnswer).toBe(question.metadata.countryId);
        } else {
          expect(question.choices).toHaveLength(
            CHOICE_COUNTS[config.difficulty],
          );
          expect(new Set(question.choices).size).toBe(question.choices!.length);
          expect(
            question.choices!.filter(
              (choice) => choice === question.correctAnswer,
            ),
          ).toHaveLength(1);
        }
      }
    },
  );
  it.each(QUIZ_MODES)(
    "versioned %s golden questions are deterministic without global randomness",
    (mode) => {
      const config = {
        mode,
        difficulty: "easy",
        questionCount: 5,
        seed: "golden-v1",
      } as const;
      const globalRandom = vi.spyOn(Math, "random").mockImplementation(() => {
        throw new Error("Global randomness used");
      });
      try {
        const first = generateQuiz(config);
        expect(
          generateQuiz(config, {}, [...COUNTRY_CATALOG].reverse()),
        ).toEqual(first);
        expect(first.questions).toMatchSnapshot();
        expect(
          generateQuiz({ ...config, seed: "different" }).questions,
        ).not.toEqual(first.questions);
      } finally {
        globalRandom.mockRestore();
      }
    },
  );
  it.each(QUIZ_MODES)(
    "recent countries are mode-scoped, bounded and avoided for %s",
    (mode) => {
      const config = {
        mode,
        difficulty: "hard",
        questionCount: 20,
        seed: "recent",
      } as const;
      const first = generateQuiz(config);
      const second = generateQuiz(config, first.recent);
      expect(
        second.questions.some((question) =>
          first.recent[mode]!.includes(question.metadata.countryId),
        ),
      ).toBe(false);
      let recent = second.recent;
      for (let index = 0; index < 6; index++)
        recent = generateQuiz(
          { ...config, seed: `repeat-${index}` },
          recent,
        ).recent;
      expect(recent[mode]).toHaveLength(50);
      expect(new Set(recent[mode]).size).toBe(50);
      const otherMode = mode === "flag-id" ? "capital-match" : "flag-id";
      expect(
        generateQuiz(config, { [otherMode]: first.recent[mode] }).questions,
      ).toEqual(first.questions);
    },
  );
  it("exhausts fresh countries before safely reusing history and never mutates its inputs", () => {
    const config = {
      mode: "capital-match",
      difficulty: "easy",
      questionCount: 5,
      seed: "small",
    } as const;
    const catalog = COUNTRY_CATALOG.filter((country) =>
      ["USA", "FRA", "DEU", "JPN", "BRA", "CAN", "IND", "CHN"].includes(
        country.id,
      ),
    );
    const recent = {
      "capital-match": catalog.slice(0, 6).map((country) => country.id),
    };
    const before = structuredClone(recent);
    const { questions } = generateQuiz(config, recent, catalog);
    expect(
      questions.some(
        (question) => question.metadata.countryId === catalog[6].id,
      ),
    ).toBe(true);
    expect(
      questions.some(
        (question) => question.metadata.countryId === catalog[7].id,
      ),
    ).toBe(true);
    expect(recent).toEqual(before);
  });
  it("rejects invalid configuration or insufficient data without sample/stub answers", () => {
    const valid: QuizConfiguration = {
      mode: "flag-id",
      difficulty: "hard",
      questionCount: 5,
      seed: "valid",
    };
    for (const change of [
      { questionCount: 0 },
      { questionCount: 999 },
      { seed: "" },
      { difficulty: "expert" },
      { mode: "explore-learn" },
    ]) {
      expect(() =>
        generateQuiz({ ...valid, ...change } as QuizConfiguration),
      ).toThrow();
    }
    expect(() => generateQuiz(valid, {}, [])).toThrow();
    expect(() =>
      generateQuiz(valid, {}, [COUNTRY_CATALOG[0], COUNTRY_CATALOG[0]]),
    ).toThrow();
  });
  it("never generates tied or missing fact winners and uses canonical flag codes", () => {
    for (let index = 0; index < 12; index++) {
      const generated = generateQuiz({
        mode: "facts-guess",
        difficulty: "hard",
        questionCount: 20,
        seed: `facts-${index}`,
      });
      for (const question of generated.questions) {
        expect(question.metadata.factValue).toBeGreaterThan(0);
        const metric = (answer: string) => {
          const country = COUNTRY_CATALOG.find(
            (country) => country.name === answer,
          )!;
          switch (question.metadata.factType) {
            case "gdp":
              return country.gdpPerCapita!;
            case "density":
              return country.population / country.area;
            default:
              return country[
                question.metadata.factType as
                  "population" | "area" | "lifeExpectancy" | "hdi" | "happiness"
              ]!;
          }
        };
        for (const answer of question.choices!.filter(
          (choice) => choice !== question.correctAnswer,
        )) {
          const other = metric(answer);
          expect(Number.isFinite(other) && other > 0).toBe(true);
          expect(
            question.metadata.direction === "highest"
              ? other < question.metadata.factValue!
              : other > question.metadata.factValue!,
          ).toBe(true);
        }
      }
    }
    const flags = generateQuiz({
      mode: "flag-id",
      difficulty: "easy",
      questionCount: 20,
      seed: "flags",
    });
    for (const question of flags.questions) {
      expect(question.metadata.flagCode).toBe(
        getCountryById(question.metadata.countryId)!.alpha2,
      );
      expect(Array.from(question.metadata.flagEmoji!)).toHaveLength(2);
    }
  });
});
