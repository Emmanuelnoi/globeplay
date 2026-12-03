import { COUNTRY_CATALOG, type Country } from "@/lib/countries/country-catalog";
import { hasEstimatedFact } from "./fact-quality";
import {
  type QuizConfiguration,
  type QuizQuestion,
  type RecentCountries,
  validateConfiguration,
} from "./contracts";
import { CHOICE_COUNTS } from "./scoring";
import { GENERATOR_VERSION, seededRandom, shuffle } from "./random";

const RECENT_LIMIT = 50;
const validCapital = (country: Country) =>
  Boolean(country.capital.trim()) && country.capital !== "N/A";
const FACTS = [
  {
    key: "population",
    label: "population",
    unit: "people",
    value: (country: Country) => country.population,
  },
  {
    key: "area",
    label: "land area",
    unit: "km²",
    value: (country: Country) => country.area,
  },
  {
    key: "gdp",
    label: "GDP per capita",
    unit: "USD",
    value: (country: Country) => country.gdpPerCapita,
  },
  {
    key: "density",
    label: "population density",
    unit: "people/km²",
    value: (country: Country) =>
      country.area > 0 ? country.population / country.area : null,
  },
  {
    key: "lifeExpectancy",
    label: "life expectancy",
    unit: "years",
    value: (country: Country) => country.lifeExpectancy,
  },
  {
    key: "hdi",
    label: "Human Development Index",
    unit: "(0–1)",
    value: (country: Country) => country.hdi,
  },
  {
    key: "happiness",
    label: "happiness score",
    unit: "points",
    value: (country: Country) => country.happiness,
  },
] as const;

function freshFirst(
  pool: readonly Country[],
  count: number,
  recent: readonly string[],
  random: () => number,
) {
  const used = new Set(recent);
  const fresh = shuffle(
    pool.filter((country) => !used.has(country.id)),
    random,
  );
  // Exhaust the fresh pool before reusing countries. No duplicates within a session.
  const selected = [
    ...fresh,
    ...shuffle(
      pool.filter((country) => used.has(country.id)),
      random,
    ),
  ].slice(0, count);
  if (selected.length !== count)
    throw new Error("Insufficient valid quiz countries");
  return selected;
}
function distractors(
  correct: Country,
  pool: readonly Country[],
  count: number,
  label: (country: Country) => string,
  random: () => number,
) {
  const candidates = shuffle(
    pool.filter((country) => country.id !== correct.id),
    random,
  );
  const regional = candidates.filter(
    (country) => country.subregion === correct.subregion,
  );
  const neighbors = candidates.filter(
    (country) =>
      country.subregion !== correct.subregion &&
      country.region === correct.region,
  );
  const others = candidates.filter(
    (country) => country.region !== correct.region,
  );
  const labels = [
    ...new Set([
      label(correct),
      ...[...regional, ...neighbors, ...others].map(label),
    ]),
  ].slice(0, count);
  if (labels.length !== count)
    throw new Error("Insufficient unique quiz answers");
  return shuffle(labels, random);
}

