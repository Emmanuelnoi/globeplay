"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Medal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAccount } from "@/components/account/use-account";
import { captureProductEvent } from "@/lib/observability";
import { usePreferencesStore } from "@/stores/preferences-store";
import { rankingPeriod } from "@/lib/rankings/period";
import {
  RANKING_MODES,
  type RankingQuery,
  type RankingSnapshot,
} from "@/lib/rankings/contracts";
import {
  fetchRankings,
  readPublicRankings,
} from "@/lib/rankings/browser-rankings";

const modeLabels: Record<RankingQuery["mode"], string> = {
  "daily-world": "Daily World Challenge",
  "capital-match": "Capital quiz",
  "flag-id": "Flag quiz",
  "facts-guess": "Country facts quiz",
  "find-country": "Country location quiz",
};
type View = {
  status: "loading" | "ready" | "offline" | "error" | "unavailable";
  snapshot: RankingSnapshot | null;
  fetchedAt?: string;
  actor: string | null;
  cached?: boolean;
};

export function RankingsWorkbench() {
  const account = useAccount();
  const actor = account.status === "ready" ? (account.user?.id ?? null) : null;
  const [period, setPeriod] = useState<RankingQuery["period"]>("daily");
  const [mode, setMode] = useState<RankingQuery["mode"]>("daily-world");
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState<View>({
    status: "loading",
    snapshot: null,
    actor: null,
  });
  const [online, setOnline] = useState(true);
  const date = new Date().toISOString().slice(0, 10);
  const collapsed = usePreferencesStore(
    (state) => state.collapsed.rankings === true,
  );
  const request = useRef(0);
  useEffect(() => {
    const changed = () => setOnline(navigator.onLine);
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    changed();
    return () => {
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
    };
  }, []);
  useEffect(() => {
    const version = ++request.current;
    const controller = new AbortController();
    const query: RankingQuery = {
      mode,
      period,
      date,
      contentVersion: 1,
      generatorVersion: 1,
      scoringVersion: 1,
      limit: 50,
    };
    const cached = readPublicRankings(query);
    const retain = (previous: View) => {
      const matches =
        previous.snapshot?.query.mode === mode &&
        previous.snapshot.query.period === period &&
        previous.snapshot.query.date === date;
      const snapshot =
        cached?.snapshot ??
        (matches && previous.snapshot
          ? {
              ...previous.snapshot,
              ownRank: null,
              rows: previous.snapshot.rows.map((row) => ({
                ...row,
                isOwn: false,
              })),
            }
          : null);
      return {
        snapshot,
        fetchedAt:
          cached?.fetchedAt ?? (matches ? previous.fetchedAt : undefined),
        actor: null,
      };
    };
    // A response is accepted only for this query and verified actor. Public
    // cache never contains an own-row marker or private identity.
    const load = async () => {
      if (!navigator.onLine) {
        setView((previous) => {
          const retained = retain(previous);
          return {
            ...retained,
            status: retained.snapshot ? "offline" : "error",
          };
        });
        return;
      }
      setView((previous) => ({ ...retain(previous), status: "loading" }));
      try {
        const result = await fetchRankings(query, controller.signal);
        if (controller.signal.aborted || request.current !== version) return;
        setView(
          result.status === "unavailable"
            ? { status: "unavailable", snapshot: null, actor: null }
            : {
                status: "ready",
                snapshot: result.snapshot,
                fetchedAt: result.fetchedAt,
                actor,
                cached: result.cached,
              },
        );
      } catch {
        if (!controller.signal.aborted && request.current === version)
          setView((previous) => {
            const retained = retain(previous);
            return {
              ...retained,
              status: navigator.onLine
                ? "error"
                : retained.snapshot
                  ? "offline"
                  : "error",
            };
          });
      }
    };
    // Initial/loading state is intentional for an external request lifecycle.
    void load();
    return () => controller.abort();
  }, [mode, period, date, actor, refresh, online]);
  const bounds = rankingPeriod(date, period);
  const currentQuery = view.snapshot?.query;
  const snapshot =
    currentQuery?.mode === mode &&
    currentQuery.period === period &&
    currentQuery.date === date
      ? view.snapshot
      : null;
  const showOwn =
    view.status === "ready" && view.actor === actor && actor !== null;
  const own = showOwn ? snapshot?.ownRank : null;
  const rowCount = snapshot?.rows.length ?? 0;
  useEffect(() => {
    if (view.status === "loading") return;
    captureProductEvent({
      name: "rankings_viewed",
      mode,
      period,
      state: view.status === "ready" && rowCount === 0 ? "empty" : view.status,
    });
  }, [view.status, mode, period, rowCount]);
  const play = () =>
    window.dispatchEvent(
      new CustomEvent(
        mode === "daily-world" ? "globeplay:open-daily" : "globeplay:open-quiz",
      ),
    );
  return (
    <section
      className={`mode-workbench expedition-workbench rankings-workbench${collapsed ? " mode-workbench--collapsed" : ""}`}
      aria-labelledby="workbench-title"
      data-mode="rankings"
      data-collapsed={collapsed}
    >
      <div className="expedition-workbench-header">
        <div className="workbench-title-row">
          <Icon icon={Medal} size={22} />
          <h2 id="workbench-title">Rankings</h2>
        </div>
        <button
          type="button"
          className="workbench-toggle"
          aria-expanded={!collapsed}
          aria-controls="rankings-details"
          aria-label={`${collapsed ? "Expand" : "Collapse"} Rankings workbench`}
          onClick={() =>
            usePreferencesStore.getState().setCollapsed("rankings", !collapsed)
          }
        >
          <Icon icon={collapsed ? ChevronUp : ChevronDown} size={18} />
        </button>
      </div>
      <div
        id="rankings-details"
        className="expedition-workbench-body"
        hidden={collapsed}
      >
        <div className="rankings-filters">
          <label>
            Period
            <select
              value={period}
              onChange={(event) =>
                setPeriod(event.target.value as RankingQuery["period"])
              }
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="all-time">All time</option>
            </select>
          </label>
          <label>
            Mode
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as RankingQuery["mode"])
              }
            >
              {RANKING_MODES.map((item) => (
                <option key={item} value={item}>
                  {modeLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <Button
            onClick={() => setRefresh((value) => value + 1)}
            disabled={view.status === "loading"}
          >
            Refresh rankings
          </Button>
        </div>
        <p className="rankings-context">
          {bounds
            ? `${bounds.start} 00:00 UTC to ${bounds.end} 00:00 UTC (end exclusive)`
            : `All accepted dates through ${date} UTC`}
          . Content, generator and scoring version 1.
        </p>
        <p role="status" aria-live="polite">
          {view.status === "loading"
            ? "Loading rankings for these filters…"
            : view.status === "unavailable"
              ? "Rankings are not deployed or available yet. Local practice remains available; local history is never treated as ranked proof."
              : view.status === "offline"
                ? "Offline. Showing a saved public snapshot, not live rankings."
                : view.status === "error"
                  ? snapshot
                    ? "Rankings could not refresh. The saved public snapshot is retained."
                    : "Rankings could not load. No saved snapshot is available for these filters."
                  : snapshot?.rows.length
                    ? `${snapshot.participants} participants. Rankings loaded.`
                    : "No accepted results in this period yet."}
        </p>
        {view.fetchedAt && snapshot ? (
          <p>
            Public snapshot fetched{" "}
            {new Date(view.fetchedAt)
              .toISOString()
              .replace("T", " ")
              .replace(".000Z", " UTC")}
            {view.status === "ready" && !view.cached
              ? ". Offline cache could not be saved."
              : "."}
          </p>
        ) : null}
        {view.status === "error" ? (
          <Button onClick={() => setRefresh((value) => value + 1)}>
            Retry rankings
          </Button>
        ) : null}
        {own ? (
          <p className="rankings-own">
            Your position: rank {own.rank} · {own.score} points ·{" "}
            {own.correctAnswers}/{own.totalQuestions} correct ·{" "}
            {(own.durationMilliseconds / 1000).toFixed(1)} server seconds.
          </p>
        ) : view.status === "ready" && actor ? (
          <p>No accepted position for your account in this period.</p>
        ) : null}
        {snapshot?.rows.length ? (
          <div
            className="rankings-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Ranking results, scroll horizontally if needed"
          >
            <table className="rankings-table">
              <caption>{modeLabels[mode]} rankings</caption>
              <thead>
                <tr>
                  <th scope="col">Rank</th>
                  <th scope="col">Explorer</th>
                  <th scope="col">Score (points)</th>
                  <th scope="col">Correct answers</th>
                  <th scope="col">Server time (seconds)</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.rows.map((row) => (
                  <tr key={row.displayName} data-own={showOwn && row.isOwn}>
                    <th scope="row">{row.rank}</th>
                    <td>
                      {row.displayName}
                      {showOwn && row.isOwn ? " (you)" : ""}
                    </td>
                    <td>{row.score}</td>
                    <td>
                      {row.correctAnswers}/{row.totalQuestions}
                    </td>
                    <td>{(row.durationMilliseconds / 1000).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {view.status !== "loading" && !snapshot?.rows.length ? (
          <Button onClick={play}>
            Practice{" "}
            {mode === "daily-world"
              ? "Daily World Challenge"
              : "a geography quiz"}
          </Button>
        ) : null}
        <details className="rankings-help">
          <summary>How rankings work</summary>
          <p>
            Only accepted server-issued results appear here. Each explorer
            contributes their best result for this mode and UTC period. Scores
            descend, then correct answers descend, then server time ascends.
            Identical values share a rank. Public names are assigned pseudonyms,
            not profile names.
          </p>
          <p>
            Daily has three stages. Ranked quizzes use medium difficulty and ten
            questions. Other practice, offline results and imported learning
            history are not uploaded automatically or ranked. Public rows can be
            read without signing in. Sign in and explicitly choose ranked play
            to earn a position.
          </p>
        </details>
      </div>
    </section>
  );
}
