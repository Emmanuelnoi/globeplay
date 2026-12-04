"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import type { Expedition } from "@/lib/expeditions/contracts";
import type { Journey } from "@/lib/expeditions/journey";
import { TaskControls, answerLabel } from "./task-controls";
import { LandmarkFeedback } from "./expedition-landmarks";
import { RouteItinerary } from "./route-itinerary";
import { ExploreLayersAction } from "../geography/explore-layers-action";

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
  const progressId = useId();
  const feedback = useRef<HTMLHeadingElement>(null);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const selectAnswer = (value: string | string[]) => {
    if (busy) return;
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
    if (
      busy ||
      stop.task.type !== "locate-country" ||
      journey.phase !== "answering"
    )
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
  }, [stop.task.type, journey.phase, onCandidate, busy]);
  const evaluation = journey.evaluations[index];
  return (
    <div className="expedition-runner">
      <div className="expedition-runner-chrome">
        <div className="expedition-stop-bar">
          <p id={progressId}>
            Stop {index + 1} of {pack.stops.length} · {pack.title}
          </p>
        </div>
        <RouteItinerary
          pack={pack}
          journey={journey}
          owner={journey.checkpoint.owner}
          onReview={(position) =>
            setReviewIndex(reviewIndex === position ? null : position)
          }
        />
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
          <ExploreLayersAction packId={pack.id} busy={busy} />
          <Button onClick={() => setReviewIndex(null)}>
            Back to current stop
          </Button>
        </div>
      ) : null}
      <div className="expedition-runner-columns" data-phase={journey.phase}>
        <div>
          <h3 tabIndex={-1}>
            {journey.phase === "feedback"
              ? stop.title
              : `Challenge ${index + 1}`}
          </h3>
          {journey.phase === "feedback" ? (
            <>
              <p>{stop.story}</p>
              <p className="expedition-location">
                {stop.locationLabel ??
                  `Location: ${stop.camera.latitude.toFixed(2)}° latitude, ${stop.camera.longitude.toFixed(2)}° longitude.`}
              </p>
              {stop.routeDescription ? <p>{stop.routeDescription}</p> : null}
            </>
          ) : (
            <p className="expedition-challenge-guide">
              Explore the globe, choose an answer, then discover the story.
              Hints are optional; there is no time limit.
            </p>
          )}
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
              <ExploreLayersAction packId={pack.id} busy={busy} />
              <LandmarkFeedback pack={pack} journey={journey} />
              <p>Available points after hints: {evaluation.possiblePoints}</p>
              <WorkbenchActions label="Expedition continuation actions">
                <Button variant="primary" disabled={busy} onClick={onContinue}>
                  {index === pack.stops.length - 1
                    ? "See results"
                    : "Continue to next stop"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={onExit}
                >
                  Save & exit
                </Button>
              </WorkbenchActions>
            </div>
          ) : (
            <form
              id={`${progressId}-answer`}
              onSubmit={(event) => {
                event.preventDefault();
                if (
                  busy ||
                  !answer ||
                  (Array.isArray(answer) && !answer.length)
                )
                  return;
                onSubmit(answer);
              }}
            >
              <h4 ref={heading} tabIndex={-1} aria-describedby={progressId}>
                {stop.task.prompt}
              </h4>
              <TaskControls
                task={stop.task}
                answer={answer}
                onChange={selectAnswer}
                disabled={busy}
                showPrompt={stop.task.accessiblePrompt !== stop.task.prompt}
              />
              <p className="geography-layer-note">
                Geography layers are hidden during challenges. Explore layers
                after answering.
              </p>
              <div className="expedition-answer-actions">
                <div className="expedition-hints">
                  {stop.task.hints.map((hint, hintIndex) => (
                    <div key={hintIndex}>
                      {journey.currentHints.includes(hintIndex) ? (
                        <p role="status">{hint.text}</p>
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
                <WorkbenchActions label="Expedition answer actions">
                  <Button
                    variant="primary"
                    type="submit"
                    form={`${progressId}-answer`}
                    disabled={
                      busy ||
                      !answer ||
                      (Array.isArray(answer) && !answer.length)
                    }
                  >
                    Confirm answer
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={onExit}
                  >
                    Save & exit
                  </Button>
                </WorkbenchActions>
              </div>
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
