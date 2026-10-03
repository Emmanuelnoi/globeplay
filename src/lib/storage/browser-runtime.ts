import { useDiscoveryStore } from "@/stores/discovery-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import {
  connectPreferences,
  usePreferencesStore,
} from "@/stores/preferences-store";
import { initializeLocalProgress } from "./local-progress";
import { createProgressController } from "./progress-controller";
import { inspectStorage, checkpointDiscoveryCount } from "./recovery";
import { useStorageHealthStore } from "@/stores/storage-health-store";
import { captureProductEvent } from "@/lib/observability";
import {
  createSettingsRepository,
  SETTINGS_KEY,
  LEGACY_COLLAPSE_KEY,
} from "./repositories";

/** One workspace owner; cleanup also handles initialization resolving after unmount. */
export function startBrowserProgress() {
  let disposed = false;
  let storageErrorReported = false;
  const health = () => {
    void inspectStorage(navigator.storage).then((state) => {
      if (!disposed) {
        if (state.pressure && !useStorageHealthStore.getState().pressure)
          captureProductEvent({
            name: "local_storage_health",
            state: "pressure",
          });
        useStorageHealthStore.setState(state);
      }
    });
  };
  const checkpoint = () => {
    try {
      const missingProgress = checkpointDiscoveryCount(
        window.localStorage,
        Object.keys(useDiscoveryStore.getState().records).length,
      );
      if (
        !disposed &&
        missingProgress &&
        !useStorageHealthStore.getState().missingProgress
      ) {
        useStorageHealthStore.setState({ missingProgress });
        captureProductEvent({
          name: "local_storage_health",
          state: "missing-progress",
        });
      }
    } catch {
      /* Storage access can be denied. */
    }
  };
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
    publish: (state) => {
      useLocalProgressStore.setState(state);
      if (state.status === "error" && !storageErrorReported) {
        storageErrorReported = true;
        captureProductEvent({
          name: "local_storage_health",
          state: "unavailable",
        });
      }
      if (state.status === "ready") storageErrorReported = false;
      if (state.status === "ready") checkpoint();
    },
    onCommit: () => {
      health();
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
  const restored = () => {
    useStorageHealthStore.setState({ missingProgress: false });
    void controller.retry().then(() => {
      try {
        channel?.postMessage("progress-changed");
      } catch {
        /* Commit already succeeded. */
      }
      health();
    });
  };
  const visible = () => {
    if (document.visibilityState === "visible") {
      refresh();
      health();
    }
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
  window.addEventListener("globeplay:progress-restored", restored);
  window.addEventListener("globeplay:quiz-saved", refresh);
  document.addEventListener("visibilitychange", visible);
  initializeSettings();
  health();
  network();
  void controller.start();
  return () => {
    disposed = true;
    controller.dispose();
    preferences?.dispose();
    channel?.close();
    window.removeEventListener("online", network);
    window.removeEventListener("offline", network);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("storage", storage);
    window.removeEventListener("globeplay:retry-local-progress", retry);
    window.removeEventListener("globeplay:progress-restored", restored);
    window.removeEventListener("globeplay:quiz-saved", refresh);
    document.removeEventListener("visibilitychange", visible);
  };
}
