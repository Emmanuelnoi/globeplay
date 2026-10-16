"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  EXPEDITION_CATALOG,
  expeditionRepository,
} from "@/lib/expeditions/catalog";
import type { Expedition } from "@/lib/expeditions/contracts";
import { formatDate } from "@/lib/format-date-time";

/** Loaded only when the learner opens About → Sources. */
export function ExpeditionSources() {
  const [packs, setPacks] = useState<Expedition[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.allSettled(
      EXPEDITION_CATALOG.map((entry) => expeditionRepository.load(entry.id)),
    ).then((results) => {
      if (!active) return;
      const loaded = results.flatMap((result) =>
        result.status === "fulfilled" && result.value.status === "ready"
          ? [result.value.pack]
          : [],
      );
      setPacks(loaded);
      setFailed(loaded.length !== EXPEDITION_CATALOG.length);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <section className="about-expedition-sources">
      <h3>World Expeditions sources</h3>
      <p>
        References for the stories, questions, and explanations in each journey.
      </p>
      {loading ? <p role="status">Loading sources…</p> : null}
      {failed ? (
        <div role="status">
          <p>Some journey sources could not be loaded.</p>
          <Button
            onClick={() => {
              setLoading(true);
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            Retry sources
          </Button>
        </div>
      ) : null}
      {packs.map((pack) => (
        <details key={pack.id} className="expedition-sources">
          <summary>{pack.title}</summary>
          <ul>
            {pack.sources.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p>
                  {source.publisher ? `${source.publisher} · ` : ""}Accessed{" "}
                  {formatDate(source.accessedOn)}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
