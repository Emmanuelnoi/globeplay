"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, ChevronUp, Maximize2, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAccount } from "@/components/account/use-account";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useOfflineStore } from "@/stores/offline-store";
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
import { ExpeditionRunner } from "./expedition-runner";
import { ExpeditionResults } from "./expedition-results";

const DailyWorkbench = dynamic(
  () =>
    import("../daily/daily-workbench").then((module) => module.DailyWorkbench),
  {
    loading: () => (
      <section className="mode-workbench expedition-workbench">
        <h2>Daily World Challenge</h2>
        <p role="status">Loading daily controls…</p>
      </section>
    ),
  },
);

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
      <section className="mode-workbench expedition-workbench">
        <h2>World Expeditions</h2>
        <p role="status">Checking progress identity…</p>
      </section>
    );
  if (account.status === "error" && !deviceOnly && !unsaved)
    return (
      <section className="mode-workbench expedition-workbench">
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
      <section className="mode-workbench expedition-workbench">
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
  const [date, setDate] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URL(window.location.href).searchParams.get("daily"),
  );
  useEffect(() => {
    const navigate = () => {
      if (!useExpeditionRouteStore.getState().unsaved)
        setDate(new URL(window.location.href).searchParams.get("daily"));
    };
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, []);
  const open = (next: string | null) => {
    if (useExpeditionRouteStore.getState().unsaved) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("expedition");
    if (next === null) url.searchParams.delete("daily");
    else url.searchParams.set("daily", next);
    window.history.pushState(null, "", url);
    setDate(next);
  };
  return date !== null ? (
    <DailyWorkbench
      key={`${owner}:${date}`}
      owner={owner}
      date={date}
      identityChanged={identityChanged}
      onBack={() => open(null)}
      onOpenDate={(next) => open(next)}
    />
  ) : (
    <ExpeditionSession owner={owner} identityChanged={identityChanged} />
  );
}

