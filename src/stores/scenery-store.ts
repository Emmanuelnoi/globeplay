import { create } from "zustand";
import type {
  SceneryPreference,
  SceneryStatus,
} from "@/lib/globe/globe-environment.types";
import type { GlobeCapabilityTier } from "@/lib/globe/globe-capabilities";
export const SCENERY_KEY = "globeplay-scenery-v1";
export function parseScenery(raw: string | null): SceneryPreference {
  try {
    const value = JSON.parse(raw ?? "null");
    return value?.version === 1 && value.scenery === "off" ? "off" : "auto";
  } catch {
    return "auto";
  }
}
export const useSceneryStore = create<{
  preference: SceneryPreference;
  availability: SceneryStatus;
  tier?: GlobeCapabilityTier;
  storageUnavailable: boolean;
  setPreference(value: SceneryPreference): void;
}>((set) => ({
  preference: "auto",
  availability: "ready",
  storageUnavailable: false,
  setPreference: (preference) => set({ preference }),
}));
export function connectSceneryPreferences(
  storage: Pick<Storage, "getItem" | "setItem">,
) {
  let refreshing = false;
  const refresh = () => {
    refreshing = true;
    try {
      useSceneryStore.setState({
        preference: parseScenery(storage.getItem(SCENERY_KEY)),
        storageUnavailable: false,
      });
    } catch {
      useSceneryStore.setState({ storageUnavailable: true });
    } finally {
      refreshing = false;
    }
  };
  refresh();
  const dispose = useSceneryStore.subscribe((state, previous) => {
    if (refreshing || state.preference === previous.preference) return;
    try {
      storage.setItem(
        SCENERY_KEY,
        JSON.stringify({ version: 1, scenery: state.preference }),
      );
    } catch {
      useSceneryStore.setState({ storageUnavailable: true });
    }
  });
  return { refresh, dispose };
}
