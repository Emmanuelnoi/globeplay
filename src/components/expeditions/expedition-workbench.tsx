"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Maximize2, Route, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { Icon } from "@/components/ui/icon";
import { useAccount } from "@/components/account/use-account";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import {
  EXPEDITION_CATALOG,
  expeditionRepository,
} from "@/lib/expeditions/catalog";
import type { Expedition } from "@/lib/expeditions/contracts";
import {
  continueJourney,
  revealJourneyHint,
  startJourney,
  submitJourneyAnswer,
  type Journey,
} from "@/lib/expeditions/journey";
import {
  listExpeditionProgress,
  loadExpeditionProgress,
  saveExpeditionProgress,
  type ExpeditionProgress,
  type ExpeditionProgressSummary,
} from "@/lib/expeditions/progress-repository";
import {
  ExpeditionLibrary,
  ExpeditionPreview,
  type LibraryEntry,
} from "./expedition-library";
import { ExpeditionFlight } from "./expedition-flight";
import { useFlightStore } from "@/stores/flight-store";
import { createFlightPilot } from "@/lib/expeditions/flight-pilot";
import type { GlobeFlightCommand } from "@/lib/globe/globe-flight.types";
import { ExpeditionRunner } from "./expedition-runner";
import { ExpeditionResults } from "./expedition-results";
import { ExpeditionLandmarks } from "./expedition-landmarks";
import { ExpeditionRoute } from "./expedition-route";
import { prototypesEnabled } from "@/lib/prototypes";
import { expeditionRouteScope } from "@/lib/expeditions/route-presentation";

const DailyWorkbench = dynamic(
  () =>
    import("../daily/daily-workbench").then((module) => module.DailyWorkbench),
  {
    loading: () => (
      <section className="mode-workbench learning-dock compact-workbench expedition-workbench">
        <h2>Daily World Challenge</h2>
        <p role="status">Loading daily controls…</p>
      </section>
    ),
  },
);

const EarthGamesWorkbench = dynamic(
  () =>
    import("../earth-games/earth-games-workbench").then(
      (module) => module.EarthGamesWorkbench,
    ),
  {
    ssr: false,
    loading: () => (
      <section className="mode-workbench learning-dock">
        <p role="status">Loading globe games…</p>
      </section>
    ),
  },
);

const DisasterResponseWorkbench = dynamic(
  () =>
    import("../world-missions/disaster-response-workbench").then(
      (module) => module.DisasterResponseWorkbench,
    ),
  {
    ssr: false,
    loading: () => (
      <section className="mode-workbench learning-dock">
        <p role="status">Loading Disaster Response…</p>
      </section>
    ),
  },
);

type ExpeditionGame = "mystery" | "borders" | "disaster";

export function ExpeditionWorkbench() {
  const account = useAccount();
  const [deviceOnly, setDeviceOnly] = useState(false);
  const unsaved = useExpeditionRouteStore((state) => state.unsaved);
  const [pinnedOwner, setPinnedOwner] = useState<string | null>(null);
  const resolvedOwner =
    account.status === "ready"
      ? account.user
        ? `account:${account.user.id}`
        : "device"
      : account.status === "disabled" ||
          (account.status === "error" && deviceOnly)
        ? "device"
        : null;
  // Reset the keyed session only after the prior identity's pending save resolves.
  if (!unsaved && resolvedOwner && resolvedOwner !== pinnedOwner)
    setPinnedOwner(resolvedOwner);
  if (account.status === "loading" && !unsaved)
    return (
      <section className="mode-workbench learning-dock compact-workbench expedition-workbench">
        <h2>World Expeditions</h2>
        <p role="status">Checking progress identity…</p>
      </section>
    );
  if (account.status === "error" && !deviceOnly && !unsaved)
    return (
      <section className="mode-workbench learning-dock compact-workbench expedition-workbench">
        <h2>World Expeditions</h2>
        <p>
          Account verification is unavailable. Your saved account progress is
          untouched.
        </p>
        <Button onClick={() => setDeviceOnly(true)}>Use device journeys</Button>
        <Button onClick={account.refresh}>Retry account verification</Button>
      </section>
    );
  if (!pinnedOwner)
    return (
      <section className="mode-workbench learning-dock compact-workbench expedition-workbench">
        <h2>World Expeditions</h2>
        <p role="status">Preparing progress identity…</p>
      </section>
    );
  return (
    <ExpeditionRoutes
      key={pinnedOwner}
      owner={pinnedOwner}
      identityChanged={unsaved && resolvedOwner !== pinnedOwner}
    />
  );
}

