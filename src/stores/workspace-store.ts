import { create } from "zustand";
import { z } from "zod";

export const workspaceModeSchema = z.enum([
  "explore",
  "quiz",
  "expeditions",
  "rankings",
]);

export type WorkspaceMode = z.infer<typeof workspaceModeSchema>;

export function parseWorkspaceMode(value: unknown): WorkspaceMode {
  const result = workspaceModeSchema.safeParse(value);
  return result.success ? result.data : "explore";
}

interface WorkspaceState {
  activeMode: WorkspaceMode;
  announcement: string;
  setActiveMode: (mode: WorkspaceMode) => void;
  setAnnouncement: (message: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeMode: "explore",
  announcement: "Explore and Compare workspace ready.",
  setActiveMode: (activeMode) =>
    set({
      activeMode,
      announcement: `${modeLabels[activeMode]} workspace selected.`,
    }),
  setAnnouncement: (announcement) => set({ announcement }),
}));

export const modeLabels: Record<WorkspaceMode, string> = {
  explore: "Explore & Compare",
  quiz: "Quiz Arcade",
  expeditions: "World Expeditions",
  rankings: "Rankings",
};
