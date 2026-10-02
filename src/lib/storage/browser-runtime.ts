import { useDiscoveryStore } from "@/stores/discovery-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import {
  connectPreferences,
  usePreferencesStore,
} from "@/stores/preferences-store";
import { initializeLocalProgress } from "./local-progress";
import { createProgressController } from "./progress-controller";
import {
  createSettingsRepository,
  SETTINGS_KEY,
  LEGACY_COLLAPSE_KEY,
} from "./repositories";

/** One workspace owner; cleanup also handles initialization resolving after unmount. */
export function startBrowserProgress() {
  let channel: BroadcastChannel | undefined;
  try {
    if (typeof BroadcastChannel !== "undefined")
      channel = new BroadcastChannel("globeplay-local-progress-v1");
  } catch {
    /* Cross-tab hints are optional. */
  }
  const controller = createProgressController({
    initialize: initializeLocalProgress,
    records: () => useDiscoveryStore.getState().records,
    subscribe: (listener) =>
      useDiscoveryStore.subscribe((state, previous) => {
        if (state.records !== previous.records) listener();
      }),
    hydrate: (records) => useDiscoveryStore.getState().hydrate(records),
    publish: (state) => useLocalProgressStore.setState(state),
    onCommit: () => {
      try {
        channel?.postMessage("progress-changed");
      } catch {
        /* A local commit already succeeded. */
      }
    },
  });
  let preferences: ReturnType<typeof connectPreferences> | undefined;
  function initializeSettings() {
    preferences?.dispose();
    try {
      preferences = connectPreferences(
        createSettingsRepository(window.localStorage),
      );
    } catch {
      usePreferencesStore.setState({ status: "error" });
    }
  }
  const network = () => {
    useLocalProgressStore.setState({ online: navigator.onLine });
    if (navigator.onLine) void controller.refresh();
    // No cloud transport is configured: reconnecting never drains anonymous writes.
  };
  const refresh = () => {
    void controller.refresh();
    preferences?.refresh();
  };
  const visible = () => {
    if (document.visibilityState === "visible") refresh();
  };
  const storage = (event: StorageEvent) => {
    if (event.key === SETTINGS_KEY || event.key === LEGACY_COLLAPSE_KEY)
      preferences?.refresh();
  };
  const retry = () => {
    initializeSettings();
    void controller.retry();
  };
  channel?.addEventListener("message", refresh);
  window.addEventListener("online", network);
  window.addEventListener("offline", network);
  window.addEventListener("focus", refresh);
  window.addEventListener("storage", storage);
  window.addEventListener("globeplay:retry-local-progress", retry);
  document.addEventListener("visibilitychange", visible);
  initializeSettings();
  network();
  void controller.start();
  return () => {
    controller.dispose();
    preferences?.dispose();
    channel?.close();
    window.removeEventListener("online", network);
    window.removeEventListener("offline", network);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("storage", storage);
    window.removeEventListener("globeplay:retry-local-progress", retry);
    document.removeEventListener("visibilitychange", visible);
  };
}