function ExpeditionRoutes({
  owner,
  identityChanged,
}: {
  owner: string;
  identityChanged: boolean;
}) {
  const [requestedGame, setGame] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URL(window.location.href).searchParams.get("game"),
  );
  const [date, setDate] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URL(window.location.href).searchParams.get("daily"),
  );
  useEffect(() => {
    const navigate = () => {
      if (!useExpeditionRouteStore.getState().unsaved) {
        setDate(new URL(window.location.href).searchParams.get("daily"));
        setGame(new URL(window.location.href).searchParams.get("game"));
      }
    };
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, []);
  const openGame = (next: ExpeditionGame | null) => {
    if (useExpeditionRouteStore.getState().unsaved) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("expedition");
    url.searchParams.delete("daily");
    if (next) url.searchParams.set("game", next);
    else url.searchParams.delete("game");
    window.history.pushState(null, "", url);
    setDate(null);
    setGame(next);
  };
  const open = (next: string | null) => {
    if (useExpeditionRouteStore.getState().unsaved) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("expedition");
    if (next === null) url.searchParams.delete("daily");
    else url.searchParams.set("daily", next);
    window.history.pushState(null, "", url);
    setDate(next);
  };
  // A shared or bookmarked game link must not open a hidden prototype.
  const game = prototypesEnabled() ? requestedGame : null;
  return game === "disaster" ? (
    <DisasterResponseWorkbench owner={owner} onBack={() => openGame(null)} />
  ) : game === "mystery" || game === "borders" ? (
    <EarthGamesWorkbench
      key={`${owner}:${game}`}
      owner={owner}
      game={game}
      onBack={() => openGame(null)}
    />
  ) : date !== null ? (
    <DailyWorkbench
      key={`${owner}:${date}`}
      owner={owner}
      date={date}
      identityChanged={identityChanged}
      onBack={() => open(null)}
      onOpenDate={(next) => open(next)}
    />
  ) : (
    <ExpeditionSession
      owner={owner}
      identityChanged={identityChanged}
      onOpenGame={openGame}
    />
  );
}

