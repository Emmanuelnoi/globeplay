import { expeditionRepository } from "./catalog";
import type { Expedition } from "./contracts";
import { journeyLandmarks } from "./landmarks";
import { restoreJourney } from "./journey";
import {
  loadExpeditionProgress,
  type ExpeditionStamp,
  type ProgressResult,
} from "./progress-repository";
import {
  LANDMARK_KINDS,
  type GlobeLandmarkRecord,
} from "../globe/globe-landmark.types";

export interface WondersDiscovery extends GlobeLandmarkRecord {
  title: string;
  explanation: string;
  sources: Expedition["sources"];
  stamp?: ExpeditionStamp;
}
export interface WondersDiscoveries {
  status: "ready" | "partial" | "unavailable";
  items: WondersDiscovery[];
  message?: string;
}

/** Only a hydrated checkpoint and matching-version completion lineage confer unlocks. */
export function discoveriesFromProgress(
  pack: Expedition,
  owner: string,
  progress: ProgressResult,
): WondersDiscoveries {
  if (progress.status === "empty") return { status: "ready", items: [] };
  if (progress.status !== "ready")
    return {
      status: "unavailable",
      items: [],
      message:
        progress.status === "incompatible"
          ? "Saved Wonders progress belongs to another content version. It is preserved, but its places cannot be mapped here."
          : "Saved Wonders progress could not be validated. Existing progress is preserved.",
    };
  const { record } = progress;
  if (
    pack.id !== "wonders-of-the-world" ||
    restoreJourney(pack, owner, record.journey.checkpoint).status !== "ready"
  )
    return {
      status: "unavailable",
      items: [],
      message:
        "Saved Wonders progress could not be validated for this owner and content version.",
    };
  const attempted = journeyLandmarks(pack, record.journey, owner);
  const earned = Boolean(
    record.completedRunId && record.best && record.stamp?.id === pack.stamp.id,
  );
  const unlocked = earned
    ? new Set(pack.stops.map((stop) => stop.id))
    : new Set(attempted.map((item) => item.id));
  // Derive model kinds/coordinates from the same catalog mapping as run reveals.
  const items = pack.stops.flatMap((stop) => {
    const kind = LANDMARK_KINDS.find((kind) => kind === stop.id);
    if (!kind || !unlocked.has(stop.id) || pack.id !== "wonders-of-the-world")
      return [];
    return [
      {
        id: stop.id,
        kind,
        latitude: stop.camera.latitude,
        longitude: stop.camera.longitude,
        title: stop.title,
        explanation: stop.task.explanation,
        sources: pack.sources.filter((source) =>
          stop.task.sourceIds.includes(source.id),
        ),
        stamp: earned ? record.stamp : undefined,
      },
    ];
  });
  const partial = Boolean(record.stamp && !earned);
  return {
    status: partial ? "partial" : "ready",
    items,
    message: partial
      ? "Earlier stamp history could not be linked to this content version. Only validated attempted places are shown."
      : undefined,
  };
}

export async function loadWondersDiscoveries(
  owner: string,
): Promise<WondersDiscoveries> {
  const content = await expeditionRepository.load("wonders-of-the-world");
  if (content.status !== "ready")
    return {
      status: "unavailable",
      items: [],
      message: "Wonders content is unavailable. Saved progress is preserved.",
    };
  return discoveriesFromProgress(
    content.pack,
    owner,
    await loadExpeditionProgress(owner, content.pack),
  );
}
