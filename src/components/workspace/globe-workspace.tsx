"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { captureProductEvent } from "@/lib/observability";
import {
  type WorkspaceMode,
  parseWorkspaceMode,
  useWorkspaceStore,
} from "@/stores/workspace-store";

import { AccountDialog } from "./account-dialog";
import { GlobeStage } from "./globe-stage";
import { ModeWorkbench } from "./mode-workbench";
import { PrimaryNavigation } from "./primary-navigation";
import { useComparisonUrl } from "./use-comparison-url";
import { useLocalProgress } from "./use-local-progress";
import { AccountPrompt } from "../account/account-prompt";

interface GlobeWorkspaceProps {
  initialMode: WorkspaceMode;
}

export function GlobeWorkspace({ initialMode }: GlobeWorkspaceProps) {
  const activeMode = useWorkspaceStore((state) => state.activeMode);
  const announcement = useWorkspaceStore((state) => state.announcement);
  const setActiveMode = useWorkspaceStore((state) => state.setActiveMode);
  const setAnnouncement = useWorkspaceStore((state) => state.setAnnouncement);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountReturnFocus = useRef<HTMLElement | null>(null);
  useComparisonUrl();
  useLocalProgress();

  useEffect(() => {
    const mode = new URL(window.location.href).searchParams.get("mode");
    setActiveMode(mode === null ? initialMode : parseWorkspaceMode(mode));
  }, [initialMode, setActiveMode]);

  const handleModeChange = useCallback(
    (mode: WorkspaceMode) => {
      if (mode === activeMode) return;

      const url = new URL(window.location.href);
      if (mode === "explore") url.searchParams.delete("mode");
      else url.searchParams.set("mode", mode);
      window.history.pushState({ mode }, "", url);

      setActiveMode(mode);
      captureProductEvent({ name: "workspace_mode_changed", mode });
    },
    [activeMode, setActiveMode],
  );

  const handleAccountOpen = useCallback(
    (source: "workspace_header" | "navigation_rail") => {
      accountReturnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setAccountOpen(true);
      captureProductEvent({ name: "account_prompt_opened", source });
    },
    [],
  );

  const handleHeaderAccountOpen = useCallback(() => {
    handleAccountOpen("workspace_header");
  }, [handleAccountOpen]);

  const handleNavigationAccountOpen = useCallback(() => {
    handleAccountOpen("navigation_rail");
  }, [handleAccountOpen]);

  return (
    <div className="workspace-shell">
      <PrimaryNavigation
        activeMode={activeMode}
        onModeChange={handleModeChange}
        onAccountOpen={handleNavigationAccountOpen}
      />

      <main id="workspace-content" className="workspace-content" tabIndex={-1}>
        <GlobeStage onAccountOpen={handleHeaderAccountOpen} />
        <ModeWorkbench mode={activeMode} onAction={setAnnouncement} />
        <AccountPrompt onOpenAccount={handleHeaderAccountOpen} />
      </main>

      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>

      <AccountDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        returnFocusRef={accountReturnFocus}
      />
    </div>
  );
}
