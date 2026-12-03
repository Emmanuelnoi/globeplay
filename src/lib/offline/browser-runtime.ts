import { useOfflineStore } from "@/stores/offline-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { hasUnsavedQuiz, hasActiveQuiz } from "@/stores/quiz-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";

let registration: ServiceWorkerRegistration | undefined;
let runtimeGeneration = 0;
const REPLY_TIMEOUT = 30_000;
/** Downloads reply only when finished, so time out on a stall, not total duration. */
const DOWNLOAD_STALL_TIMEOUT = 120_000;
const DOWNLOAD_REQUESTS = new Set(["DOWNLOAD_MAPS", "PREPARE_OFFLINE"]);
export function workerRequest(
  worker: ServiceWorker,
  type: string,
): Promise<{ ok: boolean; ready?: boolean; reason?: string }> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const downloading = DOWNLOAD_REQUESTS.has(type);
    let timer: ReturnType<typeof setTimeout>;
    const finish = () => {
      clearTimeout(timer);
      channel.port1.close();
      if (downloading)
        navigator.serviceWorker.removeEventListener("message", progressed);
    };
    const startTimer = () => {
      timer = setTimeout(
        () => {
          finish();
          reject(new Error("Worker timeout"));
        },
        downloading ? DOWNLOAD_STALL_TIMEOUT : REPLY_TIMEOUT,
      );
    };
    const progressed = (event: MessageEvent) => {
      if (event.source !== worker || event.data?.type !== "OFFLINE_DOWNLOAD")
        return;
      clearTimeout(timer);
      startTimer();
    };
    startTimer();
    if (downloading)
      navigator.serviceWorker.addEventListener("message", progressed);
    channel.port1.onmessage = (event) => {
      finish();
      resolve(event.data);
    };
    try {
      worker.postMessage({ type }, [channel.port2]);
    } catch (error) {
      finish();
      reject(error);
    }
  });
}
async function refresh() {
  const generation = runtimeGeneration;
  const worker = registration?.active;
  if (!worker) return;
  try {
    const result = await workerRequest(worker, "STATUS");
    if (generation !== runtimeGeneration) return;
    useOfflineStore.setState({
      status: result.ok ? "ready" : "unavailable",
      ready: result.ok && Boolean(result.ready),
      update: Boolean(registration?.waiting),
    });
  } catch {
    if (generation !== runtimeGeneration) return;
    useOfflineStore.setState({ status: "unavailable", ready: false });
  }
}
export async function manageOfflineMaps(type: "CLEAR_MAPS" | "DOWNLOAD_MAPS") {
  const worker = registration?.active;
  if (!worker) return;
  useOfflineStore.setState({
    message:
      type === "CLEAR_MAPS"
        ? "Clearing replaceable map files…"
        : "Downloading offline map files…",
  });
  try {
    const result = await workerRequest(worker, type);
    useOfflineStore.setState({
      message: result.ok
        ? type === "CLEAR_MAPS"
          ? "Map files cleared. Your progress was kept."
          : "Offline map download complete."
        : "Could not change map files. Your progress was kept.",
    });
    await refresh();
  } catch {
    useOfflineStore.setState({
      message: "Map download unavailable. Your progress was kept.",
    });
  }
}
export async function retryOfflineDownload() {
  if (!navigator.onLine) {
    useOfflineStore.setState({
      message: "Reconnect before retrying the offline download.",
    });
    return;
  }
  useOfflineStore.setState({
    downloadState: "waiting",
    message: "Retrying offline download…",
  });
  try {
    if (!registration?.active) {
      window.dispatchEvent(new Event("globeplay:retry-offline-registration"));
      return;
    }
    const value = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    registration = value;
    await value.update();
    if (value.installing || value.waiting) return;
    if (value.active) {
      const result = await workerRequest(value.active, "PREPARE_OFFLINE");
      if (!result.ok) throw new Error("Download failed");
      await refresh();
    }
  } catch {
    useOfflineStore.setState({
      downloadState: "failed",
      message:
        "Offline download failed. Check your connection or free storage, then retry.",
    });
  }
}
export function canApplyUpdate() {
  const state = useLocalProgressStore.getState();
  return (
    !hasUnsavedQuiz() &&
    !hasActiveQuiz() &&
    !useExpeditionRouteStore.getState().active &&
    !useExpeditionRouteStore.getState().unsaved &&
    state.status === "ready" &&
    state.unsaved === 0 &&
    Object.keys(usePreferencesStore.getState().dirty).length === 0
  );
}
export async function applyOfflineUpdate() {
  if (!canApplyUpdate()) {
    useOfflineStore.setState({
      message: "Save your local changes before updating.",
    });
    return;
  }
  const worker = registration?.waiting;
  if (!worker) return;
  let approved = false;
  const reload = () => {
    if (!approved) return;
    navigator.serviceWorker.removeEventListener("controllerchange", reload);
    if (canApplyUpdate()) window.location.reload();
    else
      useOfflineStore.setState({
        message:
          "Update installed. Save your local changes before reloading this tab.",
      });
  };
  navigator.serviceWorker.addEventListener("controllerchange", reload);
  try {
    const result = await workerRequest(worker, "ACTIVATE");
    if (!result.ok) {
      navigator.serviceWorker.removeEventListener("controllerchange", reload);
      useOfflineStore.setState({
        message:
          result.reason === "other-tabs"
            ? "Close other GlobePlay tabs, then update."
            : "Update unavailable. Try again later.",
      });
      return;
    }
    // Attach before requesting activation so a fast claim cannot be missed.
    approved = true;
    if (navigator.serviceWorker.controller === worker) reload();
  } catch {
    navigator.serviceWorker.removeEventListener("controllerchange", reload);
    useOfflineStore.setState({
      message: "Update unavailable. Try again later.",
    });
  }
}
export function startOfflineRuntime() {
  const generation = ++runtimeGeneration;
  let disposed = false;
  const cleanups: Array<() => void> = [];
  if (
    process.env.NODE_ENV !== "production" ||
    !("serviceWorker" in navigator)
  ) {
    useOfflineStore.setState({
      status: "unavailable",
      message:
        process.env.NODE_ENV !== "production"
          ? "Offline downloads require the production build."
          : "Offline downloads are unavailable in this browser. Local progress can still save on this device.",
    });
    return () => {};
  }
  const watch = (worker: ServiceWorker | null) => {
    if (!worker) return;
    const changed = () => {
      if (disposed) return;
      useOfflineStore.setState({ update: Boolean(registration?.waiting) });
      if (worker.state === "activated") void refresh();
      if (worker.state === "redundant" && !registration?.active)
        useOfflineStore.setState({
          status: "unavailable",
          ready: false,
          downloadState: "failed",
        });
    };
    worker.addEventListener("statechange", changed);
    cleanups.push(() => worker.removeEventListener("statechange", changed));
  };
  const progress = (event: MessageEvent) => {
    const data = event.data;
    const source = event.source as ServiceWorker | null;
    if (
      !source?.scriptURL ||
      new URL(source.scriptURL).origin !== window.location.origin ||
      new URL(source.scriptURL).pathname !== "/sw.js" ||
      data?.type !== "OFFLINE_DOWNLOAD" ||
      !["downloading", "complete", "failed"].includes(data.state) ||
      !Number.isInteger(data.total) ||
      data.total < 1 ||
      data.total > 2000 ||
      !Number.isInteger(data.completed) ||
      data.completed < 0 ||
      data.completed > data.total ||
      disposed
    )
      return;
    useOfflineStore.setState({
      downloadState: data.state,
      completed: data.completed,
      total: data.total,
      message:
        data.state === "failed"
          ? "Offline download failed. Check your connection or free storage, then retry."
          : "",
    });
    if (data.state === "complete") void refresh();
  };
  navigator.serviceWorker.addEventListener("message", progress);
  navigator.serviceWorker.addEventListener("controllerchange", refresh);
  cleanups.push(() =>
    navigator.serviceWorker.removeEventListener("message", progress),
  );
  cleanups.push(() =>
    navigator.serviceWorker.removeEventListener("controllerchange", refresh),
  );
  const register = () => {
    if (disposed) return;
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((value) => {
        if (disposed) return;
        registration = value;
        const found = () => watch(value.installing);
        value.addEventListener("updatefound", found);
        cleanups.push(() => value.removeEventListener("updatefound", found));
        watch(value.installing);
        const visible = () => {
          if (document.visibilityState === "visible") {
            void value.update().catch(() => {});
            void refresh();
          }
        };
        document.addEventListener("visibilitychange", visible);
        window.addEventListener("online", refresh);
        cleanups.push(() => {
          document.removeEventListener("visibilitychange", visible);
          window.removeEventListener("online", refresh);
        });
        useOfflineStore.setState({ update: Boolean(value.waiting) });
        void refresh();
      })
      .catch(() => {
        if (!disposed)
          useOfflineStore.setState({
            status: "unavailable",
            downloadState: "failed",
            message:
              "Offline download failed. Check your connection or free storage, then retry.",
          });
      });
  };
  window.addEventListener("globeplay:retry-offline-registration", register);
  cleanups.push(() =>
    window.removeEventListener(
      "globeplay:retry-offline-registration",
      register,
    ),
  );
  const afterLoad = () => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(register, { timeout: 2000 });
      cleanups.push(() => window.cancelIdleCallback(id));
    } else {
      const id = setTimeout(register, 0);
      cleanups.push(() => clearTimeout(id));
    }
  };
  if (document.readyState === "complete") afterLoad();
  else {
    window.addEventListener("load", afterLoad, { once: true });
    cleanups.push(() => window.removeEventListener("load", afterLoad));
  }
  return () => {
    disposed = true;
    if (runtimeGeneration === generation) runtimeGeneration++;
    cleanups.forEach((cleanup) => cleanup());
  };
}
