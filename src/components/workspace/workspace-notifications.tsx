"use client";
import { useEffect, useRef } from "react";
import { Trophy, X } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { DockIconAction } from "./dock-icon-action";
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
  const achievement = current.kind === "achievement";
  const message = achievement
    ? current.message.replace(/ · saved on this device$/, "")
    : current.message;
  return (
    <aside
      className="workspace-notifications"
      aria-label="Workspace notifications"
      aria-busy={pending === current.id}
    >
      <div
        className="workspace-notification-copy"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {achievement ? <Icon icon={Trophy} size={18} /> : null}
        <span className="sr-only">{current.title}: </span>
        <span
          className="workspace-notification-message"
          title={current.message}
        >
          {message}
        </span>
        {items.length > 1 ? (
          <span className="workspace-notification-count">
            <span aria-hidden="true">+{items.length - 1}</span>
            <span className="sr-only">
              {items.length - 1} more queued notices.
            </span>
          </span>
        ) : null}
        {pending === current.id ? (
          <span className="sr-only">Saving acknowledgement…</span>
        ) : null}
      </div>
      <span className="workspace-notification-dismiss" ref={dismiss}>
        <DockIconAction
          icon={X}
          label="Dismiss notification"
          disabled={pending === current.id}
          onClick={() => {
            returningFocus.current = true;
            void useNotificationStore.getState().acknowledge(current.id);
          }}
        />
      </span>
      {error ? (
        <p role="alert">{error} Use Dismiss notification to retry.</p>
      ) : null}
    </aside>
  );
}
