import { create } from "zustand";
import type { GlobeLandmarkCommand } from "@/lib/globe/globe-landmark.types";

/** A lease prevents an old session's cleanup from clearing a newer scene. */
export const useLandmarkStore = create<{
  lease: symbol | null;
  command: GlobeLandmarkCommand | null;
  claim: (lease: symbol) => void;
  publish: (lease: symbol, command: GlobeLandmarkCommand | null) => void;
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
