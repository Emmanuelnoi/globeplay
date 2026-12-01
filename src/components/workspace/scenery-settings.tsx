"use client";
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSceneryStore } from "@/stores/scenery-store";
export function ScenerySettings({
  unavailable = false,
  suppressed = false,
}: {
  unavailable?: boolean;
  suppressed?: boolean;
}) {
  const state = useSceneryStore();
  const details = useRef<HTMLDetailsElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback((restoreFocus = true) => {
    if (!details.current) return;
    details.current.open = false;
    setOpen(false);
    if (restoreFocus) details.current.querySelector("summary")?.focus();
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const body = panel.current,
        toolbar = details.current?.parentElement;
      if (!body || !toolbar) return;
      const anchor = toolbar.getBoundingClientRect();
      const width = Math.min(280, window.innerWidth - 24);
      const maxHeight = Math.max(80, Math.min(350, window.innerHeight - 96));
      const height = Math.min(body.scrollHeight + 2, maxHeight);
      const left = Math.max(
        12,
        Math.min(
          anchor.left + anchor.width / 2 - width / 2,
          window.innerWidth - width - 12,
        ),
      );
      const top = Math.max(
        12,
        Math.min(anchor.top - height - 8, window.innerHeight - height - 84),
      );
      body.style.left = `${left}px`;
      body.style.top = `${top}px`;
      body.style.bottom = "auto";
      body.style.transform = "none";
      body.style.maxHeight = `${maxHeight}px`;
    };
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [
    open,
    state.availability,
    state.storageUnavailable,
    suppressed,
    unavailable,
  ]);
  useLayoutEffect(() => {
    if (!open) return;
    panel.current
      ?.querySelector<HTMLInputElement>("input:checked")
      ?.focus({ preventScroll: true });
    const outside = (event: Event) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !details.current?.contains(target) &&
        !panel.current?.contains(target)
      )
        close(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open, close]);
  return (
    <details
      ref={details}
      className="scenery-settings"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <summary aria-controls={open ? panelId : undefined}>Scenery</summary>
      {open
        ? createPortal(
            <div ref={panel} id={panelId} className="scenery-settings-panel">
              <button
                type="button"
                className="scenery-settings-close"
                aria-label="Close scenery settings"
                onClick={() => close()}
              >
                Close
              </button>
              <p>
                <strong>Illustrative scenery</strong>
              </p>
              <p>
                Static clouds and silhouettes, not live weather or authoritative
                land-cover data.
              </p>
              <fieldset>
                <legend>Scenery</legend>
                {(["auto", "off"] as const).map((value) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="globe-scenery"
                      value={value}
                      checked={state.preference === value}
                      onChange={() => state.setPreference(value)}
                    />
                    <span>{value === "auto" ? "Auto" : "Off"}</span>
                  </label>
                ))}
              </fieldset>
              <p>
                Auto adapts to your device; some scenery may be omitted to keep
                the globe responsive.
              </p>
              {suppressed ? <p>Scenery is hidden outside Explore.</p> : null}
              {unavailable || state.availability === "unavailable" ? (
                <p role="status">Scenery unavailable.</p>
              ) : null}
              {state.storageUnavailable ? (
                <p role="status">
                  Scenery preference applies for this visit; browser storage is
                  unavailable.
                </p>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </details>
  );
}
