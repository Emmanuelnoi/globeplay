"use client";
/* eslint-disable @next/next/no-img-element -- Packaged SVG flags use direct URLs covered by the offline manifest. */
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { usePreferencesStore } from "@/stores/preferences-store";
import { QuizCountryAnswer } from "./quiz-country-answer";
import { useQuizRuntime } from "./use-quiz-runtime";
import { LocalProgressStatus } from "@/components/workspace/local-progress-status";
import { QuizResults, QuizSavedProgress } from "./quiz-review";
import { DailyEntry } from "@/components/daily/daily-entry";
import dynamic from "next/dynamic";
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
const modeHints: Record<QuizMode, string> = {
  "find-country":
    "Locate a country on the globe, or use country search to answer.",
  "capital-match": "Match each country to its capital.",
  "flag-id": "Identify the country from its flag.",
  "facts-guess":
    "Compare packaged country facts and choose the best answer among the options.",
};

export function QuizWorkbench() {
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
  const [competitive, setCompetitive] = useState(false);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef<HTMLSelectElement>(null);
  useQuizRuntime(!collapsed);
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
  const send = (type: "confirm" | "skip" | "next") => {
    if (question) dispatch({ type, questionId: question.id, now: Date.now() });
  };
  const resetQuiz = () => {
    reset();
    setStopping(false);
    requestAnimationFrame(() => setupRef.current?.focus());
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

  return (
    <section
      className={`mode-workbench quiz-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="quiz"
      data-collapsed={collapsed}
      data-quiz-status={status ?? "setup"}
      data-competitive={competitive}
    >
      <div className="quiz-workbench-header">
        <div className="workbench-title-row">
          <Icon icon={Gamepad2} size={22} />
          <h2 id="workbench-title">Quiz Arcade</h2>
        </div>
        {session ? (
          <span className="quiz-header-progress">
            {terminal
              ? "Finished"
              : `${session.index + 1}/${session.questions.length}`}
          </span>
        ) : null}
        <button
          type="button"
          className="workbench-toggle"
          aria-expanded={!collapsed}
          aria-controls="quiz-workbench-details"
          aria-label={`${collapsed ? "Expand" : "Collapse"} Quiz Arcade workbench`}
          onClick={() =>
            usePreferencesStore.getState().setCollapsed("quiz", !collapsed)
          }
        >
          <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
        </button>
      </div>
      <div
        id="quiz-workbench-details"
        className="quiz-workbench-body"
        hidden={collapsed}
      >
        {competitive ? (
          <CompetitivePlay
            kind="quiz"
            mode={mode}
            onExit={() => setCompetitive(false)}
          />
        ) : !session ? (
          <div>
            <form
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
              <div className="quiz-setup-fields">
                <label>
                  Quiz format
                  <select
                    ref={setupRef}
                    value={mode}
                    disabled={starting}
                    onChange={(event) =>
                      setMode(event.target.value as QuizMode)
                    }
                  >
                    {QUIZ_MODES.map((value) => (
                      <option key={value} value={value}>
                        {quizModeLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Difficulty
                  <select
                    value={difficulty}
                    disabled={starting}
                    onChange={(event) =>
                      setDifficulty(event.target.value as Difficulty)
                    }
                  >
                    {DIFFICULTIES.map((value) => (
                      <option key={value} value={value}>
                        {value[0].toUpperCase() + value.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Question count
                  <select
                    value={count}
                    disabled={starting}
                    onChange={(event) =>
                      setCount(Number(event.target.value) as typeof count)
                    }
                  >
                    {QUESTION_COUNTS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="quiz-hint">
                {modeHints[mode]} {QUESTION_TIME_LIMITS[difficulty] / 1_000}s
                per question. Hidden tabs pause; resume when ready.
              </p>
              {error ? <p role="alert">{error}</p> : null}
              <Button type="submit" variant="primary" disabled={starting}>
                {starting ? "Preparing quiz…" : "Start quiz"}
              </Button>
            </form>
            {difficulty === "medium" && count === 10 ? (
              <Button
                type="button"
                disabled={starting}
                onClick={() => setCompetitive(true)}
              >
                Explore optional ranked quiz
              </Button>
            ) : (
              <p>
                Optional ranked play uses Medium difficulty and 10 questions.
                Other formats remain local learning.
              </p>
            )}
            <QuizSavedProgress />
            <DailyEntry />
          </div>
        ) : terminal ? (
          <div className="quiz-terminal">
            <h3 ref={questionRef} tabIndex={-1}>
              {status === "completed" ? "Quiz complete" : "Quiz stopped"}
            </h3>
            <QuizResults session={session} onReset={resetQuiz} />
          </div>
        ) : question ? (
          <>
            <div className="quiz-hud" aria-label="Quiz score and time">
              <span>
                Score <strong>{session.score}</strong>
              </span>
              <span>
                Streak <strong>{session.streak}</strong>
              </span>
              <span role="timer" aria-live="off" aria-label="Time remaining">
                {Math.ceil(time / 1_000)}s
              </span>
              <span>
                {session.configuration.practice ? "Practice · " : ""}
                {quizModeLabels[session.configuration.mode]} ·{" "}
                {session.configuration.difficulty}
              </span>
            </div>
            <progress
              className="quiz-time-progress"
              aria-label="Question time remaining"
              value={time}
              max={QUESTION_TIME_LIMITS[session.configuration.difficulty]}
            />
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
            {status === "paused" ? (
              <div className="quiz-paused">
                <p>Quiz paused. Your answer is kept; the timer is stopped.</p>
                <Button
                  variant="primary"
                  onClick={() => dispatch({ type: "resume", now: Date.now() })}
                >
                  Resume quiz
                </Button>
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
                <p>{question.explanation}</p>
                <Button variant="primary" onClick={() => send("next")}>
                  {session.index === session.questions.length - 1
                    ? "Finish quiz"
                    : "Next question"}
                </Button>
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
                <div className="quiz-actions">
                  <Button
                    variant="primary"
                    disabled={!session.selected}
                    onClick={() => send("confirm")}
                  >
                    Confirm answer
                  </Button>
                  <Button onClick={() => send("skip")}>Skip question</Button>
                  <Button
                    variant="ghost"
                    onClick={() => dispatch({ type: "pause", now: Date.now() })}
                  >
                    Pause quiz
                  </Button>
                </div>
              </>
            )}
            {stopping ? (
              <div
                className="quiz-stop-confirm"
                role="group"
                aria-label="Confirm stopping quiz"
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
              </div>
            ) : (
              <button
                type="button"
                className="quiz-stop"
                onClick={() => {
                  dispatch({ type: "pause", now: Date.now() });
                  setStopping(true);
                }}
              >
                Stop quiz
              </button>
            )}
          </>
        ) : null}
        <div
          className="quiz-save-notice"
          role="status"
          data-quiz-save={saveStatus}
        >
          {saveStatus === "saving"
            ? "Saving quiz on this device…"
            : saveStatus === "loading"
              ? "Checking saved quizzes…"
              : saveStatus === "saved"
                ? "Quiz saved on this device. Reload recovery pauses at the last checkpoint (up to 5 seconds of active time may be lost). Cloud sync is not connected."
                : saveError}
          {saveStatus === "error" ? (
            <Button onClick={() => void retrySave()}>Retry quiz save</Button>
          ) : null}
        </div>
        <div
          className="quiz-exploration-progress"
          role="group"
          aria-label="Exploration progress"
        >
          <span className="quiz-hint">Exploration progress</span>
          <LocalProgressStatus />
        </div>
      </div>
    </section>
  );
}
