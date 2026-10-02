"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  LockKeyhole,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { WorkspaceMode } from "@/stores/workspace-store";

import { modeContent } from "./mode-content";
import { CountryComparison } from "./country-comparison";
import { CountrySearch } from "./country-search";
import { useComparisonStore } from "@/stores/comparison-store";

interface ModeWorkbenchProps {
  mode: WorkspaceMode;
  onAction: (message: string) => void;
}

const collapseStorageKey = "globeplay-workbench-collapse-v1";
const collapseChangeEvent = "globeplay:workbench-collapse-change";

function readCollapsedState(mode: WorkspaceMode) {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(collapseStorageKey) ?? "{}",
    ) as Partial<Record<WorkspaceMode, unknown>>;
    return stored[mode] === true;
  } catch {
    return false;
  }
}

function writeCollapsedState(mode: WorkspaceMode, collapsed: boolean) {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(collapseStorageKey) ?? "{}",
    ) as Partial<Record<WorkspaceMode, unknown>>;
    window.localStorage.setItem(
      collapseStorageKey,
      JSON.stringify({ ...stored, [mode]: collapsed }),
    );
    window.dispatchEvent(new Event(collapseChangeEvent));
  } catch {
    // Storage can be unavailable in private or hardened browser contexts.
  }
}

function subscribeToCollapsedState(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === collapseStorageKey) onStoreChange();
  };
  window.addEventListener(collapseChangeEvent, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(collapseChangeEvent, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function ModeWorkbench({ mode, onAction }: ModeWorkbenchProps) {
  const content = modeContent[mode];
  const getCollapsedSnapshot = useCallback(
    () => readCollapsedState(mode),
    [mode],
  );
  const collapsed = useSyncExternalStore(
    subscribeToCollapsedState,
    getCollapsedSnapshot,
    () => false,
  );
  const detailsId = `workbench-details-${mode}`;
  const descriptionId = `workbench-description-${mode}`;
  const metricId = `workbench-metric-${mode}`;
  const comparedCount = useComparisonStore((state) => state.countryIds.length);
  useEffect(() => {
    if (mode !== "explore") return;
    const focusSearch = () => {
      writeCollapsedState("explore", false);
      requestAnimationFrame(() =>
        document.getElementById("country-search-input")?.focus(),
      );
    };
    window.addEventListener("globeplay:focus-country-search", focusSearch);
    return () =>
      window.removeEventListener("globeplay:focus-country-search", focusSearch);
  }, [mode]);

  if (mode === "explore")
    return (
      <section
        className={cn(
          "mode-workbench explore-workbench",
          collapsed && "mode-workbench--collapsed",
        )}
        aria-labelledby="workbench-title"
        data-mode={mode}
        data-collapsed={collapsed}
      >
        <div className="explore-workbench-header">
          <div className="workbench-title-row">
            <Icon icon={content.icon} size={22} />
            <h2 id="workbench-title">{content.title}</h2>
          </div>
          <button
            type="button"
            className="explore-comparison-count"
            aria-label={`View countries in comparison (${comparedCount}/5)`}
            onClick={() => {
              if (collapsed) writeCollapsedState(mode, false);
              requestAnimationFrame(() => {
                const comparison =
                  document.getElementById("country-comparison");
                if (comparison) {
                  comparison.scrollIntoView({ block: "nearest" });
                  comparison.focus({ preventScroll: true });
                } else document.getElementById("country-search-input")?.focus();
              });
            }}
          >
            {comparedCount}/5 in comparison
          </button>
          <button
            type="button"
            className="workbench-toggle"
            aria-expanded={!collapsed}
            aria-controls={detailsId}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${content.title} workbench`}
            onClick={() => writeCollapsedState(mode, !collapsed)}
          >
            <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
          </button>
        </div>
        <div
          id={detailsId}
          className="explore-workbench-body"
          hidden={collapsed}
        >
          <CountrySearch />
          <CountryComparison />
        </div>
      </section>
    );

  return (
    <section
      className={cn("mode-workbench", collapsed && "mode-workbench--collapsed")}
      aria-labelledby="workbench-title"
      data-mode={mode}
      data-collapsed={collapsed}
    >
      <div className="workbench-copy">
        <p className="eyebrow" hidden={collapsed}>
          {content.eyebrow}
        </p>
        <div className="workbench-title-row">
          <Icon icon={content.icon} size={22} />
          <h2 id="workbench-title">{content.title}</h2>
        </div>
        <p id={descriptionId} hidden={collapsed}>
          {content.description}
        </p>
      </div>

      <div
        className={cn("workbench-metric")}
        id={metricId}
        aria-label={`${content.metric} ${content.metricLabel}`}
        hidden={collapsed}
      >
        <>
          <strong>{content.metric}</strong>
          <span>{content.metricLabel}</span>
        </>
      </div>

      <div id={detailsId} className="workbench-action" hidden={collapsed}>
        <p>
          <Icon icon={LockKeyhole} size={15} />
          {content.status}
        </p>
        <Button
          variant="primary"
          aria-label={content.action}
          onClick={() => onAction(content.status)}
        >
          <span>{content.action}</span>
          <Icon icon={ArrowUpRight} size={15} />
        </Button>
      </div>

      <button
        type="button"
        className="workbench-toggle"
        aria-expanded={!collapsed}
        aria-controls={`${descriptionId} ${metricId} ${detailsId}`}
        aria-label={`${collapsed ? "Expand" : "Collapse"} ${content.title} workbench`}
        onClick={() => writeCollapsedState(mode, !collapsed)}
      >
        <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
      </button>
    </section>
  );
}
