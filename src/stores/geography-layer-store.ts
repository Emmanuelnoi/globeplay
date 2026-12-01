import { create } from "zustand";
import { loadGeographyLayer } from "@/lib/geography/loader";
import {
  GEOGRAPHY_LAYER_IDS,
  parseLayerPreferences,
  type GeographyLayerData,
  type GeographyLayerId,
} from "@/lib/geography/contracts";

export const GEOGRAPHY_PREFERENCES_KEY = "globeplay-geography-layers-v1";
export type LayerLoadState = {
  status: "loading" | "ready" | "error";
  data?: GeographyLayerData;
};
export const useGeographyLayerStore = create<{
  selected: GeographyLayerId[];
  layers: Partial<Record<GeographyLayerId, LayerLoadState>>;
  expanded: boolean;
  rendering: "loading" | "ready" | "unavailable";
  storageUnavailable: boolean;
  toggle(id: GeographyLayerId): void;
  clear(): void;
  enable(ids: GeographyLayerId[]): void;
  load(id: GeographyLayerId): Promise<void>;
}>((set, get) => ({
  selected: [],
  layers: {},
  expanded: false,
  rendering: "loading",
  storageUnavailable: false,
  toggle(id) {
    set((state) => ({
      selected: state.selected.includes(id)
        ? state.selected.filter((value) => value !== id)
        : [...state.selected, id],
    }));
    if (get().selected.includes(id)) void get().load(id);
  },
  clear: () => set({ selected: [] }),
  enable(ids) {
    set((state) => ({
      selected: GEOGRAPHY_LAYER_IDS.filter(
        (id) => state.selected.includes(id) || ids.includes(id),
      ),
      expanded: true,
    }));
    for (const id of get().selected) void get().load(id);
  },
  async load(id) {
    if (
      get().layers[id]?.status === "loading" ||
      get().layers[id]?.status === "ready"
    )
      return;
    set((state) => ({
      layers: { ...state.layers, [id]: { status: "loading" } },
    }));
    try {
      const data = await loadGeographyLayer(id);
      set((state) => ({
        layers: { ...state.layers, [id]: { status: "ready", data } },
      }));
    } catch {
      set((state) => ({
        layers: { ...state.layers, [id]: { status: "error" } },
      }));
    }
  },
}));

export function connectGeographyPreferences(
  storage: Pick<Storage, "getItem" | "setItem">,
) {
  let refreshing = false;
  const refresh = () => {
    refreshing = true;
    try {
      const raw = storage.getItem(GEOGRAPHY_PREFERENCES_KEY);
      let value: unknown;
      try {
        value = raw ? JSON.parse(raw) : null;
      } catch {
        value = null;
      }
      useGeographyLayerStore.setState({
        selected: parseLayerPreferences(value),
        storageUnavailable: false,
      });
      for (const id of useGeographyLayerStore.getState().selected)
        void useGeographyLayerStore.getState().load(id);
    } catch {
      useGeographyLayerStore.setState({ storageUnavailable: true });
    } finally {
      refreshing = false;
    }
  };
  refresh();
  const unsubscribe = useGeographyLayerStore.subscribe((state, previous) => {
    if (refreshing || state.selected === previous.selected) return;
    try {
      storage.setItem(
        GEOGRAPHY_PREFERENCES_KEY,
        JSON.stringify({ version: 1, selected: state.selected }),
      );
    } catch {
      useGeographyLayerStore.setState({ storageUnavailable: true });
    }
  });
  return { refresh, dispose: unsubscribe };
}
