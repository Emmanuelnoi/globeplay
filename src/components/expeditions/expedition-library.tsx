"use client";

import { useId, useState } from "react";
import {
  Route,
  Clock3,
  ListFilter,
  Flag,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import type { Expedition } from "@/lib/expeditions/contracts";
import { DailyEntry } from "@/components/daily/daily-entry";
import type { Journey } from "@/lib/expeditions/journey";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import { RouteItinerary } from "./route-itinerary";

export type LibraryEntry = {
  id: string;
  title: string;
  pack?: Expedition;
  error?: string;
};
export type LibraryProgress = {
  packId: string;
  contentVersion: number;
  completedStops: number;
  totalStops: number;
  completed: boolean;
};

export function ExpeditionLibrary({
  entries,
  progress,
  progressLoading = false,
  onPreview,
  onRetry,
  loading,
}: {
  entries: readonly LibraryEntry[];
  progress: readonly LibraryProgress[];
  progressLoading?: boolean;
  onPreview: (pack: Expedition) => void;
  onRetry: (id: string) => void;
  loading: boolean;
}) {
  const [topic, setTopic] = useState("");
  const [showAll, setShowAll] = useState(false);
  const manifestId = useId();
  const [difficulty, setDifficulty] = useState("");
  const [duration, setDuration] = useState("");
  const filtered = entries.filter(
    ({ pack }) =>
      !pack ||
      ((!topic || pack.topic === topic) &&
        (!difficulty || pack.difficulty === difficulty) &&
        (!duration || pack.durationMinutes <= Number(duration))),
  );
  const topics = Array.from(
    new Set(entries.flatMap((entry) => (entry.pack ? [entry.pack.topic] : []))),
  );
  const currentProgress = (entry: LibraryEntry) =>
    progress.find(
      (item) =>
        item.packId === entry.id &&
        item.contentVersion === entry.pack?.contentVersion,
    );
  const available = entries.filter((entry) => entry.pack);
  const completedCount = available.filter(
    (entry) => currentProgress(entry)?.completed,
  ).length;
  const renderEntry = (entry: LibraryEntry, featured = false) => {
    const saved = currentProgress(entry);
    return (
      <tr
        key={entry.id}
        className={featured ? "expedition-manifest-featured" : undefined}
      >
        <th scope="row">
          <span className="expedition-manifest-title">{entry.title}</span>
          {entry.pack ? (
            <span className="expedition-mobile-metadata">
              {entry.pack.stops.length} stops · {entry.pack.durationMinutes} min
              ·{" "}
              {progressLoading
                ? "Progress loading"
                : saved?.completed
                  ? "Completed"
                  : `${saved?.completedStops ?? 0}/${entry.pack.stops.length} saved`}
            </span>
          ) : null}
          {entry.pack ? (
            <span className="expedition-manifest-difficulty">
              {entry.pack.difficulty}
            </span>
          ) : (
            <span role="status">
              Unavailable: {entry.error ?? "Loading content…"}
            </span>
          )}
        </th>
        <td>
          {entry.pack ? (
            <div className="expedition-manifest-stops">
              <span>{entry.pack.stops.length}</span>
              <div className="expedition-route-markers" aria-hidden="true">
                {entry.pack.stops.map((stop, index) => (
                  <span
                    key={stop.id}
                    data-completed={index < (saved?.completedStops ?? 0)}
                  />
                ))}
              </div>
            </div>
          ) : (
            "—"
          )}
        </td>
        <td>{entry.pack ? `${entry.pack.durationMinutes} min` : "—"}</td>
        <td>
          {entry.pack ? (
            progressLoading ? (
              "…"
            ) : (
              <div className="expedition-manifest-progress">
                <progress
                  aria-label={`${entry.title} saved progress`}
                  value={saved?.completedStops ?? 0}
                  max={entry.pack.stops.length}
                />
                <span>
                  {saved?.completed
                    ? "Completed"
                    : `${saved?.completedStops ?? 0}/${entry.pack.stops.length} saved`}
                </span>
              </div>
            )
          ) : (
            "—"
          )}
        </td>
        <td>
          {entry.pack ? (
            <Button
              variant={featured ? "primary" : "secondary"}
              onClick={() => onPreview(entry.pack!)}
            >
              {saved && !saved.completed ? "Continue journey" : "Preview route"}
            </Button>
          ) : (
            <Button onClick={() => onRetry(entry.id)}>
              Retry {entry.title}
            </Button>
          )}
        </td>
      </tr>
    );
  };
  const continues = filtered.filter((entry) => {
    const saved = currentProgress(entry);
    return saved && !saved.completed && saved.completedStops > 0;
  });
  const completed = filtered.filter(
    (entry) => currentProgress(entry)?.completed,
  );
  const newEntries = filtered.filter(
    (entry) =>
      entry.pack && !continues.includes(entry) && !completed.includes(entry),
  );
  const groups = [
    { label: "Continue", rows: continues },
    { label: "New expeditions", rows: newEntries },
    { label: "Completed", rows: completed },
    { label: "Unavailable", rows: filtered.filter((entry) => !entry.pack) },
  ];
  const ordered = groups.flatMap((group) => group.rows);
  const visibleIds = new Set(
    (showAll ? ordered : ordered.slice(0, 3)).map((entry) => entry.id),
  );
  const visibleGroups = groups.map((group) => ({
    ...group,
    rows: group.rows.filter((entry) => visibleIds.has(entry.id)),
  }));
  return (
    <div className="expedition-library">
      <div className="expedition-library-intro">
        <div>
          <h3>
            <Icon icon={Route} size={20} /> Route manifest
          </h3>
        </div>
        <dl className="expedition-library-totals">
          <div>
            <dt>
              <span className="expedition-total-label-wide">
                Available routes
              </span>
              <span className="expedition-total-label-compact">Routes</span>
            </dt>
            <dd>{loading ? "…" : available.length}</dd>
          </div>
          <div>
            <dt>
              <span className="expedition-total-label-wide">
                Routes completed
              </span>
              <span className="expedition-total-label-compact">Completed</span>
            </dt>
            <dd>{loading || progressLoading ? "…" : completedCount}</dd>
          </div>
        </dl>
        {filtered.length > 3 ? (
          <Button
            variant="ghost"
            className="expedition-library-toggle"
            type="button"
            aria-label={
              showAll
                ? "Show fewer routes"
                : `View all routes (${filtered.length})`
            }
            aria-expanded={showAll}
            aria-controls={manifestId}
            onClick={(event) => {
              const toggle = event.currentTarget;
              setShowAll(!showAll);
              if (showAll)
                requestAnimationFrame(() => {
                  toggle.focus();
                  toggle.scrollIntoView?.({ block: "nearest" });
                });
            }}
          >
            <Icon icon={showAll ? ChevronUp : ChevronDown} size={16} />
            <span className="expedition-toggle-label-wide">
              {showAll
                ? "Show fewer routes"
                : `View all routes (${filtered.length})`}
            </span>
            <span
              className="expedition-toggle-label-compact"
              aria-hidden="true"
            >
              {showAll ? "Show fewer" : `View all (${filtered.length})`}
            </span>
          </Button>
        ) : null}
      </div>
      <details className="expedition-filter-details">
        <summary>
          <Icon icon={ListFilter} size={16} /> Filter
          {topic || difficulty || duration ? " · filters applied" : ""}
        </summary>
        <div className="expedition-filters">
          <label>
            Topic
            <select
              value={topic}
              onChange={(event) => {
                setTopic(event.target.value);
                setShowAll(false);
              }}
            >
              <option value="">All topics</option>
              {topics.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Difficulty
            <select
              value={difficulty}
              onChange={(event) => {
                setDifficulty(event.target.value);
                setShowAll(false);
              }}
            >
              <option value="">All difficulties</option>
              {["introductory", "intermediate", "advanced"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Duration
            <select
              value={duration}
              onChange={(event) => {
                setDuration(event.target.value);
                setShowAll(false);
              }}
            >
              <option value="">Any duration</option>
              <option value="10">Up to 10 minutes</option>
              <option value="20">Up to 20 minutes</option>
            </select>
          </label>
        </div>
      </details>
      <p className="expedition-filter-result" role="status">
        {loading ? "Loading expedition catalog…" : `${filtered.length} routes`}
      </p>
      {!loading && !filtered.length ? (
        <>
          <p>
            No expeditions match these topic, difficulty, and duration filters.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setTopic("");
              setDifficulty("");
              setDuration("");
              setShowAll(false);
            }}
          >
            Clear filters
          </Button>
        </>
      ) : null}
      {filtered.length ? (
        <div
          className="expedition-manifest-wrap"
          id={manifestId}
          role="region"
          aria-label="Expedition route manifest"
          tabIndex={0}
        >
          <table className="expedition-manifest">
            <caption className="sr-only">Expedition route manifest</caption>
            <thead>
              <tr>
                <th scope="col">
                  <Icon icon={Route} size={14} />
                  Journey
                </th>
                <th scope="col">
                  <Icon icon={Flag} size={14} />
                  Stops
                </th>
                <th scope="col">
                  <Icon icon={Clock3} size={14} />
                  Time
                </th>
                <th scope="col">Progress</th>
                <th scope="col">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            {visibleGroups
              .filter((group) => group.rows.length)
              .map((group) => (
                <tbody key={group.label}>
                  <tr className="expedition-manifest-group">
                    <th colSpan={5} scope="rowgroup">
                      {group.label}
                    </th>
                  </tr>
                  {group.rows.map((entry, index) =>
                    renderEntry(
                      entry,
                      group.label === "Continue"
                        ? index === 0
                        : group.label === "New expeditions" &&
                            !continues.length &&
                            index === 0,
                    ),
                  )}
                </tbody>
              ))}
          </table>
        </div>
      ) : null}
      <div className="expedition-daily-entry">
        <DailyEntry />
      </div>
    </div>
  );
}

export function ExpeditionPreview({
  pack,
  journey,
  owner = journey?.checkpoint.owner ?? "device",
  savedStops,
  mismatch,
  locked,
  disabled = false,
  onStart,
  onBack,
}: {
  pack: Expedition;
  journey?: Journey;
  owner?: string;
  savedStops: number;
  mismatch: boolean;
  locked: boolean;
  disabled?: boolean;
  onStart: () => void;
  onBack: () => void;
}) {
  return (
    <div className="expedition-preview">
      <Button variant="ghost" onClick={onBack}>
        Back to library
      </Button>
      <h3 tabIndex={-1}>{pack.title}</h3>
      <p>{pack.learningObjective}</p>
      <div className="expedition-preview-meta">
        <span>
          <Icon icon={Clock3} size={16} />
          {pack.durationMinutes} min
        </span>
        <span>
          <Icon icon={Flag} size={16} />
          {pack.stops.length} stops
        </span>
        <span>{pack.difficulty}</span>
      </div>
      {mismatch ? (
        <p role="status">
          This journey was updated. Your old record is preserved. Restart the
          updated version to begin a separate journey.
        </p>
      ) : null}
      {locked ? (
        <p>
          Complete the prerequisite expeditions first:{" "}
          {pack.prerequisiteIds.join(", ")}.
        </p>
      ) : null}
      <WorkbenchActions
        className="expedition-preview-launch"
        label="Expedition actions"
      >
        <Button
          variant="primary"
          disabled={locked || disabled}
          onClick={onStart}
        >
          {mismatch
            ? "Restart updated version"
            : savedStops && savedStops < pack.stops.length
              ? "Continue journey"
              : savedStops === pack.stops.length
                ? "Replay expedition"
                : "Start expedition"}
        </Button>
        <span>
          {savedStops} of {pack.stops.length} stops saved
        </span>
        <progress
          aria-label="Saved route progress"
          value={savedStops}
          max={pack.stops.length}
        />
      </WorkbenchActions>
      <RouteItinerary pack={pack} journey={journey} owner={owner} preview />
    </div>
  );
}
