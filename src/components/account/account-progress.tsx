"use client";
import { formatDate, formatDateTime } from "@/lib/format-date-time";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Cloud, RefreshCw } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { DockIconAction } from "@/components/workspace/dock-icon-action";
import type { AccountClient } from "@/lib/auth/account";
import type {
  BrowserAccountProgress,
  AccountProgressStatus,
  GuestQuizPreview,
} from "@/lib/sync/browser-account-progress";
import { deriveAccountPassport } from "@/lib/passport/account-passport";
import { AccountDeletion } from "./account-deletion";

export function AccountProgress({
  ownerId,
  client,
  passportOnly = false,
}: {
  ownerId: string;
  client: AccountClient;
  passportOnly?: boolean;
}) {
  return (
    <ProgressContent
      key={ownerId}
      ownerId={ownerId}
      client={client}
      passportOnly={passportOnly}
    />
  );
}

function ProgressContent({
  ownerId,
  client,
  passportOnly,
}: {
  ownerId: string;
  client: AccountClient;
  passportOnly: boolean;
}) {
  const [status, setStatus] = useState<AccountProgressStatus | null>(null);
  const [preview, setPreview] = useState<GuestQuizPreview | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const controller = useRef<BrowserAccountProgress | null>(null);
  const [renderController, setRenderController] =
    useState<BrowserAccountProgress | null>(null);
  const generation = useRef(0);
  const statusRevision = useRef(0);
  const focusTarget = useRef<"review" | "feedback">("feedback");
  const locked = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const revision = ++generation.current;
    let active: BrowserAccountProgress | undefined;
    const update = () => {
      const request = ++statusRevision.current;
      if (active && generation.current === revision)
        void active
          .status()
          .then((next) => {
            if (
              generation.current === revision &&
              statusRevision.current === request
            )
              setStatus(next);
          })
          .catch(() => {
            if (
              generation.current === revision &&
              statusRevision.current === request
            ) {
              setStatus(null);
              setFailed(true);
              setMessage(
                "Account progress couldn’t be verified. Your device progress is safe.",
              );
            }
          });
    };
    window.addEventListener("globeplay:account-progress-changed", update);
    void import("@/lib/sync/browser-account-progress")
      .then((m) => m.openBrowserAccountProgress(ownerId, client))
      .then(async (value) => {
        active = value;
        if (generation.current !== revision) {
          value.close();
          return;
        }
        controller.current = value;
        setRenderController(value);
        const request = ++statusRevision.current;
        const next = await value.status();
        if (
          generation.current === revision &&
          statusRevision.current === request
        )
          setStatus(next);
      })
      .catch(() => {
        if (generation.current === revision) {
          setFailed(true);
          setMessage(
            "Account progress couldn’t be verified. Your device progress is safe.",
          );
        }
      });
    return () => {
      generation.current = revision + 1;
      controller.current = null;
      active?.close();
      window.removeEventListener("globeplay:account-progress-changed", update);
    };
  }, [ownerId, client, retry]);
  async function run(
    action: (value: BrowserAccountProgress) => Promise<string>,
  ) {
    if (locked.current || !controller.current) return;
    const revision = generation.current;
    const active = controller.current;
    locked.current = true;
    focusTarget.current = "feedback";
    setBusy(true);
    setFailed(false);
    setMessage(null);
    try {
      const text = await action(active);
      if (generation.current !== revision) return;
      const request = ++statusRevision.current;
      const next = await active.status();
      if (generation.current === revision) {
        if (statusRevision.current === request) setStatus(next);
        setMessage(text);
      }
    } catch {
      if (generation.current === revision) {
        setFailed(true);
        setMessage(
          "The action couldn’t finish. Local progress and pending records have been retained. Retry when connected and signed in.",
        );
      }
    } finally {
      locked.current = false;
      if (generation.current === revision) {
        setBusy(false);
        requestAnimationFrame(() =>
          (focusTarget.current === "review"
            ? heading.current
            : feedback.current
          )?.focus({ preventScroll: true }),
        );
      }
    }
  }
  const passport = status?.snapshot
    ? deriveAccountPassport(status.snapshot, ownerId)
    : null;
  const syncLabel = status
    ? !status.online || status.phase === "offline"
      ? "Offline"
      : !status.enabled
        ? "Sync off"
        : status.phase === "paused"
          ? "Paused"
          : status.phase === "attention"
            ? "Needs attention"
            : status.phase === "pending"
              ? "Pending"
              : status.snapshot
                ? "Up to date"
                : "Not refreshed"
    : "Checking…";
  return (
    <section
      className={
        passportOnly
          ? "account-sync-status"
          : "account-sync-status account-sync-compact"
      }
      aria-label={passportOnly ? "Account Passport" : "Account progress"}
      aria-busy={busy}
    >
      {passportOnly ? (
        <h3>Account Passport</h3>
      ) : (
        <div className="account-cloud-header">
          <h3>
            <Icon icon={Cloud} size={18} />
            Cloud progress
          </h3>
          <DockIconAction
            label="Refresh account history"
            icon={RefreshCw}
            disabled={busy || !status?.online}
            onClick={() =>
              void run(async (v) => {
                await v.refresh();
                return "Account history refreshed.";
              })
            }
          />
        </div>
      )}
      {message ? (
        <p ref={feedback} tabIndex={-1} role={failed ? "alert" : "status"}>
          {message}
        </p>
      ) : null}
      {!status ? (
        <>
          {!failed ? <p role="status">Verifying account progress…</p> : null}
          {failed ? (
            <Button
              variant="secondary"
              onClick={() => {
                setMessage(null);
                setFailed(false);
                setRetry((n) => n + 1);
              }}
            >
              Retry account progress
            </Button>
          ) : null}
        </>
      ) : (
        <>
          {passportOnly ? (
            <>
              <p role="status">
                {!status.online && status.phase !== "offline"
                  ? "Offline · "
                  : ""}
                {status.phase === "offline"
                  ? "Offline"
                  : status.phase === "paused"
                    ? "Uploads paused"
                    : status.phase === "attention"
                      ? "Needs attention"
                      : status.phase === "pending"
                        ? "Pending delivery"
                        : status.snapshot
                          ? "Up to date"
                          : "No pending uploads; refresh cloud history"}{" "}
                · {status.pending} pending · {status.blocked} need attention
              </p>
              <p>
                Signing in never claims shared-device history. Account records
                and device records are separate.
              </p>
            </>
          ) : (
            <div className="account-cloud-overview">
              <p role="status">{syncLabel}</p>
              <dl className="account-cloud-counts">
                <div>
                  <dt>Pending</dt>
                  <dd>{status.pending}</dd>
                </div>
                <div>
                  <dt>Attention</dt>
                  <dd>{status.blocked}</dd>
                </div>
              </dl>
            </div>
          )}
          {!passportOnly &&
          !status.snapshot &&
          syncLabel !== "Not refreshed" ? (
            <p className="account-cloud-hint">Cloud history not refreshed.</p>
          ) : null}
          {passportOnly || !preview ? (
            <div className="account-cloud-actions">
              {passportOnly ? (
                <Button
                  variant="secondary"
                  disabled={busy || !status.online}
                  onClick={() =>
                    void run(async (v) => {
                      await v.refresh();
                      return "Account history refreshed.";
                    })
                  }
                >
                  Refresh account history
                </Button>
              ) : null}
              {!passportOnly && !preview ? (
                <>
                  {status.enabled ? (
                    <>
                      <Button
                        variant="primary"
                        disabled={busy || !status.online}
                        onClick={() =>
                          void run(async (v) => {
                            await v.syncNow();
                            return "Delivery checked.";
                          })
                        }
                      >
                        Sync now
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          void run(async (v) => {
                            await v.pause();
                            return "Uploads paused. Progress and pending records are retained.";
                          })
                        }
                      >
                        Pause
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      disabled={busy}
                      onClick={() =>
                        void run(async (v) => {
                          const p = await v.preview();
                          if (controller.current === v) {
                            setPreview(p);
                            focusTarget.current = "review";
                            setSelected([]);
                            setConsent(false);
                            requestAnimationFrame(() =>
                              heading.current?.focus(),
                            );
                          }
                          return "Review ready.";
                        })
                      }
                    >
                      Set up sync
                    </Button>
                  )}
                </>
              ) : null}
            </div>
          ) : null}
          {status.blocked > 0 && !passportOnly ? (
            <>
              <Button
                variant="secondary"
                disabled={busy || !status.online}
                onClick={() =>
                  void run(async (v) => {
                    await v.retryFailed();
                    return "Temporary failures made retryable. Immutable conflicts are retained and never overwritten.";
                  })
                }
              >
                Retry failed uploads
              </Button>
              <p>Saved conflicts are never overwritten.</p>
            </>
          ) : null}
          {preview && !passportOnly ? (
            <div className="account-sync-review">
              <h4 ref={heading} tabIndex={-1}>
                Choose quizzes
              </h4>
              <p>Select your own quizzes. Originals stay on this device.</p>
              <fieldset disabled={busy}>
                <legend>Existing completed quizzes (optional)</legend>
                {preview.quizzes.length ? (
                  <ul className="passport-list">
                    {preview.quizzes.map((q) => (
                      <li key={q.sessionId}>
                        <label className="account-sync-consent">
                          <input
                            type="checkbox"
                            checked={selected.includes(q.sessionId)}
                            onChange={(e) =>
                              setSelected((ids) =>
                                e.target.checked
                                  ? [...ids, q.sessionId]
                                  : ids.filter((id) => id !== q.sessionId),
                              )
                            }
                          />
                          <span>
                            {q.mode} · {formatDate(q.completedAt)} ·{" "}
                            {q.questionCount} questions
                            {q.practice ? " · Practice" : ""}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No eligible unassigned quizzes.</p>
                )}
                <details>
                  <summary>Excluded history</summary>
                  <p>
                    {preview.unsupported} unsupported records stay local ·{" "}
                    {preview.assignedElsewhere} already assigned to another
                    account. Historical discovery counts are not uploaded as new
                    discovery events.
                  </p>
                </details>
                <label className="account-sync-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  Sync future quizzes and country discoveries
                </label>
              </fieldset>
              <Button
                variant="primary"
                disabled={busy || !consent}
                aria-label="Enable sync and add selected quizzes"
                onClick={() =>
                  void run(async (v) => {
                    await v.grant({
                      sessionIds: selected,
                      confirmFutureProgress: true,
                    });
                    if (controller.current === v) setPreview(null);
                    return "Sync enabled for future progress; selected quizzes added to this account’s queue.";
                  })
                }
              >
                Enable sync
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setPreview(null);
                  setSelected([]);
                  setConsent(false);
                }}
              >
                Cancel
              </Button>
            </div>
          ) : null}
          {passportOnly ? (
            passport ? (
              <>
                <p>
                  Last cloud refresh: {formatDateTime(passport.refreshedAt)}.
                  Cached account history remains available offline.
                </p>
                <dl className="passport-metrics">
                  <div>
                    <dt>Countries explored</dt>
                    <dd>
                      {passport.countryCount}/{passport.countryTotal}
                    </dd>
                  </div>
                  <div>
                    <dt>Native completed quizzes</dt>
                    <dd>{passport.completedQuizzes}</dd>
                  </div>
                  <div>
                    <dt>Native personal best</dt>
                    <dd>{passport.bestScore}</dd>
                  </div>
                  <div>
                    <dt>Practice quizzes</dt>
                    <dd>{passport.practiceQuizzes}</dd>
                  </div>
                </dl>
                <p>
                  {passport.importedQuizzes} imported quiz summaries ·{" "}
                  {passport.importedScore} imported points. Unknown historical
                  practice status and question details are excluded from
                  mastery.
                </p>
                <details>
                  <summary>Quiz mastery</summary>
                  <ul className="passport-list">
                    {passport.modes.map((m) => (
                      <li key={m.id}>
                        <strong>{m.name}</strong>
                        <span>
                          {m.games} quizzes ·{" "}
                          {m.accuracy === null
                            ? "Unknown / no native answers"
                            : `${m.accuracy}% correct`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
                <details>
                  <summary>Achievements</summary>
                  <ul className="passport-list">
                    {passport.achievements.map((a) => (
                      <li key={a.id}>
                        <strong>{a.name}</strong>
                        <span>
                          {a.isUnlocked
                            ? "Unlocked"
                            : `${a.progress}/${a.progressMax}`}{" "}
                          · {a.description}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
                <p>
                  Expedition stamps and Daily challenge history stay in their
                  owner-separated device records. They are not legacy account
                  totals.
                </p>
              </>
            ) : (
              <p>
                No cached account history yet. Refresh account history when
                connected; device totals are not substituted.
              </p>
            )
          ) : (
            <details className="account-data-tools">
              <summary>Account data</summary>
              <p>Download your account history.</p>
              <Button
                variant="secondary"
                aria-label="Export account history"
                disabled={busy || !status.online}
                onClick={() =>
                  void run(async (v) => {
                    const data = await v.exportData();
                    if (controller.current !== v) return "";
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(data, null, 2)], {
                        type: "application/json",
                      }),
                    );
                    try {
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = "globeplay-account-progress.json";
                      link.click();
                    } finally {
                      setTimeout(() => URL.revokeObjectURL(url), 30000);
                    }
                    return "Account export prepared. Keep this private download safe.";
                  })
                }
              >
                Export
              </Button>
              {renderController ? (
                <AccountDeletion controller={renderController} />
              ) : null}
            </details>
          )}
        </>
      )}
    </section>
  );
}
