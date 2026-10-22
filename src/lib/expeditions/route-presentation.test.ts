import { expect, it } from "vitest";
import wonders from "./content/wonders-of-the-world";
import { EXPEDITION_CATALOG, expeditionRepository } from "./catalog";
import {
  continueJourney,
  restoreJourney,
  startJourney,
  submitJourneyAnswer,
} from "./journey";
import { journeyRoutePresentation } from "./route-presentation";
import type { ExpeditionTask } from "./contracts";

function validAnswer(task: ExpeditionTask): string | string[] {
  if (task.type === "locate-country") return "CAN";
  if (task.type === "order-places") return task.places.map((place) => place.id);
  return task.options[0].id;
}

it("conceals every pack's first question and adds only evaluated endpoints and their explicit leg", async () => {
  for (const entry of EXPEDITION_CATALOG) {
    const loaded = await expeditionRepository.load(entry.id);
    if (loaded.status !== "ready")
      throw new Error("Bundled fixture unavailable");
    const pack = loaded.pack;
    let journey = startJourney(pack, "device");
    for (let count = 0; count <= 2; count++) {
      const view = journeyRoutePresentation(pack, journey, "device", "run")!;
      expect(view.scene.stops.map((stop) => stop.id)).toEqual(
        pack.stops.slice(0, count).map((stop) => stop.id),
      );
      expect(view.scene.legs).toHaveLength(Math.max(0, count - 1));
      for (const future of pack.stops.slice(count)) {
        expect(view.itinerary.some((item) => item.title === future.title)).toBe(
          false,
        );
        expect(
          view.scene.stops.some(
            (stop) =>
              stop.latitude === future.camera.latitude &&
              stop.longitude === future.camera.longitude,
          ),
        ).toBe(false);
      }
      if (count < 2) {
        journey = count ? continueJourney(pack, journey) : journey;
        const answering = journeyRoutePresentation(
          pack,
          journey,
          "device",
          "run",
        )!;
        expect(answering.scene.currentStopId).toBeNull();
        expect(answering.scene.progress.current).toBe(count + 1);
        journey = submitJourneyAnswer(
          pack,
          journey,
          validAnswer(pack.stops[count].task),
        );
      }
    }
  }
});

it("restores feedback without a motion request, shows all result legs, and clears on replay", () => {
  let journey = startJourney(wonders, "device");
  for (let index = 0; index < wonders.stops.length; index++) {
    journey = submitJourneyAnswer(
      wonders,
      journey,
      validAnswer(wonders.stops[index].task),
    );
    const restored = restoreJourney(wonders, "device", journey.checkpoint);
    if (restored.status !== "ready") throw new Error("Invalid fixture");
    const feedback = journeyRoutePresentation(
      wonders,
      { ...restored.journey, phase: "feedback" },
      "device",
      "restored",
    )!;
    expect(feedback.scene.focusAt).toBeUndefined();
    expect(feedback.scene.currentStopId).toBe(wonders.stops[index].id);
    journey = continueJourney(wonders, journey);
  }
  const results = journeyRoutePresentation(wonders, journey, "device", "run")!;
  expect(results.scene.stops).toHaveLength(7);
  expect(results.scene.legs).toHaveLength(6);
  expect(results.itinerary.every((item) => item.state === "Completed")).toBe(
    true,
  );
  const replay = journeyRoutePresentation(
    wonders,
    startJourney(wonders, "device"),
    "device",
    "new-run",
  )!;
  expect(replay.scene.stops).toEqual([]);
  expect(replay.scene.legs).toEqual([]);
});

it("summary counts cannot reveal preview names, and owner/content/attempt mismatches produce no command", () => {
  const empty = journeyRoutePresentation(
    wonders,
    null,
    "device",
    "preview",
    true,
  )!;
  expect(empty.scene.stops).toEqual([]);
  expect(empty.itinerary.every((item) => item.title === "Upcoming stop")).toBe(
    true,
  );
  const journey = submitJourneyAnswer(
    wonders,
    startJourney(wonders, "device"),
    "CAN",
  );
  expect(
    journeyRoutePresentation(wonders, journey, "account:other", "run"),
  ).toBeNull();
  expect(
    journeyRoutePresentation(
      { ...wonders, contentVersion: 999 },
      journey,
      "device",
      "run",
    ),
  ).toBeNull();
  expect(
    journeyRoutePresentation(
      wonders,
      {
        ...journey,
        checkpoint: {
          ...journey.checkpoint,
          attempts: [{ ...journey.checkpoint.attempts[0], stopId: "machu" }],
        },
      },
      "device",
      "run",
    ),
  ).toBeNull();
});
