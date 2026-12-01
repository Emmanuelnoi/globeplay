import { create } from "zustand";
import type {
  GlobeFlightCommand,
  GlobeFlightReport,
  GlobeFlightSnapshot,
  FlightArrival,
} from "@/lib/globe/globe-flight.types";

/** Presentation only. Never persisted or used as learning/scoring authority. */
export const useFlightStore = create<{
  command: GlobeFlightCommand | null;
  snapshot: GlobeFlightSnapshot | null;
  report: GlobeFlightReport | null;
  arrival: FlightArrival | null;
  start: (command: GlobeFlightCommand) => void;
  update: (snapshot: GlobeFlightSnapshot) => void;
  finish: (report: GlobeFlightReport) => void;
  dismissArrival: (id: string) => void;
  cancel: (id: string) => void;
  clear: () => void;
}>((set) => ({
  command: null,
  snapshot: null,
  report: null,
  arrival: null,
  start: (command) =>
    set({ command, snapshot: null, report: null, arrival: null }),
  update: (snapshot) =>
    set((state) => (state.command?.id === snapshot.id ? { snapshot } : {})),
  finish: (report) =>
    set((state) => {
      const command = state.command;
      if (command?.id !== report.id) return state;
      return {
        command: null,
        snapshot: null,
        report,
        arrival:
          report.reason === "arrived" && command.journey
            ? {
                id: command.id,
                ...command.journey,
                stopId: command.to.id,
                at: performance.now(),
              }
            : null,
      };
    }),
  dismissArrival: (id) =>
    set((state) => (state.arrival?.id === id ? { arrival: null } : state)),
  clear: () =>
    set({ command: null, snapshot: null, report: null, arrival: null }),
  cancel: (id) =>
    set((state) =>
      state.command?.id === id
        ? { command: null, snapshot: null, arrival: null }
        : state.arrival?.id === id
          ? { arrival: null }
          : state,
    ),
}));
