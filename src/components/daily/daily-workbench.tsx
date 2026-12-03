"use client";

import { formatDate, formatDuration } from "@/lib/format-date-time";
import { useEffect, useId, useRef, useState } from "react";
import { Maximize2, CalendarDays, Check, Clock3, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import { Icon } from "@/components/ui/icon";
import {
  TaskControls,
  answerLabel,
} from "@/components/expeditions/task-controls";
import { dailyDateSchema, utcDailyDate } from "@/lib/daily/contracts";
import {
  generateDailyChallenge,
  type DailyChallenge,
} from "@/lib/daily/challenge";
import {
  startDailyJourney,
  revealDailyHint,
  submitDailyAnswer,
  continueDailyJourney,
  restoreDailyJourney,
  type DailyJourney,
} from "@/lib/daily/journey";
import {
  loadDailyProgress,
  saveDailyProgress,
  listDailyProgress,
  type DailyProgress,
  type DailyProgressSummary,
} from "@/lib/daily/progress-repository";
import { dailyResultText, dailyResultCard } from "@/lib/daily/share";
import { captureProductEvent } from "@/lib/observability";
import { dailyStreak } from "@/lib/daily/history";
import { DAILY_CAPITAL_SNAPSHOT } from "@/lib/daily/snapshot";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useOfflineStore } from "@/stores/offline-store";
import dynamic from "next/dynamic";
const CompetitivePlay = dynamic(
  () =>
    import("@/components/competitive/competitive-play").then(
      (module) => module.CompetitivePlay,
    ),
  { loading: () => <p role="status">Loading ranked controls…</p> },
);

type DailyProps = {
  owner: string;
  date: string;
  identityChanged?: boolean;
  onBack: () => void;
  onOpenDate: (date: string) => void;
};

export function DailyWorkbench(props: DailyProps) {
  const today = utcDailyDate(new Date());
  const valid = dailyDateSchema.safeParse(props.date);
  if (!valid.success || props.date > today)
    return (
      <section className="mode-workbench learning-dock compact-workbench expedition-workbench daily-workbench">
        <div className="expedition-workbench-body daily-link-error">
          <h2>Daily World Challenge</h2>
          <p role="alert">
            {valid.success
              ? "Future daily challenges are not available."
              : "This link does not contain a valid UTC date."}
          </p>
          <Button onClick={() => props.onOpenDate(utcDailyDate(new Date()))}>
            Open today’s challenge
          </Button>
          <Button onClick={props.onBack}>Back to expeditions</Button>
        </div>
      </section>
    );
  return <DailySession {...props} today={today} />;
}