/** Pure generator: explicit catalog/recent inputs and a fresh session-local RNG. */
export function generateQuiz(
  config: QuizConfiguration,
  recent: RecentCountries = {},
  catalog: readonly Country[] = COUNTRY_CATALOG,
) {
  validateConfiguration(config);
  if (new Set(catalog.map((country) => country.id)).size !== catalog.length)
    throw new Error("Duplicate quiz country IDs");
  // Stable canonical ordering makes results independent of caller's array order.
  const countries = [...catalog].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const random = seededRandom(`${GENERATOR_VERSION}:${config.seed}`);
  const choiceCount = CHOICE_COUNTS[config.difficulty];
  const previous = recent[config.mode] ?? [];
  const questions: QuizQuestion[] = [];

  if (config.mode === "facts-guess") {
    const factOrder = shuffle(FACTS, random);
    const used = new Set<string>();
    for (let index = 0; index < config.questionCount; index++) {
      const fact = factOrder[index % factOrder.length];
      const highest = random() >= 0.5;
      const direction = highest ? "highest" : "lowest";
      const valid = countries.filter((country) => {
        const value = fact.value(country);
        return (
          value !== null &&
          Number.isFinite(value) &&
          value > 0 &&
          !hasEstimatedFact(country, fact.key)
        );
      });
      const ordered = [...valid].sort(
        (a, b) => (fact.value(b)! - fact.value(a)!) * (highest ? 1 : -1),
      );
      const possible = ordered.filter(
        (winner) =>
          !used.has(winner.id) &&
          ordered.filter((country) =>
            highest
              ? fact.value(country)! < fact.value(winner)!
              : fact.value(country)! > fact.value(winner)!,
          ).length >=
            choiceCount - 1,
      );
      const winner = freshFirst(possible, 1, previous, random)[0];
      used.add(winner.id);
      const losers = ordered.filter((country) =>
        highest
          ? fact.value(country)! < fact.value(winner)!
          : fact.value(country)! > fact.value(winner)!,
      );
      const choices = shuffle(
        [
          winner.name,
          ...shuffle(losers, random)
            .slice(0, choiceCount - 1)
            .map((country) => country.name),
        ],
        random,
      );
      if (new Set(choices).size !== choiceCount)
        throw new Error("Ambiguous fact answers");
      const value = fact.value(winner)!;
      questions.push({
        id: `facts_${fact.key}_${index + 1}`,
        type: config.mode,
        prompt: `Which of these countries has the ${direction} ${fact.label}?`,
        correctAnswer: winner.name,
        choices,
        explanation: `${winner.name} has the ${direction} ${fact.label} among these choices: ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)} ${fact.unit}, in the packaged dataset.`,
        concept: `facts:${fact.key}`,
        metadata: {
          countryId: winner.id,
          countryName: winner.name,
          factType: fact.key,
          factValue: value,
          direction,
        },
      });
    }
  } else {
    const eligible = countries.filter((country) => {
      if (config.mode === "capital-match") return validCapital(country);
      if (config.mode === "flag-id") return /^[A-Z]{2}$/.test(country.alpha2);
      return (
        config.difficulty === "hard" ||
        country.population >
          (config.difficulty === "easy" ? 10_000_000 : 1_000_000) ||
        (config.difficulty === "easy"
          ? ["USA", "CHN", "RUS", "CAN", "BRA", "AUS", "IND", "MEX"]
          : ["LUX", "MLT", "ISL", "SGP"]
        ).includes(country.id)
      );
    });
    const selected = freshFirst(
      eligible,
      config.questionCount,
      previous,
      random,
    );
    for (const [index, country] of selected.entries()) {
      const capital = config.mode === "capital-match";
      const flag = config.mode === "flag-id";
      const correctAnswer = capital
        ? country.capital
        : flag
          ? country.name
          : country.id;
      questions.push({
        id: `${config.mode.replaceAll("-", "_")}_${index + 1}`,
        type: config.mode,
        prompt: capital
          ? `What is the capital of ${country.name}?`
          : flag
            ? "Which country does this flag belong to?"
            : validCapital(country) && random() < 0.5
              ? `Find the country whose capital is ${country.capital}`
              : `Find the country: ${country.name}`,
        correctAnswer,
        ...(capital || flag
          ? {
              choices: distractors(
                country,
                eligible,
                choiceCount,
                (item) => (capital ? item.capital : item.name),
                random,
              ),
            }
          : {}),
        explanation: capital
          ? `${country.capital} is the capital of ${country.name}.`
          : flag
            ? `This is the flag of ${country.name}.`
            : `${country.name} is in ${country.subregion || country.region}${validCapital(country) ? `; its capital is ${country.capital}` : ""}.`,
        concept: `${config.mode}:${country.id}`,
        metadata: {
          countryId: country.id,
          countryName: country.name,
          ...(flag
            ? {
                flagCode: country.alpha2,
                flagEmoji: String.fromCodePoint(
                  ...country.alpha2
                    .split("")
                    .map((letter) => letter.charCodeAt(0) + 127397),
                ),
              }
            : {}),
        },
      });
    }
  }
  const newIds = questions.map((question) => question.metadata.countryId);
  const retained = previous.filter((id) => !newIds.includes(id));
  return {
    generatorVersion: GENERATOR_VERSION,
    configuration: { ...config },
    questions,
    recent: {
      ...recent,
      [config.mode]: [...retained, ...newIds].slice(-RECENT_LIMIT),
    },
  };
}