function ExpeditionSession({
  owner,
  identityChanged = false,
}: {
  owner: string;
  identityChanged?: boolean;
}) {
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.expeditions === true,
  );
  const [full, setFull] = useState(false);
  const offlineReady = useOfflineStore((state) => state.ready);
  const [entries, setEntries] = useState<LibraryEntry[]>(() =>
    EXPEDITION_CATALOG.map((entry) => ({ id: entry.id, title: entry.title })),
  );
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ExpeditionProgressSummary[]>([]);
  const [pack, setPack] = useState<Expedition | null>(null);
  const [record, setRecord] = useState<ExpeditionProgress | null>(null);
  const [view, setView] = useState<"library" | "preview" | "runner">("library");
  const [mismatch, setMismatch] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState<Journey | null>(null);
  const [offline, setOffline] = useState(false);
  const active = useRef(true);
  const clock = useRef({ last: 0, milliseconds: 0 });
  const previewRequest = useRef(0);
  const saving = useRef(false);
  const pending = useRef(false);
  const pendingBase = useRef<ExpeditionProgress | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const routeIndex =
    record?.journey.phase === "feedback"
      ? record.journey.checkpoint.attempts.length - 1
      : (record?.journey.checkpoint.attempts.length ?? 0);
  const updateProgress = useCallback(async () => {
    const summaries = await listExpeditionProgress(owner);
    if (active.current) setProgress(summaries);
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
    const online = () => setOffline(!navigator.onLine);
    online();
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    return () => {
      active.current = false;
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
      useExpeditionRouteStore.getState().setRoute(null);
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
    const selected = pack && view !== "library" ? pack : null;
    useExpeditionRouteStore.getState().setRoute(
      selected
        ? {
            stops: selected.stops.map((stop) => ({
              id: stop.id,
              countryId: stop.countryId,
              latitude: stop.camera.latitude,
              longitude: stop.camera.longitude,
            })),
            activeIndex:
              view === "preview"
                ? -1
                : Math.min(routeIndex, selected.stops.length - 1),
          }
        : null,
    );
  }, [pack, view, routeIndex]);
  useEffect(() => {
    useExpeditionRouteStore
      .getState()
      .setPicking(
        Boolean(
          pack &&
          view === "runner" &&
          record?.journey.phase === "answering" &&
          pack.stops[routeIndex]?.task.type === "locate-country",
        ),
      );
  }, [pack, view, record?.journey.phase, routeIndex]);
  useEffect(() => {
    if (view !== "runner" || record?.journey.phase === "complete") return;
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
  }, [view, record?.journey.phase, collapsed]);
  useEffect(() => {
    if (!collapsed) {
      panel.current
        ?.querySelector<HTMLElement>("h3")
        ?.focus({ preventScroll: true });
      if (panel.current) panel.current.scrollTop = 0;
    }
  }, [view, collapsed]);
  const preview = useCallback(
    async (selected: Expedition, resume = false, discardPending = false) => {
      if (pending.current && !discardPending) {
        setError(
          "Your checkpoint is not saved. Retry saving before opening another journey.",
        );
        return;
      }
      if (discardPending) {
        pending.current = false;
        useExpeditionRouteStore.getState().setProgressState(false, false);
      }
      const request = ++previewRequest.current;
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
  const journey = dirty ?? record?.journey;
  const locked = Boolean(
    pack?.prerequisiteIds.some(
      (id) => !progress.some((item) => item.packId === id && item.completed),
    ),
  );
  return (
    <section
      className={`mode-workbench expedition-workbench${collapsed ? " mode-workbench--collapsed" : ""}${full ? " expedition-workbench--full" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="expeditions"
      data-collapsed={collapsed}
      data-expedition-phase={view === "runner" ? journey?.phase : view}
      data-expedition-save={busy ? "saving" : dirty ? "error" : "saved"}
    >
      <div className="expedition-workbench-header">
        <div className="workbench-title-row">
          <Icon icon={Route} size={22} />
          <h2 id="workbench-title" aria-label="World Expeditions">
            <span className="expedition-label-wide">World Expeditions</span>
            <span className="expedition-label-compact" aria-hidden="true">
              Expeditions
            </span>
          </h2>
        </div>
        {pack && journey ? (
          <span>
            {journey.phase === "complete"
              ? "Complete"
              : `Stop ${Math.min(routeIndex + 1, pack.stops.length)} of ${pack.stops.length}`}
          </span>
        ) : null}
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
        <button
          className="workbench-toggle"
          type="button"
          aria-expanded={!collapsed}
          aria-controls="expedition-workbench-details"
          aria-label={`${collapsed ? "Expand" : "Collapse"} World Expeditions workbench`}
          onClick={() =>
            usePreferencesStore
              .getState()
              .setCollapsed("expeditions", !collapsed)
          }
        >
          <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
        </button>
      </div>
      <div
        ref={panel}
        id="expedition-workbench-details"
        className="expedition-workbench-body"
        hidden={collapsed}
        aria-busy={busy}
      >
        <p className="expedition-owner">
          <span className="expedition-label-wide">
            {owner === "device"
              ? "Device journeys"
              : "Account-bound journeys on this device"}{" "}
            · cloud expedition sync is not connected.
          </span>
          <span className="expedition-label-compact">
            {owner === "device"
              ? "Saved on this device"
              : "Account progress · device only"}
          </span>
        </p>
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
          <ExpeditionLibrary
            entries={entries}
            progress={progress}
            onPreview={(selected) => {
              if (pending.current || busy) return;
              const url = new URL(window.location.href);
              url.searchParams.set("expedition", selected.id);
              window.history.pushState(null, "", url);
              void preview(selected);
            }}
            onRetry={(id) => void loadPack(id)}
            loading={loading}
            offline={offline}
            offlineReady={offlineReady}
          />
        ) : view === "preview" && pack ? (
          <ExpeditionPreview
            pack={pack}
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
            <ExpeditionRunner
              key={`${record.runId}:${journey.phase === "feedback" ? journey.checkpoint.attempts.length - 1 : journey.checkpoint.attempts.length}`}
              pack={pack}
              journey={journey}
              busy={busy || Boolean(dirty) || blocked}
              onSubmit={(answer) =>
                void persist(submitJourneyAnswer(pack, journey, answer))
              }
              onHint={(index) =>
                void persist(revealJourneyHint(pack, journey, index))
              }
              onContinue={() => void persist(continueJourney(pack, journey))}
              onExit={exit}
              onCandidate={chosen}
            />
          )
        ) : null}
      </div>
    </section>
  );
}
