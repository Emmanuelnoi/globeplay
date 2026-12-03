"use client";
/* eslint-disable @next/next/no-img-element -- Packaged SVG flags use direct URLs covered by the offline manifest. */
import { formatCountdown } from "@/lib/format-date-time";
import { useEffect, useId, useRef, useState } from "react";
import {
  Gamepad2,
  Crosshair,
  Landmark,
  Flag,
  ChartNoAxesColumn,
  Check,
  Eraser,
  Trophy,
  Flame,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { Icon } from "@/components/ui/icon";
import { getCountryById } from "@/lib/countries/country-catalog";
import {
  DIFFICULTIES,
  QUESTION_COUNTS,
  QUIZ_MODES,
  type Difficulty,
  type QuizMode,
} from "@/lib/quiz/contracts";
import { remainingQuestionTime } from "@/lib/quiz/quiz-reducer";
import { QUESTION_TIME_LIMITS } from "@/lib/quiz/scoring";
import { useQuizStore } from "@/stores/quiz-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { QuizCountryAnswer } from "./quiz-country-answer";
import { useQuizRuntime } from "./use-quiz-runtime";
import { useQuizFeedback } from "./use-quiz-feedback";
import { LocalProgressStatus } from "@/components/workspace/local-progress-status";
import { QuizResults, QuizSavedProgress } from "./quiz-review";
import { DailyEntry } from "@/components/daily/daily-entry";
import dynamic from "next/dynamic";
const ReviewWorkbench = dynamic(
  () => import("./review-workbench").then((m) => m.ReviewWorkbench),
  {
    loading: () => (
      <section className="mode-workbench learning-dock compact-workbench">
        <h2>Review later</h2>
        <p role="status">Loading review…</p>
      </section>
    ),
  },
);
const CompetitivePlay = dynamic(
  () =>
    import("@/components/competitive/competitive-play").then(
      (module) => module.CompetitivePlay,
    ),
  { loading: () => <p role="status">Loading ranked controls…</p> },
);

export const quizModeLabels: Record<QuizMode, string> = {
  "find-country": "Find country",
  "capital-match": "Capital match",
  "flag-id": "Flag identification",
  "facts-guess": "Country facts",
};
const modeIcons = {
  "find-country": Crosshair,
  "capital-match": Landmark,
  "flag-id": Flag,
  "facts-guess": ChartNoAxesColumn,
};
const modeDescriptions = {
  "find-country": "Locate a place on the globe",
  "capital-match": "Connect countries and capitals",
  "flag-id": "Read the world through flags",
  "facts-guess": "Follow clues in country data",
};

export function QuizWorkbench({ visible = true }: { visible?: boolean }) {
  const formatId = useId();
  const progressNeedsAttention = useLocalProgressStore(
    (state) =>
      state.status === "error" || state.online === false || state.unsaved > 0,
  );
  const preferencesFailed = usePreferencesStore(
    (state) => state.status === "error",
  );
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.quiz === true,
  );
  const {
    session,
    starting,
    error,
    start,
    dispatch,
    reset,
    initialize,
    saveStatus,
    saveError,
    retrySave,
  } = useQuizStore();
  useEffect(() => {
    void initialize();
  }, [initialize]);
  const [mode, setMode] = useState<QuizMode>("find-country");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [count, setCount] = useState<(typeof QUESTION_COUNTS)[number]>(10);
  const [stopping, setStopping] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [dueReview, setDueReview] = useState(false);
  useEffect(() => {
    const openReview = () => {
      const view = new URL(window.location.href).searchParams.get("quizView");
      setDueReview(view === "due");
      setStatsOpen(view === "review");
      if (view === "review" || view === "due") {
        usePreferencesStore.getState().setCollapsed("quiz", false);
      }
    };
    openReview();
    window.addEventListener("popstate", openReview);
    return () => window.removeEventListener("popstate", openReview);
  }, []);
  const [optionsOpen, setOptionsOpen] = useState(false);
  useEffect(() => {
    if (statsOpen) {
      const body = document.getElementById("quiz-workbench-details");
      if (body) body.scrollTop = 0;
    }
  }, [statsOpen]);
  const [competitive, setCompetitive] = useState(false);
  useEffect(() => {
    const openRanked = () => {
      setStatsOpen(false);
      usePreferencesStore.getState().setCollapsed("quiz", false);
      setMode("find-country");
      setDifficulty("medium");
      setCount(10);
      setCompetitive(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("ranked");
      window.history.replaceState(null, "", url);
    };
    if (new URL(window.location.href).searchParams.get("ranked") === "quiz")
      openRanked();
    window.addEventListener("globeplay:open-ranked-quiz", openRanked);
    return () =>
      window.removeEventListener("globeplay:open-ranked-quiz", openRanked);
  }, []);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef<HTMLInputElement>(null);
  useQuizRuntime(
    visible && !collapsed && !statsOpen && !competitive && !dueReview,
  );
  const { autoNext, setAutoNext } = useQuizFeedback(
    visible &&
      !collapsed &&
      !statsOpen &&
      !competitive &&
      !stopping &&
      !dueReview,
  );
  const status = session?.status;
  const question = session?.questions[session.index];
  const id = question?.id;
  useEffect(() => {
    if (collapsed) return;
    if (status === "feedback")
      feedbackRef.current?.focus({ preventScroll: true });
    else if (
      status === "question" ||
      status === "paused" ||
      status === "completed" ||
      status === "stopped"
    )
      questionRef.current?.focus({ preventScroll: true });
    const body = questionRef.current?.closest(".quiz-workbench-body");
    if (body) body.scrollTop = 0;
  }, [status, id, collapsed]);
  const send = (type: "confirm" | "skip" | "next" | "clear") => {
    if (question) dispatch({ type, questionId: question.id, now: Date.now() });
  };
  const resetQuiz = () => {
    reset();
    setStopping(false);
    requestAnimationFrame(() => {
      const mobileSelect = document.querySelector<HTMLSelectElement>(
        ".quiz-mobile-format select",
      );
      if (mobileSelect?.getClientRects().length) mobileSelect.focus();
      else setupRef.current?.focus();
    });
  };
  const time = session
    ? remainingQuestionTime(session, session.lastEventAt)
    : 0;
  const terminal = status === "completed" || status === "stopped";
  const result = session?.results[session.index];
  const selectedLabel =
    session?.configuration.mode === "find-country" && session.selected
      ? getCountryById(session.selected)?.name
      : session?.selected;

  const stopButton = (
    <Button
      type="button"
      variant="ghost"
      className="quiz-stop"
      onClick={() => {
        setAutoNext(false);
        dispatch({ type: "pause", now: Date.now() });
        setStopping(true);
      }}
    >
      Stop quiz
    </Button>
  );

  if (dueReview)
    return (
      <ReviewWorkbench
        onExit={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete("quizView");
          window.history.replaceState(null, "", url);
          setDueReview(false);
          window.dispatchEvent(new PopStateEvent("popstate"));
          requestAnimationFrame(() =>
            document.getElementById("workspace-content")?.focus(),
          );
        }}
      />
    );

  return (
    <section
      className={`mode-workbench learning-dock compact-workbench quiz-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="quiz"
      data-collapsed={collapsed}
      data-quiz-status={status ?? "setup"}
      data-competitive={competitive}
    >
      <WorkbenchHeader
        icon={Gamepad2}
        title="Quiz Arcade"
        className="quiz-workbench-header"
        collapsed={collapsed}
        detailsId="quiz-workbench-details"
        onToggle={() =>
          usePreferencesStore.getState().setCollapsed("quiz", !collapsed)
        }
        status={
          session
            ? terminal
              ? "Finished"
              : `${session.index + 1}/${session.questions.length}`
            : null
        }
        actions={
          !collapsed && !session && !statsOpen && !competitive ? (
            <Button
              className="quiz-options-toggle"
              aria-expanded={optionsOpen}
              aria-controls="quiz-setup-options"
              onClick={() => setOptionsOpen((open) => !open)}
            >
              <Icon icon={SlidersHorizontal} size={16} /> Options
            </Button>
          ) : null
        }
      />
      <div
        id="quiz-workbench-details"
        className="quiz-workbench-body learning-dock-body"
        hidden={collapsed}
      >
        {statsOpen ? (
          <QuizSavedProgress
            expanded
            showRecoveries={false}
            showRibbon={false}
            onCloseStats={() => {
              setStatsOpen(false);
              const url = new URL(window.location.href);
              if (url.searchParams.has("quizView")) {
                url.searchParams.delete("quizView");
                window.history.replaceState(null, "", url);
              }
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLButtonElement>(".quiz-view-stats")
                  ?.focus(),
              );
            }}
          />
        ) : competitive ? (
          <CompetitivePlay
            kind="quiz"
            mode={mode}
            onExit={() => setCompetitive(false)}
          />
        ) : !session ? (
          <div className="quiz-learning-setup">
            <form
              id={`${formatId}-setup`}
              className="quiz-session-builder"
              onSubmit={(event) => {
                event.preventDefault();
                void start({
                  mode,
                  difficulty,
                  questionCount: count,
                  seed: crypto.randomUUID(),
                });
              }}
            >
              <label className="quiz-mobile-select quiz-mobile-format">
                Format
                <select
                  aria-label="Quiz format"
                  value={mode}
                  disabled={starting}
                  onChange={(event) => setMode(event.target.value as QuizMode)}
                >
                  {QUIZ_MODES.map((value) => (
                    <option key={value} value={value}>
                      {quizModeLabels[value]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="quiz-skill-picker">
                <fieldset className="quiz-format-picker" disabled={starting}>
                  <legend>Choose a geography skill</legend>
                  <div className="quiz-format-options">
                    {QUIZ_MODES.map((value) => (
                      <label
                        key={value}
                        className="quiz-format-option"
                        data-selected={mode === value}
                      >
                        <input
                          ref={mode === value ? setupRef : undefined}
                          type="radio"
                          name="quiz-format"
                          value={value}
                          aria-label={quizModeLabels[value]}
                          aria-describedby={`${formatId}-${value}-hint`}
                          checked={mode === value}
                          onChange={() => setMode(value)}
                        />
                        <Icon icon={modeIcons[value]} size={22} />
                        <span>
                          <strong>{quizModeLabels[value]}</strong>
                          <small
                            className="sr-only"
                            id={`${formatId}-${value}-hint`}
                          >
                            {modeDescriptions[value]}
                          </small>
                        </span>
                        {mode === value ? (
                          <Icon icon={Check} size={16} />
                        ) : null}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className="quiz-session-summary">
                <div className="quiz-setup-fields">
                  <label className="quiz-mobile-select quiz-mobile-difficulty">
                    Difficulty
                    <select
                      aria-label="Quiz difficulty"
                      value={difficulty}
                      disabled={starting}
                      onChange={(event) =>
                        setDifficulty(event.target.value as Difficulty)
                      }
                    >
                      {DIFFICULTIES.map((value) => (
                        <option key={value} value={value}>
                          {value[0].toUpperCase() + value.slice(1)} ·{" "}
                          {QUESTION_TIME_LIMITS[value] / 1000}s
                        </option>
                      ))}
                    </select>
                  </label>
                  <fieldset
                    className="quiz-difficulty-picker"
                    disabled={starting}
                  >
                    <legend>Difficulty</legend>
                    <div className="quiz-difficulty-options">
                      {DIFFICULTIES.map((value) => (
                        <label key={value} data-selected={difficulty === value}>
                          <input
                            type="radio"
                            name="difficulty"
                            value={value}
                            checked={difficulty === value}
                            aria-label={value[0].toUpperCase() + value.slice(1)}
                            onChange={() => setDifficulty(value)}
                          />
                          <span>
                            {value[0].toUpperCase() + value.slice(1)}
                            <small>
                              {QUESTION_TIME_LIMITS[value] / 1_000}s
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="quiz-count-control">
                    <label htmlFor={`${formatId}-count`}>
                      Questions <strong>{count}</strong>
                    </label>
                    <input
                      id={`${formatId}-count`}
                      type="range"
                      min={5}
                      max={20}
                      step={5}
                      aria-label="Question count"
                      value={count}
                      disabled={starting}
                      onChange={(event) =>
                        setCount(Number(event.target.value) as typeof count)
                      }
                    />
                    <div className="quiz-count-marks" aria-hidden="true">
                      {QUESTION_COUNTS.map((value) => (
                        <span key={value}>{value}</span>
                      ))}
                    </div>
                  </div>
                </div>
                {error ? <p role="alert">{error}</p> : null}
                <WorkbenchActions label="Quiz setup actions">
                  <label className="quiz-auto-next">
                    <input
                      type="checkbox"
                      checked={autoNext}
                      onChange={(event) => setAutoNext(event.target.checked)}
                    />
                    Auto-next
                  </label>
                  <Button
                    type="submit"
                    form={`${formatId}-setup`}
                    variant="primary"
                    disabled={starting}
                  >
                    {starting ? "Preparing quiz…" : "Start quiz"}
                  </Button>
                </WorkbenchActions>
              </div>
            </form>
            <div
              className="quiz-setup-toolbar"
              id="quiz-setup-options"
              data-expanded={optionsOpen}
            >
              <QuizSavedProgress
                showRibbon={false}
                onOpenStats={() => setStatsOpen(true)}
              />
              <DailyEntry compact />
            </div>
          </div>
        ) : terminal ? (
          <div className="quiz-terminal">
            <h3 ref={questionRef} tabIndex={-1}>
              {status === "completed" ? "Quiz complete" : "Quiz stopped"}
            </h3>
            <QuizResults
              session={session}
              onReset={resetQuiz}
              onOpenStats={() => setStatsOpen(true)}
            />
          </div>
        ) : question ? (
          <>
            <div className="quiz-answer-progress">
              <span>
                {session.results.length} of {session.questions.length} answered
              </span>
              <progress
                aria-label="Questions answered"
                value={session.results.length}
                max={session.questions.length}
              />
            </div>
            <div className="quiz-hud" aria-label="Quiz score and time">
              <span>
                <Icon icon={Trophy} size={16} />
                <span className="sr-only">Score </span>
                <strong>{session.score}</strong>
              </span>
              <span>
                <Icon icon={Flame} size={16} />
                <span className="sr-only">Streak </span>
                <strong>{session.streak}</strong>
              </span>
              <span
                className="quiz-clock"
                role="timer"
                aria-live="off"
                aria-label="Time remaining"
                data-urgency={
                  status === "question" && time <= 5_000
                    ? "danger"
                    : status === "question" && time <= 10_000
                      ? "warning"
                      : "normal"
                }
              >
                <svg viewBox="0 0 56 56" aria-hidden="true">
                  <circle className="quiz-clock-track" cx="28" cy="28" r="24" />
                  <circle
                    className="quiz-clock-arc"
                    cx="28"
                    cy="28"
                    r="24"
                    pathLength="100"
                    strokeDasharray={`${(100 * time) / QUESTION_TIME_LIMITS[session.configuration.difficulty]} 100`}
                  />
                </svg>
                <span>
                  {formatCountdown(time)}
                  <small>s</small>
                </span>
              </span>
              <span>
                {session.configuration.practice ? "Practice · " : ""}
                {quizModeLabels[session.configuration.mode]} ·{" "}
                {session.configuration.difficulty}
              </span>
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {status === "question" && time > 0 && time <= 10_000
                ? "Ten seconds or less remaining."
                : ""}
            </p>
            <div className="quiz-question-row">
              {question.type === "flag-id" ? (
                <img
                  className="quiz-flag"
                  src={`/flags/${question.metadata.flagCode!.toLowerCase()}.svg`}
                  alt="Flag to identify"
                  width={96}
                  height={64}
                />
              ) : null}
              <h3 ref={questionRef} tabIndex={-1} id="quiz-question-title">
                {question.prompt}
              </h3>
            </div>
            {status === "question" || status === "paused" ? (
              <p className="geography-layer-note">
                Geography layers are hidden during quizzes. Explore layers after
                answering.
              </p>
            ) : null}
            {status === "paused" ? (
              <div className="quiz-paused">
                <p>Quiz paused. Your answer is kept; the timer is stopped.</p>
                {!stopping ? (
                  <WorkbenchActions label="Paused quiz actions">
                    <Button
                      variant="primary"
                      onClick={() =>
                        dispatch({ type: "resume", now: Date.now() })
                      }
                    >
                      Resume quiz
                    </Button>
                    {stopButton}
                  </WorkbenchActions>
                ) : null}
              </div>
            ) : status === "feedback" && result ? (
              <div
                ref={feedbackRef}
                tabIndex={-1}
                className="quiz-feedback"
                role="status"
                aria-live="polite"
              >
                <p>
                  <strong>
                    {result.outcome === "timeout"
                      ? "Time’s up"
                      : result.outcome === "skipped"
                        ? "Skipped"
                        : result.isCorrect
                          ? "Correct"
                          : "Not quite"}
                  </strong>{" "}
                  · {result.pointsEarned} points
                </p>
                {!result.isCorrect ? (
                  <p>
                    Correct answer:{" "}
                    {getCountryById(result.correctAnswer)?.name ??
                      result.correctAnswer}
                  </p>
                ) : null}
                <p>{question.explanation}</p>
                {!stopping ? (
                  <WorkbenchActions label="Quiz feedback actions">
                    <Button variant="primary" onClick={() => send("next")}>
                      {session.index === session.questions.length - 1
                        ? "Finish quiz"
                        : "Next question"}
                    </Button>
                    {stopButton}
                  </WorkbenchActions>
                ) : null}
              </div>
            ) : (
              <>
                {question.type === "find-country" ? (
                  <QuizCountryAnswer
                    key={question.id}
                    disabled={status !== "question"}
                  />
                ) : (
                  <fieldset
                    className="quiz-choices"
                    aria-labelledby="quiz-question-title"
                  >
                    <legend className="sr-only">Answer choices</legend>
                    {question.choices!.map((answer, index) => (
                      <label
                        className="quiz-choice"
                        key={answer}
                        data-selected={session.selected === answer}
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={answer}
                          checked={session.selected === answer}
                          onChange={() =>
                            dispatch({
                              type: "select",
                              questionId: question.id,
                              answer,
                              now: Date.now(),
                            })
                          }
                        />
                        <span className="quiz-choice-index" aria-hidden="true">
                          {index + 1}
                        </span>
                        <span>{answer}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
                <p className="quiz-candidate" role="status" aria-live="polite">
                  {selectedLabel
                    ? `Selected: ${selectedLabel}`
                    : "Choose an answer, then confirm."}
                </p>
                <WorkbenchActions
                  className="quiz-actions"
                  label="Quiz answer actions"
                >
                  <Button
                    variant="primary"
                    disabled={!session.selected}
                    onClick={() => send("confirm")}
                  >
                    Confirm answer
                  </Button>
                  <details className="workbench-secondary-actions">
                    <summary>More actions</summary>
                    <div className="workbench-secondary-actions-panel">
                      <Button
                        variant="ghost"
                        disabled={!session.selected || status !== "question"}
                        onClick={() => send("clear")}
                      >
                        <Icon icon={Eraser} size={16} />
                        Clear answer
                      </Button>
                      <Button onClick={() => send("skip")}>
                        Skip question
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          dispatch({ type: "pause", now: Date.now() })
                        }
                      >
                        Pause quiz
                      </Button>
                      {stopButton}
                    </div>
                  </details>
                </WorkbenchActions>
              </>
            )}
            <label className="quiz-auto-next">
              <input
                type="checkbox"
                checked={autoNext}
                onChange={(event) => setAutoNext(event.target.checked)}
              />
              Auto-next
            </label>
            {stopping ? (
              <WorkbenchActions
                className="quiz-stop-confirm"
                label="Confirm stopping quiz"
              >
                <p>Stop this quiz? This session will not count as completed.</p>
                <Button
                  onClick={() => {
                    dispatch({ type: "stop", now: Date.now() });
                    setStopping(false);
                  }}
                >
                  Yes, stop quiz
                </Button>
                <Button
                  onClick={() => {
                    setStopping(false);
                    dispatch({ type: "resume", now: Date.now() });
                  }}
                >
                  Keep playing
                </Button>
              </WorkbenchActions>
            ) : null}
          </>
        ) : null}
        <div
          role="status"
          data-quiz-save={saveStatus}
          className={`quiz-save-notice${saveStatus === "saved" ? " sr-only" : ""}`}
        >
          {saveStatus === "saving"
            ? "Saving quiz on this device…"
            : saveStatus === "loading"
              ? "Checking saved quizzes…"
              : saveStatus === "saved"
                ? "Saved on this device · cloud sync not connected"
                : saveError}
          {saveStatus === "error" ? (
            <Button onClick={() => void retrySave()}>Retry quiz save</Button>
          ) : null}
        </div>
        <div
          className={
            progressNeedsAttention || preferencesFailed ? undefined : "sr-only"
          }
        >
          <LocalProgressStatus />
        </div>
      </div>
    </section>
  );
}
