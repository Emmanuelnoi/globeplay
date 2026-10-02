import { create } from "zustand";

export type LocalSaveStatus = "loading" | "saving" | "ready" | "error";
export interface LocalProgressStatus {
  status: LocalSaveStatus;
  online: boolean | null;
  queued: number;
  unsaved: number;
}
export const useLocalProgressStore = create<LocalProgressStatus>(() => ({
  status: "loading",
  online: null,
  queued: 0,
  unsaved: 0,
}));
