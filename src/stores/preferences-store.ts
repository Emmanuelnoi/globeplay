import { create } from "zustand";
import type { WorkspaceMode } from "./workspace-store";
import type { SettingsRepository } from "@/lib/storage/repositories";

type Collapsed = Partial<Record<WorkspaceMode, boolean>>;
let persist: (() => void) | undefined;
export const usePreferencesStore = create<{
  collapsed: Collapsed;
  dirty: Collapsed;
  status: "loading" | "ready" | "error";
  setCollapsed(mode: WorkspaceMode, collapsed: boolean): void;
}>((set) => ({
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
      repository.write({ schemaVersion: 1, workbenchCollapsed: collapsed });
      usePreferencesStore.setState({ collapsed, dirty: {}, status: "ready" });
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
        status: "ready",
      });
      if (Object.keys(dirty).length) save();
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
