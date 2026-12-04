import { z } from "zod";
import { taskSchema, type ExpeditionTask } from "../expeditions/contracts";
import { evaluateTask } from "../expeditions/task-registry";
import {
  DAILY_VERSIONS,
  dailyDateSchema,
  dailyVersionsSchema,
  freezeDaily,
  type DailyVersions,
} from "./contracts";
import {
  DAILY_CAPITAL_POOL,
  DAILY_CAPITAL_SNAPSHOT,
  DAILY_POOL_START,
} from "./snapshot";

const stageSchema = z.strictObject({
  id: z.enum(["locate", "compare", "route"]),
  task: taskSchema,
});
const challengeSchema = z
  .strictObject({
    date: dailyDateSchema,
    ...dailyVersionsSchema.shape,
    stages: z.tuple([stageSchema, stageSchema, stageSchema]),
    sources: z
      .array(
        z.strictObject({
          id: z.string(),
          title: z.string(),
          publisher: z.string(),
          url: z.url(),
          publishedOn: z.literal("undated"),
          accessedOn: dailyDateSchema,
        }),
      )
      .min(1)
      .max(6),
  })
  .superRefine((challenge, context) => {
    const ids = ["locate", "compare", "route"];
    const types = ["locate-country", "compare-insight", "route-clue"];
    challenge.stages.forEach((stage, index) => {
      if (stage.id !== ids[index] || stage.task.type !== types[index])
        context.addIssue({
          code: "custom",
          path: ["stages", index],
          message: "Invalid daily stage order",
        });
      if (
        stage.task.points !== 100 ||
        stage.task.hints.length !== 1 ||
        stage.task.hints[0].cost !== 20
      )
        context.addIssue({
          code: "custom",
          path: ["stages", index],
          message: "Unsupported daily scoring",
        });
    });
  });
export type DailyChallenge = z.infer<typeof challengeSchema>;

function seeded(value: string) {
  let state = 2166136261;
  for (let index = 0; index < value.length; index++)
    state = Math.imul(state ^ value.charCodeAt(index), 16777619) >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}
