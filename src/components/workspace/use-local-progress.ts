"use client";
import { useEffect } from "react";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { startLeaveProtection } from "@/lib/storage/leave-protection";

export function useLocalProgress() {
  useEffect(() => {
    const stopLeaveProtection = startLeaveProtection();
    let disposed = false;
    let cleanup: (() => void) | undefined;
    let offlineCleanup: (() => void) | undefined;
    let cloudCleanup: (() => void) | undefined;
    void import("@/lib/sync/browser-account-progress")
      .then(({ startBrowserCloudProgress }) => {
        if (!disposed) cloudCleanup = startBrowserCloudProgress();
      })
      .catch(() => {
        /* Local progress does not depend on cloud runtime. */
      });
    void import("@/lib/offline/browser-runtime")
      .then(({ startOfflineRuntime }) => {
        if (!disposed) offlineCleanup = startOfflineRuntime();
      })
      .catch(() => {});
    // Do not block hydration, search handlers, or the independent globe loader.
    void import("@/lib/storage/browser-runtime")
      .then(({ startBrowserProgress }) => {
        if (!disposed) cleanup = startBrowserProgress();
      })
      .catch(() => {
        if (!disposed) useLocalProgressStore.setState({ status: "error" });
      });
    return () => {
      disposed = true;
      stopLeaveProtection();
      cleanup?.();
      offlineCleanup?.();
      cloudCleanup?.();
    };
  }, []);
}
