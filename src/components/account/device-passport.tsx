"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  readDevicePassport,
  type DevicePassport as Snapshot,
} from "@/lib/passport/device-passport";

export function DevicePassport() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [notices, setNotices] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [dismissing, setDismissing] = useState(false);
  useEffect(() => {
    let disposed = false;
    let revision = 0;
    const load = () => {
      const current = ++revision;
      void readDevicePassport()
        .then(async (value) => {
          const { readDeviceAchievementNotices } =
            await import("@/lib/achievements/engine");
          return { value, awards: await readDeviceAchievementNotices() };
        })
        .then(({ value, awards }) => {
          if (!disposed && current === revision) {
            setSnapshot(value);
            setNotices(awards);
            setError(false);
          }
        })
        .catch(() => {
          if (!disposed && current === revision) setError(true);
        });
    };
    load();
    window.addEventListener("globeplay:quiz-saved", load);
    window.addEventListener("globeplay:discovery-saved", load);
    window.addEventListener("globeplay:achievements-changed", load);
    window.addEventListener("globeplay:progress-restored", load);
    window.addEventListener("focus", load);
    return () => {
      disposed = true;
      window.removeEventListener("globeplay:quiz-saved", load);
      window.removeEventListener("globeplay:discovery-saved", load);
      window.removeEventListener("globeplay:achievements-changed", load);
      window.removeEventListener("globeplay:progress-restored", load);
      window.removeEventListener("focus", load);
    };
  }, [retry]);
  return (
    <section
      className="device-passport"
      aria-labelledby="device-passport-title"
    >
      <h3 id="device-passport-title">Device Passport</h3>
      <Button
        variant="secondary"
        onClick={() => setRetry((value) => value + 1)}
      >
        Refresh Passport
      </Button>
      <p>
        Committed progress on this device, not cloud or account totals. Practice
        does not inflate quiz statistics.
      </p>
      {error ? (
        <>
          <p role="alert">
            We couldn’t read your saved progress. Existing data has not been
            removed.
          </p>
          <Button
            variant="secondary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry Passport
          </Button>
        </>
      ) : null}
      {!snapshot && !error ? (
        <p role="status">Reading saved progress…</p>
      ) : null}
      {snapshot ? (
        <>
          {notices.length ? (
            <aside aria-label="New device achievements">
              <p>
                Unlocked on this device:{" "}
                {notices.map((n) => n.name).join(" · ")}
              </p>
              <Button
                disabled={dismissing}
                variant="secondary"
                onClick={() => {
                  setDismissing(true);
                  void import("@/lib/achievements/engine")
                    .then((m) =>
                      m.acknowledgeDeviceAchievementNotices(
                        notices.map((n) => n.id),
                      ),
                    )
                    .then(() => {
                      setNotices([]);
                    })
                    .catch(() => {
                      setError(true);
                    })
                    .finally(() => {
                      setDismissing(false);
                    });
                }}
              >
                Dismiss achievement notices
              </Button>
            </aside>
          ) : null}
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
            <div>
              <dt>Personal best</dt>
              <dd>{snapshot.bestScore}</dd>
            </div>
            <div>
              <dt>Best answer streak</dt>
              <dd>{snapshot.bestStreak}</dd>
            </div>
            <div>
              <dt>Total quiz points</dt>
              <dd>{snapshot.totalScore}</dd>
            </div>
            <div>
              <dt>Learning days (UTC)</dt>
              <dd>{snapshot.learningDays}</dd>
            </div>
          </dl>
          <p className="passport-next-goal">
            <strong>Next goal: </strong>
            {snapshot.nextGoal}
          </p>
          <p>
            Expedition stamps and Daily challenge history are saved separately
            on this device. Ranked results appear only after server acceptance.
          </p>
          <details>
            <summary>Quiz mastery</summary>
            <ul className="passport-list">
              {snapshot.modes.map((mode) => (
                <li key={mode.id}>
                  <strong>{mode.name}</strong>
                  <span>
                    {mode.games} completed ·{" "}
                    {mode.accuracy === null
                      ? "No answers yet"
                      : `${mode.accuracy}% correct`}{" "}
                    · best {mode.bestScore}
                  </span>
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Explored countries ({snapshot.countryCount})</summary>
            {snapshot.countryNames.length ? (
              <p>{snapshot.countryNames.join(" · ")}</p>
            ) : (
              <p>Select a country on the globe or search to begin exploring.</p>
            )}
          </details>
          {snapshot.achievements.length ? (
            <details>
              <summary>Saved achievements</summary>
              <ul className="passport-list">
                {snapshot.achievements.map((achievement) => (
                  <li key={achievement.id}>
                    <strong>{achievement.name}</strong>
                    <span>
                      {achievement.isUnlocked
                        ? "Unlocked"
                        : `${achievement.progress}/${achievement.progressMax}`}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {snapshot.archivedAchievements.length ? (
            <details>
              <summary>Archived achievements</summary>
              <p>Historical unlocks retain their original meaning.</p>
              <ul className="passport-list">
                {snapshot.archivedAchievements.map((achievement) => (
                  <li key={achievement.id}>{achievement.name} · Unlocked</li>
                ))}
              </ul>
            </details>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
