import { expect, it } from "vitest";
import {
  advanceMission,
  newMission,
  parseMission,
  planDispatch,
  summarizeMission,
  type CommunityId,
  type Mission,
  type Vehicle,
} from "./disaster-response";

function dispatch(
  mission: Mission,
  destination: CommunityId,
  vehicle: Vehicle,
) {
  return advanceMission(mission, { kind: "dispatch", destination, vehicle });
}

it("supports distinct routes to supplying all three communities", () => {
  const plans: Array<Array<[CommunityId, Vehicle]>> = [
    [
      ["tidehaven", "boat"],
      ["cedarRidge", "truck"],
      ["reedbank", "truck"],
      ["reedbank", "boat"],
      ["tidehaven", "helicopter"],
    ],
    [
      ["reedbank", "boat"],
      ["tidehaven", "boat"],
      ["cedarRidge", "truck"],
      ["tidehaven", "truck"],
      ["reedbank", "helicopter"],
    ],
  ];

  for (const plan of plans) {
    const mission = plan.reduce(
      (current, [destination, vehicle]) =>
        dispatch(current, destination, vehicle),
      newMission(),
    );
    const progress = summarizeMission(mission);
    expect(progress).toMatchObject({
      delivered: { tidehaven: 6, cedarRidge: 6, reedbank: 8 },
      totalDelivered: 20,
      success: true,
      turn: null,
    });
    expect(parseMission(JSON.parse(JSON.stringify(mission)))).toEqual(mission);
  }
});

it("rejects blocked routes, exhausted vehicles, and redundant deliveries", () => {
  const initial = newMission();
  expect(
    planDispatch(summarizeMission(initial), "reedbank", "truck").blocked,
  ).toContain("Floodwater");
  expect(dispatch(initial, "reedbank", "truck")).toBe(initial);
  expect(dispatch(initial, "cedarRidge", "boat")).toBe(initial);

  const ridge = dispatch(
    dispatch(initial, "reedbank", "boat"),
    "cedarRidge",
    "truck",
  );
  expect(dispatch(ridge, "cedarRidge", "truck")).toBe(ridge);
  expect(
    planDispatch(summarizeMission(ridge), "reedbank", "boat").blocked,
  ).toContain("swift current");
  const trucksUsed = dispatch(ridge, "tidehaven", "truck");
  expect(
    planDispatch(summarizeMission(trucksUsed), "reedbank", "truck").blocked,
  ).toContain("Both sorties");
});

it("ends after five turns and rejects snapshots with illegal actions", () => {
  let mission = newMission();
  for (let turn = 1; turn <= 5; turn++) {
    expect(summarizeMission(mission).turn).toBe(turn);
    mission = advanceMission(mission, { kind: "wait" });
  }
  expect(summarizeMission(mission)).toMatchObject({
    success: false,
    finished: true,
    totalDelivered: 0,
    sorties: { truck: 2, boat: 2, helicopter: 2 },
  });
  expect(advanceMission(mission, { kind: "wait" })).toBe(mission);
  expect(
    parseMission({
      version: 1,
      actions: [
        { kind: "dispatch", destination: "cedarRidge", vehicle: "truck" },
      ],
    }),
  ).toBeNull();
  expect(parseMission({ ...mission, version: 2 })).toBeNull();
});
