import { create } from "zustand";
import type { GlobeRouteCommand } from "@/lib/globe/globe-engine.types";

export const useCustomJourneySceneStore = create<{
  route: GlobeRouteCommand | null;
  lease: symbol | null;
  publish(lease: symbol, route: GlobeRouteCommand | null): void;
  clear(lease: symbol): void;
}>((set) => ({
  route: null,
  lease: null,
  publish: (lease, route) => set({ lease, route }),
  clear: (lease) =>
    set((state) =>
      state.lease === lease ? { route: null, lease: null } : state,
    ),
}));
