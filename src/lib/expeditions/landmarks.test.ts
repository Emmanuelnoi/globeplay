import { expect, it } from "vitest";
import wonders from "./content/wonders-of-the-world";
import capitals from "./content/capital-relay";
import { continueJourney, startJourney, submitJourneyAnswer } from "./journey";
import { journeyLandmarks } from "./landmarks";

it("shows no future destinations, reveals correct and incorrect attempts equally, and accumulates all seven at results", () => {
  let journey = startJourney(wonders, "device");
  expect(journeyLandmarks(wonders, journey, "device")).toEqual([]);
  const answers = ["CAN", "tomb", "CHN", "australia", "TZA", "pair", "peru"];
  answers.forEach((answer, i) => {
    journey = submitJourneyAnswer(wonders, journey, answer);
    expect(
      journeyLandmarks(wonders, journey, "device").map((item) => item.id),
    ).toEqual(wonders.stops.slice(0, i + 1).map((stop) => stop.id));
    journey = continueJourney(wonders, journey);
    expect(journeyLandmarks(wonders, journey, "device")).toHaveLength(i + 1);
  });
  expect(journey.phase).toBe("complete");
  expect(
    journeyLandmarks(wonders, startJourney(wonders, "device"), "device"),
  ).toEqual([]);
});

it("rejects other packs, owner changes, content mismatch and forged/non-ordered attempts", () => {
  const journey = submitJourneyAnswer(
    wonders,
    startJourney(wonders, "device"),
    "JOR",
  );
  expect(journeyLandmarks(wonders, journey, "other-owner")).toEqual([]);
  expect(
    journeyLandmarks({ ...wonders, contentVersion: 999 }, journey, "device"),
  ).toEqual([]);
  expect(
    journeyLandmarks(capitals, startJourney(capitals, "device"), "device"),
  ).toEqual([]);
  const forged = {
    ...journey,
    checkpoint: {
      ...journey.checkpoint,
      attempts: [{ ...journey.checkpoint.attempts[0], stopId: "machu" }],
    },
  };
  expect(journeyLandmarks(wonders, forged, "device")).toEqual([]);
});
