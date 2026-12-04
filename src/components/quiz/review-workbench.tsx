"use client";
/* eslint-disable @next/next/no-img-element -- Packaged offline SVG flags use the same local assets as Quiz Arcade. */

import { useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkbenchHeader } from "@/components/workspace/workbench-header";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import {
  COUNTRY_CATALOG,
  getCountryById,
} from "@/lib/countries/country-catalog";
import {
  readDeviceReview,
  recordReview,
  type ReviewItem,
} from "@/lib/learning/review";
import { openProgressDatabase } from "@/lib/storage/database";
import { useQuizStore } from "@/stores/quiz-store";
import { usePreferencesStore } from "@/stores/preferences-store";

export function ReviewWorkbench({ onExit }: { onExit: () => void }) {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [asOf, setAsOf] = useState(0);
  const [retry, setRetry] = useState(0);
  const [feedback, setFeedback] = useState<{
    item: ReviewItem;
    correct: boolean;
    next: number;
  } | null>(null);
  const request = useRef<{
    id: string;
    revision: string;
    answer: string;
    requestId: string;
  } | null>(null);
  const active = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const sessionStatus = useQuizStore((state) => state.session?.status);
  const blocked =
    sessionStatus !== undefined &&
    !["completed", "stopped"].includes(sessionStatus);
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.quiz === true,
  );
  const item = items?.find((entry) => entry.dueAt <= asOf);
  useEffect(() => {
    active.current = true;
    let disposed = false;
    void readDeviceReview()
      .then((value) => {
        if (!disposed) {
          setItems(value);
          setAsOf(Date.now());
          setError("");
        }
      })
      .catch(() => {
        if (!disposed) {
          setItems(null);
          setError(
            "Review progress could not be read. Your saved learning has been kept.",
          );
        }
      });
    return () => {
      active.current = false;
      disposed = true;
    };
  }, [retry]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [item?.id, feedback]);
  const save = async () => {
    if (!item || !answer || busy || blocked) return;
    const submitted = (request.current ??= {
      id: item.id,
      revision: item.revision,
      answer,
      requestId: crypto.randomUUID(),
    });
    setBusy(true);
    setLocked(true);
    setError("");
    try {
      const db = await openProgressDatabase();
      try {
        const result = await recordReview(db, submitted);
        if (!active.current) return;
        setFeedback({ item, correct: result.correct, next: result.item.dueAt });
        setItems(
          (current) =>
            current?.map((entry) =>
              entry.id === result.item.id ? result.item : entry,
            ) ?? null,
        );
        request.current = null;
        setLocked(false);
        setAsOf(Date.now());
        window.dispatchEvent(new Event("globeplay:review-saved"));
      } finally {
        db.close();
      }
    } catch {
      if (active.current)
        setError(
          "This review could not be saved, or changed in another tab. Retry the same answer, or refresh the queue. Your quiz history is unchanged.",
        );
    } finally {
      if (active.current) setBusy(false);
    }
  };
  return (
    <section
      className={`mode-workbench learning-dock compact-workbench quiz-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      data-mode="quiz"
      aria-labelledby="workbench-title"
    >
      <WorkbenchHeader
        title="Review later"
        icon={BookOpen}
        collapsed={collapsed}
        detailsId="due-review-details"
        onToggle={() =>
          usePreferencesStore.getState().setCollapsed("quiz", !collapsed)
        }
      />
      <div
        id="due-review-details"
        className="learning-dock-body review-practice-body"
        tabIndex={0}
        role="region"
        aria-label="Review content"
        hidden={collapsed}
      >
        <p>Device practice · Saved separately from quiz scores and rankings.</p>
        {error ? (
          <div role="alert">
            <p>{error}</p>
            <Button
              disabled={busy}
              onClick={() => {
                request.current = null;
                setLocked(false);
                setFeedback(null);
                setAnswer("");
                setRetry((n) => n + 1);
              }}
            >
              Refresh review queue
            </Button>
          </div>
        ) : null}
        {blocked ? (
          <p role="status">
            Continue or stop your current quiz before starting a review.
          </p>
        ) : feedback ? (
          <div role="status">
            <h3 ref={heading} tabIndex={-1}>
              {feedback.correct ? "Correct recall" : "Keep learning"}
            </h3>
            <p>
              Correct answer:{" "}
              {feedback.item.question.type === "find-country"
                ? getCountryById(feedback.item.question.correctAnswer)?.name
                : feedback.item.question.correctAnswer}
            </p>
            <p>{feedback.item.question.explanation}</p>
            <p>Next review: {new Date(feedback.next).toLocaleDateString()}.</p>
          </div>
        ) : item ? (
          <form
            id="due-review-answer"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <h3 ref={heading} tabIndex={-1}>
              {item.question.prompt}
            </h3>
            {item.question.type === "flag-id" &&
            item.question.metadata.flagCode ? (
              <img
                src={`/flags/${item.question.metadata.flagCode.toLowerCase()}.svg`}
                alt="Flag to identify"
                width={96}
                height={64}
              />
            ) : null}
            {item.question.choices ? (
              <fieldset disabled={busy || locked}>
                <legend>Your answer</legend>
                {item.question.choices.map((choice) => (
                  <label key={choice}>
                    <input
                      type="radio"
                      name="review-answer"
                      value={choice}
                      checked={answer === choice}
                      onChange={() => setAnswer(choice)}
                    />
                    {choice}
                  </label>
                ))}
              </fieldset>
            ) : (
              <label>
                Country answer
                <select
                  value={answer}
                  disabled={busy || locked}
                  onChange={(event) => setAnswer(event.target.value)}
                >
                  <option value="">Choose a country</option>
                  {COUNTRY_CATALOG.map((country) => (
                    <option key={country.id} value={country.id}>
                      {country.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </form>
        ) : items ? (
          <p role="status">
            Nothing is due now. Missed questions return after a day; successful
            recall spaces them further apart.
          </p>
        ) : !error ? (
          <p role="status">Reading review queue…</p>
        ) : null}
      </div>
      {!collapsed ? (
        <WorkbenchActions>
          {!blocked && !feedback && item ? (
            <Button
              type="submit"
              form="due-review-answer"
              variant="primary"
              disabled={!answer || busy}
            >
              {busy ? "Saving…" : "Confirm review answer"}
            </Button>
          ) : null}
          {feedback ? (
            <Button
              variant="primary"
              onClick={() => {
                setFeedback(null);
                setAnswer("");
              }}
            >
              Continue review
            </Button>
          ) : null}
          <Button disabled={busy} onClick={onExit}>
            {blocked ? "Back to current quiz" : "Back to quizzes"}
          </Button>
        </WorkbenchActions>
      ) : null}
    </section>
  );
}