function DailySession({
  owner,
  date,
  today,
  identityChanged,
  onBack,
  onOpenDate,
}: DailyProps & { today: string }) {
  const [challenge] = useState(() => generateDailyChallenge(date));
  const [record, setRecord] = useState<DailyProgress | null>(null);
  const [dirty, setDirty] = useState<DailyJourney | null>(null);
  const [history, setHistory] = useState<DailyProgressSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [incompatible, setIncompatible] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [full, setFull] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [competitive, setCompetitive] = useState(false);
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.expeditions === true,
  );
  const offlineReady = useOfflineStore((state) => state.ready);
  const pending = useRef(false),
    saving = useRef(false),
    mounted = useRef(true);
  const base = useRef<DailyProgress | null>(null);
  const pendingRunId = useRef("");
  const clock = useRef({ last: 0, milliseconds: 0 });
  const request = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const routeLease = useRef(Symbol("daily-route"));
  const heading = useRef<HTMLHeadingElement>(null);
  const previouslyCollapsed = useRef(collapsed);
  const journey = dirty ?? record?.journey;
  const phase = journey?.checkpoint.phase;
  const index = journey
    ? Math.min(
        2,
        journey.checkpoint.attempts.length - (phase === "feedback" ? 1 : 0),
      )
    : 0;
  const read = async () => {
    const revision = ++request.current;
    try {
      const [saved, records] = await Promise.all([
        loadDailyProgress(owner, challenge),
        listDailyProgress(owner),
      ]);
      if (!mounted.current || revision !== request.current) return;
      setHistory(records);
      setRecord(saved.status === "ready" ? saved.record : null);
      setIncompatible(saved.status === "incompatible");
      setBlocked(saved.status === "invalid" || saved.status === "conflict");
      if (saved.status === "ready") {
        clock.current.milliseconds = saved.record.activeMilliseconds;
        setRunning(true);
      } else setRunning(false);
      if (saved.status === "invalid")
        setError(
          "This saved daily record could not be validated. It is preserved and cannot be overwritten.",
        );
    } catch {
      if (mounted.current && revision === request.current) {
        setBlocked(true);
        setError(
          "Could not read daily progress. Existing records are preserved. Retry before starting.",
        );
      }
    } finally {
      if (mounted.current && revision === request.current) setLoading(false);
    }
  };
  const load = (discard = false) => {
    if (pending.current && !discard) return;
    if (discard) {
      pending.current = false;
      pendingRunId.current = "";
      setDirty(null);
      useExpeditionRouteStore.getState().setProgressState(false, false);
    }
    setLoading(true);
    setError("");
    return read();
  };
  useEffect(() => {
    mounted.current = true;
    const token = routeLease.current;
    useExpeditionRouteStore.getState().claimRoute(token);
    // The initial state is already loading. All state updates in read follow
    // the asynchronous repository result, including failures.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void read();
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      mounted.current = false;
      window.removeEventListener("beforeunload", warn);
      const state = useExpeditionRouteStore.getState();
      state.releaseRoute(token);
      state.setCandidate(null);
      state.setPicking(false);
      if (!pending.current) state.setProgressState(false, false);
    };
    // Owner and day are pinned by the keyed parent. Do not reload on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, date]);
  useEffect(() => {
    useExpeditionRouteStore
      .getState()
      .setProgressState(running && phase !== "complete", pending.current);
  }, [running, phase]);
  useEffect(() => {
    const state = useExpeditionRouteStore.getState();
    const restored = journey
      ? restoreDailyJourney(challenge, owner, journey.checkpoint)
      : null;
    if (
      !running ||
      identityChanged ||
      restored?.status !== "ready" ||
      restored.journey.checkpoint.attempts.length === 0
    ) {
      state.publishRoute(routeLease.current, null);
      return;
    }
    const visibleCount = restored.journey.checkpoint.attempts.length;
    const visibleStages = challenge.stages.slice(0, visibleCount);
    const places = visibleStages.map((stage) => {
      const task = stage.task;
      if (task.type === "locate-country")
        return DAILY_CAPITAL_SNAPSHOT.find(
          (place) => place.countryId === task.answerCountryId,
        )!;
      if (task.type === "compare-insight")
        return DAILY_CAPITAL_SNAPSHOT.find(
          (place) => place.countryId === task.countryIds[0],
        )!;
      if (task.type === "route-clue")
        return DAILY_CAPITAL_SNAPSHOT.find(
          (place) => place.id === task.answerId,
        )!;
      throw new Error("Unsupported daily task");
    });
    state.publishRoute(routeLease.current, {
      scope: JSON.stringify([
        owner,
        "daily",
        date,
        challenge.contentVersion,
        record?.runId,
      ]),
      stops: places.map((place, position) => ({
        id: visibleStages[position].id,
        latitude: place.latitude,
        longitude: place.longitude,
      })),
      legs: visibleStages.slice(1).map((stage, position) => ({
        fromId: visibleStages[position].id,
        toId: stage.id,
      })),
      currentStopId:
        phase === "feedback" || phase === "complete"
          ? (visibleStages.at(-1)?.id ?? null)
          : null,
      progress: { current: Math.min(index + 1, 3), total: 3 },
    });
  }, [
    challenge,
    running,
    index,
    phase,
    journey,
    owner,
    identityChanged,
    date,
    record?.runId,
  ]);
  useEffect(() => {
    useExpeditionRouteStore
      .getState()
      .setPicking(
        running && index === 0 && phase === "answering" && !busy && !dirty,
      );
  }, [running, index, phase, busy, dirty]);
  useEffect(() => {
    useExpeditionRouteStore.getState().setCandidate(null);
  }, [index]);
  useEffect(() => {
    if (!running || phase === "complete") return;
    const tracker = clock.current;
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (tracker.last && !document.hidden && !collapsed)
        tracker.milliseconds += Math.min(1000, now - tracker.last);
      tracker.last = now;
    }, 500);
    return () => {
      clearInterval(timer);
      tracker.last = 0;
    };
  }, [running, phase, collapsed]);
  useEffect(() => {
    if (!collapsed) {
      if (!running || phase === "complete")
        heading.current?.focus({ preventScroll: true });
      else if (previouslyCollapsed.current)
        body.current
          ?.querySelector<HTMLElement>(".daily-stage h3")
          ?.focus({ preventScroll: true });
      if (body.current) body.current.scrollTop = 0;
    }
    previouslyCollapsed.current = collapsed;
  }, [running, phase, collapsed]);
  const persist = async (
    next: DailyJourney,
    prior = record,
    afterSaved?: () => void,
  ) => {
    if (saving.current) return;
    if (!pending.current)
      pendingRunId.current = prior?.runId ?? crypto.randomUUID();
    saving.current = true;
    pending.current = true;
    base.current = prior;
    useExpeditionRouteStore.getState().setProgressState(true, true);
    setBusy(true);
    setDirty(next);
    setError("");
    try {
      const saved = await saveDailyProgress(owner, challenge, next, {
        expectedRevision: prior?.revision ?? 0,
        runId: pendingRunId.current,
        activeMilliseconds: Math.min(
          86_400_000,
          Math.round(clock.current.milliseconds),
        ),
      });
      if (!mounted.current) return;
      if (saved.status !== "ready") {
        setBlocked(true);
        setError(
          saved.status === "conflict"
            ? "Another tab saved this daily challenge. Your pending answer is retained here; it will not overwrite the newer record."
            : "This daily checkpoint cannot be safely saved. Existing progress is preserved.",
        );
        return;
      }
      pending.current = false;
      useExpeditionRouteStore
        .getState()
        .setProgressState(next.checkpoint.phase !== "complete", false);
      setDirty(null);
      setRecord(saved.record);
      setRunning(true);
      if (afterSaved) {
        afterSaved();
        return;
      }
      try {
        const records = await listDailyProgress(owner);
        if (mounted.current) setHistory(records);
      } catch {
        if (mounted.current)
          setError(
            "Your daily checkpoint is saved, but history could not refresh. Retry loading to refresh the date list.",
          );
      }
    } catch {
      if (mounted.current)
        setError(
          "Could not save this daily checkpoint. Your answer is retained. Retry before continuing.",
        );
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const start = () => {
    if (blocked || loading || pending.current || busy) return;
    if (record && record.journey.checkpoint.phase !== "complete") {
      setRunning(true);
      return;
    }
    clock.current.milliseconds = 0;
    const prior = record ? { ...record, runId: crypto.randomUUID() } : null;
    void persist(startDailyJourney(challenge, owner), prior);
  };
  const exit = () => {
    if (pending.current || busy) return;
    if (running && record && record.journey.checkpoint.phase !== "complete")
      void persist(record.journey, record, onBack);
    else onBack();
  };
  const openDate = (next: string) => {
    if (pending.current || busy) return;
    if (running && record && record.journey.checkpoint.phase !== "complete")
      void persist(record.journey, record, () => onOpenDate(next));
    else onOpenDate(next);
  };
  const download = (card = false) => {
    if (!record || phase !== "complete" || dirty || busy) return;
    setDownloadError("");
    let url: string | undefined;
    try {
      const text = card
        ? dailyResultCard(challenge, record.journey)
        : dailyResultText(challenge, record.journey);
      url = URL.createObjectURL(
        new Blob([text], {
          type: card
            ? "image/svg+xml;charset=utf-8"
            : "text/plain;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `globeplay-daily-${date}.${card ? "svg" : "txt"}`;
      document.body.append(link);
      link.click();
      link.remove();
      captureProductEvent({
        name: "daily_journey",
        action: "shared",
        source: "device",
        challengeVersion: 1,
      });
    } catch {
      setDownloadError(
        "Could not download this result. Your saved challenge is unchanged; try again.",
      );
    } finally {
      if (url) {
        const objectUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    }
  };
  const streak = dailyStreak(
    history.filter((item) => item.completed).map((item) => item.date),
    today,
  );
  return (
    <section
      className={`mode-workbench learning-dock compact-workbench expedition-workbench daily-workbench${collapsed ? " mode-workbench--collapsed" : ""}${full ? " expedition-workbench--full" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="expeditions"
      data-daily-phase={running ? phase : "preview"}
      data-daily-save={
        loading ? "loading" : busy ? "saving" : dirty ? "error" : "saved"
      }
      data-daily-date={date}
      data-collapsed={collapsed}
      data-competitive={competitive}
    >
      <WorkbenchHeader
        icon={CalendarDays}
        title="Daily World Challenge"
        className="expedition-workbench-header"
        collapsed={collapsed}
        detailsId="daily-workbench-details"
        onToggle={() =>
          usePreferencesStore.getState().setCollapsed("expeditions", !collapsed)
        }
        status={
          running
            ? phase === "complete"
              ? "Complete"
              : `${index + 1}/3`
            : formatDate(date)
        }
        actions={
          <Button
            className="expedition-height-toggle"
            size="icon"
            aria-pressed={full}
            aria-label={
              full ? "Use half-height daily dock" : "Use full-height daily dock"
            }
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
        ref={body}
        id="daily-workbench-details"
        className="expedition-workbench-body learning-dock-body"
        hidden={collapsed}
        aria-busy={loading || busy}
      >
        {!competitive ? (
          <div className="daily-stage-navigation">
            <span className="daily-selected-date">
              {formatDate(date)} · UTC learning challenge
            </span>
            <ol aria-label="Daily challenge stages">
              {["Locate a country", "Compare latitudes", "Solve a clue"].map(
                (label, position) => (
                  <li
                    key={label}
                    data-current={
                      running && phase !== "complete" && index === position
                    }
                    data-completed={
                      (journey?.checkpoint.attempts.length ?? 0) > position
                    }
                  >
                    <span aria-hidden="true">
                      {(journey?.checkpoint.attempts.length ?? 0) > position ? (
                        <Icon icon={Check} size={16} />
                      ) : (
                        position + 1
                      )}
                    </span>
                    {label}
                    {(journey?.checkpoint.attempts.length ?? 0) > position ? (
                      <span className="sr-only"> · Answered</span>
                    ) : running &&
                      phase !== "complete" &&
                      index === position ? (
                      <span className="sr-only"> · Current stage</span>
                    ) : null}
                  </li>
                ),
              )}
            </ol>
            <progress
              aria-label="Daily stages answered"
              value={journey?.checkpoint.attempts.length ?? 0}
              max={3}
            />
          </div>
        ) : null}
        {!competitive ? (
          <p className="expedition-owner">
            {owner === "device"
              ? "Device learning"
              : "Account learning on this device"}{" "}
            · {date < today ? "Practice · " : ""}
            {formatDate(date)} UTC · not ranked
          </p>
        ) : null}
        {identityChanged ? (
          <p role="status">
            Your account changed. Save or explicitly discard the pending daily
            checkpoint before switching progress identities. It remains pinned
            to its original owner.
          </p>
        ) : null}
        {error ? (
          <div className="expedition-save-error" role="alert">
            <p>{error}</p>
            {dirty && !blocked ? (
              <Button
                disabled={busy}
                onClick={() => void persist(dirty, base.current)}
              >
                Retry daily save
              </Button>
            ) : (
              <Button disabled={busy} onClick={() => void load(Boolean(dirty))}>
                {dirty
                  ? "Discard unsaved answer and reload daily progress"
                  : "Retry daily load"}
              </Button>
            )}
          </div>
        ) : null}
        {competitive ? (
          <CompetitivePlay
            kind="daily"
            identityChanged={identityChanged}
            onExit={() => setCompetitive(false)}
          />
        ) : loading ? (
          <p role="status">Checking saved daily challenge…</p>
        ) : !running ? (
          <div className="daily-preview">
            <h3 className="sr-only" ref={heading} tabIndex={-1}>
              Three stages, one connected exercise
            </h3>
            <div className="daily-preview-instruments">
              <span>
                <Icon icon={Clock3} size={16} />
                ~5 min · no timer
              </span>
              <span>
                <Icon icon={Download} size={16} />
                {offlineReady
                  ? "Ready offline"
                  : "Download workspace files for offline use"}
              </span>
            </div>
            <details className="daily-rules">
              <summary>Rules & ranked play</summary>
              <p>
                100 points per correct stage. Each hint costs 20 points once;
                incorrect answers advance after explanation. No account
                required. All results here are local learning, not competitive
                submissions.
              </p>
              {date === today ? (
                <Button
                  type="button"
                  disabled={blocked || busy || Boolean(dirty)}
                  onClick={() => setCompetitive(true)}
                >
                  Explore optional ranked Daily
                </Button>
              ) : null}
            </details>
            {incompatible ? (
              <p role="status">
                A different saved version of this date is preserved. Start this
                version separately; it will not overwrite that record.
              </p>
            ) : null}
            <DailySources challenge={challenge} />
            <WorkbenchActions
              className="expedition-result-actions"
              label="Daily challenge actions"
            >
              <Button
                variant="primary"
                disabled={blocked || busy || Boolean(dirty)}
                onClick={start}
              >
                {incompatible
                  ? "Start this daily version separately"
                  : "Start daily challenge"}
              </Button>
              <Button onClick={exit} disabled={busy}>
                Back to expeditions
              </Button>
            </WorkbenchActions>
          </div>
        ) : record && journey ? (
          phase === "complete" ? (
            <div className="daily-result">
              <h3 ref={heading} tabIndex={-1}>
                Daily challenge complete
              </h3>
              <dl className="expedition-result-metrics">
                <div>
                  <dt>Score</dt>
                  <dd>{journey.result.score}/300</dd>
                </div>
                <div>
                  <dt>Accuracy</dt>
                  <dd>{journey.result.correctAnswers}/3</dd>
                </div>
                <div>
                  <dt>Hints</dt>
                  <dd>{journey.result.hintsUsed}</dd>
                </div>
                <div>
                  <dt>Active time</dt>
                  <dd>{formatDuration(record.activeMilliseconds)}</dd>
                </div>
              </dl>
              <p>Local result only. No ranked score or automatic upload.</p>
              <p>
                Personal best for this date and version:{" "}
                {record.best?.score ?? journey.result.score} points.
              </p>
              <WorkbenchActions
                className="expedition-result-actions"
                label="Daily challenge actions"
              >
                <Button
                  variant="primary"
                  disabled={busy || Boolean(dirty)}
                  onClick={exit}
                >
                  Back to expeditions
                </Button>
                <Button disabled={busy || Boolean(dirty)} onClick={start}>
                  Replay daily challenge
                </Button>
                <Button
                  disabled={busy || Boolean(dirty)}
                  onClick={() => download()}
                >
                  Download result
                </Button>
                <Button
                  disabled={busy || Boolean(dirty)}
                  onClick={() => download(true)}
                >
                  Download result card
                </Button>
              </WorkbenchActions>
              {downloadError ? <p role="alert">{downloadError}</p> : null}
              <DailyReview challenge={challenge} journey={journey} />
            </div>
          ) : (
            <DailyStage
              key={`${record.runId}:${index}`}
              challenge={challenge}
              journey={journey}
              busy={busy || Boolean(dirty) || blocked}
              onSubmit={(answer) =>
                void persist(submitDailyAnswer(challenge, journey, answer))
              }
              onHint={() =>
                void persist(revealDailyHint(challenge, journey, 0))
              }
              onContinue={() =>
                void persist(continueDailyJourney(challenge, journey))
              }
              onExit={exit}
            />
          )
        ) : null}
        {!competitive ? (
          <details
            key={running ? "active-history" : "preview-history"}
            className="daily-history"
          >
            <summary>Daily learning history</summary>

            <dl className="daily-history-instruments">
              <div>
                <dt>Current streak</dt>
                <dd>{streak.current} days</dd>
              </div>
              <div>
                <dt>Longest</dt>
                <dd>{streak.longest} days</dd>
              </div>
              <div>
                <dt>Completed</dt>
                <dd>{streak.totalCompletedDates}</dd>
              </div>
            </dl>
            {history.some((item) => item.completed) ? (
              <ul>
                {history
                  .filter((item) => item.completed)
                  .map((item) => (
                    <li
                      key={`${item.date}:${item.contentVersion}:${item.generatorVersion}:${item.scoringVersion}`}
                    >
                      <Button
                        disabled={busy || Boolean(dirty)}
                        onClick={() => openDate(item.date)}
                      >
                        {formatDate(item.date)} · best {item.best?.score ?? 0}
                        /300
                      </Button>
                    </li>
                  ))}
              </ul>
            ) : (
              <p>
                Your completed dates will appear here. Take the next journey
                whenever you are ready.
              </p>
            )}
            <Button
              disabled={busy || Boolean(dirty)}
              onClick={() => openDate(utcDailyDate(new Date()))}
            >
              Open today’s challenge
            </Button>
          </details>
        ) : null}
      </div>
    </section>
  );
}

function DailySources({
  challenge,
  sourceIds,
}: {
  challenge: DailyChallenge;
  sourceIds?: readonly string[];
}) {
  return (
    <details className="expedition-sources">
      <summary>View daily sources</summary>
      <ul>
        {challenge.sources
          .filter((source) => !sourceIds || sourceIds.includes(source.id))
          .map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title} (opens in a new tab)
              </a>
              <span>
                {" "}
                · {source.publisher} · accessed {formatDate(source.accessedOn)}
              </span>
            </li>
          ))}
      </ul>
    </details>
  );
}
function DailyReview({
  challenge,
  journey,
}: {
  challenge: DailyChallenge;
  journey: DailyJourney;
}) {
  return (
    <section>
      <h3>Review your stages</h3>
      <ol className="expedition-review">
        {journey.result.evaluations.map((evaluation, index) => (
          <li key={challenge.stages[index].id}>
            <details>
              <summary>
                Stage {index + 1} ·{" "}
                {evaluation.correct ? "Correct" : "Not quite"} ·{" "}
                {evaluation.earnedPoints} points
              </summary>
              <p>
                Your answer:{" "}
                {answerLabel(challenge.stages[index].task, evaluation.answer)}
              </p>
              <p>
                Correct answer:{" "}
                {answerLabel(
                  challenge.stages[index].task,
                  evaluation.correctAnswer,
                )}
              </p>
              <p>{challenge.stages[index].task.explanation}</p>
              <DailySources
                challenge={challenge}
                sourceIds={challenge.stages[index].task.sourceIds}
              />
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
function DailyStage({
  challenge,
  journey,
  busy,
  onSubmit,
  onHint,
  onContinue,
  onExit,
}: {
  challenge: DailyChallenge;
  journey: DailyJourney;
  busy: boolean;
  onSubmit: (answer: string | string[]) => void;
  onHint: () => void;
  onContinue: () => void;
  onExit: () => void;
}) {
  const index =
    journey.checkpoint.attempts.length -
    (journey.checkpoint.phase === "feedback" ? 1 : 0);
  const stage = challenge.stages[index],
    task = stage.task,
    evaluation = journey.result.evaluations[index];
  const formId = useId();
  const [answer, setAnswer] = useState<string | string[]>("");
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = journey.checkpoint.phase === "feedback";
  const hinted = journey.checkpoint.currentHints.includes(0);
  const previousHint = useRef(hinted);
  const hintText = useRef<HTMLParagraphElement>(null);
  const select = (value: string | string[]) => {
    if (busy) return;
    setAnswer(value);
    if (task.type === "locate-country" && typeof value === "string")
      useExpeditionRouteStore.getState().setCandidate(value);
  };
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [feedback]);
  useEffect(() => {
    if (!busy && hinted && !previousHint.current && !feedback) {
      hintText.current?.focus({ preventScroll: true });
    }
    if (!busy) previousHint.current = hinted;
  }, [busy, hinted, feedback]);
  useEffect(() => {
    if (task.type !== "locate-country" || feedback || busy) return;
    const picked = (event: Event) => {
      const countryId = (event as CustomEvent<{ countryId: string }>).detail
        ?.countryId;
      if (countryId) setAnswer(countryId);
    };
    window.addEventListener("globeplay:expedition-country-selected", picked);
    return () =>
      window.removeEventListener(
        "globeplay:expedition-country-selected",
        picked,
      );
  }, [task.type, feedback, busy]);
  return (
    <div className="daily-stage">
      <div className="expedition-stop-bar">
        <p>
          Stage {index + 1} of 3 · {stage.id}
        </p>
      </div>
      {feedback && evaluation ? (
        <div className="expedition-feedback">
          <h3 ref={heading} tabIndex={-1}>
            {evaluation.correct ? "Correct" : "Not quite"} ·{" "}
            {evaluation.earnedPoints} points
          </h3>
          <p>Your answer: {answerLabel(task, evaluation.answer)}</p>
          <p>Correct answer: {answerLabel(task, evaluation.correctAnswer)}</p>
          <p>{task.explanation}</p>
          <DailySources challenge={challenge} sourceIds={task.sourceIds} />
          <WorkbenchActions label="Daily continuation actions">
            <Button variant="primary" disabled={busy} onClick={onContinue}>
              {index === 2 ? "See daily results" : "Continue to next stage"}
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={onExit}
            >
              Save & exit
            </Button>
          </WorkbenchActions>
        </div>
      ) : (
        <form
          id={`${formId}-answer`}
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) onSubmit(answer);
          }}
        >
          <h3 ref={heading} tabIndex={-1}>
            {task.prompt}
          </h3>
          <TaskControls
            task={task}
            answer={answer}
            onChange={select}
            preserveOptionOrder
            disabled={busy}
          />
          {hinted ? (
            <p ref={hintText} tabIndex={-1}>
              {task.hints[0].text}
            </p>
          ) : (
            <Button type="button" disabled={busy} onClick={onHint}>
              Show hint (−20 points)
            </Button>
          )}
          <DailySources challenge={challenge} sourceIds={task.sourceIds} />
          <WorkbenchActions label="Daily answer actions">
            <Button
              type="submit"
              form={`${formId}-answer`}
              variant="primary"
              disabled={busy || !answer}
            >
              Confirm daily answer
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={onExit}
            >
              Save & exit
            </Button>
          </WorkbenchActions>
        </form>
      )}
      {index > 0 ? (
        <DailyReview
          challenge={challenge}
          journey={{
            ...journey,
            result: {
              ...journey.result,
              evaluations: journey.result.evaluations.slice(0, index),
            },
          }}
        />
      ) : null}
    </div>
  );
}
