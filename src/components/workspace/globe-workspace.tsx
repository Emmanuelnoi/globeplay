"use client";

import { useCallback, useEffect, useState } from "react";

import { captureProductEvent } from "@/lib/observability";
import {
  parseWorkspaceMode,
  type WorkspaceMode,
  useWorkspaceStore,
} from "@/stores/workspace-store";

import { AccountDialog } from "./account-dialog";
import { GlobePlaceholder } from "./globe-placeholder";
import { ModeWorkbench } from "./mode-workbench";
import { PrimaryNavigation } from "./primary-navigation";

interface GlobeWorkspaceProps {
  initialMode: WorkspaceMode;
}

export function GlobeWorkspace({ initialMode }: GlobeWorkspaceProps) {
  const activeMode = useWorkspaceStore((state) => state.activeMode);
  const announcement = useWorkspaceStore((state) => state.announcement);
  const setActiveMode = useWorkspaceStore((state) => state.setActiveMode);
  const setAnnouncement = useWorkspaceStore((state) => state.setAnnouncement);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    setActiveMode(initialMode);
  }, [initialMode, setActiveMode]);

  useEffect(() => {
    const handlePopState = () => {
      const mode = parseWorkspaceMode(
        new URL(window.location.href).searchParams.get("mode"),
      );
      setActiveMode(mode);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [setActiveMode]);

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
        <GlobePlaceholder onAccountOpen={handleHeaderAccountOpen} />
        <ModeWorkbench mode={activeMode} onAction={setAnnouncement} />
      </main>

      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>

      <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
    </div>
  );
}
