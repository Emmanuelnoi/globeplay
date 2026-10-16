import { create } from "zustand";
import type { WorkspaceMode } from "./workspace-store";
import type { SettingsRepository } from "@/lib/storage/repositories";

export type ExpeditionTravel = "animated" | "instant";
type Collapsed = Partial<Record<WorkspaceMode, boolean>>;
let persist: (() => void) | undefined;
export const usePreferencesStore = create<{
  expeditionTravel: ExpeditionTravel;
  travelDirty: boolean;
  setExpeditionTravel(value: ExpeditionTravel): void;
  collapsed: Collapsed;
  dirty: Collapsed;
  status: "loading" | "ready" | "error";
  setCollapsed(mode: WorkspaceMode, collapsed: boolean): void;
}>((set) => ({
  expeditionTravel: "animated",
  travelDirty: false,
  setExpeditionTravel(value) {
    set({ expeditionTravel: value, travelDirty: true });
    persist?.();
  },
  collapsed: {},
  dirty: {},
  status: "loading",
  setCollapsed(mode, collapsed) {
    set((state) => ({
      collapsed: { ...state.collapsed, [mode]: collapsed },
      dirty: { ...state.dirty, [mode]: collapsed },
    }));
    persist?.();
  },
}));

export function connectPreferences(repository: SettingsRepository) {
  const save = () => {
    try {
      const current = repository.read();
      const collapsed = {
        ...current.workbenchCollapsed,
        ...usePreferencesStore.getState().dirty,
      };
      const state = usePreferencesStore.getState();
      const expeditionTravel = state.travelDirty
        ? state.expeditionTravel
        : current.expeditionTravel;
      repository.write({
        ...current,
        schemaVersion: 1,
        workbenchCollapsed: collapsed,
        ...(expeditionTravel ? { expeditionTravel } : {}),
      });
      usePreferencesStore.setState({
        collapsed,
        dirty: {},
        expeditionTravel: expeditionTravel ?? "animated",
        travelDirty: false,
        status: "ready",
      });
    } catch {
      usePreferencesStore.setState({ status: "error" });
    }
  };
  const refresh = () => {
    try {
      const value = repository.read();
      const dirty = usePreferencesStore.getState().dirty;
      usePreferencesStore.setState({
        collapsed: { ...value.workbenchCollapsed, ...dirty },
        expeditionTravel: usePreferencesStore.getState().travelDirty
          ? usePreferencesStore.getState().expeditionTravel
          : (value.expeditionTravel ?? "animated"),
        status: "ready",
      });
      if (
        Object.keys(dirty).length ||
        usePreferencesStore.getState().travelDirty
      )
        save();
    } catch {
      usePreferencesStore.setState({ status: "error" });
    }
  };
  persist = save;
  refresh();
  return {
    refresh,
    dispose() {
      if (persist === save) persist = undefined;
    },
  };
}
