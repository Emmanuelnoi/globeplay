"use client";

import {
  Binoculars,
  CircleUserRound,
  Gamepad2,
  Medal,
  Route,
} from "lucide-react";
import Link from "next/link";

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
  { id: "expeditions", icon: Route, shortLabel: "Expeditions" },
  { id: "rankings", icon: Medal, shortLabel: "Rankings" },
] satisfies ReadonlyArray<{
  id: WorkspaceMode;
  icon: typeof Binoculars;
  shortLabel: string;
}>;

interface PrimaryNavigationProps {
  activeMode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  onAccountOpen: () => void;
}

export function PrimaryNavigation({
  activeMode,
  onModeChange,
  onAccountOpen,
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

        <div className="primary-navigation__modes">
          {modes.map(({ id, icon, shortLabel }) => (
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
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="navigation-item navigation-item--account"
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                onAccountOpen();
              }}
            >
              <Icon icon={CircleUserRound} size={20} />
              <span className="navigation-item__label">Account</span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" className="desktop-tooltip">
            Account
          </TooltipContent>
        </Tooltip>
      </nav>
    </TooltipProvider>
  );
}
