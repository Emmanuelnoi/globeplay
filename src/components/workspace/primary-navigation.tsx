"use client";

import { Binoculars, BookOpen, Gamepad2, Medal, Route } from "lucide-react";
import Link from "next/link";

import { WorkspaceAbout } from "./workspace-about";

import { Icon } from "@/components/ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { modeLabels, type WorkspaceMode } from "@/stores/workspace-store";

const modes = [
  { id: "explore", icon: Binoculars, shortLabel: "Explore" },
  { id: "quiz", icon: Gamepad2, shortLabel: "Quiz" },
  { id: "expeditions", icon: Route, shortLabel: "Journeys" },
  { id: "rankings", icon: Medal, shortLabel: "Rankings" },
] satisfies ReadonlyArray<{
  id: WorkspaceMode;
  icon: typeof Binoculars;
  shortLabel: string;
}>;

interface PrimaryNavigationProps {
  activeMode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  onOpenLearning?: () => void;
  rankingsAvailable?: boolean;
}

export function PrimaryNavigation({
  activeMode,
  onModeChange,
  onOpenLearning,
  rankingsAvailable = false,
}: PrimaryNavigationProps) {
  return (
    <TooltipProvider delayDuration={400}>
      <nav className="primary-navigation" aria-label="Primary navigation">
        <Link className="brand-mark" href="/" aria-label="GlobePlay home">
          <span aria-hidden="true" className="brand-orbit">
            G
          </span>
          <span className="brand-wordmark">GlobePlay</span>
        </Link>

        <div
          className="primary-navigation__modes"
          data-has-rankings={rankingsAvailable || activeMode === "rankings"}
        >
          {modes
            .filter(
              ({ id }) =>
                id !== "rankings" ||
                rankingsAvailable ||
                activeMode === "rankings",
            )
            .map(({ id, icon, shortLabel }) => (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "navigation-item",
                      activeMode === id && "navigation-item--active",
                    )}
                    aria-label={modeLabels[id]}
                    aria-current={activeMode === id ? "page" : undefined}
                    onClick={() => {
                      onModeChange(id);
                      document
                        .getElementById("workspace-content")
                        ?.focus({ preventScroll: true });
                    }}
                  >
                    <Icon icon={icon} size={20} />
                    <span className="navigation-item__label navigation-item__label--full">
                      {modeLabels[id]}
                    </span>
                    <span
                      className="navigation-item__label navigation-item__label--compact"
                      aria-hidden="true"
                    >
                      {shortLabel}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" className="desktop-tooltip">
                  {modeLabels[id]}
                </TooltipContent>
              </Tooltip>
            ))}
          <button
            type="button"
            className="navigation-item"
            aria-label="Your learning"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              onOpenLearning?.();
            }}
          >
            <Icon icon={BookOpen} size={20} />
            <span className="navigation-item__label navigation-item__label--full">
              Your learning
            </span>
            <span
              className="navigation-item__label navigation-item__label--compact"
              aria-hidden="true"
            >
              Learning
            </span>
          </button>
        </div>
        <WorkspaceAbout />
      </nav>
    </TooltipProvider>
  );
}
