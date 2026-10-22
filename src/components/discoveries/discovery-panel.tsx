"use client";

import { useEffect, useRef } from "react";
import type { WondersDiscovery } from "@/lib/expeditions/discoveries";
import { PassportStamp } from "@/components/expeditions/passport-stamp";
import { Button } from "@/components/ui/button";

export function DiscoveryPanel({
  items,
  selectedId,
  loading,
  message,
  failed,
  onSelect,
  onRetry,
  onPassport,
  onExpeditions,
}: {
  items: WondersDiscovery[];
  selectedId: string | null;
  loading: boolean;
  message?: string;
  failed: boolean;
  onSelect: (id: string | null) => void;
  onRetry: () => void;
  onPassport: () => void;
  onExpeditions: () => void;
}) {
  const selected = items.find((item) => item.id === selectedId);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    const focusDetail = () => {
      const target = heading.current;
      if (!target) return;
      const dock = target.closest<HTMLElement>(".learning-dock-body");
      if (dock)
        dock.scrollTop +=
          target.getBoundingClientRect().top -
          dock.getBoundingClientRect().top -
          12;
      target.focus({ preventScroll: true });
    };
    focusDetail();
    // Touch's synthesized click can move focus after pointer-up selection.
    const frame = requestAnimationFrame(focusDetail);
    return () => cancelAnimationFrame(frame);
  }, [selectedId]);
  return (
    <div className="wonders-discovery-content" aria-busy={loading}>
      {loading ? (
        <p role="status">Loading discoveries…</p>
      ) : (
        <>
          {!failed ? (
            <p className="wonders-discovery-note">
              {items.length} of 7 places · Saved on this device
            </p>
          ) : null}
          {message ? <p role={failed ? "alert" : "status"}>{message}</p> : null}
          {failed ? <Button onClick={onRetry}>Retry discoveries</Button> : null}
          {!items.length && !failed ? (
            <>
              <p>Complete a Wonders stop to reveal a place here.</p>
              <Button onClick={onExpeditions}>Open expeditions</Button>
            </>
          ) : null}
          <ul
            className="wonders-discovery-list"
            ref={list}
            aria-label="Discovered Wonders"
          >
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  data-discovery-id={item.id}
                  aria-pressed={selectedId === item.id}
                  aria-controls={selected ? "discovery-detail" : undefined}
                  onClick={() => onSelect(item.id)}
                >
                  {item.title}
                  {selectedId === item.id ? (
                    <span className="wonders-discovery-selected">
                      {" "}
                      · Selected
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          {selected ? (
            <section
              className="wonders-discovery-detail"
              id="discovery-detail"
              aria-labelledby="discovery-detail-title"
            >
              <div className="wonders-discovery-detail-heading">
                <h3 ref={heading} id="discovery-detail-title" tabIndex={-1}>
                  Place details
                </h3>
                <Button
                  variant="ghost"
                  onClick={() => {
                    const id = selected.id;
                    onSelect(null);
                    list.current
                      ?.querySelector<HTMLButtonElement>(
                        `[data-discovery-id="${id}"]`,
                      )
                      ?.focus();
                  }}
                >
                  Back to discoveries
                </Button>
              </div>
              <p>
                <strong>{selected.title}</strong>
              </p>
              <p>{selected.explanation}</p>
              <p className="wonders-discovery-note">
                {selected.latitude.toFixed(2)}° latitude ·{" "}
                {selected.longitude.toFixed(2)}° longitude · Illustrative
                miniature
              </p>
              <ul
                className="wonders-discovery-sources"
                aria-label="Place sources"
              >
                {selected.sources.map((source) => (
                  <li key={source.id}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      {source.title}
                      {source.publisher ? ` · ${source.publisher}` : ""}
                    </a>
                  </li>
                ))}
              </ul>
              {selected.stamp ? (
                <p className="wonders-discovery-stamp">
                  <PassportStamp mark={selected.stamp.mark} size={24} />
                  {selected.stamp.title} · Earned on this device
                </p>
              ) : (
                <p>Complete the expedition to earn its stamp.</p>
              )}
              <Button
                variant="primary"
                onClick={(event) => {
                  // Pointer activation does not focus buttons in every browser.
                  event.currentTarget.focus();
                  onPassport();
                }}
              >
                View passport
              </Button>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
