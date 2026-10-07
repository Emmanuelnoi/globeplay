"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Expedition } from "@/lib/expeditions/contracts";
import { ExpeditionSources } from "./expedition-runner";
import { DailyEntry } from "@/components/daily/daily-entry";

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
  onPreview,
  onRetry,
  loading,
  offline,
  offlineReady = false,
}: {
  entries: readonly LibraryEntry[];
  progress: readonly LibraryProgress[];
  onPreview: (pack: Expedition) => void;
  onRetry: (id: string) => void;
  loading: boolean;
  offline: boolean;
  offlineReady?: boolean;
}) {
  const [topic, setTopic] = useState("");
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
  const renderEntry = (entry: LibraryEntry, featured = false) => {
    const saved = progress.find(
      (item) =>
        item.packId === entry.id &&
        item.contentVersion === entry.pack?.contentVersion,
    );
    return (
      <li
        key={entry.id}
        className={featured ? "expedition-featured" : "expedition-library-row"}
      >
        <div>
          <h4>{entry.title}</h4>
          {entry.pack ? (
            <>
              <p>{entry.pack.learningObjective}</p>
              <span>
                {entry.pack.durationMinutes} min · {entry.pack.difficulty} ·{" "}
                {entry.pack.stops.length} stops
              </span>
              <p className="expedition-offline-label">
                {offline ? "Offline · " : ""}
                {offlineReady
                  ? "Available offline"
                  : "Text ready for this visit · use workspace offline download before leaving"}
              </p>
              {saved ? (
                <p>
                  {saved.completed
                    ? "Completed · stamp earned"
                    : `${saved.completedStops} of ${saved.totalStops} stops saved`}
                </p>
              ) : null}
            </>
          ) : (
            <p role="status">
              Content unavailable ({entry.id}): {entry.error}
            </p>
          )}
        </div>
        {entry.pack ? (
          <Button
            variant={featured ? "primary" : "secondary"}
            onClick={() => onPreview(entry.pack!)}
          >
            {saved && !saved.completed ? "Continue journey" : "Preview route"}
          </Button>
        ) : (
          <Button onClick={() => onRetry(entry.id)}>Retry {entry.title}</Button>
        )}
      </li>
    );
  };
  const continues = filtered.filter((entry) =>
    progress.some(
      (item) =>
        item.packId === entry.id && !item.completed && item.completedStops > 0,
    ),
  );
  const completed = filtered.filter((entry) =>
    progress.some((item) => item.packId === entry.id && item.completed),
  );
  const newEntries = filtered.filter(
    (entry) => !continues.includes(entry) && !completed.includes(entry),
  );
  return (
    <div className="expedition-library">
      <h3>Choose a connected journey</h3>
      <p>Learn relationships between places. No account or timer required.</p>
      <DailyEntry />
      <div className="expedition-filters">
        <label>
          Topic
          <select
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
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
            onChange={(event) => setDifficulty(event.target.value)}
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
            onChange={(event) => setDuration(event.target.value)}
          >
            <option value="">Any duration</option>
            <option value="10">Up to 10 minutes</option>
            <option value="20">Up to 20 minutes</option>
          </select>
        </label>
      </div>
      <p role="status">
        {loading
          ? "Loading expedition catalog…"
          : `${filtered.length} expeditions match your filters.`}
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
            }}
          >
            Clear filters
          </Button>
        </>
      ) : null}
      {continues.length ? (
        <section>
          <h3>Continue</h3>
          <ul>{continues.map((entry) => renderEntry(entry))}</ul>
        </section>
      ) : null}
      {newEntries.length ? (
        <section>
          <h3>New expeditions</h3>
          <ul>
            {newEntries.map((entry, index) => renderEntry(entry, index === 0))}
          </ul>
        </section>
      ) : null}
      {completed.length ? (
        <section>
          <h3>Completed</h3>
          <ul>{completed.map((entry) => renderEntry(entry))}</ul>
        </section>
      ) : null}
    </div>
  );
}

export function ExpeditionPreview({
  pack,
  savedStops,
  mismatch,
  locked,
  disabled = false,
  onStart,
  onBack,
}: {
  pack: Expedition;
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
      <h3>{pack.title}</h3>
      <p>{pack.learningObjective}</p>
      <p>
        {pack.durationMinutes} minutes · {pack.difficulty} · {pack.stops.length}{" "}
        stops
      </p>
      <ol className="expedition-route-preview" aria-label="Route stops">
        {pack.stops.map((stop) => (
          <li key={stop.id}>
            {stop.title}
            <span>
              {stop.locationLabel ??
                `${stop.camera.latitude}°, ${stop.camera.longitude}°`}
            </span>
          </li>
        ))}
      </ol>
      <p>
        Scoring: correct answers earn each task’s displayed points. Hints reduce
        possible points once. Incorrect answers still advance after explanation.
        No time pressure.
      </p>
      {savedStops ? (
        <p>
          {savedStops} of {pack.stops.length} stops saved.
        </p>
      ) : null}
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
      <ExpeditionSources pack={pack} />
      <Button variant="primary" disabled={locked || disabled} onClick={onStart}>
        {mismatch
          ? "Restart updated version"
          : savedStops && savedStops < pack.stops.length
            ? "Continue journey"
            : savedStops === pack.stops.length
              ? "Replay expedition"
              : "Start expedition"}
      </Button>
    </div>
  );
}
