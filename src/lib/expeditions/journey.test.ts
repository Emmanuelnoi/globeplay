import { expect, it } from "vitest";
import type { Expedition, ExpeditionTask } from "./contracts";
import {
  continueJourney,
  restoreJourney,
  revealJourneyHint,
  startJourney,
  submitJourneyAnswer,
} from "./journey";
import { evaluateTask } from "./task-registry";

const common = {
  version: 1 as const,
  prompt: "Synthetic test",
  accessiblePrompt: "Choose by name",
  explanation: "Synthetic fixture, not launch content",
  sourceIds: ["fixture"],
  points: 100,
  hints: [
    { text: "Fixture hint", cost: 20 },
    { text: "Second hint", cost: 90 },
  ],
};
const locate: ExpeditionTask = {
  ...common,
  type: "locate-country",
  answerCountryId: "USA",
};
const options = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
];
const pack: Expedition = {
  schemaVersion: 1,
  id: "fixture",
  contentVersion: 1,
  title: "Synthetic test",
  learningObjective: "Verify state transitions",
  topic: "testing",
  difficulty: "introductory",
  durationMinutes: 5,
  locale: "en",
  review: { status: "draft" },
  sources: [
    {
      id: "fixture",
      title: "Fixture",
      url: "https://example.com",
      accessedOn: "2026-10-04",
    },
  ],
  prerequisiteIds: [],
  scoringVersion: 1,
  completionRule: "all-stops",
  stamp: { id: "fixture", title: "Fixture" },
  offlineAssets: [],
  stops: ["one", "two", "three"].map((id) => ({
    id,
    countryId: "USA",
    title: "Fixture stop",
    story: "Fixture story",
    camera: { latitude: 0, longitude: 0, distance: 6.5 },
    task: locate,
  })),
};

it("evaluates all five task types without pack-specific logic", () => {
  const tasks: [ExpeditionTask, unknown, unknown][] = [
    [locate, "USA", "CAN"],
    [{ ...common, type: "multiple-choice", options, answerId: "a" }, "a", "b"],
    [{ ...common, type: "route-clue", options, answerId: "a" }, "a", "b"],
    [
      {
        ...common,
        type: "compare-insight",
        countryIds: ["USA", "CAN"],
        metric: "Fixture",
        options,
        answerId: "a",
      },
      "a",
      "b",
    ],
    [
      {
        ...common,
        type: "order-places",
        places: [
          { id: "a", label: "A", countryId: "USA" },
          { id: "b", label: "B", countryId: "CAN" },
        ],
        answerOrder: ["a", "b"],
      },
      ["a", "b"],
      ["b", "a"],
    ],
  ];
  for (const [task, correct, incorrect] of tasks) {
    expect(evaluateTask(task, correct)).toMatchObject({
      correct: true,
      earnedPoints: 100,
    });
    expect(evaluateTask(task, incorrect)).toMatchObject({
      correct: false,
      earnedPoints: 0,
    });
    expect(evaluateTask(task, { hostile: "invalid answer" })).toBeNull();
  }
});
it("rejects unknown countries, invalid options, partial and duplicate ordering", () => {
  expect(evaluateTask(locate, "ZZZ")).toBeNull();
  expect(
    evaluateTask(
      { ...common, type: "multiple-choice", options, answerId: "a" },
      "unknown",
    ),
  ).toBeNull();
  const task: ExpeditionTask = {
    ...common,
    type: "order-places",
    places: [
      { id: "a", label: "A", countryId: "USA" },
      { id: "b", label: "B", countryId: "CAN" },
    ],
    answerOrder: ["a", "b"],
  };
  for (const answer of [["a"], ["a", "a"], ["a", "c"], ["a", "b", "c"]])
    expect(evaluateTask(task, answer)).toBeNull();
});
it("charges each hint once and never produces negative points", () => {
  expect(evaluateTask(locate, "USA", [0, 0])).toMatchObject({
    earnedPoints: 80,
    hintIndices: [0],
  });
  expect(evaluateTask(locate, "USA", [0, 1])).toMatchObject({
    earnedPoints: 0,
  });
  for (const hint of [-1, 2, 0.5, NaN])
    expect(evaluateTask(locate, "USA", [hint])).toBeNull();
  const initial = startJourney(pack, "guest");
  const hinted = revealJourneyHint(pack, initial, 0);
  expect(revealJourneyHint(pack, hinted, 0)).toBe(hinted);
  expect(initial.currentHints).toEqual([]);
});
it("requires feedback continuation and prevents duplicate submission", () => {
  const initial = startJourney(pack, "guest");
  expect(submitJourneyAnswer(pack, initial, "ZZZ")).toBe(initial);
  const answered = submitJourneyAnswer(pack, initial, "CAN");
  expect(answered.phase).toBe("feedback");
  expect(answered.evaluations[0].correct).toBe(false);
  expect(submitJourneyAnswer(pack, answered, "USA")).toBe(answered);
  expect(revealJourneyHint(pack, answered, 0)).toBe(answered);
  expect(continueJourney(pack, answered).phase).toBe("answering");
});
it("restores next incomplete stop, recomputes scores and isolates owners/versions", () => {
  const answered = submitJourneyAnswer(
    pack,
    revealJourneyHint(pack, startJourney(pack, "guest"), 0),
    "USA",
  );
  const saved = structuredClone(answered.checkpoint);
  expect(restoreJourney(pack, "guest", saved)).toMatchObject({
    status: "ready",
    journey: { phase: "answering", evaluations: [{ earnedPoints: 80 }] },
  });
  expect(restoreJourney(pack, "account", saved)).toEqual({
    status: "incompatible",
  });
  expect(
    restoreJourney({ ...pack, contentVersion: 2 }, "guest", saved),
  ).toEqual({ status: "incompatible" });
  expect(restoreJourney(pack, "guest", { ...saved, score: 999 })).toEqual({
    status: "invalid",
  });
  expect(
    restoreJourney(pack, "guest", {
      ...saved,
      attempts: [{ ...saved.attempts[0], stopId: "two" }],
    }),
  ).toEqual({ status: "invalid" });
  expect(
    restoreJourney(pack, "guest", {
      ...saved,
      attempts: [{ ...saved.attempts[0], hintIndices: [0, 0] }],
    }),
  ).toEqual({ status: "invalid" });
  expect(answered.checkpoint).toEqual(saved);
});
it("completes once after all stops and refuses changed pack transitions", () => {
  let journey = startJourney(pack, "guest");
  expect(
    submitJourneyAnswer({ ...pack, contentVersion: 2 }, journey, "USA"),
  ).toBe(journey);
  for (let index = 0; index < pack.stops.length; index++) {
    journey = continueJourney(pack, submitJourneyAnswer(pack, journey, "USA"));
  }
  expect(journey.phase).toBe("complete");
  expect(
    journey.evaluations.reduce(
      (score, result) => score + result.earnedPoints,
      0,
    ),
  ).toBe(300);
  expect(submitJourneyAnswer(pack, journey, "USA")).toBe(journey);
  expect(continueJourney(pack, journey)).toBe(journey);
  expect(restoreJourney(pack, "guest", journey.checkpoint)).toMatchObject({
    status: "ready",
    journey: { phase: "complete" },
  });
});
