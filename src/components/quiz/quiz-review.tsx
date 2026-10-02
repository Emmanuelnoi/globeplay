"use client";
/* eslint-disable @next/next/no-img-element -- Review flags are packaged offline SVG assets. */
import { useState } from "react";
import {
  Check,
  CircleCheck,
  CircleX,
  Clock3,
  Crosshair,
  Minus,
  Trophy,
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
  const [missesOnly, setMissesOnly] = useState(false);
  const rows = data.results
    .map((result, index) => ({
      result,
      question: data.questions[index],
      index,
    }))
    .filter(({ result }) => !missesOnly || !result.isCorrect);
  return (
    <div className="quiz-review">
      <div className="quiz-review-toolbar">
        <label className="quiz-review-filter">
          <input
            type="checkbox"
            checked={missesOnly}
            onChange={(event) => setMissesOnly(event.target.checked)}
          />{" "}
          Show only missed questions
        </label>
        <span className="quiz-review-count" role="status">
          {rows.length} of {data.results.length} answers
        </span>
      </div>
      <ol className="quiz-review-list">
        {rows.map(({ result, question, index }) => {
          if (!question) return null;
          const id =
            typeof question.metadata?.countryId === "string"
              ? question.metadata.countryId
              : "";
          const country = getCountryById(id);
          const display = (answer: string) =>
            answer === "SKIPPED"
              ? "No answer — skipped"
              : answer === "TIMEOUT"
                ? "No answer — time expired"
                : (getCountryById(answer)?.name ?? answer);
          const outcome = result.isCorrect
            ? "correct"
            : result.outcome === "timeout"
              ? "timeout"
              : result.outcome === "skipped"
                ? "skipped"
                : "missed";
          const outcomeLabel = {
            correct: "Correct",
            timeout: "Timed out",
            skipped: "Skipped",
            missed: "Missed",
          }[outcome];
          const outcomeIcon = {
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
              <div className="quiz-review-item-header">
                <span
                  className="quiz-review-number"
                  aria-label={`Question ${index + 1}`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="quiz-review-outcome">
                  <Icon icon={outcomeIcon} size={16} />
                  {outcomeLabel}
                </span>
                <span className="quiz-review-metrics">
                  {result.pointsEarned} pts <span aria-hidden="true">·</span>{" "}
                  {(result.timeSpent / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="quiz-review-question">
                {flag ? (
                  <img
                    src={`/flags/${flag}.svg`}
                    alt={`Question ${index + 1} flag`}
                    width={60}
                    height={40}
                  />
                ) : null}
                <h4>{question.prompt}</h4>
              </div>
              <dl className="quiz-review-answers">
                <div className="quiz-review-your-answer">
                  <dt>Your answer</dt>
                  <dd>{display(result.selectedAnswer)}</dd>
                </div>
                <div className="quiz-review-correct-answer">
                  <dt>
                    <Icon icon={Check} size={14} />
                    Correct answer
                  </dt>
                  <dd>{display(result.correctAnswer)}</dd>
                </div>
              </dl>
              <div className="quiz-review-item-footer">
                {typeof question.explanation === "string" ? (
                  <details
                    className="quiz-review-explanation"
                    open={!result.isCorrect}
                  >
                    <summary>Why this answer?</summary>
                    <p>{question.explanation}</p>
                    {!result.isCorrect &&
                    typeof question.concept === "string" ? (
                      <p className="quiz-hint">
                        Practice focus:{" "}
                        {question.concept.split(":")[0].replaceAll("-", " ")}
                        {question.concept.startsWith("facts:")
                          ? ` · ${question.concept.split(":")[1]}`
                          : country
                            ? ` · ${country.name}`
                            : ""}
                      </p>
                    ) : null}
                  </details>
                ) : null}
                {country ? (
                  <Button
                    variant="secondary"
                    className="quiz-review-globe-action"
                    aria-label={`Show ${country.name} on globe`}
                    onClick={() =>
                      useQuizStore.setState({ reviewCountryId: country.id })
                    }
                  >
                    <Icon icon={Crosshair} size={16} />
                    Show on globe
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 ? (
        <div className="quiz-review-empty">
          <Icon icon={CircleCheck} size={24} />
          <div>
            <strong>
              {missesOnly ? "No missed questions" : "No answers to review yet"}
            </strong>
            <p>
              {missesOnly
                ? "You answered every reviewed question correctly."
                : "Start another quiz when you’re ready."}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
export function QuizResults({
  session,
  onReset,
}: {
  session: QuizState;
  onReset: () => void;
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
          <dt>Best streak</dt>
          <dd>
            {session.bestStreak}
            <small>in a row</small>
          </dd>
        </div>
        <div>
          <dt>Active time</dt>
          <dd>
            {(activeTime / 1000).toFixed(1)}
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
        <Button onClick={onReset} variant="primary" disabled={!saved}>
          Choose another quiz
        </Button>
        {session.status === "completed" && !session.configuration.practice ? (
          <Button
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
      <details className="quiz-review-details" open>
        <summary>Review answers ({session.results.length})</summary>
        <QuizReview data={session} />
      </details>
    </>
  );
}
export function QuizSavedProgress() {
  const { recoveries, stats, history, recover, starting } = useQuizStore();
  return (
    <div className="quiz-saved-progress">
      {recoveries.slice(0, 3).map((journal) => (
        <div className="quiz-recovery" key={journal.state.sessionId}>
          <p>
            Unfinished {journal.state.configuration.mode.replaceAll("-", " ")}{" "}
            quiz · question {journal.state.index + 1}/
            {journal.state.questions.length}. Recovery pauses the timer.
            Resuming here takes over this saved run from any other tab.
          </p>
          <Button disabled={starting} onClick={() => void recover(journal)}>
            Recover saved quiz
          </Button>
        </div>
      ))}
      {stats ? (
        <details className="quiz-stats">
          <summary>
            Personal statistics · {stats.data.totalGames} completed games
          </summary>
          <p>
            Personal best: {stats.data.bestScore} points · best streak{" "}
            {stats.data.bestStreak} · average{" "}
            {Math.round(stats.data.averageScore)} points
          </p>
          <ul>
            {(
              [
                "find-country",
                "capital-match",
                "flag-id",
                "facts-guess",
                "explore-learn",
              ] as const
            )
              .map((mode) => [mode, stats.data.gamesByMode[mode]] as const)
              .filter(([, data]) => data.gamesPlayed > 0)
              .map(([mode, data]) => (
                <li key={mode}>
                  {mode.replaceAll("-", " ")}: {data.gamesPlayed} games · best{" "}
                  {data.bestScore} · average {Math.round(data.averageScore)}
                </li>
              ))}
          </ul>
          <p className="quiz-hint">
            Scores depend on difficulty, format and question count; these are
            personal practice records, not a ranked leaderboard.
          </p>
        </details>
      ) : null}
      {history.length ? (
        <details className="quiz-history">
          <summary>Recent saved quizzes ({history.length})</summary>
          {history.map((session) => (
            <details key={session.id}>
              <summary>
                {session.data.configuration.mode.replaceAll("-", " ")} ·{" "}
                {session.data.configuration.difficulty} ·{" "}
                {session.data.finalScore} points
                {session.data.configuration.practice
                  ? " · practice"
                  : ""} ·{" "}
                {new Date(
                  session.data.endTime ?? session.data.startTime,
                ).toLocaleDateString()}
              </summary>
              <QuizReview data={session.data} />
            </details>
          ))}
        </details>
      ) : null}
    </div>
  );
}
