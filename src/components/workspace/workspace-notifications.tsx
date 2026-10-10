"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useNotificationStore } from "@/stores/notification-store";

/** One persistent, non-overlay notice. Earned notices require explicit acknowledgement. */
export function WorkspaceNotifications() {
  const items = useNotificationStore((state) => state.items);
  const pending = useNotificationStore((state) => state.pendingId);
  const error = useNotificationStore((state) => state.error);
  const current = items[0];
  const dismiss = useRef<HTMLSpanElement>(null);
  const returningFocus = useRef(false);
  useEffect(() => {
    const hydrate = () =>
      void useNotificationStore.getState().hydrateAchievements();
    hydrate();
    const events = [
      "focus",
      "globeplay:progress-restored",
      "globeplay:achievements-changed",
    ];
    events.forEach((event) => window.addEventListener(event, hydrate));
    return () =>
      events.forEach((event) => window.removeEventListener(event, hydrate));
  }, []);
  useEffect(() => {
    if (!returningFocus.current) return;
    returningFocus.current = false;
    if (current) dismiss.current?.querySelector("button")?.focus();
    else document.getElementById("workspace-content")?.focus();
  }, [current?.id, current]);
  if (!current) return null;
  return (
    <aside
      className="workspace-notifications"
      aria-label="Workspace notifications"
    >
      <div role="status" aria-live="polite" aria-atomic="true">
        <strong>{current.title}</strong>
        <p>{current.message}</p>
        {items.length > 1 ? (
          <span>{items.length - 1} more queued notices.</span>
        ) : null}
      </div>
      <span ref={dismiss}>
        <Button
          disabled={pending === current.id}
          onClick={() => {
            returningFocus.current = true;
            void useNotificationStore.getState().acknowledge(current.id);
          }}
        >
          {pending === current.id
            ? "Saving acknowledgement…"
            : "Dismiss notification"}
        </Button>
      </span>
      {error ? (
        <p role="alert">{error} Use Dismiss notification to retry.</p>
      ) : null}
    </aside>
  );
}
