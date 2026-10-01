"use client";
import { useState } from "react";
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

const columns: { key: ComparisonSort; label: string }[] = [
  { key: "name", label: "Country" },
  { key: "population", label: "Population (people)" },
  { key: "gdpPerCapita", label: "GDP per capita (USD)" },
  { key: "hdi", label: "HDI (0–1)" },
  { key: "lifeExpectancy", label: "Life expectancy (years)" },
  { key: "happiness", label: "Happiness (0–10)" },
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
  const [shareMessage, setShareMessage] = useState("");
  if (!countries.length && !pending)
    return (
      <p className="comparison-empty">
        Explore a country, then choose Add to comparison in its facts card.
      </p>
    );
  return (
    <section
      id="country-comparison"
      className="country-comparison"
      aria-label="Country comparison"
      tabIndex={-1}
    >
      <h3>
        Country comparison <span>{ids.length}/5 in comparison</span>
      </h3>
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
      {countries.length ? (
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
                    scope="col"
                    aria-sort={
                      sort === column.key
                        ? direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button type="button" onClick={() => setSort(column.key)}>
                      {column.label}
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
                        {country.name}
                        <span>{country.capital}</span>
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
                      <Button
                        variant="secondary"
                        className="comparison-remove"
                        aria-label={`Remove ${country.name} from comparison`}
                        onClick={() => remove(country.id)}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="comparison-empty">
          No countries yet. Search for a country or add one from its facts.
        </p>
      )}
      <p className="country-data-note">
        Packaged October 2025 catalog snapshot, not live data. Source years and
        coverage vary; some indicators are estimated. Not available means
        missing, not zero.
      </p>
      <details className="comparison-indicator-details">
        <summary>About these indicators</summary>
        <p>
          Population counts people. GDP per capita is economic output per
          person, not personal income. HDI combines health, education and
          standard of living on a 0–1 scale. Life expectancy is measured in
          years. Happiness is reported life evaluation on a 0–10 scale.
        </p>
      </details>
      <div className="comparison-share">
        {ids.length ? (
          <Button
            variant="secondary"
            className="comparison-remove"
            onClick={clear}
          >
            Clear comparison
          </Button>
        ) : null}
        <Button
          variant="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              setShareMessage("Comparison link copied.");
            } catch {
              setShareMessage(
                "Copy the URL from your browser address bar to share this comparison.",
              );
            }
          }}
        >
          Copy comparison link
        </Button>
        <p role="status">{shareMessage}</p>
      </div>
    </section>
  );
}
