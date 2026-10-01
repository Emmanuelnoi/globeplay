"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
  { key: "population", label: "Population" },
  { key: "gdpPerCapita", label: "GDP / person (USD)" },
  { key: "hdi", label: "HDI / 1" },
  { key: "lifeExpectancy", label: "Life (years)" },
  { key: "happiness", label: "Happiness / 10" },
];
export function CompareCountryButton({ id }: { id: string }) {
  const included = useComparisonStore((state) => state.countryIds.includes(id));
  const add = useComparisonStore((state) => state.addCountry);
  const remove = useComparisonStore((state) => state.removeCountry);
  const blocked = useComparisonStore((state) => state.pendingCountryId === id);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => (included ? remove(id) : add(id))}
      >
        {included ? "Remove from comparison" : "Add to comparison"}
      </Button>
      {blocked ? (
        <p role="status" className="country-data-note">
          Five-country limit reached. Close facts and open Compare countries to
          replace one.
        </p>
      ) : null}
    </>
  );
}
export function ComparisonSummary() {
  const ids = useComparisonStore((state) => state.countryIds);
  const pending = useComparisonStore((state) => state.pendingCountryId);
  const [open, setOpen] = useState(false);
  return (
    <div className="comparison-summary">
      <Button
        id="country-comparison-trigger"
        aria-label={`Compare countries (${ids.length}/5)`}
        variant="secondary"
        onClick={() => setOpen(true)}
      >
        <span className="comparison-label--wide">
          Compare countries ({ids.length}/5)
        </span>
        <span className="comparison-label--compact" aria-hidden="true">
          Compare ({ids.length}/5)
        </span>
      </Button>
      {pending ? (
        <p role="status">
          Five-country limit reached. Open comparison to replace a country.
        </p>
      ) : null}
      <ComparisonDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
export function ComparisonDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const ids = useComparisonStore((state) => state.countryIds);
  const sort = useComparisonStore((state) => state.sort);
  const direction = useComparisonStore((state) => state.direction);
  const pendingId = useComparisonStore((state) => state.pendingCountryId);
  const remove = useComparisonStore((state) => state.removeCountry);
  const setSort = useComparisonStore((state) => state.setSort);
  const countries = sortComparedCountries(ids, sort, direction);
  const pending = pendingId ? getCountryById(pendingId) : undefined;
  const [shareMessage, setShareMessage] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="country-dialog comparison-dialog"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("country-comparison-trigger")?.focus();
        }}
      >
        <p className="eyebrow">Compare / {ids.length} of 5</p>
        <DialogTitle className="dialog-title">Country comparison</DialogTitle>
        <DialogDescription className="dialog-description">
          Choose up to five countries. Sort by a column; missing values always
          appear last. On narrow screens, scroll the table horizontally to see
          all indicators.
        </DialogDescription>
        {pending ? (
          <section
            className="comparison-replace"
            aria-label="Replace a comparison country"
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
                {countries.map((country) => (
                  <tr key={country.id}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-label={`Focus ${country.name} on globe`}
                        onClick={() => {
                          useCountryStore
                            .getState()
                            .selectCountry(country.id, true);
                          useWorkspaceStore.getState().setActiveMode("explore");
                          onOpenChange(false);
                        }}
                      >
                        {country.name}
                        <span>{country.capital}</span>
                      </button>
                    </th>
                    <td>{metric(country.population, 0)}</td>
                    <td>{metric(country.gdpPerCapita, 0, true)}</td>
                    <td>{metric(country.hdi, 3)}</td>
                    <td>{metric(country.lifeExpectancy)}</td>
                    <td>{metric(country.happiness, 2)}</td>
                    <td>
                      <Button
                        variant="ghost"
                        aria-label={`Remove ${country.name} from comparison`}
                        onClick={() => remove(country.id)}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="comparison-empty">
            No countries yet. Search for a country or add one from its facts.
          </p>
        )}
        <p className="country-data-note">
          Packaged October 2025 dataset, not live data. Coverage varies; some
          indicators are estimated. Not available means missing, not zero.
        </p>
        <div className="comparison-share">
          {ids.length ? (
            <Button
              variant="ghost"
              onClick={() => {
                useComparisonStore.setState({
                  countryIds: [],
                  pendingCountryId: null,
                });
                useWorkspaceStore
                  .getState()
                  .setAnnouncement("Comparison cleared.");
              }}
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
      </DialogContent>
    </Dialog>
  );
}
