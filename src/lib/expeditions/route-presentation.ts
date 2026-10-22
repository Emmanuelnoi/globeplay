import type { Expedition } from "./contracts";
import { validatedJourneyAttemptCount, type Journey } from "./journey";
import type { GlobeRouteCommand } from "../globe/globe-engine.types";

export interface RouteItineraryItem {
  ordinal: number;
  state: "Completed" | "Current" | "Upcoming";
  revealed: boolean;
  title: string;
  reviewIndex?: number;
}
export interface RoutePresentation {
  scene: GlobeRouteCommand;
  itinerary: RouteItineraryItem[];
  description: string;
}

export function expeditionRouteScope(
  pack: Expedition,
  owner: string,
  runId: string,
) {
  return JSON.stringify([
    owner,
    pack.id,
    pack.contentVersion,
    pack.scoringVersion,
    runId,
  ]);
}

/** Project the validated prefix once; neither scene nor text receives future geography. */
export function journeyRoutePresentation(
  pack: Expedition,
  journey: Journey | null,
  owner: string,
  runId: string,
  preview = false,
): RoutePresentation | null {
  const count = journey
    ? validatedJourneyAttemptCount(pack, journey, owner)
    : preview
      ? 0
      : null;
  if (count === null) return null;
  const revealed = pack.stops.slice(0, count);
  const current = preview
    ? -1
    : journey?.phase === "feedback"
      ? count - 1
      : journey?.phase === "complete"
        ? -1
        : count;
  const scene: GlobeRouteCommand = {
    scope: expeditionRouteScope(pack, owner, runId),
    stops: revealed.map((stop) => ({
      id: stop.id,
      latitude: stop.camera.latitude,
      longitude: stop.camera.longitude,
    })),
    legs: revealed
      .slice(1)
      .map((stop, index) => ({ fromId: revealed[index].id, toId: stop.id })),
    currentStopId:
      !preview && journey?.phase !== "answering"
        ? (revealed.at(-1)?.id ?? null)
        : null,
    progress: {
      current: preview
        ? 0
        : journey?.phase === "complete"
          ? pack.stops.length
          : current + 1,
      total: pack.stops.length,
    },
  };
  return {
    scene,
    itinerary: Array.from({ length: pack.stops.length }, (_, index) => {
      const stop = revealed[index];
      return {
        ordinal: index + 1,
        state: index === current ? "Current" : stop ? "Completed" : "Upcoming",
        revealed: Boolean(stop),
        title:
          stop?.title ?? (index === current ? "Current stop" : "Upcoming stop"),
        reviewIndex: stop ? index : undefined,
      };
    }),
    description:
      revealed.length > 1
        ? `Revealed route: ${revealed.map((stop) => stop.title).join(" to ")}.`
        : revealed.length === 1
          ? `Revealed place: ${revealed[0].title}. No completed route legs yet.`
          : "No places revealed. No completed route legs yet.",
  };
}
