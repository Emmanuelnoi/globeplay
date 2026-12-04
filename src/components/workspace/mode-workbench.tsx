"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/cn";
import type { WorkspaceMode } from "@/stores/workspace-store";

import { WorkbenchHeader } from "./workbench-header";
import { modeContent } from "./mode-content";
import { CountryComparison } from "./country-comparison";
import { DiscoveryRibbon } from "./discovery-ribbon";
import { useComparisonStore } from "@/stores/comparison-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { GeographyLayers } from "../geography/geography-layer-controls";
import { LearningStart } from "./learning-start";
import type { LearningIntent } from "@/lib/workspace/navigation";
// `loading` gives each panel its own Suspense boundary. Without one, switching
// to Explore leaves the previous mode mounted until both chunks arrive.
const JourneyBuilder = dynamic(
  () =>
    import("../custom-journey/journey-builder").then(
      (module) => module.JourneyBuilder,
    ),
  { loading: () => null },
);
const DiscoveryCollection = dynamic(
  () =>
    import("../discoveries/discovery-collection").then(
      (module) => module.DiscoveryCollection,
    ),
  { loading: () => null },
);

const QuizWorkbench = dynamic(
  () => import("../quiz/quiz-workbench").then((module) => module.QuizWorkbench),
  {
    loading: () => (
      <section className="mode-workbench" aria-label="Quiz Arcade">
        <h2>Quiz Arcade</h2>
        <p role="status">Loading quiz controls…</p>
      </section>
    ),
  },
);

const ExpeditionWorkbench = dynamic(
  () =>
    import("../expeditions/expedition-workbench").then(
      (module) => module.ExpeditionWorkbench,
    ),
  {
    loading: () => (
      <section className="mode-workbench" aria-label="World Expeditions">
        <h2>World Expeditions</h2>
        <p role="status">Loading expedition controls…</p>
      </section>
    ),
  },
);
const RankingsWorkbench = dynamic(
  () =>
    import("../rankings/rankings-workbench").then(
      (module) => module.RankingsWorkbench,
    ),
  {
    loading: () => (
      <section
        className="mode-workbench expedition-workbench"
        aria-label="Rankings"
      >
        <h2>Rankings</h2>
        <p role="status">Loading rankings controls…</p>
      </section>
    ),
  },
);

interface ModeWorkbenchProps {
  mode: WorkspaceMode;
  onAction: (message: string) => void;
  onNavigate?: (intent: LearningIntent) => void;
  obscured?: boolean;
}

function writeCollapsedState(mode: WorkspaceMode, collapsed: boolean) {
  usePreferencesStore.getState().setCollapsed(mode, collapsed);
}

export function ModeWorkbench({
  mode,
  onNavigate,
  obscured = false,
}: ModeWorkbenchProps) {
  const content = modeContent[mode];
  const collapsed = usePreferencesStore(
    (state) => state.collapsed[mode] === true,
  );
  const detailsId = `workbench-details-${mode}`;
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

  if (mode === "quiz") return <QuizWorkbench visible={!obscured} />;
  if (mode === "expeditions") return <ExpeditionWorkbench />;
  if (mode === "rankings") return <RankingsWorkbench />;

  if (mode === "explore")
    return (
      <section
        className={cn(
          "mode-workbench explore-workbench learning-dock compact-workbench",
          collapsed && "mode-workbench--collapsed",
        )}
        aria-labelledby="workbench-title"
        data-mode={mode}
        data-collapsed={collapsed}
      >
        <WorkbenchHeader
          className="explore-workbench-header"
          icon={content.icon}
          title={content.title}
          collapsed={collapsed}
          onToggle={() => writeCollapsedState(mode, !collapsed)}
          detailsId={detailsId}
          actions={
            <button
              type="button"
              className="explore-comparison-count"
              aria-label={`${comparedCount}/5 in comparison. View countries`}
              onClick={() => {
                if (collapsed) writeCollapsedState(mode, false);
                requestAnimationFrame(() => {
                  const comparison =
                    document.getElementById("country-comparison");
                  if (comparison) {
                    comparison.scrollIntoView({ block: "nearest" });
                    comparison.focus({ preventScroll: true });
                  } else
                    document.getElementById("country-search-input")?.focus();
                });
              }}
            >
              {comparedCount}/5 in comparison
            </button>
          }
        />
        <div
          id={detailsId}
          className="explore-workbench-body learning-dock-body"
          hidden={collapsed}
        >
          <DiscoveryRibbon />
          {onNavigate ? <LearningStart onNavigate={onNavigate} /> : null}
          <div className="explore-tools">
            <GeographyLayers />
            <JourneyBuilder />
            <DiscoveryCollection visible={!collapsed} />
          </div>
          <CountryComparison />
        </div>
      </section>
    );

  return null;
}
