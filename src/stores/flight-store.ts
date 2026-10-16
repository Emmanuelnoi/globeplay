import { create } from "zustand";
import type {
  GlobeFlightCommand,
  GlobeFlightReport,
  GlobeFlightSnapshot,
} from "@/lib/globe/globe-flight.types";

/** Presentation only. Never persisted or used as learning/scoring authority. */
export const useFlightStore = create<{
  command: GlobeFlightCommand | null;
  snapshot: GlobeFlightSnapshot | null;
  report: GlobeFlightReport | null;
  start: (command: GlobeFlightCommand) => void;
  update: (snapshot: GlobeFlightSnapshot) => void;
  finish: (report: GlobeFlightReport) => void;
  clear: () => void;
}>((set) => ({
  command: null,
  snapshot: null,
  report: null,
  start: (command) => set({ command, snapshot: null, report: null }),
  update: (snapshot) =>
    set((state) => (state.command?.id === snapshot.id ? { snapshot } : {})),
  finish: (report) =>
    set((state) =>
      state.command?.id === report.id
        ? { command: null, snapshot: null, report }
        : {},
    ),
  clear: () => set({ command: null, snapshot: null }),
}));
