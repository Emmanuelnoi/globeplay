"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useCustomJourneySceneStore } from "@/stores/custom-journey-scene-store";
import { ScenerySettings } from "./scenery-settings";
import {
  connectSceneryPreferences,
  SCENERY_KEY,
  useSceneryStore,
} from "@/stores/scenery-store";
import {
  CircleUserRound,
  Crosshair,
  Pause,
  Play,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { Icon } from "@/components/ui/icon";
import type {
  GlobeEngineController,
  GlobeGeographyState,
  GlobeViewSnapshot,
} from "@/lib/globe/globe-engine.types";
import type {
  GlobeLoadProgress,
  GlobePerformanceSample,
} from "@/lib/globe/globe-geography.types";
import { getCountryById } from "@/lib/countries/country-catalog";
import { useCountryStore } from "@/stores/country-store";
import { CountryPreview } from "./country-facts";
import { WorkspaceNotifications } from "./workspace-notifications";
import {
  useWorkspaceStore,
  type WorkspaceMode,
} from "@/stores/workspace-store";
import { useComparisonStore } from "@/stores/comparison-store";
import { selectQuizCountry, useQuizStore } from "@/stores/quiz-store";
import { answerCountry } from "@/lib/quiz/answer-country";
import { useFlightStore } from "@/stores/flight-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useLandmarkStore } from "@/stores/landmark-store";
import { useDiscoverySceneStore } from "@/stores/discovery-scene-store";
import {
  connectGeographyPreferences,
  GEOGRAPHY_PREFERENCES_KEY,
  useGeographyLayerStore,
} from "@/stores/geography-layer-store";
import {
  GlobeStatusPanel,
  loadStageLabels,
  type GlobeStatus,
} from "./globe-status-panel";

interface GlobeStageProps {
  onAccountOpen: () => void;
  mode?: WorkspaceMode;
}

const initialView: GlobeViewSnapshot = {
  latitude: 0,
  longitude: 0,
  distance: 6.05,
};

function formatCoordinate(
  value: number,
  positiveDirection: string,
  negativeDirection: string,
) {
  const direction = value >= 0 ? positiveDirection : negativeDirection;
  return `${Math.abs(value).toFixed(2)}° ${direction}`;
}

export function GlobeStage({ onAccountOpen, mode }: GlobeStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GlobeEngineController | null>(null);
  const geographyStateRef = useRef<GlobeGeographyState>("loading");
  const [status, setStatus] = useState<GlobeStatus>("loading");
  const [retryGeneration, setRetryGeneration] = useState(0);
  const retryPendingRef = useRef(false);
  const [geographyState, setGeographyState] =
    useState<GlobeGeographyState>("loading");
  const [view, setView] = useState(initialView);
  const [autoRotate, setAutoRotate] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(true);
  const [loadProgress, setLoadProgress] = useState<GlobeLoadProgress | null>(
    null,
  );
  const [performanceSample, setPerformanceSample] =
    useState<GlobePerformanceSample | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const comparedIds = useComparisonStore((state) => state.countryIds);
  const focusVersion = useCountryStore((state) => state.focusVersion);
  const storedMode = useWorkspaceStore((state) => state.activeMode);
  const activeMode = mode ?? storedMode;
  const flight = useFlightStore((state) => state.command);
  const instantTravel = usePreferencesStore(
    (state) => state.expeditionTravel === "instant",
  );
  const expeditionRoute = useExpeditionRouteStore((state) => state.route);
  const customRoute = useCustomJourneySceneStore((state) => state.route);
  const scenery = useSceneryStore((state) => state.preference);
  const landmarks = useLandmarkStore((state) => state.command);
  const discoveries = useDiscoverySceneStore((state) => state.command);
  const selectedLayers = useGeographyLayerStore((state) => state.selected);
  const teachingLayers = useGeographyLayerStore((state) => state.layers);
  const expeditionCandidate = useExpeditionRouteStore(
    (state) => state.candidateCountryId,
  );
  const expeditionPicking = useExpeditionRouteStore((state) => state.picking);
  const expeditionActive = useExpeditionRouteStore((state) => state.active);
  const hasLocalQuiz = useQuizStore((state) => state.session !== null);
  const competitiveQuiz =
    activeMode === "quiz" && !hasLocalQuiz && expeditionActive;
  const quizPicking = useQuizStore(
    (state) =>
      state.session?.configuration.mode === "find-country" &&
      state.session.status === "question",
  );
  const quizMarker = useQuizStore((state) => {
    const session = state.session;
    if (!session) return state.reviewCountryId;
    return session.status === "feedback"
      ? session.questions[session.index].metadata.countryId
      : session.status === "question" || session.status === "paused"
        ? answerCountry(session.questions[session.index], session.selected)
        : state.reviewCountryId;
  });
  const reviewCountryId = useQuizStore((state) => state.reviewCountryId);
  const reviewFocusVersion = useQuizStore((state) => state.reviewFocusVersion);
  const reviewFocusedRef = useRef(-1);
  const quizFocusedRef = useRef<string | null>(null);
  const focusedVersionRef = useRef(0);
  const hoveredCountry = hoveredId ? getCountryById(hoveredId) : undefined;

  useEffect(() => {
    let connection: ReturnType<typeof connectSceneryPreferences> | undefined;
    try {
      connection = connectSceneryPreferences(window.localStorage);
    } catch {
      useSceneryStore.setState({ storageUnavailable: true });
    }
    const refresh = (event: StorageEvent) => {
      if (event.key === SCENERY_KEY || event.key === null)
        connection?.refresh();
    };
    window.addEventListener("storage", refresh);
    return () => {
      connection?.dispose();
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useLayoutEffect(() => {
    engineRef.current?.setScenery?.({
      preference: scenery,
      visible: activeMode === "explore",
    });
  }, [scenery, activeMode, status]);

  useEffect(() => {
    let connection: ReturnType<typeof connectGeographyPreferences> | undefined;
    try {
      connection = connectGeographyPreferences(window.localStorage);
    } catch {
      useGeographyLayerStore.setState({ storageUnavailable: true });
    }
    const refresh = (event: StorageEvent) => {
      if (event.key === GEOGRAPHY_PREFERENCES_KEY || event.key === null)
        connection?.refresh();
    };
    window.addEventListener("storage", refresh);
    return () => {
      connection?.dispose();
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    useGeographyLayerStore.setState({
      rendering:
        status === "ready" || status === "degraded"
          ? "ready"
          : status === "error" || status === "unavailable"
            ? "unavailable"
            : "loading",
    });
    // Clear during recovery too. Preferences survive all assessment modes.
    engineRef.current?.setGeographyLayers?.(
      activeMode === "explore"
        ? selectedLayers.flatMap((id) =>
            teachingLayers[id]?.status === "ready" && teachingLayers[id]?.data
              ? [teachingLayers[id]!.data!]
              : [],
          )
        : [],
    );
  }, [activeMode, status, selectedLayers, teachingLayers]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let active = true;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    void import("@/lib/globe/globe-engine")
      .then(async ({ GlobeEngine, WebGLUnavailableError }) => {
        if (!active) return;
        const engine = new GlobeEngine(host, {
          reducedMotion,
          onSceneryStatus: (availability, tier) => {
            if (active) useSceneryStore.setState({ availability, tier });
          },
          onFlightUpdate: (snapshot) => {
            if (active) useFlightStore.getState().update(snapshot);
          },
          onFlightEnd: (report) => {
            if (active) useFlightStore.getState().finish(report);
          },
          onReady: () => {
            if (active) {
              retryPendingRef.current = false;
              if (document.activeElement?.id === "globe-loading-status")
                host.focus({ preventScroll: true });
              setMotionAllowed(!reducedMotion);
              setStatus(
                geographyStateRef.current === "unavailable"
                  ? "degraded"
                  : "ready",
              );
            }
          },
          onGeographyState: (nextState) => {
            if (!active) return;
            geographyStateRef.current = nextState;
            setGeographyState(nextState);
            if (nextState === "ready") {
              setStatus((current) =>
                current === "degraded" ? "ready" : current,
              );
            } else if (nextState === "unavailable") {
              setStatus((current) =>
                current === "ready" ? "degraded" : current,
              );
            }
          },
          onLifecycleChange: (lifecycleState) => {
            if (!active) return;
            setStatus(
              lifecycleState === "ready"
                ? geographyStateRef.current === "unavailable"
                  ? "degraded"
                  : "ready"
                : "recovering",
            );
          },
          onLoadProgress: (progress) => {
            if (active) setLoadProgress(progress);
          },
          onPerformanceSample:
            process.env.NODE_ENV === "development"
              ? (sample) => {
                  if (active) setPerformanceSample(sample);
                }
              : undefined,
          onViewChange: (nextView) => {
            if (active) setView(nextView);
          },
          onCountrySelect: (id) => {
            if (!active) return;
            if (useWorkspaceStore.getState().activeMode === "explore")
              useCountryStore.getState().selectCountry(id);
            else if (
              useWorkspaceStore.getState().activeMode === "quiz" &&
              id &&
              useQuizStore.getState().session
            )
              selectQuizCountry(id);
            else if (
              (useWorkspaceStore.getState().activeMode === "expeditions" ||
                (useWorkspaceStore.getState().activeMode === "quiz" &&
                  !useQuizStore.getState().session &&
                  useExpeditionRouteStore.getState().active)) &&
              id &&
              useExpeditionRouteStore.getState().picking
            ) {
              useExpeditionRouteStore.getState().setCandidate(id);
              window.dispatchEvent(
                new CustomEvent("globeplay:expedition-country-selected", {
                  detail: { countryId: id },
                }),
              );
            }
          },
          onDiscoverySelect: (scope, id) => {
            if (
              active &&
              useWorkspaceStore.getState().activeMode === "explore" &&
              useDiscoverySceneStore.getState().command?.scope === scope
            )
              window.dispatchEvent(
                new CustomEvent("globeplay:discovery-selected", {
                  detail: { scope, id },
                }),
              );
          },
          onCountryHover: (id) => {
            if (active) setHoveredId(id);
          },
          onAutoRotateChange: (enabled) => {
            if (active) setAutoRotate(enabled);
          },
        });
        engineRef.current = engine;

        try {
          await engine.initialize();
        } catch (error) {
          if (!active) return;
          engine.dispose();
          engineRef.current = null;
          retryPendingRef.current = false;
          setStatus(
            error instanceof WebGLUnavailableError ? "unavailable" : "error",
          );
        }
      })
      .catch(() => {
        if (active) {
          retryPendingRef.current = false;
          engineRef.current?.dispose();
          engineRef.current = null;
          setStatus("error");
        }
      });

    return () => {
      active = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [retryGeneration]);

  const retryGlobe = () => {
    if (
      retryPendingRef.current ||
      (status !== "unavailable" && status !== "error")
    )
      return;
    retryPendingRef.current = true;
    geographyStateRef.current = "loading";
    focusedVersionRef.current = -1;
    quizFocusedRef.current = null;
    setGeographyState("loading");
    setLoadProgress(null);
    setHoveredId(null);
    setPerformanceSample(null);
    setAutoRotate(false);
    setStatus("loading");
    setRetryGeneration((generation) => generation + 1);
    requestAnimationFrame(() =>
      document
        .getElementById("globe-loading-status")
        ?.focus({ preventScroll: true }),
    );
  };

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || (status !== "ready" && status !== "degraded")) return;
    engine.setCountryInteractionEnabled(
      activeMode === "explore" ||
        (activeMode === "quiz" && quizPicking) ||
        ((activeMode === "expeditions" || competitiveQuiz) &&
          expeditionPicking),
    );
    engine.setSelectedCountry(
      activeMode === "explore"
        ? selectedId
        : competitiveQuiz
          ? expeditionCandidate
          : activeMode === "quiz"
            ? quizMarker
            : activeMode === "expeditions"
              ? expeditionCandidate
              : null,
    );
    const quizFocus = competitiveQuiz
      ? expeditionCandidate
      : activeMode === "quiz"
        ? quizMarker
        : null;
    const reviewing =
      activeMode === "quiz" &&
      !quizPicking &&
      quizFocus === reviewCountryId &&
      Boolean(reviewCountryId);
    if (
      quizFocus &&
      reviewing &&
      reviewFocusedRef.current !== reviewFocusVersion
    ) {
      focusedVersionRef.current = -1;
      engine.focusCountry(quizFocus, { zoom: "maximum" });
      reviewFocusedRef.current = reviewFocusVersion;
    } else if (quizFocus && quizFocusedRef.current !== quizFocus) {
      focusedVersionRef.current = -1;
      engine.focusCountry(quizFocus);
    }
    quizFocusedRef.current = quizFocus;
    if (
      activeMode === "explore" &&
      selectedId &&
      focusedVersionRef.current !== focusVersion
    ) {
      focusedVersionRef.current = focusVersion;
      engine.focusCountry(selectedId);
    }
  }, [
    selectedId,
    focusVersion,
    activeMode,
    status,
    quizPicking,
    quizMarker,
    reviewCountryId,
    reviewFocusVersion,
    expeditionCandidate,
    expeditionPicking,
    competitiveQuiz,
  ]);

  useLayoutEffect(() => {
    engineRef.current?.setRoute?.(
      activeMode === "expeditions"
        ? expeditionRoute
        : activeMode === "explore"
          ? customRoute
          : null,
    );
  }, [activeMode, status, expeditionRoute, customRoute]);
  useEffect(() => {
    const focus = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      const route = useCustomJourneySceneStore.getState().route;
      if (
        useWorkspaceStore.getState().activeMode !== "explore" ||
        !route ||
        route.scope !== `custom-journey:${detail?.owner}` ||
        !route.stops.some((stop) => stop.id === detail?.id)
      )
        return;
      engineRef.current?.focusCountry(detail.id);
    };
    window.addEventListener("globeplay:custom-journey-focus", focus);
    return () =>
      window.removeEventListener("globeplay:custom-journey-focus", focus);
  }, []);
  useEffect(() => {
    // Clear even during context recovery, before any scene can be redrawn.
    const engine = engineRef.current;
    const run = activeMode === "expeditions" ? landmarks : null;
    if (engine?.setLandmarkScene)
      engine.setLandmarkScene({
        run,
        discovery: activeMode === "explore" ? discoveries : null,
      });
    else engine?.setLandmarks?.(run);
  }, [activeMode, status, landmarks, discoveries]);
  useEffect(() => {
    const engine = engineRef.current;
    if (instantTravel || activeMode !== "expeditions") {
      engine?.endFlight?.(instantTravel ? "instant" : "cancelled");
      useFlightStore.getState().clear();
      return;
    }
    if (status !== "ready" && status !== "degraded") {
      engine?.endFlight?.(
        status === "recovering" ? "context-lost" : "unavailable",
      );
      useFlightStore.getState().clear();
      return;
    }
    if (!flight) {
      engine?.endFlight?.("cancelled");
      return;
    }
    if ((status === "ready" || status === "degraded") && engine?.startFlight) {
      // The presentation acknowledges this flight without publishing its future stop.
      if (expeditionRoute?.flightId === flight.id) engine.startFlight(flight);
    }
  }, [flight, activeMode, status, expeditionRoute, instantTravel]);
  useEffect(() => {
    const skip = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      const state = useFlightStore.getState();
      if (!id || (state.command?.id !== id && state.arrival?.id !== id)) return;
      if (state.command?.id === id) engineRef.current?.endFlight?.("skipped");
      // Also releases a pending presentation if no renderer can accept it.
      useFlightStore.getState().cancel(id);
    };
    window.addEventListener("globeplay:skip-flight", skip);
    return () => window.removeEventListener("globeplay:skip-flight", skip);
  }, []);
  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const change = () => {
      if (!motion?.matches) return;
      engineRef.current?.endFlight?.("reduced-motion");
      useFlightStore.getState().clear();
    };
    motion?.addEventListener("change", change);
    return () => motion?.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const skip = () => engineRef.current?.skipRouteAnimation?.();
    window.addEventListener("globeplay:skip-route-animation", skip);
    return () =>
      window.removeEventListener("globeplay:skip-route-animation", skip);
  }, []);

  useEffect(() => {
    if (status === "ready" || status === "degraded")
      engineRef.current?.setComparedCountries(
        activeMode === "explore" ? comparedIds : [],
      );
  }, [comparedIds, activeMode, status]);

  const toggleRotation = useCallback(() => {
    if (!motionAllowed) return;
    engineRef.current?.setAutoRotate(!autoRotate);
  }, [autoRotate, motionAllowed]);

  const isInteractive = status === "ready" || status === "degraded";
  const isBusy = status === "loading" || status === "recovering";
  const statusLabel =
    status === "ready"
      ? "Globe ready"
      : status === "degraded"
        ? geographyState === "loading"
          ? "Retrying country boundaries"
          : "Globe ready · boundaries unavailable"
        : status === "loading"
          ? loadProgress
            ? loadStageLabels[loadProgress.stage]
            : "Loading globe"
          : status === "recovering"
            ? "Restoring globe"
            : status === "unavailable"
              ? "3D globe unavailable"
              : "Could not load globe";
  const latitudeLabel = formatCoordinate(view.latitude, "N", "S");
  const longitudeLabel = formatCoordinate(view.longitude, "E", "W");

  return (
    <section
      className="globe-stage"
      aria-labelledby="globe-stage-title"
      data-status={status}
    >
      <div className="stage-heading">
        <div className="stage-heading__identity">
          <p className="eyebrow">
            View orbit / {latitudeLabel} · {longitudeLabel}
          </p>
          <h1 id="globe-stage-title">World workspace</h1>
        </div>
        <div className="stage-heading__actions">
          <WorkspaceNotifications />
          <div
            className="stage-status"
            role={isInteractive ? "status" : undefined}
            aria-live={isInteractive ? "polite" : "off"}
          >
            <span
              aria-hidden="true"
              className={`status-dot status-dot--${status}`}
            />
            <span className="stage-status__label">{statusLabel}</span>
          </div>
          <button
            type="button"
            className="stage-account-action"
            aria-label="Account"
            title="Account"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              onAccountOpen();
            }}
          >
            <Icon icon={CircleUserRound} size={20} />
          </button>
        </div>
      </div>

      <div className="globe-viewport">
        <div
          id="globe-exploration"
          ref={hostRef}
          role="group"
          aria-label="Globe exploration"
          tabIndex={-1}
          className="globe-canvas-host globe-canvas-host--wide"
          data-status={status}
          aria-busy={isBusy}
        />
        <GlobeStatusPanel
          status={status}
          progress={loadProgress}
          onRetry={retryGlobe}
        />

        {status === "degraded" ? (
          <div className="globe-degraded" role="status">
            <span>
              {geographyState === "loading"
                ? "Retrying country boundaries…"
                : "Country boundaries unavailable."}
            </span>
            <button
              type="button"
              disabled={geographyState === "loading"}
              onClick={() => void engineRef.current?.retryGeography()}
            >
              Retry
            </button>
          </div>
        ) : null}

        {process.env.NODE_ENV === "development" && performanceSample ? (
          <output
            className="globe-performance"
            aria-label="Development globe performance"
          >
            <span>{performanceSample.mode}</span>
            <span>{performanceSample.framesPerSecond} FPS</span>
            {performanceSample.lastActiveFramesPerSecond > 0 ? (
              <span>
                LAST {performanceSample.lastActiveFramesPerSecond} FPS
              </span>
            ) : null}
            <span>{performanceSample.frameTimeMs.toFixed(1)} MS</span>
            <span>{performanceSample.drawCalls} CALLS</span>
            <span>{performanceSample.qualityTier}</span>
          </output>
        ) : null}

        <p id="globe-instructions" className="sr-only">
          Drag to rotate and use the globe controls to zoom or reset the view.
          Click or tap a country in Explore and Compare to inspect it. Use
          Search countries for the keyboard and non-WebGL alternative.
        </p>
        {activeMode === "explore" && hoveredCountry ? (
          <div className="globe-country-tooltip" role="tooltip">
            {hoveredCountry.name}
          </div>
        ) : null}
        {activeMode === "explore" ? <CountryPreview /> : null}

        <div className="stage-readout stage-readout--left" aria-hidden="true">
          <span>VIEW LAT</span>
          <strong>{latitudeLabel}</strong>
          <span>VIEW LON</span>
          <strong>{longitudeLabel}</strong>
        </div>

        <div className="stage-readout stage-readout--right" aria-hidden="true">
          <span>ALT</span>
          <strong>
            {Math.round(view.distance * 2_300).toLocaleString()} KM
          </strong>
          <span>STATE</span>
          <strong>
            {status === "ready"
              ? "READY"
              : status === "degraded"
                ? "DEGRADED"
                : status === "recovering"
                  ? "RECOVERING"
                  : "STANDBY"}
          </strong>
        </div>
      </div>

      <div className="globe-controls" role="group" aria-label="Globe controls">
        <ScenerySettings
          unavailable={status === "unavailable" || status === "error"}
          suppressed={activeMode !== "explore"}
        />
        <button
          type="button"
          disabled={!isInteractive || !motionAllowed}
          aria-label={
            !motionAllowed
              ? "Automatic rotation disabled by motion preference"
              : autoRotate
                ? "Pause globe rotation"
                : "Start globe rotation"
          }
          aria-pressed={autoRotate}
          onClick={toggleRotation}
        >
          <Icon icon={autoRotate ? Pause : Play} />
        </button>
        <button
          type="button"
          disabled={!isInteractive}
          aria-label="Zoom in"
          onClick={() => engineRef.current?.zoomBy(0.86)}
        >
          <Icon icon={ZoomIn} />
        </button>
        <button
          type="button"
          disabled={!isInteractive}
          aria-label="Zoom out"
          onClick={() => engineRef.current?.zoomBy(1.16)}
        >
          <Icon icon={ZoomOut} />
        </button>
        <button
          type="button"
          disabled={!isInteractive}
          aria-label="Reset globe view"
          onClick={() => engineRef.current?.resetView()}
        >
          <Icon icon={Crosshair} />
        </button>
        {isInteractive &&
        activeMode === "explore" &&
        (selectedId || comparedIds.length) ? (
          <div
            className="globe-selection-legend"
            role="list"
            aria-label="Globe selection legend"
          >
            {selectedId ? (
              <span className="globe-selection-legend__item" role="listitem">
                <i
                  className="globe-selection-legend__locator"
                  aria-hidden="true"
                />
                <span className="globe-selection-legend__label">Exploring</span>
              </span>
            ) : null}
            {comparedIds.length ? (
              <span className="globe-selection-legend__item" role="listitem">
                <i className="globe-selection-legend__dot" aria-hidden="true" />
                <span className="globe-selection-legend__label">
                  In comparison
                </span>
              </span>
            ) : null}
          </div>
        ) : isInteractive ? (
          <span>3D globe</span>
        ) : null}
      </div>
    </section>
  );
}
