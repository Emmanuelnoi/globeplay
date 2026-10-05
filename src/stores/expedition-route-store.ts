import { create } from "zustand";
import type { GlobeRouteCommand } from "@/lib/globe/globe-engine.types";

export const useExpeditionRouteStore = create<{
  route: GlobeRouteCommand | null;
  candidateCountryId: string | null;
  picking: boolean;
  active: boolean;
  unsaved: boolean;
  setProgressState: (active: boolean, unsaved: boolean) => void;
  setRoute: (route: GlobeRouteCommand | null) => void;
  setCandidate: (id: string | null) => void;
  setPicking: (picking: boolean) => void;
}>((set) => ({
  route: null,
  candidateCountryId: null,
  picking: false,
  active: false,
  unsaved: false,
  setProgressState: (active, unsaved) => set({ active, unsaved }),
  setRoute: (route) => set({ route }),
  setCandidate: (candidateCountryId) => set({ candidateCountryId }),
  setPicking: (picking) => set({ picking }),
}));
