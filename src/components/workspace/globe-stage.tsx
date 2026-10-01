"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { useWorkspaceStore } from "@/stores/workspace-store";
import { CountryFactsDialog, CountryPreview } from "./country-facts";
import { useComparisonStore } from "@/stores/comparison-store";

interface GlobeStageProps {
  onAccountOpen: () => void;
}

type GlobeStatus =
  "loading" | "ready" | "degraded" | "recovering" | "unavailable" | "error";

const initialView: GlobeViewSnapshot = {
  latitude: 0,
  longitude: 0,
  distance: 6.05,
};

const loadStageLabels: Record<GlobeLoadProgress["stage"], string> = {
  fetching: "Downloading country boundaries",
  parsing: "Parsing country boundaries",
  building: "Building globe geometry",
  fallback: "Preparing country boundaries",
  ready: "Preparing globe",
};

function formatCoordinate(
  value: number,
  positiveDirection: string,
  negativeDirection: string,
) {
  const direction = value >= 0 ? positiveDirection : negativeDirection;
  return `${Math.abs(value).toFixed(2)}° ${direction}`;
}

function GlobeFallback({ status }: { status: GlobeStatus }) {
  return (
    <div
      className="globe-fallback"
      role="img"
      aria-label={
        status === "loading"
          ? "Globe loading preview"
          : "Static globe preview centered on Africa and Europe"
      }
    >
      <span className="globe-fallback__grid" aria-hidden="true" />
      <span
        className="globe-fallback__land globe-fallback__land--one"
        aria-hidden="true"
      />
      <span
        className="globe-fallback__land globe-fallback__land--two"
        aria-hidden="true"
      />
      <span
        className="globe-fallback__land globe-fallback__land--three"
        aria-hidden="true"
      />
      <span className="globe-fallback__terminator" aria-hidden="true" />
      <span className="globe-fallback__orbit" aria-hidden="true" />
      <span className="globe-fallback__node" aria-hidden="true" />
    </div>
  );
}

export function GlobeStage({ onAccountOpen }: GlobeStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GlobeEngineController | null>(null);
  const geographyStateRef = useRef<GlobeGeographyState>("loading");
  const [status, setStatus] = useState<GlobeStatus>("loading");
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
  const [factsOpen, setFactsOpen] = useState(false);
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const comparedIds = useComparisonStore((state) => state.countryIds);
  const focusVersion = useCountryStore((state) => state.focusVersion);
  const activeMode = useWorkspaceStore((state) => state.activeMode);
  const focusedVersionRef = useRef(0);
  const hoveredCountry = hoveredId ? getCountryById(hoveredId) : undefined;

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
          onReady: () => {
            if (active) {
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
            useCountryStore.getState().selectCountry(id);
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
          setStatus(
            error instanceof WebGLUnavailableError ? "unavailable" : "error",
          );
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || (status !== "ready" && status !== "degraded")) return;
    engine.setCountryInteractionEnabled(activeMode === "explore");
    engine.setSelectedCountry(activeMode === "explore" ? selectedId : null);
    if (
      activeMode === "explore" &&
      selectedId &&
      focusedVersionRef.current !== focusVersion
    ) {
      focusedVersionRef.current = focusVersion;
      engine.focusCountry(selectedId);
    }
  }, [selectedId, focusVersion, activeMode, status]);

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
            : "Static view";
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
          <div className="stage-status" role="status">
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
            onClick={onAccountOpen}
          >
            <Icon icon={CircleUserRound} size={20} />
          </button>
        </div>
      </div>

      <div className="globe-viewport">
        <div
          ref={hostRef}
          className="globe-canvas-host globe-canvas-host--wide"
          data-status={status}
          aria-busy={isBusy}
        >
          {isInteractive ? null : <GlobeFallback status={status} />}
        </div>

        {isBusy ? (
          <p className="globe-load-label" aria-hidden="true">
            {statusLabel}
          </p>
        ) : null}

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
        {activeMode === "explore" ? (
          <CountryPreview onDetails={() => setFactsOpen(true)} />
        ) : null}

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
        <span>{isInteractive ? "3D globe" : "Static globe"}</span>
      </div>
      <CountryFactsDialog
        open={factsOpen && activeMode === "explore"}
        onOpenChange={setFactsOpen}
      />
    </section>
  );
}
