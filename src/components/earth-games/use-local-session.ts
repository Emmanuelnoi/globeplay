"use client";

import { useEffect, useRef, useState } from "react";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";

export function useLocalSession<T>(
  key: string,
  parse: (value: unknown) => T | null,
) {
  const read = () => {
    try {
      const raw = localStorage.getItem(key);
      const value = raw === null ? null : parse(JSON.parse(raw));
      return {
        raw,
        value,
        blocked: raw !== null && value === null,
        error:
          raw !== null && value === null
            ? "This saved game is incompatible or damaged. It is preserved until you choose to replace it."
            : "",
      };
    } catch {
      return {
        raw: null,
        value: null,
        blocked: true,
        error:
          "Saved progress could not be read. Retry reading it, or explicitly start without the old game.",
      };
    }
  };
  const [initial] = useState(read);
  const [value, setValue] = useState<T | null>(initial.value);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [error, setError] = useState(initial.error);
  const [dirty, setDirty] = useState(false);
  const baseline = useRef(initial.raw);
  const latest = useRef(value);
  const save = (next: T, replace = false) => {
    if (blocked && !replace) return;
    latest.current = next;
    setValue(next);
    try {
      if (!replace && localStorage.getItem(key) !== baseline.current)
        throw new Error(
          "Another tab changed this game. Reload saved progress before continuing.",
        );
      const raw = JSON.stringify(next);
      localStorage.setItem(key, raw);
      baseline.current = raw;
      setDirty(false);
      setBlocked(false);
      setError("");
    } catch (reason) {
      setDirty(true);
      setError(
        reason instanceof Error && reason.message.startsWith("Another tab")
          ? reason.message
          : "This move is kept in memory but could not be saved. Retry before leaving.",
      );
    }
  };
  const reload = () => {
    const next = read();
    baseline.current = next.raw;
    latest.current = next.value;
    setValue(next.value);
    setBlocked(next.blocked);
    setError(next.error);
    setDirty(false);
  };
  useEffect(() => {
    useExpeditionRouteStore.getState().setProgressState(true, dirty);
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(
    () => () =>
      useExpeditionRouteStore.getState().setProgressState(false, false),
    [],
  );
  return {
    value,
    blocked,
    error,
    dirty,
    save,
    reload,
    retry: () => {
      if (latest.current) save(latest.current, blocked);
    },
  };
}
