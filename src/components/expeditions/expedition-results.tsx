"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { Expedition } from "@/lib/expeditions/contracts";
import type { ExpeditionProgress } from "@/lib/expeditions/progress-repository";
import { answerLabel } from "./task-controls";
import { PassportStamp } from "./passport-stamp";

export function ExpeditionResults({
  pack,
  record,
  onReplay,
  onLibrary,
  busy = false,
}: {
  pack: Expedition;
  record: ExpeditionProgress;
  onReplay: () => void;
  onLibrary: () => void;
  busy?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const evaluations = record.journey.evaluations;
  const score = evaluations.reduce((sum, value) => sum + value.earnedPoints, 0);
  const correct = evaluations.filter((value) => value.correct).length;
  const hints = evaluations.reduce(
    (sum, value) => sum + value.hintIndices.length,
    0,
  );
  return (
    <div className="expedition-results">
      <h3 ref={heading} tabIndex={-1}>
        Expedition complete
      </h3>
      <p>{pack.learningObjective}</p>
      <dl className="expedition-result-metrics">
        <div>
          <dt>Score</dt>
          <dd>{score}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>
            {correct}/{pack.stops.length} ·{" "}
            {Math.round((correct / pack.stops.length) * 100)}%
          </dd>
        </div>
        <div>
          <dt>Hints used</dt>
          <dd>{hints}</dd>
        </div>
        <div>
          <dt>Active time</dt>
          <dd>
            {Math.floor(record.activeMilliseconds / 60000)}m{" "}
            {Math.floor(record.activeMilliseconds / 1000) % 60}s
          </dd>
        </div>
      </dl>
      <div className="expedition-stamp">
        <PassportStamp mark={pack.stamp.mark} size={64} />
        <div>
          <h4>{record.stamp?.title ?? pack.stamp.title}</h4>
          <p>
            {record.stamp
              ? "Passport stamp earned and saved on this device."
              : "Stamp is saved after your completion checkpoint."}
          </p>
          {pack.stamp.description ? <p>{pack.stamp.description}</p> : null}
        </div>
      </div>
      <p>
        Personal best for this content and scoring version:{" "}
        {record.best?.score ?? score} points.{" "}
        {record.best?.score === score
          ? "This run matches your best score."
          : "Your earlier best is preserved."}
      </p>
      <p>
        Geography learning progress is local; this result is not a verified
        competitive ranking.
      </p>
      <div className="expedition-result-actions">
        <Button
          variant="primary"
          disabled={busy}
          onClick={correct / pack.stops.length < 0.7 ? onReplay : onLibrary}
        >
          {correct / pack.stops.length < 0.7
            ? "Replay expedition"
            : "Choose next expedition"}
        </Button>
        <Button
          disabled={busy}
          onClick={correct / pack.stops.length < 0.7 ? onLibrary : onReplay}
        >
          {correct / pack.stops.length < 0.7
            ? "Back to library"
            : "Replay expedition"}
        </Button>
      </div>
      <section>
        <h3>Review your route</h3>
        <ol className="expedition-review">
          {pack.stops.map((stop, index) => (
            <li key={stop.id}>
              <details>
                <summary>
                  {index + 1}. {stop.title} ·{" "}
                  {evaluations[index].correct ? "Correct" : "Not quite"} ·{" "}
                  {evaluations[index].earnedPoints} points
                </summary>
                <p>{stop.task.prompt}</p>
                <p>
                  Your answer:{" "}
                  {answerLabel(stop.task, evaluations[index].answer)}
                </p>
                <p>
                  Correct answer:{" "}
                  {answerLabel(stop.task, evaluations[index].correctAnswer)}
                </p>
                <p>{stop.task.explanation}</p>
                <ul>
                  {pack.sources
                    .filter((source) => stop.task.sourceIds.includes(source.id))
                    .map((source) => (
                      <li key={source.id}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.title} (opens in a new tab)
                        </a>
                      </li>
                    ))}
                </ul>
              </details>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
