"use client";
/* eslint-disable @next/next/no-img-element -- Review flags are packaged offline SVG assets. */
import {
  formatDate,
  formatDuration,
  formatSeconds,
} from "@/lib/format-date-time";
import { useEffect, useId, useRef, useState } from "react";
import {
  CircleCheck,
  CircleX,
  Clock3,
  Crosshair,
  Minus,
  Trophy,
  Gamepad2,
  Flame,
  ChartNoAxesColumn,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCountryById } from "@/lib/countries/country-catalog";
import type { QuizState } from "@/lib/quiz/quiz-reducer";
import { useQuizStore } from "@/stores/quiz-store";

interface ReviewData {
  questions: readonly {
    id: string;
    prompt: string;
    type?: string;
    metadata?: { countryId?: unknown; flagCode?: unknown };
    explanation?: unknown;
    concept?: unknown;
  }[];
  results: readonly {
    isCorrect: boolean;
    pointsEarned: number;
    timeSpent: number;
    selectedAnswer: string;
    correctAnswer: string;
    outcome?: unknown;
  }[];
}
export function QuizReview({ data }: { data: ReviewData }) {
  const [showAll, setShowAll] = useState(false);
  const rows = data.results
    .map((result, index) => ({
      result,
      question: data.questions[index],
      index,
    }))
    .filter(({ result }) => showAll || !result.isCorrect);
  const display = (answer: string) =>
    answer === "SKIPPED"
      ? "Skipped"
      : answer === "TIMEOUT"
        ? "Time expired"
        : (getCountryById(answer)?.name ?? answer);
  return (
    <div className="quiz-review quiz-review--compact">
      <div className="quiz-review-toolbar">
        <label className="quiz-review-filter">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(event) => setShowAll(event.target.checked)}
          />{" "}
          Show all questions
        </label>
        <span className="quiz-review-count" role="status">
          {rows.length} of {data.results.length} questions
        </span>
      </div>
      <ol className="quiz-review-list">
        {rows.map(({ result, question, index }) => {
          if (!question) return null;
          const country = getCountryById(
            typeof question.metadata?.countryId === "string"
              ? question.metadata.countryId
              : result.correctAnswer,
          );
          const outcome = result.isCorrect
            ? "correct"
            : result.outcome === "timeout"
              ? "timeout"
              : result.outcome === "skipped"
                ? "skipped"
                : "missed";
          const glyph = {
            correct: CircleCheck,
            timeout: Clock3,
            skipped: Minus,
            missed: CircleX,
          }[outcome];
          const flag =
            question.type === "flag-id" &&
            typeof question.metadata?.flagCode === "string" &&
            /^[A-Z]{2}$/.test(question.metadata.flagCode)
              ? question.metadata.flagCode.toLowerCase()
              : null;
          return (
            <li
              key={question.id}
              className="quiz-review-item"
              data-outcome={outcome}
            >
              <div className="quiz-review-compact-heading">
                <span className="quiz-review-outcome">
                  <Icon icon={glyph} size={16} />
                  <span className="sr-only">
                    Question {index + 1}: {outcome}
                  </span>
                </span>
                {flag ? (
                  <img
                    src={`/flags/${flag}.svg`}
                    alt={`Question ${index + 1} flag`}
                    width={30}
                    height={20}
                  />
                ) : null}
                <h4>{question.prompt}</h4>
                <span className="quiz-review-metrics">
                  +{result.pointsEarned}
                  <small>{formatSeconds(result.timeSpent)}s</small>
                </span>
              </div>
              <div className="quiz-review-compact-footer">
                <dl className="quiz-review-answers">
                  <div className="quiz-review-your-answer">
                    <dt>Your answer</dt>
                    <dd>{display(result.selectedAnswer)}</dd>
                  </div>
                  <div className="quiz-review-correct-answer">
                    <dt>Correct answer</dt>
                    <dd>{display(result.correctAnswer)}</dd>
                  </div>
                </dl>
                {country ? (
                  <button
                    type="button"
                    className="quiz-review-globe-action"
                    aria-label={`Show ${country.name} on globe`}
                    onClick={() =>
                      useQuizStore.setState((state) => ({
                        reviewCountryId: country.id,
                        reviewFocusVersion: state.reviewFocusVersion + 1,
                      }))
                    }
                  >
                    <Icon icon={Crosshair} size={14} /> Show on globe
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 ? (
        <div className="quiz-review-empty">
          <Icon icon={CircleCheck} size={20} />
          <p>
            {showAll
              ? "No answers to review yet."
              : "No wrong answers. Turn on Show all questions to review your correct answers."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
export function QuizResults({
  session,
  onReset,
  onOpenStats,
}: {
  session: QuizState;
  onReset: () => void;
  onOpenStats?: () => void;
}) {
  const saved = useQuizStore((state) => state.saveStatus === "saved");
  const correct = session.results.filter((result) => result.isCorrect).length;
  const missed = session.results.length - correct;
  const activeTime = session.results.reduce(
    (sum, result) => sum + result.timeSpent,
    0,
  );
  return (
    <>
      <dl className="quiz-result-summary" aria-label="Quiz results">
        <div>
          <dt>
            <Icon icon={Trophy} size={14} />
            Score
          </dt>
          <dd>
            {session.score}
            <small>points</small>
          </dd>
        </div>
        <div>
          <dt>Correct answers</dt>
          <dd>
            {correct}
            <span>/{session.questions.length}</span>
            <small>
              {Math.round((correct / session.questions.length) * 100)}% accuracy
            </small>
          </dd>
        </div>
        <div>
          <dt>
            <Icon icon={Flame} size={16} />
            Streak
          </dt>
          <dd>
            {session.bestStreak}
            <small>in a row</small>
          </dd>
        </div>
        <div>
          <dt>Active time</dt>
          <dd>
            {formatSeconds(activeTime)}
            <span>s</span>
            <small>excludes pauses</small>
          </dd>
        </div>
      </dl>
      {session.configuration.practice ? (
        <p className="quiz-hint">
          Practice run: saved for review, excluded from personal-best and game
          statistics.
        </p>
      ) : null}
      <div className="quiz-actions">
        {session.status === "completed" && !session.configuration.practice ? (
          <Button
            variant="primary"
            disabled={!saved}
            onClick={() =>
              void useQuizStore
                .getState()
                .start({ ...session.configuration, seed: crypto.randomUUID() })
            }
          >
            Play again
          </Button>
        ) : null}
        <Button
          onClick={onReset}
          variant={
            session.status === "completed" && !session.configuration.practice
              ? "secondary"
              : "primary"
          }
          disabled={!saved}
        >
          Choose another quiz
        </Button>
        <Button
          disabled={!saved}
          onClick={() => {
            onReset();
            window.dispatchEvent(new Event("globeplay:open-explore"));
          }}
        >
          Explore globe
        </Button>
        {!saved ? (
          <Button onClick={onReset}>Continue without saving</Button>
        ) : null}
        {session.status === "completed" && missed > 0 ? (
          <Button
            disabled={!saved}
            onClick={() => void useQuizStore.getState().practice()}
          >
            Practice my misses ({missed})
          </Button>
        ) : null}
      </div>
      {!saved ? (
        <p className="quiz-hint">
          Save or retry saving before leaving these results.
        </p>
      ) : null}
      <details className="quiz-review-details">
        <summary>Review answers ({session.results.length})</summary>
        <QuizReview data={session} />
      </details>
      <QuizSavedProgress
        showRecoveries={false}
        showRibbon={false}
        onOpenStats={onOpenStats}
      />
    </>
  );
}
const labels = {
  "find-country": "Find country",
  "capital-match": "Capital match",
  "flag-id": "Flag identification",
  "facts-guess": "Country facts",
  "explore-learn": "Explore & learn",
};
function SavedQuizSummary({
  data,
}: {
  data: ReviewData & { finalScore: number; bestStreak: number };
}) {
  const correct = data.results.filter((result) => result.isCorrect).length;
  const seconds = Math.round(
    data.results.reduce((total, result) => total + result.timeSpent, 0) / 1000,
  );
  return (
    <div className="quiz-history-summary">
      <dl className="quiz-history-score">
        <div>
          <dt>Points</dt>
          <dd>{data.finalScore}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>
            {data.results.length
              ? Math.round((correct / data.results.length) * 100)
              : 0}
            %
          </dd>
        </div>
      </dl>
      <dl className="quiz-history-measures">
        <div>
          <dt>Correct</dt>
          <dd>{correct}</dd>
        </div>
        <div>
          <dt>Incorrect</dt>
          <dd>{data.results.length - correct}</dd>
        </div>
        <div>
          <dt>Best streak</dt>
          <dd>{data.bestStreak}</dd>
        </div>
        <div>
          <dt>Total time</dt>
          <dd>{formatDuration(seconds * 1000)}</dd>
        </div>
      </dl>
    </div>
  );
}
export function QuizSavedProgress({
  showRecoveries = true,
  showHistory = true,
  showRibbon = true,
  expanded = false,
  onOpenStats,
  onCloseStats,
}: {
  showRecoveries?: boolean;
  showHistory?: boolean;
  showRibbon?: boolean;
  expanded?: boolean;
  onOpenStats?: () => void;
  onCloseStats?: () => void;
}) {
  const { recoveries, stats, history, recover, starting } = useQuizStore();
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded || localOpen;
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) titleRef.current?.focus({ preventScroll: true });
  }, [open]);
  const latest = history.reduce<(typeof history)[number] | undefined>(
    (current, item) =>
      !current ||
      new Date(item.data.endTime ?? item.data.startTime).getTime() >
        new Date(current.data.endTime ?? current.data.startTime).getTime()
        ? item
        : current,
    undefined,
  );
  const maximum = Math.max(
    1,
    ...Object.keys(labels).map(
      (mode) =>
        stats?.data.gamesByMode[mode as keyof typeof labels].bestScore ?? 0,
    ),
  );
  const close = () => {
    if (onCloseStats) onCloseStats();
    else {
      setLocalOpen(false);
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>(".quiz-view-stats")?.focus(),
      );
    }
  };
  if (!open)
    return (
      <div className="quiz-saved-progress">
        {showRecoveries && recoveries.length ? (
          <details className="quiz-recovery-disclosure">
            <summary>
              <Icon icon={Clock3} size={16} />
              Saved quiz
            </summary>
            {recoveries.slice(0, 3).map((journal) => (
              <div className="quiz-recovery" key={journal.state.sessionId}>
                <p>
                  Unfinished{" "}
                  {journal.state.configuration.mode.replaceAll("-", " ")} quiz ·{" "}
                  {journal.state.index + 1}/{journal.state.questions.length}
                  <span className="quiz-recovery-cue">
                    {" "}
                    · Takes over other tabs.
                  </span>
                  <span
                    className="sr-only"
                    id={`recovery-${journal.state.sessionId}`}
                  >
                    . Recovery pauses the timer. Resuming here takes over this
                    saved run from any other tab.
                  </span>
                </p>
                <Button
                  aria-describedby={`recovery-${journal.state.sessionId}`}
                  disabled={starting}
                  onClick={() => void recover(journal)}
                >
                  Recover saved quiz
                </Button>
              </div>
            ))}
          </details>
        ) : null}
        {showRibbon ? (
          <>
            <dl
              className="quiz-personal-ribbon"
              aria-label="Your quiz progress"
            >
              <div>
                <dt>
                  <Icon icon={Gamepad2} size={16} />
                  Games
                </dt>
                <dd>{stats?.data.totalGames ?? 0}</dd>
              </div>
              <div>
                <dt>
                  <Icon icon={Trophy} size={16} />
                  Best score
                </dt>
                <dd>
                  {stats?.data.bestScore ?? 0}
                  <small>points</small>
                </dd>
              </div>
              <div>
                <dt>
                  <Icon icon={Flame} size={16} />
                  Streak
                </dt>
                <dd>
                  {stats?.data.bestStreak ?? 0}
                  <small>in a row</small>
                </dd>
              </div>
            </dl>
            {!stats?.data.totalGames ? (
              <p className="quiz-first-run">
                Complete a quiz to start your record.
              </p>
            ) : null}
          </>
        ) : null}
        <Button
          className="quiz-view-stats"
          variant="secondary"
          onClick={() => (onOpenStats ? onOpenStats() : setLocalOpen(true))}
        >
          <Icon icon={ChartNoAxesColumn} size={16} /> View stats
        </Button>
      </div>
    );
  return (
    <section
      className="quiz-stats-panel"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
        }
      }}
    >
      <header className="quiz-stats-panel-header">
        <h3 id={titleId} ref={titleRef} tabIndex={-1}>
          View stats
        </h3>
        <button type="button" className="quiz-stats-back" onClick={close}>
          <Icon icon={ArrowLeft} size={16} /> Back to quiz
        </button>
      </header>
      <div className="quiz-stats-layout">
        <section
          className="quiz-personal-stats"
          aria-labelledby={`${titleId}-personal`}
        >
          <div className="quiz-stats-section-heading">
            <h4 id={`${titleId}-personal`}>Personal statistics</h4>
            <span>All completed games</span>
          </div>
          <dl className="quiz-stat-tiles">
            <div data-metric="games">
              <dt>
                <Icon icon={Gamepad2} size={16} />
                Games
              </dt>
              <dd>{stats?.data.totalGames ?? 0}</dd>
            </div>
            <div data-metric="best">
              <dt>
                <Icon icon={Trophy} size={16} />
                Best score
              </dt>
              <dd>
                {stats?.data.bestScore ?? 0}
                <small>pts</small>
              </dd>
            </div>
            <div data-metric="average">
              <dt>
                <Icon icon={ChartNoAxesColumn} size={16} />
                Average
              </dt>
              <dd>
                {Math.round(stats?.data.averageScore ?? 0)}
                <small>pts</small>
              </dd>
            </div>
            <div data-metric="streak">
              <dt>
                <Icon icon={Flame} size={16} />
                Best streak
              </dt>
              <dd>{stats?.data.bestStreak ?? 0}</dd>
            </div>
          </dl>
          <ul
            className="quiz-format-records"
            aria-label="Personal statistics by format"
          >
            {Object.entries(labels).map(([mode, label]) => {
              const record =
                stats?.data.gamesByMode[mode as keyof typeof labels];
              return (
                <li key={mode}>
                  <div className="quiz-format-record-heading">
                    <strong>{label}</strong>
                    <span>{record?.gamesPlayed ?? 0} played</span>
                  </div>
                  <div className="quiz-format-score">
                    <meter
                      aria-label={`${label} best score`}
                      min={0}
                      max={maximum}
                      value={record?.bestScore ?? 0}
                    />
                    <span>
                      <strong>{record?.bestScore ?? 0}</strong> best ·{" "}
                      {Math.round(record?.averageScore ?? 0)} avg
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="quiz-stats-footnote">
            Personal records, separate from rankings. Scores vary by format,
            difficulty and question count.
          </p>
        </section>
        {showHistory ? (
          <section
            className="quiz-latest-game"
            aria-labelledby={`${titleId}-latest`}
          >
            <div className="quiz-stats-section-heading">
              <h4 id={`${titleId}-latest`}>Last game</h4>
              {latest ? (
                <span>
                  {formatDate(latest.data.endTime ?? latest.data.startTime)}
                </span>
              ) : null}
            </div>
            {latest ? (
              <>
                <p className="quiz-latest-context">
                  {labels[latest.data.configuration.mode]} ·{" "}
                  {latest.data.configuration.difficulty}
                  {latest.data.configuration.practice ? " · practice" : ""}
                </p>
                <SavedQuizSummary data={latest.data} />
                <QuizReview key={latest.id} data={latest.data} />
              </>
            ) : (
              <p className="quiz-stats-footnote">
                No saved game yet. Complete a quiz to see your answers here.
              </p>
            )}
          </section>
        ) : null}
      </div>
    </section>
  );
}