function ExpeditionSession({
  owner,
  identityChanged = false,
  onOpenGame,
}: {
  owner: string;
  identityChanged?: boolean;
  onOpenGame: (game: ExpeditionGame) => void;
}) {
  const flight = useFlightStore((state) => state.command);
  const pendingFlight = useRef<GlobeFlightCommand | null>(null);
  const [instantOverride, setInstantOverride] = useState(
    () =>
      typeof window !== "undefined" &&
      new URL(window.location.href).searchParams.get("travel") === "instant",
  );
  const travelPreference = usePreferencesStore(
    (state) => state.expeditionTravel,
  );
  const preferenceStatus = usePreferencesStore((state) => state.status);
  const flightPilotEnabled = !instantOverride && travelPreference !== "instant";
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.expeditions === true,
  );
  const [full, setFull] = useState(false);
  const [entries, setEntries] = useState<LibraryEntry[]>(() =>
    EXPEDITION_CATALOG.map((entry) => ({ id: entry.id, title: entry.title })),
  );
  const [loading, setLoading] = useState(true);
  const [progressReady, setProgressReady] = useState(false);
  const [progress, setProgress] = useState<ExpeditionProgressSummary[]>([]);
  const [pack, setPack] = useState<Expedition | null>(null);
  const [record, setRecord] = useState<ExpeditionProgress | null>(null);
  const [view, setView] = useState<"library" | "preview" | "runner">("library");
  const [mismatch, setMismatch] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState<Journey | null>(null);
  const active = useRef(true);
  const clock = useRef({ last: 0, milliseconds: 0 });
  const previewRequest = useRef(0);
  const saving = useRef(false);
  const pending = useRef(false);
  const pendingBase = useRef<ExpeditionProgress | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (flight && panel.current) panel.current.scrollTop = 0;
  }, [flight]);

  const routeIndex =
    record?.journey.phase === "feedback"
      ? record.journey.checkpoint.attempts.length - 1
      : (record?.journey.checkpoint.attempts.length ?? 0);
  const journey = dirty ?? record?.journey;
  const updateProgress = useCallback(async () => {
    const summaries = await listExpeditionProgress(owner);
    if (active.current) {
      setProgress(summaries);
      setProgressReady(true);
    }
  }, [owner]);
  const loadPack = useCallback(async (id: string) => {
    const result = await expeditionRepository.load(id);
    if (!active.current) return;
    setEntries((current) =>
      current.map((entry) =>
        entry.id !== id
          ? entry
          : result.status === "ready"
            ? { id, title: result.pack.title, pack: result.pack }
            : { ...entry, error: result.reason },
      ),
    );
  }, []);
  useEffect(() => {
    active.current = true;
    void Promise.all(
      EXPEDITION_CATALOG.map((entry) => loadPack(entry.id)),
    ).finally(() => {
      if (active.current) setLoading(false);
    });
    void updateProgress().catch(() => {
      if (active.current)
        setError(
          "Saved journeys could not be read. Existing progress is preserved; retry before starting.",
        );
    });
    return () => {
      active.current = false;
      useFlightStore.getState().clear();
      useExpeditionRouteStore.getState().setCandidate(null);
      useExpeditionRouteStore.getState().setPicking(false);
      if (!pending.current)
        useExpeditionRouteStore.getState().setProgressState(false, false);
    };
  }, [loadPack, updateProgress]);
  useEffect(() => {
    useExpeditionRouteStore
      .getState()
      .setProgressState(view === "runner", pending.current);
  }, [view]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!pending.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  useEffect(() => {
    useExpeditionRouteStore
      .getState()
      .setPicking(
        Boolean(
          pack &&
          view === "runner" &&
          record?.journey.phase === "answering" &&
          !flight &&
          pack.stops[routeIndex]?.task.type === "locate-country",
        ),
      );
  }, [pack, view, record?.journey.phase, routeIndex, flight]);
  useEffect(() => {
    if (view !== "runner" || record?.journey.phase === "complete" || flight)
      return;
    const tracker = clock.current;
    const tick = () => {
      const now = performance.now();
      if (clock.current.last && !document.hidden && !collapsed)
        clock.current.milliseconds += Math.min(1000, now - clock.current.last);
      clock.current.last = now;
    };
    const timer = window.setInterval(tick, 500);
    return () => {
      window.clearInterval(timer);
      tracker.last = 0;
    };
  }, [view, record?.journey.phase, collapsed, flight]);
  const displayedPhase = dirty?.phase ?? record?.journey.phase;
  useEffect(() => {
    if (!collapsed && !flight) {
      const target = panel.current?.querySelector<HTMLElement>(
        displayedPhase === "feedback"
          ? ".expedition-feedback h3"
          : displayedPhase === "answering" && view === "runner"
            ? ".expedition-runner h4"
            : "h3",
      );
      if (target && document.activeElement !== target)
        target.focus({ preventScroll: true });
      if (panel.current) {
        panel.current.scrollTop = 0;
        // The compact dock is shorter than the route summary plus a challenge.
        // Start at the question or feedback; the summary stays one scroll up.
        if (view === "runner" && target)
          panel.current.scrollTop = Math.max(
            0,
            target.getBoundingClientRect().top -
              panel.current.getBoundingClientRect().top -
              8,
          );
      }
    }
  }, [view, collapsed, routeIndex, displayedPhase, flight]);
  const preview = useCallback(
    async (selected: Expedition, resume = false, discardPending = false) => {
      if (pending.current && !discardPending) {
        setError(
          "Your checkpoint is not saved. Retry saving before opening another journey.",
        );
        return;
      }
      if (discardPending) {
        pendingFlight.current = null;
        pending.current = false;
        useExpeditionRouteStore.getState().setProgressState(false, false);
      }
      const request = ++previewRequest.current;
      // Drop the active scene before an asynchronous pack/checkpoint reload.
      setView("preview");
      setBusy(true);
      setError("");
      setDirty(null);
      try {
        const loaded = await loadExpeditionProgress(owner, selected);
        if (!active.current || request !== previewRequest.current) return;
        setPack(selected);
        setRecord(loaded.status === "ready" ? loaded.record : null);
        setMismatch(loaded.status === "incompatible");
        setBlocked(loaded.status === "invalid" || loaded.status === "conflict");
        setView(resume && loaded.status === "ready" ? "runner" : "preview");
        if (loaded.status === "ready")
          clock.current.milliseconds = loaded.record.activeMilliseconds;
        if (loaded.status === "invalid")
          setError(
            "Saved content could not be validated. It has been preserved; do not overwrite it.",
          );
      } catch {
        if (active.current)
          setError(
            "Could not read this journey’s checkpoint. Existing data is preserved. Retry opening the journey.",
          );
      } finally {
        if (active.current && request === previewRequest.current)
          setBusy(false);
      }
    },
    [owner],
  );
  useEffect(() => {
    if (loading) return;
    const navigate = () => {
      if (pending.current) return;
      const id = new URL(window.location.href).searchParams.get("expedition");
      if (!id) {
        previewRequest.current++;
        setView("library");
        setPack(null);
        setRecord(null);
        setDirty(null);
        return;
      }
      const entry = entries.find((item) => item.id === id);
      if (entry?.pack) void preview(entry.pack, true);
      else
        setError(
          `Expedition ${id} is unavailable. Other journeys remain usable.`,
        );
    };
    navigate();
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, [loading, entries, preview]);
  const persist = async (next: Journey, base = record) => {
    if (!pack || saving.current) return;
    saving.current = true;
    pendingBase.current = base;
    pending.current = true;
    useExpeditionRouteStore.getState().setProgressState(true, true);
    setBusy(true);
    setError("");
    setDirty(next);
    try {
      const saved = await saveExpeditionProgress(owner, pack, next, {
        expectedRevision: base?.revision ?? 0,
        runId: base?.runId ?? crypto.randomUUID(),
        activeMilliseconds: Math.min(
          86_400_000,
          Math.round(clock.current.milliseconds),
        ),
      });
      if (!active.current) return;
      if (saved.status !== "ready") {
        setBlocked(true);
        setError(
          saved.status === "conflict"
            ? "Another tab saved this journey. Your answer is kept here; reopen the saved journey rather than overwriting it."
            : "This checkpoint could not be safely saved. Existing progress is preserved.",
        );
        return;
      }
      if (pendingFlight.current) {
        if (
          flightPilotEnabled &&
          usePreferencesStore.getState().expeditionTravel !== "instant" &&
          !document.hidden &&
          !identityChanged &&
          !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
        ) {
          useFlightStore.getState().start({
            ...pendingFlight.current,
            journey: {
              scope: expeditionRouteScope(pack, owner, saved.record.runId),
              ordinal: saved.record.journey.checkpoint.attempts.length,
              total: pack.stops.length,
            },
          });
        }
        pendingFlight.current = null;
      }
      setRecord(saved.record);
      setDirty(null);
      pending.current = false;
      useExpeditionRouteStore.getState().setProgressState(true, false);
      setView("runner");
      void updateProgress().catch(() => {});
    } catch {
      if (active.current)
        setError(
          "Could not save this checkpoint. Your answer is kept here. Retry save before continuing.",
        );
    } finally {
      saving.current = false;
      if (active.current) setBusy(false);
    }
  };
  const start = () => {
    if (!pack || blocked || busy || pending.current) return;
    if (record && record.journey.phase !== "complete") {
      clock.current.milliseconds = record.activeMilliseconds;
      setView("runner");
      return;
    }
    clock.current.milliseconds = 0;
    const base = record ? { ...record, runId: crypto.randomUUID() } : null;
    void persist(startJourney(pack, owner), base);
  };
  const exit = () => {
    if (busy || dirty) return;
    useFlightStore.getState().clear();
    setView("library");
    setPack(null);
    setRecord(null);
    useExpeditionRouteStore.getState().setProgressState(false, false);
    useExpeditionRouteStore.getState().setCandidate(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("expedition");
    window.history.pushState(null, "", url);
  };
  const chosen = (id: string | null) =>
    useExpeditionRouteStore.getState().setCandidate(id);
  const locked = Boolean(
    pack?.prerequisiteIds.some(
      (id) => !progress.some((item) => item.packId === id && item.completed),
    ),
  );
  return (
    <section
      className={`mode-workbench learning-dock compact-workbench expedition-workbench${collapsed ? " mode-workbench--collapsed" : ""}${full ? " expedition-workbench--full" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="expeditions"
      data-flight-active={Boolean(flight)}
      data-collapsed={collapsed}
      data-expedition-phase={view === "runner" ? journey?.phase : view}
      data-expedition-save={busy ? "saving" : dirty ? "error" : "saved"}
    >
      {pack && journey && record && view === "runner" && !identityChanged ? (
        <>
          <ExpeditionRoute
            pack={pack}
            journey={dirty?.phase === "answering" ? dirty : record.journey}
            owner={owner}
            runId={record.runId}
            flightId={flight?.id}
          />
          <ExpeditionLandmarks
            pack={pack}
            journey={dirty?.phase === "answering" ? dirty : record.journey}
            owner={owner}
            runId={record.runId}
          />
        </>
      ) : null}
      <WorkbenchHeader
        icon={Route}
        title="World Expeditions"
        className="expedition-workbench-header"
        collapsed={collapsed}
        detailsId="expedition-workbench-details"
        onToggle={() =>
          usePreferencesStore.getState().setCollapsed("expeditions", !collapsed)
        }
        disabled={Boolean(flight)}
        status={
          pack && journey
            ? journey.phase === "complete"
              ? "Complete"
              : `Stop ${Math.min(routeIndex + 1, pack.stops.length)} of ${pack.stops.length}`
            : null
        }
        actions={
          <Button
            className="expedition-height-toggle"
            size="icon"
            aria-label={
              full
                ? "Use half-height expedition dock"
                : "Use full-height expedition dock"
            }
            aria-pressed={full}
            onClick={() => {
              setFull(!full);
              usePreferencesStore.getState().setCollapsed("expeditions", false);
            }}
          >
            <Icon icon={Maximize2} size={16} />
          </Button>
        }
      />
      <div
        ref={panel}
        id="expedition-workbench-details"
        className="expedition-workbench-body learning-dock-body"
        hidden={collapsed}
        aria-busy={busy}
      >
        <div className="expedition-utility-row">
          <p
            className="expedition-owner"
            title="Journeys are saved on this device; cloud expedition sync is not connected."
          >
            <Icon icon={HardDrive} size={14} />
            {owner === "device"
              ? "Device progress"
              : "Account progress · this device"}
          </p>
          {(view === "library" || view === "preview") && (
            <div className="expedition-travel-preference">
              <label htmlFor="expedition-travel">Wonders travel</label>
              <select
                id="expedition-travel"
                value={flightPilotEnabled ? "animated" : "instant"}
                aria-describedby="expedition-travel-help"
                onChange={(event) => {
                  const value =
                    event.target.value === "instant" ? "instant" : "animated";
                  usePreferencesStore.getState().setExpeditionTravel(value);
                  setInstantOverride(false);
                  const url = new URL(window.location.href);
                  url.searchParams.delete("travel");
                  window.history.replaceState(null, "", url);
                }}
              >
                <option value="animated">Animated travel</option>
                <option value="instant">Instant travel</option>
              </select>
              <p className="sr-only" id="expedition-travel-help">
                Reduced motion always skips flights.
              </p>
              <p
                className={
                  preferenceStatus === "ready" && !instantOverride
                    ? "sr-only"
                    : ""
                }
                role="status"
              >
                {preferenceStatus === "error"
                  ? "This choice works for this visit, but could not be saved on this device."
                  : instantOverride
                    ? "Instant travel is enabled for this visit. Choose an option to save your preference."
                    : preferenceStatus === "loading"
                      ? "Loading device preference…"
                      : "Saved on this device."}
              </p>
            </div>
          )}
        </div>
        {identityChanged ? (
          <p role="status">
            Your account changed. Save or explicitly discard this pending
            journey before switching progress identities. This checkpoint
            remains pinned to its original owner on this device.
          </p>
        ) : null}
        {error ? (
          <div className="expedition-save-error" role="alert">
            <p>{error}</p>
            {dirty && !blocked ? (
              <Button
                disabled={busy}
                onClick={() => void persist(dirty, pendingBase.current)}
              >
                Retry checkpoint save
              </Button>
            ) : (
              <Button
                disabled={busy}
                onClick={() => {
                  setBlocked(false);
                  if (pack) void preview(pack, false, true);
                  else
                    void updateProgress()
                      .then(() => setError(""))
                      .catch(() => {});
                }}
              >
                {dirty
                  ? "Discard unsaved answer and reload saved progress"
                  : "Reload saved progress"}
              </Button>
            )}
          </div>
        ) : null}
        {view === "library" ? (
          <>
            {prototypesEnabled() ? (
              <>
                <section
                  className="earth-games-entry"
                  aria-labelledby="world-missions-entry-title"
                >
                  <h3 id="world-missions-entry-title">World Missions</h3>
                  <p>
                    Plan emergency deliveries around changing weather and
                    terrain.
                  </p>
                  <Button
                    variant="primary"
                    onClick={() => onOpenGame("disaster")}
                  >
                    Try Disaster Response
                  </Button>
                </section>
                <section
                  className="earth-games-entry"
                  aria-label="Try the new games"
                >
                  <h3>Try the new games</h3>
                  <p>
                    Follow clues to find countries or connect them by their land
                    borders.
                  </p>
                  <Button onClick={() => onOpenGame("mystery")}>
                    Find Me on Earth
                  </Button>{" "}
                  <Button onClick={() => onOpenGame("borders")}>
                    Border Dash
                  </Button>
                </section>
              </>
            ) : null}
            <ExpeditionLibrary
              entries={entries}
              progress={progress}
              progressLoading={!progressReady}
              onPreview={(selected) => {
                if (pending.current || busy) return;
                const url = new URL(window.location.href);
                url.searchParams.set("expedition", selected.id);
                window.history.pushState(null, "", url);
                void preview(selected);
              }}
              onRetry={(id) => void loadPack(id)}
              loading={loading}
            />
          </>
        ) : view === "preview" && pack ? (
          <ExpeditionPreview
            pack={pack}
            journey={record?.journey}
            owner={owner}
            savedStops={record?.journey.checkpoint.attempts.length ?? 0}
            mismatch={mismatch}
            locked={locked}
            disabled={blocked || busy}
            onStart={start}
            onBack={exit}
          />
        ) : pack && record && journey ? (
          journey.phase === "complete" ? (
            <ExpeditionResults
              pack={pack}
              record={{ ...record, journey }}
              busy={busy || Boolean(dirty) || blocked}
              onReplay={start}
              onLibrary={exit}
            />
          ) : (
            <>
              <ExpeditionFlight
                scope={expeditionRouteScope(pack, owner, record.runId)}
                stopId={
                  pack.stops[
                    journey.phase === "feedback"
                      ? journey.checkpoint.attempts.length - 1
                      : journey.checkpoint.attempts.length
                  ]?.id ?? ""
                }
              />
              {!flight ? (
                <ExpeditionRunner
                  key={`${record.runId}:${journey.phase === "feedback" ? journey.checkpoint.attempts.length - 1 : journey.checkpoint.attempts.length}`}
                  pack={pack}
                  journey={journey}
                  busy={busy || Boolean(dirty) || blocked}
                  onSubmit={(answer) => {
                    if (
                      busy ||
                      dirty ||
                      blocked ||
                      pending.current ||
                      journey.phase !== "answering"
                    )
                      return;
                    const answered = submitJourneyAnswer(pack, journey, answer);
                    if (answered === journey || answered.phase !== "feedback")
                      return;
                    // Travel reveals the location just answered, never the next
                    // unanswered stop. The checkpoint must commit before departure.
                    pendingFlight.current = flightPilotEnabled
                      ? createFlightPilot(pack, routeIndex - 1)
                      : null;
                    void persist(answered);
                  }}
                  onHint={(index) =>
                    void persist(revealJourneyHint(pack, journey, index))
                  }
                  onContinue={() => {
                    if (busy || dirty || blocked || pending.current) return;
                    void persist(continueJourney(pack, journey));
                  }}
                  onExit={exit}
                  onCandidate={chosen}
                />
              ) : null}
            </>
          )
        ) : null}
      </div>
    </section>
  );
}
