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
