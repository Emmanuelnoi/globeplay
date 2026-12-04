"use client";
/* Packaged local SVG flags do not require image optimization. */
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import {
  X,
  Table2,
  ChartNoAxesColumn,
  Users,
  CircleDollarSign,
  HeartPulse,
  Smile,
  ChartNoAxesCombined,
  Globe2,
  type LucideIcon,
} from "lucide-react";
import { DockIconAction } from "./dock-icon-action";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { getCountryById } from "@/lib/countries/country-catalog";
import {
  sortComparedCountries,
  formatComparisonMetric as metric,
} from "@/lib/countries/country-comparison";
import {
  useComparisonStore,
  type ComparisonSort,
} from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { IndicatorEvidence } from "./indicator-evidence";
import {
  indicatorObservation,
  INDICATORS,
} from "@/lib/countries/indicator-observations";
import type { IndicatorKey } from "@/data/country.types";

const columns: {
  key: ComparisonSort;
  label: string;
  short: string;
  unit?: string;
  icon: LucideIcon;
}[] = [
  { key: "name", label: "Country", short: "Country", icon: Globe2 },
  {
    key: "population",
    label: "Population (people)",
    short: "Population",
    unit: "people",
    icon: Users,
  },
  {
    key: "gdpPerCapita",
    label: "GDP per capita (USD)",
    short: "GDP / person",
    unit: "USD",
    icon: CircleDollarSign,
  },
  {
    key: "hdi",
    label: "HDI (0–1)",
    short: "HDI",
    unit: "0–1",
    icon: ChartNoAxesCombined,
  },
  {
    key: "lifeExpectancy",
    label: "Life expectancy (years)",
    short: "Life expectancy",
    unit: "years",
    icon: HeartPulse,
  },
  {
    key: "happiness",
    label: "Happiness (0–10)",
    short: "Happiness",
    unit: "0–10",
    icon: Smile,
  },
];
export function CompareCountryButton({ id }: { id: string }) {
  const included = useComparisonStore((state) => state.countryIds.includes(id));
  const add = useComparisonStore((state) => state.addCountry);
  const remove = useComparisonStore((state) => state.removeCountry);
  const blocked = useComparisonStore((state) => state.pendingCountryId === id);
  return (
    <>
      <Button
        variant={included ? "secondary" : "primary"}
        className={included ? "comparison-remove" : "country-comparison-add"}
        onClick={() => (included ? remove(id) : add(id))}
      >
        {included ? "Remove from comparison" : "Add to comparison"}
      </Button>
      {blocked ? (
        <p role="status" className="country-data-note">
          Five-country limit reached. Choose a replacement below.
        </p>
      ) : null}
    </>
  );
}
type LensMetric = Exclude<ComparisonSort, "name">;
const lensFormats: Record<LensMetric, { digits: number; currency?: boolean }> =
  {
    population: { digits: 0 },
    gdpPerCapita: { digits: 0, currency: true },
    hdi: { digits: 3 },
    lifeExpectancy: { digits: 1 },
    happiness: { digits: 2 },
  };

