import { create } from "zustand";

export const useOfflineStore = create<{
  status: "starting" | "ready" | "unavailable";
  ready: boolean;
  update: boolean;
  message: string;
  downloadState: "waiting" | "downloading" | "complete" | "failed";
  completed: number;
  total: number;
}>(() => ({
  status: "starting",
  ready: false,
  update: false,
  message: "",
  downloadState: "waiting",
  completed: 0,
  total: 0,
}));
