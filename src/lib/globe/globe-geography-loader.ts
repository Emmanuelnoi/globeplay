import { parseGlobeGeography } from "./globe-geography-parser";
import type {
  GeographyWorkerResponse,
  GlobeBoundaryData,
  GlobeLoadProgress,
} from "./globe-geography.types";

interface LoadOptions {
  url: string;
  radius: number;
  signal: AbortSignal;
  onProgress?: (progress: GlobeLoadProgress) => void;
}

function abortError() {
  return new DOMException("Boundary loading was aborted", "AbortError");
}

async function loadOnMainThread({
  url,
  radius,
  signal,
  onProgress,
}: LoadOptions): Promise<GlobeBoundaryData> {
  onProgress?.({ stage: "fallback", progress: 0.2 });
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Boundary request failed with ${response.status}`);
  }
  onProgress?.({ stage: "parsing", progress: 0.55 });
  const payload: unknown = await response.json();
  if (signal.aborted) throw abortError();
  onProgress?.({ stage: "building", progress: 0.8 });
  return parseGlobeGeography(payload, radius);
}

export async function loadGlobeBoundaries(
  options: LoadOptions,
): Promise<GlobeBoundaryData> {
  if (options.signal.aborted) throw abortError();
  if (typeof Worker !== "function") return loadOnMainThread(options);

  try {
    return await new Promise<GlobeBoundaryData>((resolve, reject) => {
      const worker = new Worker(
        new URL("./globe-geography.worker.ts", import.meta.url),
        { type: "module", name: "globe-geography" },
      );
      let settled = false;

      const cleanup = () => {
        worker.terminate();
        options.signal.removeEventListener("abort", handleAbort);
      };
      const handleAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(abortError());
      };

      options.signal.addEventListener("abort", handleAbort, { once: true });
      worker.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Geography worker failed"));
      };
      worker.onmessage = (event: MessageEvent<GeographyWorkerResponse>) => {
        const message = event.data;
        if (message.type === "progress") {
          options.onProgress?.({
            stage: message.stage,
            progress: message.progress,
          });
          return;
        }

        if (settled) return;
        settled = true;
        cleanup();
        if (message.type === "error") {
          reject(new Error(message.message));
          return;
        }
        resolve({
          positions: new Float32Array(message.positions),
          countryCount: message.countryCount,
          segmentCount: message.segmentCount,
          source: message.source,
          countries: message.countries,
        });
      };

      worker.postMessage({
        type: "load",
        url: options.url,
        radius: options.radius,
      });
    });
  } catch {
    if (options.signal.aborted) throw abortError();
    return loadOnMainThread(options);
  }
}
