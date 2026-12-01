"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  GEOGRAPHY_LAYER_IDS,
  LAYER_NAMES,
  type GeographyLayerId,
} from "@/lib/geography/contracts";
import {
  useGeographyLayerStore,
  type LayerLoadState,
} from "@/stores/geography-layer-store";

export function GeographyLayers() {
  const state = useGeographyLayerStore();
  return (
    <GeographyLayerControls
      selected={state.selected}
      available={GEOGRAPHY_LAYER_IDS}
      layers={state.layers}
      expanded={state.expanded}
      onExpanded={(expanded) => useGeographyLayerStore.setState({ expanded })}
      rendering={state.rendering}
      storageUnavailable={state.storageUnavailable}
      onToggle={state.toggle}
      onClear={state.clear}
      onRetry={(id) => void state.load(id)}
    />
  );
}

export function GeographyLayerControls({
  selected,
  available,
  layers,
  expanded,
  onExpanded,
  rendering,
  storageUnavailable,
  suppressionReason,
  onToggle,
  onClear,
  onRetry,
}: {
  selected: readonly GeographyLayerId[];
  available: readonly GeographyLayerId[];
  layers: Partial<Record<GeographyLayerId, LayerLoadState>>;
  expanded: boolean;
  onExpanded: (value: boolean) => void;
  rendering: "loading" | "ready" | "unavailable";
  storageUnavailable?: boolean;
  suppressionReason?: string;
  onToggle: (id: GeographyLayerId) => void;
  onClear: () => void;
  onRetry: (id: GeographyLayerId) => void;
}) {
  const panelId = useId();
  const optionsRef = useRef<HTMLFieldSetElement>(null);
  const [announcement, setAnnouncement] = useState("");
  if (suppressionReason)
    return <p className="geography-layer-note">{suppressionReason}</p>;
  return (
    <section className="geography-layers" aria-label="Geography layers">
      <button
        type="button"
        className="wonders-discovery-toggle"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => onExpanded(!expanded)}
      >
        <span>
          Geography layers
          {selected.length ? ` · ${selected.length} active` : ""}
        </span>
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      <div id={panelId} hidden={!expanded}>
        <p className="geography-layer-note">
          Visual learning aids · separate from your progress.
        </p>
        {rendering !== "ready" ? (
          <p>
            {rendering === "unavailable"
              ? "Globe rendering unavailable. Layer descriptions and tables remain available here."
              : "Globe loading. Layer descriptions and tables remain available here."}
          </p>
        ) : null}
        {storageUnavailable ? (
          <p>
            Layer preferences are available for this visit; browser storage is
            unavailable.
          </p>
        ) : null}
        <fieldset ref={optionsRef} className="geography-layer-options">
          <legend className="sr-only">Choose geography layers</legend>
          {available.map((id) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={selected.includes(id)}
                onChange={() => {
                  onToggle(id);
                  setAnnouncement(
                    `${LAYER_NAMES[id]} ${selected.includes(id) ? "hidden" : "selected"}.`,
                  );
                }}
              />
              <span>{LAYER_NAMES[id]}</span>
            </label>
          ))}
        </fieldset>
        {selected.length ? (
          <Button
            variant="ghost"
            onClick={() => {
              onClear();
              setAnnouncement("Geography layers cleared.");
              optionsRef.current
                ?.querySelector("input")
                ?.focus({ preventScroll: true });
            }}
          >
            Clear layers
          </Button>
        ) : null}
        <p className="sr-only" role="status">
          {announcement}
        </p>
        {selected.length ? (
          <div
            className="geography-layer-legend"
            role="region"
            aria-label="Active geography layer legend"
          >
            <p className="geography-layer-note">
              Solid equator · dashed latitude boundaries · fine solar meridians
              · named range lines. Rotate to see labels on the near side.
            </p>
            {GEOGRAPHY_LAYER_IDS.filter((id) => selected.includes(id)).map(
              (id) => {
                const layer = layers[id];
                return (
                  <div className="geography-layer-description" key={id}>
                    <h3>{layer?.data?.title ?? LAYER_NAMES[id]}</h3>
                    {!layer || layer.status === "loading" ? (
                      <p role="status">
                        Loading {LAYER_NAMES[id].toLowerCase()}…
                      </p>
                    ) : layer.status === "error" ? (
                      <>
                        <p>Layer unavailable. Other layers remain usable.</p>
                        <Button onClick={() => onRetry(id)}>
                          Retry {LAYER_NAMES[id].toLowerCase()}
                        </Button>
                      </>
                    ) : layer.data ? (
                      <>
                        <p>{layer.data.description}</p>
                        <table>
                          <caption className="sr-only">
                            {layer.data.title}
                          </caption>
                          <thead>
                            <tr>
                              {layer.data.columns.map((column) => (
                                <th key={column} scope="col">
                                  {column}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {layer.data.rows.map(([name, value]) => (
                              <tr key={name}>
                                <th scope="row">{name}</th>
                                <td>{value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <details className="geography-layer-sources">
                          <summary>Sources · checked 21 Oct 2026</summary>
                          <ul>
                            {layer.data.sources.map((source) => (
                              <li key={source.url}>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {source.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </>
                    ) : null}
                  </div>
                );
              },
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
