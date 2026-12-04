"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  learningDestination,
  type LearningIntent,
} from "@/lib/workspace/navigation";
import { useRankingsAvailability } from "./use-rankings-availability";
import { useQuizStore } from "@/stores/quiz-store";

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
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { GEOGRAPHY_LAYER_IDS } from "@/lib/geography/contracts";
import { useGeographyLayerStore } from "@/stores/geography-layer-store";
import { usePreferencesStore } from "@/stores/preferences-store";

interface GlobeWorkspaceProps {
  initialMode: WorkspaceMode;
}

export function GlobeWorkspace({ initialMode }: GlobeWorkspaceProps) {
  // The server snapshot belongs to this request. Do not mutate the shared client
  // store during SSR; hydration uses the same validated initial mode.
  const activeMode = useSyncExternalStore(
    useWorkspaceStore.subscribe,
    () => useWorkspaceStore.getState().activeMode,
    () => initialMode,
  );
  const rankingsAvailable = useRankingsAvailability();
  const announcement = useWorkspaceStore((state) => state.announcement);
  const setActiveMode = useWorkspaceStore((state) => state.setActiveMode);
  const setAnnouncement = useWorkspaceStore((state) => state.setAnnouncement);
  const [accountOpen, setAccountOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  useEffect(() => {
    const update = () =>
      setReviewing(
        new URL(window.location.href).searchParams.get("quizView") === "due",
      );
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  const [accountView, setAccountView] = useState<
    "account" | "passport" | "learning"
  >("account");
  const [passportSource, setPassportSource] = useState<"device" | "account">(
    "device",
  );
  const accountReturnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    let protectedUrl = window.location.href;
    const unsubscribe = useExpeditionRouteStore.subscribe((state, previous) => {
      if (state.unsaved && !previous.unsaved)
        protectedUrl = window.location.href;
    });
    const preventUnsafeHistory = (event: PopStateEvent) => {
      if (!useExpeditionRouteStore.getState().unsaved) return;
      event.stopImmediatePropagation();
      window.history.replaceState(null, "", protectedUrl);
      setAnnouncement(
        "Your expedition checkpoint is not saved. Retry saving before leaving this journey.",
      );
    };
    window.addEventListener("popstate", preventUnsafeHistory, true);
    return () => {
      unsubscribe();
      window.removeEventListener("popstate", preventUnsafeHistory, true);
    };
  }, [setAnnouncement]);
  useComparisonUrl();
  useLocalProgress();

  useEffect(() => {
    const mode = new URL(window.location.href).searchParams.get("mode");
    setActiveMode(mode === null ? initialMode : parseWorkspaceMode(mode));
  }, [initialMode, setActiveMode]);

  const handleModeChange = useCallback(
    (mode: WorkspaceMode) => {
      if (mode === activeMode) return;
      if (useExpeditionRouteStore.getState().unsaved) {
        setAnnouncement(
          "Your expedition checkpoint is not saved. Retry saving before changing modes.",
        );
        return;
      }

      const url = new URL(window.location.href);
      if (mode === "explore") url.searchParams.delete("mode");
      else url.searchParams.set("mode", mode);
      window.history.pushState({ mode }, "", url);

      setActiveMode(mode);
      captureProductEvent({ name: "workspace_mode_changed", mode });
    },
    [activeMode, setActiveMode, setAnnouncement],
  );

  const handleAccountOpen = useCallback(
    (source: "workspace_header" | "navigation_rail") => {
      if (useExpeditionRouteStore.getState().unsaved) {
        setAnnouncement(
          "Save your expedition checkpoint before opening Account.",
        );
        return;
      }
      accountReturnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setAccountOpen(true);
      setAccountView("account");
      captureProductEvent({ name: "account_prompt_opened", source });
    },
    [setAnnouncement],
  );

  useEffect(() => {
    const openDaily = () => {
      if (useExpeditionRouteStore.getState().unsaved) {
        setAnnouncement(
          "Save your pending journey before opening Daily World Challenge.",
        );
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "expeditions");
      url.searchParams.set("daily", new Date().toISOString().slice(0, 10));
      url.searchParams.delete("expedition");
      url.searchParams.delete("game");
      window.history.pushState({ mode: "expeditions" }, "", url);
      setActiveMode("expeditions");
      window.dispatchEvent(new PopStateEvent("popstate"));
    };
    window.addEventListener("globeplay:open-daily", openDaily);
    return () => window.removeEventListener("globeplay:open-daily", openDaily);
  }, [setActiveMode, setAnnouncement]);

  const handleHeaderAccountOpen = useCallback(() => {
    handleAccountOpen("workspace_header");
  }, [handleAccountOpen]);
  const handleLearningIntent = useCallback(
    (intent: LearningIntent) => {
      if (useExpeditionRouteStore.getState().unsaved) {
        setAnnouncement(
          "Save your expedition checkpoint before opening another learning activity.",
        );
        return;
      }
      if (intent.kind === "learning") {
        useQuizStore.getState().dispatch({ type: "pause", now: Date.now() });
        accountReturnFocus.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        setAccountView("learning");
        setPassportSource("device");
        setAccountOpen(true);
        return;
      }
      const { url, mode } = learningDestination(
        new URL(window.location.href),
        intent,
      );
      usePreferencesStore.getState().setCollapsed(mode, false);
      // A closed dialog must not restore focus into a removed/hidden trigger.
      accountReturnFocus.current = document.getElementById("workspace-content");
      setAccountOpen(false);
      window.history.pushState({ mode }, "", url);
      setActiveMode(mode);
      window.dispatchEvent(new PopStateEvent("popstate"));
      document
        .getElementById("workspace-content")
        ?.focus({ preventScroll: true });
    },
    [setActiveMode, setAnnouncement],
  );
  useEffect(() => {
    const openQuiz = () => handleModeChange("quiz");
    const openLayers = (event: Event) => {
      if (useExpeditionRouteStore.getState().unsaved) {
        setAnnouncement(
          "Save your expedition checkpoint before exploring layers.",
        );
        return;
      }
      const requested: unknown = (event as CustomEvent).detail?.ids;
      const ids = GEOGRAPHY_LAYER_IDS.filter(
        (id) => Array.isArray(requested) && requested.includes(id),
      );
      if (!ids.length) return;
      useGeographyLayerStore.getState().enable(ids);
      usePreferencesStore.getState().setCollapsed("explore", false);
      handleModeChange("explore");
      requestAnimationFrame(() => {
        const toggle = document.querySelector<HTMLButtonElement>(
          ".geography-layers > button",
        );
        toggle?.scrollIntoView({ block: "nearest" });
        toggle?.focus({ preventScroll: true });
      });
    };
    const openExplore = () => handleModeChange("explore");
    const openExpeditions = () => handleModeChange("expeditions");
    const openPassport = (event: Event) => {
      if (useExpeditionRouteStore.getState().unsaved) return;
      accountReturnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setPassportSource(
        (event as CustomEvent<{ source: string }>).detail?.source === "account"
          ? "account"
          : "device",
      );
      setAccountView("passport");
      setAccountOpen(true);
    };
    window.addEventListener("globeplay:open-quiz", openQuiz);
    window.addEventListener("globeplay:explore-layers", openLayers);
    window.addEventListener("globeplay:open-explore", openExplore);
    window.addEventListener("globeplay:open-expeditions", openExpeditions);
    window.addEventListener("globeplay:open-passport", openPassport);
    return () => {
      window.removeEventListener("globeplay:open-quiz", openQuiz);
      window.removeEventListener("globeplay:explore-layers", openLayers);
      window.removeEventListener("globeplay:open-explore", openExplore);
      window.removeEventListener("globeplay:open-expeditions", openExpeditions);
      window.removeEventListener("globeplay:open-passport", openPassport);
    };
  }, [handleModeChange, setAnnouncement]);

  return (
    <div className="workspace-shell">
      <PrimaryNavigation
        activeMode={activeMode}
        onModeChange={handleModeChange}
        rankingsAvailable={rankingsAvailable}
        onOpenLearning={() => handleLearningIntent({ kind: "learning" })}
      />

      <main id="workspace-content" className="workspace-content" tabIndex={-1}>
        <GlobeStage onAccountOpen={handleHeaderAccountOpen} mode={activeMode} />
        <ModeWorkbench
          mode={activeMode}
          onAction={setAnnouncement}
          onNavigate={handleLearningIntent}
          obscured={accountOpen}
        />
        {activeMode !== "quiz" || !reviewing ? (
          <AccountPrompt onOpenAccount={handleHeaderAccountOpen} />
        ) : null}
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
        view={accountView}
        onViewChange={setAccountView}
        passportSource={passportSource}
        onNavigate={handleLearningIntent}
      />
    </div>
  );
}
