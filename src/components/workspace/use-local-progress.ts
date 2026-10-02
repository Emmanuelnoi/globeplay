"use client";
import { useEffect } from "react";
import { useLocalProgressStore } from "@/stores/local-progress-store";

export function useLocalProgress() {
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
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
      cleanup?.();
    };
  }, []);
}
