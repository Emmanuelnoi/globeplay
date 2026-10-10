"use client";

import { formatDate } from "@/lib/format-date-time";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Expedition } from "@/lib/expeditions/contracts";
import type { Journey } from "@/lib/expeditions/journey";
import { TaskControls, answerLabel } from "./task-controls";

export function ExpeditionSources({
  pack,
  sourceIds,
}: {
  pack: Expedition;
  sourceIds?: readonly string[];
}) {
  return (
    <details className="expedition-sources">
      <summary>View sources</summary>
      <ul>
        {pack.sources
          .filter((source) => !sourceIds || sourceIds.includes(source.id))
          .map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title}{" "}
                <span className="sr-only">(opens in a new tab)</span>
              </a>
              <span> · accessed {formatDate(source.accessedOn)}</span>
            </li>
          ))}
      </ul>
    </details>
  );
}

export function ExpeditionRunner({
  pack,
  journey,
  busy,
  onSubmit,
  onHint,
  onContinue,
  onExit,
  onCandidate,
}: {
  pack: Expedition;
  journey: Journey;
  busy: boolean;
  onSubmit: (answer: string | string[]) => void;
  onHint: (index: number) => void;
  onContinue: () => void;
  onExit: () => void;
  onCandidate?: (id: string | null) => void;
}) {
  const index =
    journey.phase === "feedback"
      ? journey.checkpoint.attempts.length - 1
      : journey.checkpoint.attempts.length;
  const stop = pack.stops[index];
  const [answer, setAnswer] = useState<string | string[]>(() =>
    stop.task.type === "order-places"
      ? stop.task.places.map((place) => place.id)
      : "",
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLHeadingElement>(null);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const selectAnswer = (value: string | string[]) => {
    setAnswer(value);
    if (stop.task.type === "locate-country" && typeof value === "string")
      onCandidate?.(value);
  };
  useEffect(() => {
    if (journey.phase === "feedback")
      feedback.current?.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
  }, [journey.phase]);
  useEffect(() => {
    if (stop.task.type !== "locate-country" || journey.phase !== "answering")
      return;
    const selected = (event: Event) => {
      const id = (event as CustomEvent<{ countryId: string }>).detail
        ?.countryId;
      if (getValidCountry(id)) {
        setAnswer(id);
        onCandidate?.(id);
      }
    };
    window.addEventListener("globeplay:expedition-country-selected", selected);
    return () =>
      window.removeEventListener(
        "globeplay:expedition-country-selected",
        selected,
      );
  }, [stop.task.type, journey.phase, onCandidate]);
  const evaluation = journey.evaluations[index];
  return (
    <div className="expedition-runner">
      <div className="expedition-runner-chrome">
        <div className="expedition-stop-bar">
          <p>
            Stop {index + 1} of {pack.stops.length} · {pack.title}
          </p>
          <Button variant="ghost" disabled={busy} onClick={onExit}>
            Save & exit
          </Button>
        </div>
        <ol className="expedition-stop-progress" aria-label="Journey progress">
          {pack.stops.map((item, position) => (
            <li
              key={item.id}
              aria-current={position === index ? "step" : undefined}
            >
              {position < journey.evaluations.length ? (
                <button
                  type="button"
                  aria-label={`Review stop ${position + 1}: ${item.title}`}
                  onClick={() =>
                    setReviewIndex(reviewIndex === position ? null : position)
                  }
                >
                  {position + 1}
                </button>
              ) : (
                position + 1
              )}
              <span className="sr-only">
                {" "}
                {item.title}:{" "}
                {position < index
                  ? "completed"
                  : position === index
                    ? "current"
                    : "upcoming"}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {reviewIndex !== null && journey.evaluations[reviewIndex] ? (
        <div className="expedition-stop-review">
          <h3>Review: {pack.stops[reviewIndex].title}</h3>
          <p>
            Your answer:{" "}
            {answerLabel(
              pack.stops[reviewIndex].task,
              journey.evaluations[reviewIndex].answer,
            )}
          </p>
          <p>
            Correct answer:{" "}
            {answerLabel(
              pack.stops[reviewIndex].task,
              journey.evaluations[reviewIndex].correctAnswer,
            )}
          </p>
          <p>{pack.stops[reviewIndex].task.explanation}</p>
          <Button onClick={() => setReviewIndex(null)}>
            Back to current stop
          </Button>
        </div>
      ) : null}
      <div className="expedition-runner-columns">
        <div>
          <h3 tabIndex={-1} ref={heading}>
            {stop.title}
          </h3>
          <p>{stop.story}</p>
          <p className="expedition-location">
            {stop.locationLabel ??
              `Location: ${stop.camera.latitude.toFixed(2)}° latitude, ${stop.camera.longitude.toFixed(2)}° longitude.`}
          </p>
          {stop.routeDescription ? <p>{stop.routeDescription}</p> : null}
          <ExpeditionSources pack={pack} sourceIds={stop.task.sourceIds} />
        </div>
        <div>
          {journey.phase === "feedback" && evaluation ? (
            <div className="expedition-feedback">
              <h3 ref={feedback} tabIndex={-1}>
                {evaluation.correct ? "Correct" : "Not quite"} ·{" "}
                {evaluation.earnedPoints} points
              </h3>
              <p>Your answer: {answerLabel(stop.task, evaluation.answer)}</p>
              <p>
                Correct answer:{" "}
                {answerLabel(stop.task, evaluation.correctAnswer)}
              </p>
              <p>{stop.task.explanation}</p>
              <p>Available points after hints: {evaluation.possiblePoints}</p>
              <Button variant="primary" disabled={busy} onClick={onContinue}>
                {index === pack.stops.length - 1
                  ? "See results"
                  : "Continue to next stop"}
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit(answer);
              }}
            >
              <h4>{stop.task.prompt}</h4>
              <TaskControls
                task={stop.task}
                answer={answer}
                onChange={selectAnswer}
              />
              <div className="expedition-hints">
                {stop.task.hints.map((hint, hintIndex) => (
                  <div key={hintIndex}>
                    {journey.currentHints.includes(hintIndex) ? (
                      <p>{hint.text}</p>
                    ) : (
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() => onHint(hintIndex)}
                      >
                        Hint {hintIndex + 1} (−{hint.cost} points)
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                variant="primary"
                type="submit"
                disabled={
                  busy || !answer || (Array.isArray(answer) && !answer.length)
                }
              >
                Confirm answer
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

import { getCountryById } from "@/lib/countries/country-catalog";
function getValidCountry(value: unknown): value is string {
  return typeof value === "string" && Boolean(getCountryById(value));
}
