"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { useAccount } from "@/components/account/use-account";
import { Button } from "@/components/ui/button";
import { WorkbenchActions } from "@/components/workspace/workbench-actions";
import {
  getCountryById,
  searchCountries,
} from "@/lib/countries/country-catalog";
import {
  capitalLabel,
  comparisonRows,
  customJourneyRoute,
  journeyLegs,
  journeyTotal,
  type CustomJourney,
} from "@/lib/custom-journey/model";
import { customJourneySession } from "@/stores/custom-journey-store";
import { useCustomJourneySceneStore } from "@/stores/custom-journey-scene-store";

const km = (value: number | null) =>
  value === null
    ? "Distance unavailable"
    : `${value.toLocaleString("en-US")} km`;
export function JourneyBuilder() {
  const account = useAccount();
  const [deviceOnly, setDeviceOnly] = useState(false);
  const owner =
    account.status === "ready"
      ? account.user
        ? `account:${account.user.id}`
        : "device"
      : account.status === "disabled" ||
          (account.status === "error" && deviceOnly)
        ? "device"
        : null;
  return (
    <details className="custom-journey">
      <summary>Build your journey</summary>
      <div className="custom-journey-panel">
        {owner ? (
          <JourneySession key={owner} owner={owner} />
        ) : (
          <>
            <p role="status">
              {account.status === "error"
                ? "Account verification unavailable. Saved account journeys remain separate."
                : "Checking journey identity…"}
            </p>
            {account.status === "error" ? (
              <div className="custom-journey-actions">
                <Button onClick={account.refresh}>
                  Retry account verification
                </Button>
                <Button onClick={() => setDeviceOnly(true)}>
                  Use device journey
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </details>
  );
}

function JourneySession({ owner }: { owner: string }) {
  const store = useMemo(() => customJourneySession(owner), [owner]);
  const state = useStore(store);
  const { record } = state;
  const [query, setQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const lease = useMemo(() => Symbol("custom journey scene"), []);
  const route = useMemo(() => customJourneyRoute(record), [record]);
  useLayoutEffect(() => {
    useCustomJourneySceneStore.getState().publish(lease, route);
    return () => useCustomJourneySceneStore.getState().clear(lease);
  }, [lease, route]);
  useEffect(() => {
    void store.getState().load();
    void store.getState().check();
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("globeplay-custom-journeys-v1");
    } catch {
      /* CAS still protects writes without tab notifications. */
    }
    if (channel)
      channel.onmessage = (event) => {
        if (event.data?.owner === owner) void store.getState().check();
      };
    const saved = (event: Event) => {
      if ((event as CustomEvent).detail?.owner === owner)
        channel?.postMessage({ owner });
    };
    const check = () => {
      if (document.visibilityState !== "hidden") void store.getState().check();
    };
    window.addEventListener("globeplay:custom-journey-saved", saved);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      channel?.close();
      window.removeEventListener("globeplay:custom-journey-saved", saved);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [store, owner]);
  const transition = (action: () => void, focusScene = true) => {
    action();
    const next = store.getState().record;
    requestAnimationFrame(() => {
      if (focusScene && next.phase === "active")
        window.dispatchEvent(
          new CustomEvent("globeplay:custom-journey-focus", {
            detail: { owner, id: next.countries[next.index] },
          }),
        );
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    });
  };
  const edit = () => {
    state.edit(record.countries);
    requestAnimationFrame(() => search.current?.focus());
  };
  const move = (index: number, direction: number) => {
    const ids = [...record.countries];
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    state.edit(ids);
    setAnnouncement(
      `${getCountryById(ids[index + direction])!.name} moved to stop ${index + direction + 1}.`,
    );
  };
  const remove = (index: number) => {
    const name = getCountryById(record.countries[index])!.name;
    const ids = record.countries.filter((_, i) => i !== index);
    state.edit(ids);
    setAnnouncement(`${name} removed. ${ids.length} countries selected.`);
    requestAnimationFrame(() => {
      const rows = list.current?.querySelectorAll("li");
      const row = rows?.[Math.min(index, ids.length - 1)];
      const target = row?.querySelector<HTMLButtonElement>(
        "button:not(:disabled)",
      );
      (target ?? search.current)?.focus();
    });
  };
  return (
    <div data-journey-phase={record.phase} data-journey-save={state.status}>
      <p className="custom-journey-note">
        Custom exploration ·{" "}
        {owner === "device"
          ? "Device journey"
          : "Account journey on this device"}{" "}
        · no scores or stamps.
      </p>
      <p role="status" aria-label="Custom journey saving">
        {state.status === "loading"
          ? "Loading saved journey…"
          : state.status === "error"
            ? "Journey is unsaved. Browser storage is unavailable; keep this tab open and retry."
            : state.status === "conflict"
              ? "A newer saved journey is available. Your current route is kept until you reload it."
              : state.dirty || state.status === "saving"
                ? "Saving journey…"
                : "Saved on this device."}
      </p>
      {state.status === "error" ? (
        <Button onClick={() => void state.retry()}>Retry saving journey</Button>
      ) : null}
      {state.status === "conflict" ? (
        <Button onClick={() => void state.reload()}>
          Reload saved journey
        </Button>
      ) : null}
      {state.review ? (
        <p role="status">
          Saved journey needs review. Valid countries were kept as a draft;
          review the order before Start.
        </p>
      ) : null}
      {state.recovered ? (
        <div>
          <p>Your previous route is retained as a recoverable draft.</p>
          <Button onClick={state.recover}>Restore recovered draft</Button>
        </div>
      ) : null}
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {state.status !== "loading" ? (
        record.phase === "draft" ? (
          <>
            <label htmlFor="journey-country-search">
              Find a country for your journey
            </label>
            <input
              id="journey-country-search"
              ref={search}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <p role="status">
              {record.countries.length === 5
                ? "Five countries selected"
                : record.countries.length === 0
                  ? "Choose 3 to 5 countries"
                  : record.countries.length < 3
                    ? `Choose ${3 - record.countries.length} more ${record.countries.length === 2 ? "country" : "countries"} to start`
                    : `${record.countries.length} countries selected`}
            </p>
            {query.trim() ? (
              <ul
                className="custom-journey-search"
                aria-label="Journey country results"
              >
                {searchCountries(query, 6).map((country) => {
                  const selected = record.countries.includes(country.id);
                  return (
                    <li key={country.id}>
                      <Button
                        disabled={selected || record.countries.length === 5}
                        aria-label={`Add ${country.name} to journey${selected ? " · selected" : ""}`}
                        onClick={() => {
                          state.edit([...record.countries, country.id]);
                          setAnnouncement(
                            `${country.name} added. ${record.countries.length + 1} countries selected.`,
                          );
                          search.current?.focus();
                        }}
                      >
                        {country.name}
                        {selected ? " · selected" : ""}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {query.trim() && searchCountries(query, 6).length === 0 ? (
              <p>No matching countries.</p>
            ) : null}
            <ol
              ref={list}
              className="custom-journey-itinerary"
              aria-label="Journey itinerary"
            >
              {record.countries.map((id, index) => {
                const country = getCountryById(id)!;
                return (
                  <li key={id}>
                    <span>
                      <strong>
                        {index + 1}. {country.name}
                      </strong>
                      <span>Capital(s): {capitalLabel(country)}</span>
                    </span>
                    <div className="custom-journey-actions">
                      <Button
                        disabled={index === 0}
                        aria-label={`Move ${country.name} up`}
                        onClick={() => move(index, -1)}
                      >
                        Up
                      </Button>
                      <Button
                        disabled={index === record.countries.length - 1}
                        aria-label={`Move ${country.name} down`}
                        onClick={() => move(index, 1)}
                      >
                        Down
                      </Button>
                      <Button
                        aria-label={`Remove ${country.name} from journey`}
                        onClick={() => remove(index)}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <WorkbenchActions label="Custom journey setup actions">
              <Button
                variant="primary"
                disabled={record.countries.length < 3}
                onClick={() => transition(state.start)}
              >
                Start journey
              </Button>
            </WorkbenchActions>
          </>
        ) : record.phase === "active" ? (
          <>
            <JourneyStop record={record} heading={heading} />
            <WorkbenchActions
              className="custom-journey-actions"
              label="Custom journey continuation actions"
            >
              <Button variant="primary" onClick={() => transition(state.next)}>
                {record.index === record.countries.length - 1
                  ? "Finish journey"
                  : "Next stop"}
              </Button>
              <Button onClick={edit}>Edit journey</Button>
            </WorkbenchActions>
            <ol className="custom-journey-itinerary" aria-label="Journey stops">
              {record.countries.map((id, index) => (
                <li key={id}>
                  <Button
                    aria-current={index === record.index ? "step" : undefined}
                    onClick={() => transition(() => state.visit(index))}
                  >
                    {index + 1}. {getCountryById(id)!.name}
                  </Button>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <JourneySummary
            record={record}
            heading={heading}
            onEdit={edit}
            onRestart={() => transition(state.start)}
          />
        )
      ) : null}
      <p className="custom-journey-note">
        Approximate distance between country reference points. Direct distances,
        not travel routes.
      </p>
    </div>
  );
}

export function JourneyStop({
  record,
  heading,
}: {
  record: CustomJourney;
  heading: React.Ref<HTMLHeadingElement>;
}) {
  const country = getCountryById(record.countries[record.index])!;
  const previous =
    record.index > 0
      ? getCountryById(record.countries[record.index - 1])
      : undefined;
  const rows = comparisonRows(country),
    prior = previous ? comparisonRows(previous) : null;
  return (
    <section aria-label="Current journey stop">
      <h3 ref={heading} tabIndex={-1}>
        Stop {record.index + 1} of {record.countries.length} · {country.name}
      </h3>
      <p>Capital(s): {capitalLabel(country)}</p>
      {previous ? (
        <p>
          From {previous.name}:{" "}
          {km(journeyLegs(record.countries)[record.index - 1].km)}
        </p>
      ) : (
        <p>First stop · choose Next stop to compare places.</p>
      )}
      <div
        className="custom-journey-table"
        tabIndex={0}
        role="region"
        aria-label="Stop comparison"
      >
        <table>
          <caption>
            {previous
              ? `Compare ${previous.name} and ${country.name}`
              : country.name}
          </caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              {previous ? <th scope="col">{previous.name}</th> : null}
              <th scope="col">{country.name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value], i) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {prior ? <td>{prior[i][1]}</td> : null}
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Data and reference points</summary>
        <p>
          Bundled country catalog reference: {country.latitude}°,{" "}
          {country.longitude}°. These are country reference coordinates, not
          verified capital coordinates.
        </p>
        <p>
          Great-circle distances use a 6,371 km spherical Earth radius (
          <a
            href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html"
            target="_blank"
            rel="noreferrer"
          >
            NASA Earth Fact Sheet
          </a>
          , checked 23 Oct 2026). Each leg is rounded to the nearest kilometre;
          totals sum those same rounded legs.
        </p>
        <p>
          Source: {country.dataSource}.{" "}
          {previous ? `Previous source: ${previous.dataSource}.` : ""} Figures
          may use different years or estimates; missing values remain
          unavailable.
        </p>
      </details>
    </section>
  );
}
export function JourneySummary({
  record,
  heading,
  onEdit,
  onRestart,
}: {
  record: CustomJourney;
  heading: React.Ref<HTMLHeadingElement>;
  onEdit(): void;
  onRestart(): void;
}) {
  return (
    <section aria-label="Journey summary">
      <h3 ref={heading} tabIndex={-1}>
        Journey finished
      </h3>
      <p>
        {record.countries.length} countries · Total direct distance:{" "}
        {km(journeyTotal(record.countries))}
      </p>
      <ol className="custom-journey-itinerary">
        {record.countries.map((id, index) => (
          <li key={id}>
            <span>
              {index + 1}. {getCountryById(id)!.name} · Capital(s):{" "}
              {capitalLabel(getCountryById(id)!)}
            </span>
            {index > 0 ? (
              <span>{km(journeyLegs(record.countries)[index - 1].km)}</span>
            ) : null}
          </li>
        ))}
      </ol>
      <WorkbenchActions
        className="custom-journey-actions"
        label="Custom journey result actions"
      >
        <Button variant="primary" onClick={onEdit}>
          Edit journey
        </Button>
        <Button onClick={onRestart}>Start again</Button>
      </WorkbenchActions>
    </section>
  );
}
