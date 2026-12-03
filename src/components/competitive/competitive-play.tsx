"use client";
/* eslint-disable @next/next/no-img-element -- Same packaged SVG flags as local quiz. */
import { formatDate, formatCountdown } from "@/lib/format-date-time";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import { useAccount } from "@/components/account/use-account";
import {
  getCountryById,
  COUNTRY_CATALOG,
  normalizeCountryQuery,
  resolveCountry,
  searchCountries,
} from "@/lib/countries/country-catalog";
import {
  competitivePointerKey,
  competitiveStatus,
  readCompetitivePointer,
  saveCompetitivePointer,
  sendCompetitiveRequest,
  type CompetitiveKind,
  type CompetitiveView,
  type DailyView,
  type QuizView,
} from "@/lib/rankings/browser-competitive";
import type { QuizMode } from "@/lib/quiz/contracts";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { captureProductEvent } from "@/lib/observability";

export function CompetitivePlay({
  kind,
  mode = "find-country",
  onExit,
  identityChanged = false,
}: {
  kind: CompetitiveKind;
  mode?: QuizMode;
  onExit: () => void;
  identityChanged?: boolean;
}) {
  const account = useAccount();
  const currentActor =
    account.status === "ready" ? (account.user?.id ?? null) : null;
  const actorRef = useRef(currentActor);
  const [availability, setAvailability] = useState<{
    actor: string | null;
    value: boolean;
  } | null>(null);
  const available =
    availability?.actor === currentActor ? availability.value : null;
  const [hasPending, setHasPending] = useState(false);
  const [consent, setConsent] = useState(false);
  const [actor, setActor] = useState<string | null>(null);
  const [run, setRun] = useState<CompetitiveView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const pending = useRef<{
    actor: string;
    payload: Readonly<Record<string, unknown>>;
  } | null>(null);
  const generation = useRef(0);
  const mounted = useRef(true);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const date = new Date().toISOString().slice(0, 10);
  const pointerKey = currentActor
    ? competitivePointerKey(
        currentActor,
        kind,
        kind === "daily" ? "daily" : mode,
      )
    : null;
  const changed = identityChanged || (actor !== null && actor !== currentActor);
  const visibleRun = !changed ? run : null;
  const visiblePhase = visibleRun?.phase;
  useEffect(() => {
    const controller = new AbortController();
    actorRef.current = currentActor;
    useExpeditionRouteStore.getState().setCandidate(null);
    useExpeditionRouteStore.getState().setPicking(false);
    generation.current++;
    void competitiveStatus(controller.signal)
      .then((status) => {
        if (controller.signal.aborted) return;
        setAvailability({
          actor: currentActor,
          value: status[kind] && status.signedIn && Boolean(currentActor),
        });
        setConsent(false);
        setResumeId(pointerKey ? readCompetitivePointer(pointerKey) : null);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailability({ actor: currentActor, value: false });
      });
    return () => {
      controller.abort();
    };
  }, [pointerKey, kind, currentActor, refresh]);
  useEffect(() => {
    mounted.current = true;
    const before = (event: BeforeUnloadEvent) => {
      if (pending.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", before);
    return () => {
      mounted.current = false;
      window.removeEventListener("beforeunload", before);
      useExpeditionRouteStore.getState().setProgressState(false, false);
      useExpeditionRouteStore.getState().setPicking(false);
      useExpeditionRouteStore.getState().setCandidate(null);
    };
  }, []);
  useEffect(() => {
    if (!visiblePhase || visiblePhase === "complete")
      heading.current?.focus({ preventScroll: true });
  }, [visiblePhase]);
  const send = async (
    payload: Readonly<Record<string, unknown>>,
    pinned = currentActor,
  ) => {
    if (lock.current || !pinned || actorRef.current !== pinned || changed)
      return;
    lock.current = true;
    const issued = ++generation.current;
    pending.current = { actor: pinned, payload };
    setHasPending(true);
    setActor(pinned);
    setBusy(true);
    setError("");
    useExpeditionRouteStore.getState().setProgressState(true, true);
    try {
      const response = await sendCompetitiveRequest(kind, payload);
      if (
        !mounted.current ||
        generation.current !== issued ||
        actorRef.current !== pinned
      )
        return;
      if (kind === "quiz" && "mode" in response && response.mode !== mode)
        throw new Error("Unexpected ranked quiz format.");
      pending.current = null;
      setHasPending(false);
      if (
        response.phase === "answering" &&
        (!run ||
          run.phase !== "answering" ||
          reachedTaskId(response) !== reachedTaskId(run))
      ) {
        useExpeditionRouteStore.getState().setCandidate(null);
      } else if (
        "mode" in response &&
        response.phase === "feedback" &&
        response.feedback
      ) {
        useExpeditionRouteStore
          .getState()
          .setCandidate(response.feedback.countryId);
      }
      setRun(response);
      const actionName =
        response.phase === "complete"
          ? "completed"
          : payload.operation === "issue"
            ? "started"
            : payload.operation === "resume"
              ? "resumed"
              : null;
      if (actionName)
        captureProductEvent(
          kind === "daily"
            ? {
                name: "daily_journey",
                action: actionName,
                source: "competitive",
                challengeVersion: 1,
              }
            : {
                name: "competitive_quiz",
                action: actionName,
                mode,
                scoringVersion: 1,
              },
        );
      setResumeId(response.id);
      const key = competitivePointerKey(
        pinned,
        kind,
        kind === "daily" ? "daily" : mode,
      );
      const saved = saveCompetitivePointer(key, response.id);
      if (!saved)
        setError(
          "The server saved this run, but this browser could not retain its resume pointer. Keep this tab open to finish.",
        );
      useExpeditionRouteStore
        .getState()
        .setProgressState(response.phase !== "complete", false);
    } catch (reason) {
      if (mounted.current && actorRef.current === pinned)
        setError(
          reason instanceof Error
            ? reason.message
            : "Ranked play is unavailable.",
        );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const action = (value: Record<string, unknown>) => {
    if (visibleRun && !pending.current)
      void send(
        Object.freeze({
          operation: "action",
          runId: visibleRun.id,
          expectedRevision: visibleRun.revision,
          requestId: crypto.randomUUID(),
          action: Object.freeze(value),
        }),
      );
  };
  const exit = () => {
    if (busy) return;
    pending.current = null;
    setHasPending(false);
    generation.current++;
    useExpeditionRouteStore.getState().setProgressState(false, false);
    onExit();
  };
  return (
    <section
      className="competitive-play expedition-preview"
      aria-label={`Ranked ${kind === "daily" ? "Daily" : "quiz"} play`}
      aria-busy={busy}
    >
      <h3 ref={heading} tabIndex={-1}>
        {visibleRun
          ? visibleRun.phase === "complete"
            ? "Server-accepted result"
            : `Ranked ${kind === "daily" ? "Daily" : "quiz"}`
          : "Optional ranked play"}
      </h3>
      <p className="competitive-status">
        Online, server-issued play · {formatDate(visibleRun?.date ?? date)} UTC.
        Local practice remains separate.
      </p>
      {changed ? (
        <p role="alert">
          Your account changed. The original request is retained and will not be
          sent as another account. Return to the original account to retry, or
          explicitly discard and exit.
        </p>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      {hasPending && !busy ? (
        <WorkbenchActions
          className="expedition-result-actions"
          label="Ranked play actions"
        >
          <Button
            disabled={changed || !currentActor}
            onClick={() =>
              pending.current &&
              void send(pending.current.payload, pending.current.actor)
            }
          >
            Retry exact ranked request
          </Button>
          {resumeId ? (
            <Button
              disabled={changed || !currentActor}
              onClick={() => {
                pending.current = null;
                void send(
                  Object.freeze({ operation: "resume", runId: resumeId }),
                );
              }}
            >
              Discard pending action and resume server state
            </Button>
          ) : null}
          <Button onClick={exit}>
            Discard pending request and exit to local practice
          </Button>
        </WorkbenchActions>
      ) : null}
      {!visibleRun && !changed && !hasPending ? (
        <>
          <p>
            Ranked play stores this new run on the server and may publish its
            result under an Explorer pseudonym. It never uploads local quiz
            history. Quiz questions use a 45-second server clock; hidden tabs do
            not pause ranked time. Interrupted runs may expire.
          </p>
          {available === null ? (
            <p role="status">Checking ranked availability…</p>
          ) : !available ? (
            <>
              <p role="status">
                Ranked play is unavailable or you are not signed in. Local
                practice is unchanged.
              </p>
              <Button onClick={() => setRefresh((value) => value + 1)}>
                Check ranked availability
              </Button>
            </>
          ) : (
            <>
              <label className="competitive-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                I agree to server storage of this ranked run and public
                pseudonymous results.
              </label>
              <WorkbenchActions
                className="expedition-result-actions"
                label="Ranked play actions"
              >
                <Button
                  variant="primary"
                  disabled={!consent || busy}
                  onClick={() =>
                    currentActor &&
                    void send(
                      Object.freeze({
                        operation: "issue",
                        consent: true,
                        expectedUserId: currentActor,
                        ...(kind === "quiz" ? { mode } : {}),
                      }),
                    )
                  }
                >
                  Start ranked {kind === "daily" ? "Daily" : "quiz"}
                </Button>
                {resumeId ? (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void send(
                        Object.freeze({ operation: "resume", runId: resumeId }),
                      )
                    }
                  >
                    Resume server-issued run
                  </Button>
                ) : null}
              </WorkbenchActions>
            </>
          )}
        </>
      ) : null}
      {visibleRun ? (
        <CompetitiveTask
          key={`${visibleRun.id}:${visibleRun.phase}:${reachedTaskId(visibleRun)}`}
          kind={kind}
          run={visibleRun}
          disabled={busy || hasPending}
          actionsHidden={hasPending}
          onAction={action}
        />
      ) : null}
      {!hasPending ? (
        <Button disabled={busy} onClick={exit}>
          {visibleRun ? "Exit ranked play" : "Back to local practice"}
        </Button>
      ) : null}
    </section>
  );
}

function CompetitiveTask({
  kind,
  run,
  disabled,
  actionsHidden,
  onAction,
}: {
  kind: CompetitiveKind;
  run: CompetitiveView;
  disabled: boolean;
  actionsHidden: boolean;
  onAction: (action: Record<string, unknown>) => void;
}) {
  const daily = kind === "daily" ? (run as DailyView) : null;
  const quiz = kind === "quiz" ? (run as QuizView) : null;
  const task = daily?.task?.task;
  const question = quiz?.question;
  const locating =
    task?.type === "locate-country" || question?.type === "find-country";
  const [answer, setAnswer] = useState("");
  const [query, setQuery] = useState("");
  const serverRemaining = quiz?.remainingMilliseconds ?? 0;
  const [remaining, setRemaining] = useState(serverRemaining);
  useEffect(() => {
    if (!quiz || quiz.phase !== "answering") return;
    const started = Date.now();
    const timer = window.setInterval(
      () => setRemaining(Math.max(0, serverRemaining - (Date.now() - started))),
      250,
    );
    return () => window.clearInterval(timer);
  }, [serverRemaining, quiz]);
  const id = useId();
  const taskHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    taskHeading.current?.focus({ preventScroll: true });
  }, [run.phase]);
  const select = (value: string) => {
    if (!disabled) {
      setAnswer(value);
      const matchingCapitals =
        quiz?.mode === "capital-match"
          ? COUNTRY_CATALOG.filter(
              (country) =>
                normalizeCountryQuery(country.capital) ===
                normalizeCountryQuery(value),
            )
          : [];
      const country =
        resolveCountry(value) ??
        (matchingCapitals.length === 1 ? matchingCapitals[0] : null);
      useExpeditionRouteStore.getState().setCandidate(country?.id ?? null);
    }
  };
  useEffect(() => {
    const store = useExpeditionRouteStore.getState();
    store.setPicking(locating && run.phase === "answering" && !disabled);
    const picked = (event: Event) => {
      const country = (event as CustomEvent<{ countryId: string }>).detail
        ?.countryId;
      if (country && getCountryById(country) && !disabled) setAnswer(country);
    };
    if (locating)
      window.addEventListener("globeplay:expedition-country-selected", picked);
    return () => {
      store.setPicking(false);
      window.removeEventListener(
        "globeplay:expedition-country-selected",
        picked,
      );
    };
  }, [locating, disabled, run.phase]);
  if (run.phase === "complete" && run.result)
    return (
      <>
        <dl className="expedition-result-metrics">
          <div>
            <dt>Accepted score</dt>
            <dd>{run.result.score}</dd>
          </div>
          <div>
            <dt>Correct answers</dt>
            <dd>
              {run.result.correctAnswers}/{run.result.totalQuestions}
            </dd>
          </div>
        </dl>
        <p>
          This result was accepted by the server. Rankings may be unavailable
          until their deployment is enabled.
        </p>
      </>
    );
  const feedback = daily?.feedback;
  if (run.phase === "feedback")
    return (
      <div className="expedition-feedback">
        <h4 ref={taskHeading} tabIndex={-1}>
          {feedback
            ? feedback.correct
              ? "Correct"
              : "Not quite"
            : quiz?.feedback?.isCorrect
              ? "Correct"
              : "Not quite"}
        </h4>
        <p>
          Your answer:{" "}
          {feedback
            ? label(feedback.answer)
            : label(quiz?.feedback?.answer ?? "Skipped or timed out")}
        </p>
        <p>
          Correct answer:{" "}
          {feedback
            ? label(feedback.correctAnswer)
            : label(quiz?.feedback?.correctAnswer ?? "")}
        </p>
        <p>{feedback?.explanation ?? quiz?.feedback?.explanation}</p>
        <p>{feedback?.earnedPoints ?? quiz?.feedback?.pointsEarned} points</p>
        {!actionsHidden ? (
          <WorkbenchActions label="Ranked continuation actions">
            <Button
              variant="primary"
              disabled={disabled}
              onClick={() => onAction({ type: "continue" })}
            >
              Continue ranked run
            </Button>
          </WorkbenchActions>
        ) : null}
      </div>
    );
  const options =
    task && "options" in task
      ? task.options
      : question?.choices?.map((value) => ({ id: value, label: value }));
  const results = query.trim() ? searchCountries(query, 6) : [];
  return (
    <form
      id={`${id}-answer`}
      onSubmit={(event) => {
        event.preventDefault();
        if (answer && !disabled)
          onAction({
            type: "answer",
            ...(daily?.task ? { stageId: daily.task.id } : {}),
            answer,
          });
      }}
    >
      <p>
        {daily
          ? `Stage ${daily.completedStages + 1} of 3`
          : `Question ${(quiz?.index ?? 0) + 1} of 10`}
      </p>
      {quiz ? (
        <>
          <p role="timer" aria-live="off">
            About {formatCountdown(remaining)}s remaining · server clock decides
            scoring
          </p>
          {remaining === 0 ? (
            <p>
              Time is up on this display. Confirm or skip so the server can
              verify the timeout; local time is not scoring proof.
            </p>
          ) : null}
        </>
      ) : null}
      {question?.flagCode ? (
        <img
          src={`/flags/${question.flagCode.toLowerCase()}.svg`}
          alt="Flag to identify"
          width={96}
          height={64}
        />
      ) : null}
      <h4 ref={taskHeading} tabIndex={-1}>
        {task?.prompt ?? question?.prompt}
      </h4>
      {task?.type === "compare-insight" && task.measurements ? (
        <dl>
          {task.measurements.map((item) => (
            <div key={item.countryId}>
              <dt>{item.label}</dt>
              <dd>
                {item.value} {item.unit}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {locating ? (
        <div className="quiz-country-search">
          <label htmlFor={id}>Choose a country by name</label>
          <input
            id={id}
            type="search"
            value={query}
            disabled={disabled}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (results[0]) select(results[0].id);
              }
            }}
          />
          <ul className="quiz-country-results">
            {results.map((country) => (
              <li key={country.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => select(country.id)}
                >
                  {country.name}
                </button>
              </li>
            ))}
          </ul>
          <p>Selected: {getCountryById(answer)?.name ?? "None"}</p>
        </div>
      ) : (
        <fieldset disabled={disabled} className="quiz-options">
          <legend className="sr-only">Choose an answer</legend>
          {options?.map((option) => (
            <label key={option.id}>
              <input
                type="radio"
                name={id}
                value={option.id}
                checked={answer === option.id}
                onChange={() => select(option.id)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      )}
      {daily?.task ? (
        daily.task.hint ? (
          <p>{daily.task.hint}</p>
        ) : (
          <Button
            type="button"
            disabled={disabled}
            onClick={() => onAction({ type: "hint", stageId: daily.task!.id })}
          >
            Show ranked hint (−20 points)
          </Button>
        )
      ) : null}
      {!actionsHidden ? (
        <WorkbenchActions
          className="expedition-result-actions"
          label="Ranked answer actions"
        >
          <Button
            type="submit"
            form={`${id}-answer`}
            variant="primary"
            disabled={disabled || !answer}
          >
            Confirm ranked answer
          </Button>
          {quiz ? (
            <Button
              type="button"
              disabled={disabled}
              onClick={() => onAction({ type: "skip" })}
            >
              Skip ranked question
            </Button>
          ) : null}
        </WorkbenchActions>
      ) : null}
      {daily?.sources.length ? (
        <details>
          <summary>View ranked Daily sources</summary>
          <ul>
            {daily.sources.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>{" "}
                · {source.publisher} · accessed {formatDate(source.accessedOn)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </form>
  );
}
function label(value: string | string[]) {
  return Array.isArray(value)
    ? value.join(" → ")
    : (getCountryById(value)?.name ?? value);
}
function reachedTaskId(run: CompetitiveView) {
  return "completedStages" in run
    ? (run.task?.id ?? String(run.completedStages))
    : (run.question?.id ?? String(run.index));
}
