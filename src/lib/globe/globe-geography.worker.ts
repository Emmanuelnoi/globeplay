/// <reference lib="webworker" />

import { parseGlobeGeography } from "./globe-geography-parser";
import type {
  GeographyWorkerRequest,
  GeographyWorkerResponse,
} from "./globe-geography.types";

const worker = self as DedicatedWorkerGlobalScope;

function post(message: GeographyWorkerResponse, transfer?: Transferable[]) {
  worker.postMessage(message, transfer ?? []);
}

worker.onmessage = async (event: MessageEvent<GeographyWorkerRequest>) => {
  if (event.data.type !== "load") return;

  try {
    post({ type: "progress", stage: "fetching", progress: 0.15 });
    const response = await fetch(event.data.url);
    if (!response.ok) {
      throw new Error(`Boundary request failed with ${response.status}`);
    }

    post({ type: "progress", stage: "parsing", progress: 0.5 });
    const payload: unknown = await response.json();
    post({ type: "progress", stage: "building", progress: 0.78 });
    const result = parseGlobeGeography(payload, event.data.radius);
    const positions = result.positions.slice().buffer as ArrayBuffer;
    post(
      {
        type: "result",
        positions,
        countryCount: result.countryCount,
        segmentCount: result.segmentCount,
        source: result.source,
        countries: result.countries,
      },
      [positions],
    );
  } catch (error) {
    post({
      type: "error",
      message:
        error instanceof Error ? error.message : "Boundary loading failed",
    });
  }
};

export {};
