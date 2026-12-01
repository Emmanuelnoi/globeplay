import { beforeEach, expect, it } from "vitest";
import { useFlightStore } from "./flight-store";
import { createFlightPilot } from "@/lib/expeditions/flight-pilot";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import type { GlobeFlightReport } from "@/lib/globe/globe-flight.types";

beforeEach(() => useFlightStore.getState().clear());
it("ignores stale updates and completion after a newer flight starts", () => {
  const first = createFlightPilot(wonders, 3)!;
  const second = createFlightPilot(wonders, 3)!;
  const state = useFlightStore.getState();
  state.start(first);
  state.start(second);
  state.update({
    id: first.id,
    progress: 1,
    phase: "arriving",
    following: true,
  });
  state.finish({ id: first.id } as GlobeFlightReport);
  expect(useFlightStore.getState().command?.id).toBe(second.id);
  expect(useFlightStore.getState().snapshot).toBeNull();
  state.clear();
  state.update({
    id: second.id,
    progress: 0.5,
    phase: "flying",
    following: true,
  });
  expect(useFlightStore.getState().snapshot).toBeNull();
});

it("natural completion owns one scoped arrival; repeated finish, old skip and old expiry cannot affect a newer flight", () => {
  const first = {
    ...createFlightPilot(wonders, 0)!,
    journey: { scope: "owner:run", ordinal: 2, total: 7 },
  };
  const state = useFlightStore.getState();
  const report = { id: first.id, reason: "arrived" } as GlobeFlightReport;
  state.start(first);
  state.finish(report);
  const arrival = useFlightStore.getState().arrival;
  expect(arrival).toMatchObject({
    id: first.id,
    scope: "owner:run",
    stopId: "taj",
    ordinal: 2,
  });
  expect(useFlightStore.getState().command).toBeNull();
  state.finish(report);
  expect(useFlightStore.getState().arrival).toBe(arrival);
  state.cancel(first.id);
  expect(useFlightStore.getState().arrival).toBeNull();
  const second = {
    ...first,
    id: "new-flight",
    journey: { ...first.journey, scope: "owner:new-run" },
  };
  state.start(second);
  state.finish(report);
  state.cancel(first.id);
  state.dismissArrival(first.id);
  expect(useFlightStore.getState().command).toBe(second);
});

it("skip at every flight phase and all interruption reasons bypass arrival", () => {
  const command = {
    ...createFlightPilot(wonders, 0)!,
    journey: { scope: "run", ordinal: 2, total: 7 },
  };
  const state = useFlightStore.getState();
  for (const phase of ["departing", "flying", "arriving"] as const) {
    state.start(command);
    state.update({ id: command.id, phase, progress: 0.9, following: true });
    state.cancel(command.id);
    state.cancel(command.id);
    state.finish({ id: command.id, reason: "arrived" } as GlobeFlightReport);
    expect(useFlightStore.getState().arrival).toBeNull();
    expect(useFlightStore.getState().command).toBeNull();
  }
  for (const reason of [
    "skipped",
    "reduced-motion",
    "unavailable",
    "context-lost",
    "cancelled",
    "interrupted",
    "instant",
  ] as const) {
    state.start(command);
    state.finish({ id: command.id, reason } as GlobeFlightReport);
    expect(useFlightStore.getState().arrival).toBeNull();
  }
});
