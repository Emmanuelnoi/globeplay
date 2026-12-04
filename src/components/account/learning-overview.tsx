"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { DevicePassport } from "@/lib/passport/device-passport";
import { EXPEDITION_CATALOG } from "@/lib/expeditions/catalog";
import type { ExpeditionProgressSummary } from "@/lib/expeditions/progress-repository";
import type { LearningIntent } from "@/lib/workspace/navigation";
import { useQuizStore } from "@/stores/quiz-store";
import { useAccount } from "./use-account";
import type { ReviewItem } from "@/lib/learning/review";

export function LearningOverview({
  onNavigate,
  onOpenPassport,
}: {
  onNavigate: (intent: LearningIntent) => void;
  onOpenPassport: () => void;
}) {
  const account = useAccount();
  const canResumeDeviceJourneys =
    account.status === "disabled" ||
    (account.status === "ready" && !account.user);
  const [snapshot, setSnapshot] = useState<DevicePassport | null>(null);
  const [journeys, setJourneys] = useState<ExpeditionProgressSummary[]>([]);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null);
  const [asOf, setAsOf] = useState(0);
  const recoveries = useQuizStore((state) => state.recoveries.length);
  const quizStatus = useQuizStore((state) => state.session?.status);
  const historyCount = useQuizStore((state) => state.history.length);
  useEffect(() => {
    let disposed = false;
    let revision = 0;
    const load = () => {
      const current = ++revision;
      void Promise.all([
        import("@/lib/passport/device-passport").then((m) =>
          m.readDevicePassport(),
        ),
        import("@/lib/expeditions/progress-repository").then((m) =>
          m.listExpeditionProgress("device"),
        ),
        useQuizStore.getState().initialize(),
        import("@/lib/learning/review")
          .then((m) => m.readDeviceReview())
          .catch(() => null),
      ])
        .then(([passport, progress, , review]) => {
          if (disposed || current !== revision) return;
          setSnapshot(passport);
          setJourneys(progress);
          setReviews(review);
          setAsOf(Date.now());
          setError(false);
        })
        .catch(() => {
          if (!disposed && current === revision) setError(true);
        });
    };
    load();
    const events = [
      "globeplay:quiz-saved",
      "globeplay:discovery-saved",
      "globeplay:progress-restored",
      "globeplay:review-saved",
      "focus",
    ];
    for (const event of events) window.addEventListener(event, load);
    return () => {
      disposed = true;
      for (const event of events) window.removeEventListener(event, load);
    };
  }, [retry]);
  const quizPending =
    recoveries > 0 ||
    (quizStatus !== undefined &&
      !["completed", "stopped"].includes(quizStatus));
  const due = reviews?.filter((item) => item.dueAt <= asOf).length ?? 0;
  // Catalog order is deterministic; incompatible versions stay in the library's
  // recovery flow rather than being advertised as a resumable current journey.
  const unfinished =
    canResumeDeviceJourneys &&
    EXPEDITION_CATALOG.find((pack) =>
      journeys.some(
        (progress) =>
          progress.packId === pack.id &&
          progress.contentVersion === pack.contentVersion &&
          !progress.completed,
      ),
    );
  return (
    <section className="learning-overview" aria-label="Learning on this device">
      <p>Your progress on this device. No account needed.</p>
      {error ? (
        <div role="alert">
          <p>
            Saved progress could not be refreshed. Your learning history has not
            been removed.
          </p>
          <Button
            variant="secondary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry learning progress
          </Button>
        </div>
      ) : null}
      {!snapshot && !error ? (
        <p role="status">Reading your learning progress…</p>
      ) : null}
      {snapshot && !error ? (
        <>
          <dl className="passport-metrics">
            <div>
              <dt>Countries explored</dt>
              <dd>
                {snapshot.countryCount}/{snapshot.countryTotal}
              </dd>
            </div>
            <div>
              <dt>Completed quizzes</dt>
              <dd>{snapshot.completedQuizzes}</dd>
            </div>
          </dl>
          <div className="learning-next">
            <h3>Your next step</h3>
            {quizPending ? (
              <>
                <p>
                  A quiz is waiting. Continue in Quiz Arcade, where saved runs
                  can be reviewed before recovery.
                </p>
                <Button
                  variant="primary"
                  onClick={() => onNavigate({ kind: "quiz" })}
                >
                  Continue quiz
                </Button>
              </>
            ) : due ? (
              <>
                <p>
                  {due} missed {due === 1 ? "concept is" : "concepts are"} ready
                  to revisit.
                </p>
                <Button
                  variant="primary"
                  onClick={() => onNavigate({ kind: "quiz", view: "due" })}
                >
                  Review {due} due {due === 1 ? "concept" : "concepts"}
                </Button>
              </>
            ) : unfinished ? (
              <>
                <p>Continue {unfinished.title} from its saved checkpoint.</p>
                <Button
                  variant="primary"
                  onClick={() =>
                    onNavigate({ kind: "expedition", id: unfinished.id })
                  }
                >
                  Continue {unfinished.title}
                </Button>
              </>
            ) : (
              <>
                <p>{snapshot.nextGoal}</p>
                <Button
                  variant="primary"
                  onClick={() =>
                    onNavigate({
                      kind: snapshot.nextAction,
                    })
                  }
                >
                  {snapshot.nextAction === "quiz"
                    ? "Choose a quiz"
                    : "Explore a country"}
                </Button>
              </>
            )}
          </div>
          {reviews ? (
            <p className="learning-source-note">
              {reviews.filter((item) => item.recalledLater).length} concepts
              recalled later · {reviews.length - due} scheduled for later
              review. Device review uses unclaimed native quizzes only.
            </p>
          ) : (
            <p className="learning-source-note">
              Review scheduling is unavailable. Other device progress remains
              available.
            </p>
          )}
          {due > 0 && quizPending ? (
            <p>
              Due review will be available after you continue or stop the
              current quiz.
            </p>
          ) : null}
          {historyCount > 0 ? (
            <Button
              variant="secondary"
              onClick={() => onNavigate({ kind: "quiz", view: "review" })}
            >
              Review saved quizzes
            </Button>
          ) : null}
        </>
      ) : null}
      <Button variant="secondary" onClick={onOpenPassport}>
        View full Passport
      </Button>
      <p className="learning-source-note">
        Account history and account-owned journeys remain separate in Passport
        and World Expeditions. Practice does not inflate completed-quiz
        statistics.
      </p>
    </section>
  );
}