export function CountryComparison() {
  const ids = useComparisonStore((state) => state.countryIds);
  const sort = useComparisonStore((state) => state.sort);
  const direction = useComparisonStore((state) => state.direction);
  const pendingId = useComparisonStore((state) => state.pendingCountryId);
  const remove = useComparisonStore((state) => state.removeCountry);
  const clear = useComparisonStore((state) => state.clearCountries);
  const setSort = useComparisonStore((state) => state.setSort);
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const countries = sortComparedCountries(ids, sort, direction);
  const pending = pendingId ? getCountryById(pendingId) : undefined;
  const [representation, setRepresentation] = useState<"table" | "chart">(
    "table",
  );
  const [lens, setLens] = useState<LensMetric>("population");
  const maximum = Math.max(
    0,
    ...countries.map((country) => country[lens] ?? 0),
  );
  const focus = (id: string) => {
    useCountryStore.getState().selectCountry(id, true);
    useWorkspaceStore.getState().setActiveMode("explore");
  };
  return (
    <section
      id="country-comparison"
      className="country-comparison"
      data-empty={!countries.length}
      aria-label="Country comparison"
      tabIndex={-1}
    >
      <div className="comparison-heading">
        <h3>Country comparison</h3>
        <span>{ids.length}/5 in comparison</span>
        {countries.length ? (
          <div
            className="comparison-view-control"
            role="group"
            aria-label="Comparison view"
          >
            <Button
              aria-pressed={representation === "table"}
              onClick={() => setRepresentation("table")}
            >
              <Icon icon={Table2} size={16} />
              Table
            </Button>
            <Button
              aria-pressed={representation === "chart"}
              onClick={() => setRepresentation("chart")}
            >
              <Icon icon={ChartNoAxesColumn} size={16} />
              Chart
            </Button>
          </div>
        ) : null}
      </div>
      {countries.length ? (
        <div className="comparison-selection-row">
          <ul
            className="comparison-country-chips"
            aria-label="Compared countries"
          >
            {countries.map((country) => (
              <li key={country.id}>
                <button
                  type="button"
                  onClick={() => focus(country.id)}
                  aria-label={`Explore ${country.name} from comparison strip`}
                >
                  <img
                    src={`/flags/${country.alpha2.toLowerCase()}.svg`}
                    width={24}
                    height={16}
                    alt=""
                  />
                  {country.name}
                </button>
                <DockIconAction
                  label={`Remove ${country.name} from comparison strip`}
                  icon={X}
                  onClick={() => remove(country.id)}
                />
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            className="comparison-clear-all"
            onClick={clear}
          >
            Clear all
          </Button>
        </div>
      ) : (
        <div className="comparison-start">
          <Icon icon={Table2} size={32} />
          <p>Add up to five countries to compare.</p>
          <div>
            {["GHA", "JPN"].map((id) => {
              const country = getCountryById(id);
              return country ? (
                <Button
                  key={id}
                  variant="secondary"
                  onClick={() => useComparisonStore.getState().addCountry(id)}
                >
                  <img
                    src={`/flags/${country.alpha2.toLowerCase()}.svg`}
                    width={24}
                    height={16}
                    alt=""
                  />
                  Compare {country.name}
                </Button>
              ) : null;
            })}
          </div>
        </div>
      )}
      {countries.length && representation === "chart" ? (
        <div className="comparison-lens" aria-label="Country comparison chart">
          <label htmlFor="comparison-lens-metric">Compare by</label>
          <select
            id="comparison-lens-metric"
            value={lens}
            onChange={(event) => setLens(event.target.value as LensMetric)}
          >
            {columns
              .filter((column) => column.key !== "name")
              .map((column) => (
                <option key={column.key} value={column.key}>
                  {column.label}
                </option>
              ))}
          </select>
          <ul>
            {countries.map((country) => {
              const value = country[lens];
              const format = lensFormats[lens];
              return (
                <li key={country.id}>
                  <button type="button" onClick={() => focus(country.id)}>
                    {country.name}
                  </button>
                  <span>{metric(value, format.digits, format.currency)}</span>
                  {value !== null ? (
                    <meter
                      min={0}
                      max={maximum || 1}
                      value={value}
                      aria-label={`${country.name}: ${metric(value, format.digits, format.currency)}; ${columns.find((column) => column.key === lens)?.label}`}
                    />
                  ) : (
                    <span className="comparison-missing">
                      No indicator in this snapshot
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {pending ? (
        <section
          className="comparison-replace"
          aria-label="Replace a comparison country"
          tabIndex={-1}
        >
          <p>Comparison is full. Replace one country with {pending.name}:</p>
          <div>
            {countries.map((country) => (
              <Button
                key={country.id}
                variant="secondary"
                onClick={() =>
                  useComparisonStore
                    .getState()
                    .replaceCountry(country.id, pending.id)
                }
              >
                Replace {country.name}
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            onClick={() =>
              useComparisonStore.setState({ pendingCountryId: null })
            }
          >
            Cancel replacement
          </Button>
        </section>
      ) : null}
      {countries.length && representation === "table" ? (
        <div
          className="comparison-scroll"
          role="region"
          aria-label="Country comparison table, scroll horizontally on narrow screens"
          tabIndex={0}
        >
          <table className="comparison-table">
            <caption className="sr-only">
              Country indicators from the packaged October 2025 catalog
            </caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    aria-label={column.label}
                    scope="col"
                    aria-sort={
                      sort === column.key
                        ? direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button
                      type="button"
                      aria-label={`Sort by ${column.label}`}
                      onClick={() => setSort(column.key)}
                    >
                      <Icon icon={column.icon} size={16} />
                      <span>
                        {column.short}
                        {column.unit ? <small>{column.unit}</small> : null}
                      </span>
                      {sort === column.key
                        ? direction === "asc"
                          ? " ↑"
                          : " ↓"
                        : " ↕"}
                    </button>
                  </th>
                ))}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {countries.map((country) => {
                const exploring = country.id === selectedId;
                return (
                  <tr
                    key={country.id}
                    aria-current={exploring ? "true" : undefined}
                  >
                    <th scope="row">
                      <button
                        type="button"
                        aria-label={`Focus ${country.name} on globe`}
                        onClick={() => {
                          useCountryStore
                            .getState()
                            .selectCountry(country.id, true);
                          useWorkspaceStore.getState().setActiveMode("explore");
                        }}
                      >
                        <img
                          src={`/flags/${country.alpha2.toLowerCase()}.svg`}
                          width={28}
                          height={20}
                          alt=""
                        />
                        <span className="comparison-country-name">
                          {country.name}
                          <small>{country.capital}</small>
                        </span>
                        {exploring ? (
                          <span className="comparison-exploring">
                            Exploring
                          </span>
                        ) : null}
                      </button>
                    </th>
                    <td>{metric(country.population, 0)}</td>
                    <td>{metric(country.gdpPerCapita, 0, true)}</td>
                    <td>{metric(country.hdi, 3)}</td>
                    <td>{metric(country.lifeExpectancy)}</td>
                    <td>{metric(country.happiness, 2)}</td>
                    <td>
                      <DockIconAction
                        className="comparison-remove"
                        label={`Remove ${country.name} from comparison`}
                        icon={X}
                        onClick={() => remove(country.id)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {countries.length ? (
        <details className="comparison-provenance">
          <summary>Indicator sources and years</summary>
          <p>
            Values are a packaged snapshot, not live observations. Unknown
            sources and years are not inferred from the catalog date.
          </p>
          {countries.map((country) => (
            <section
              key={country.id}
              aria-label={`${country.name} indicator evidence`}
            >
              <h3>{country.name}</h3>
              {(Object.keys(INDICATORS) as IndicatorKey[]).map((key) => (
                <div key={key}>
                  <strong>{INDICATORS[key].label}</strong>
                  <IndicatorEvidence
                    observation={indicatorObservation(country, key)}
                  />
                </div>
              ))}
            </section>
          ))}
        </details>
      ) : null}
    </section>
  );
}