function shuffled<T>(items: readonly T[], next: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = next() % (index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function nearby({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  return `${Math.abs(Math.round(latitude))}° ${latitude < 0 ? "S" : "N"}, ${Math.abs(Math.round(longitude))}° ${longitude < 0 ? "W" : "E"}`;
}
function fromEquator(place: { capital: string; latitude: number }) {
  return `${place.capital} is about ${Math.abs(Math.round(place.latitude))}° ${place.latitude < 0 ? "south" : "north"} of the equator`;
}

type DailyPlace = (typeof DAILY_CAPITAL_POOL)[number];
const DAY = 86_400_000;
const PLACES_PER_DAY = 4;
const MINIMUM_LATITUDE_GAP = 2;

/** The day's four places, then extra capitals offered only as wrong answers. */
function dailyPlaces(
  date: string,
  seed: string,
  next: () => number,
): readonly DailyPlace[] {
  if (date < DAILY_POOL_START) return shuffled(DAILY_CAPITAL_SNAPSHOT, next);
  // Deal the whole pool before any place comes up again.
  const day = (Date.parse(date) - Date.parse(DAILY_POOL_START)) / DAY;
  const days = DAILY_CAPITAL_POOL.length / PLACES_PER_DAY;
  const deck = shuffled(
    DAILY_CAPITAL_POOL,
    seeded(`cycle ${Math.floor(day / days)}|${seed}`),
  );
  const start = (day % days) * PLACES_PER_DAY;
  const places = deck.slice(start, start + PLACES_PER_DAY);
  const others = shuffled(
    deck.filter((place) => !places.includes(place)),
    next,
  ).slice(0, 3);
  // "Farther north" needs two clearly different latitudes.
  for (const [left, right] of [
    [1, 2],
    [1, 3],
    [0, 1],
    [2, 3],
    [0, 2],
    [0, 3],
  ]) {
    const gap = Math.abs(places[left].latitude - places[right].latitude);
    if (gap < MINIMUM_LATITUDE_GAP) continue;
    const [first, destination] = places.filter(
      (_, index) => index !== left && index !== right,
    );
    return [first, places[left], places[right], destination, ...others];
  }
  return [...places, ...others];
}

/** A deterministic private answer snapshot. Pure validation is NOT ranked acceptance. */
export function generateDailyChallenge(
  date: string,
  versions: DailyVersions = DAILY_VERSIONS,
): DailyChallenge {
  dailyDateSchema.parse(date);
  dailyVersionsSchema.parse(versions);
  const version = `${versions.contentVersion}|${versions.generatorVersion}|${versions.scoringVersion}`;
  const next = seeded(`${date}|${version}`);
  const [first, left, right, destination, ...rest] = dailyPlaces(
    date,
    version,
    next,
  );
  const common = {
    version: 1 as const,
    points: 100,
  };
  const locate: ExpeditionTask = {
    ...common,
    type: "locate-country",
    hints: [{ text: `Look near ${nearby(first)}.`, cost: 20 }],
    prompt: `Select the country whose capital is ${first.capital}.`,
    accessiblePrompt: "Choose a country on the globe or by its name in search.",
    explanation: `${first.capital} is the capital of ${first.country}.`,
    sourceIds: [first.id],
    answerCountryId: first.countryId,
  };
  const higher = left.latitude > right.latitude ? left : right;
  const comparison: ExpeditionTask = {
    ...common,
    type: "compare-insight",
    hints: [{ text: `${fromEquator(left)}. ${fromEquator(right)}.`, cost: 20 }],
    prompt: "Which supplied capital reference point is farther north?",
    accessiblePrompt:
      "Compare the signed latitude measurements. A higher latitude is farther north.",
    explanation: `${higher.capital} has the higher supplied latitude. These are rounded capital reference points, not country-wide climate values.`,
    sourceIds: [left.id, right.id],
    countryIds: [left.countryId, right.countryId],
    metric: "Rounded representative capital latitude",
    measurements: [left, right].map((place) => ({
      countryId: place.countryId,
      label: place.capital,
      value: place.latitude,
      unit: "° latitude",
    })),
    options: shuffled(
      [left, right].map((place) => ({
        id: place.id,
        label: `${place.capital}, ${place.country}`,
      })),
      next,
    ),
    answerId: higher.id,
  };
  const route: ExpeditionTask = {
    ...common,
    type: "route-clue",
    hints: [
      {
        text: `The destination starts with “${destination.capital[0]}” and is near ${nearby(destination)}.`,
        cost: 20,
      },
    ],
    prompt: `The atlas handoff ends in ${destination.country}. Which capital is the destination?`,
    accessiblePrompt:
      "Choose the destination capital from the supplied country clue.",
    explanation: `${destination.capital} is the capital of ${destination.country}. This authored handoff is not a shortest-route or timezone claim.`,
    sourceIds: [destination.id],
    options: shuffled(
      [destination, ...rest].map((place) => ({
        id: place.id,
        label: place.capital,
      })),
      next,
    ),
    answerId: destination.id,
  };
  const sources = [first, left, right, destination].map((place) => ({
    ...place.source,
  }));
  return freezeDaily(
    challengeSchema.parse({
      date,
      ...versions,
      stages: [
        { id: "locate", task: locate },
        { id: "compare", task: comparison },
        { id: "route", task: route },
      ],
      sources,
    }),
  );
}

export function dailyPublicView(challenge: DailyChallenge) {
  const trusted = generateDailyChallenge(challenge.date, {
    contentVersion: challenge.contentVersion,
    generatorVersion: challenge.generatorVersion,
    scoringVersion: challenge.scoringVersion,
  });
  return freezeDaily({
    ...trusted,
    stages: trusted.stages.map(({ id, task }) => {
      const { explanation: _explanation, ...shared } = task;
      void _explanation;
      if (shared.type === "locate-country") {
        const { answerCountryId: _answer, ...publicTask } = shared;
        void _answer;
        return { id, task: publicTask };
      }
      if ("answerId" in shared) {
        const { answerId: _answer, ...publicTask } = shared;
        void _answer;
        return { id, task: publicTask };
      }
      throw new Error("Unsupported daily task");
    }),
  });
}

export const dailyAttemptSchema = z.strictObject({
  stageId: z.enum(["locate", "compare", "route"]),
  answer: z.string().min(1).max(80),
  hintIndices: z.array(z.literal(0)).max(1),
});
export type DailyAttempt = z.infer<typeof dailyAttemptSchema>;
const attemptsSchema = z.array(dailyAttemptSchema).max(3);

/** Recompute from exact ordered answers. Neither caller totals nor a mutated challenge are trusted. */
export function evaluateDailyAnswers(challenge: DailyChallenge, raw: unknown) {
  const attempts = attemptsSchema.safeParse(raw);
  if (!attempts.success) return null;
  const trusted = generateDailyChallenge(challenge.date, {
    contentVersion: challenge.contentVersion,
    generatorVersion: challenge.generatorVersion,
    scoringVersion: challenge.scoringVersion,
  });
  const evaluations = [];
  for (const [index, attempt] of attempts.data.entries()) {
    const stage = trusted.stages[index];
    if (attempt.stageId !== stage.id) return null;
    const evaluation = evaluateTask(
      stage.task,
      attempt.answer,
      attempt.hintIndices,
    );
    if (!evaluation) return null;
    evaluations.push(evaluation);
  }
  return freezeDaily({
    evaluations,
    score: evaluations.reduce((total, item) => total + item.earnedPoints, 0),
    correctAnswers: evaluations.filter((item) => item.correct).length,
    completed: attempts.data.length === 3,
    hintsUsed: evaluations.reduce(
      (total, item) => total + item.hintIndices.length,
      0,
    ),
  });
}
