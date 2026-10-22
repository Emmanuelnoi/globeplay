import { create } from "zustand";
import type { DiscoverySceneCommand } from "@/lib/globe/globe-landmark.types";

export const useDiscoverySceneStore = create<{
  lease: symbol | null;
  command: DiscoverySceneCommand | null;
  claim: (lease: symbol) => void;
  publish: (lease: symbol, command: DiscoverySceneCommand | null) => void;
  release: (lease: symbol) => void;
}>((set) => ({
  lease: null,
  command: null,
  claim: (lease) => set({ lease, command: null }),
  publish: (lease, command) =>
    set((state) => (state.lease === lease ? { command } : state)),
  release: (lease) =>
    set((state) =>
      state.lease === lease ? { lease: null, command: null } : state,
    ),
}));
