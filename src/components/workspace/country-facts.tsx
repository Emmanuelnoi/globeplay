"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCountryById, type Country } from "@/lib/countries/country-catalog";
import { formatComparisonMetric } from "@/lib/countries/country-comparison";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { CompareCountryButton } from "./country-comparison";
import { IndicatorEvidence } from "./indicator-evidence";
import { indicatorObservation } from "@/lib/countries/indicator-observations";
import type { IndicatorKey } from "@/data/country.types";

const numberFormat = new Intl.NumberFormat("en-US");
export function CountryFacts({
  country,
  expanded = true,
  detailsOnly = false,
}: {
  country: Country;
  expanded?: boolean;
  detailsOnly?: boolean;
}) {
  const facts = [
    ...(!detailsOnly
      ? [
          ["Capital", country.capital || "Not available"],
          [
            "Population (people)",
            formatComparisonMetric(country.population, 0),
          ],
          [
            "GDP per capita (USD)",
            formatComparisonMetric(country.gdpPerCapita, 0, true),
          ],
          ["HDI (0–1)", formatComparisonMetric(country.hdi, 3)],
        ]
      : []),
    ...(expanded
      ? [
          ["Region", `${country.region} · ${country.subregion}`],
          [
            "Life expectancy (years)",
            formatComparisonMetric(country.lifeExpectancy, 1),
          ],
          ["Happiness (0–10)", formatComparisonMetric(country.happiness, 2)],
          ["Area", `${numberFormat.format(country.area)} km²`],
          ["Time zones", country.timezones.join(", ") || "Not available"],
          [
            "Coordinates",
            `${country.latitude}° latitude · ${country.longitude}° longitude`,
          ],
          ["HDI category", country.hdiCategory || "Not available"],
          [
            "Catalog sources",
            country.dataSource
              ? country.dataSource
                  .split(",")
                  .map((source) => {
                    const labels: Record<string, string> = {
                      "manual-gdp": "Manually curated GDP",
                      "manual-life": "Manually curated life expectancy",
                      "manual-hdi": "Manually curated HDI",
                      "manual-happiness": "Manually curated happiness",
                    };
                    return (
                      labels[source.trim()] ??
                      source.trim().replaceAll("-", " ")
                    );
                  })
                  .join(" · ")
              : "Not available",
          ],
        ]
      : []),
  ];
  const indicatorKeys: Record<string, IndicatorKey> = {
    "Population (people)": "population",
    "GDP per capita (USD)": "gdpPerCapita",
    "HDI (0–1)": "hdi",
    "Life expectancy (years)": "lifeExpectancy",
    "Happiness (0–10)": "happiness",
    Area: "area",
  };
  return (
    <>
      <dl className="country-facts-grid">
        {facts.map(([label, fact]) => (
          <div key={label}>
            <dt>
              {label === "GDP per capita (USD)" ? (
                <>
                  <span className="country-fact-label--full">{label}</span>
                  <span className="country-fact-label--short">
                    GDP/person<span className="sr-only"> (USD)</span>
                  </span>
                </>
              ) : (
                label
              )}
            </dt>
            <dd>
              {fact}
              {indicatorKeys[label] ? (
                <IndicatorEvidence
                  observation={indicatorObservation(
                    country,
                    indicatorKeys[label],
                  )}
                />
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      {expanded ? (
        <p className="country-data-note">
          Packaged October 2025 catalog snapshot, not live data, with some later
          World Bank figures. Source years and coverage vary.
        </p>
      ) : null}
    </>
  );
}

function SelectedCountry({ country }: { country: Country }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const selectCountry = useCountryStore((state) => state.selectCountry);
  const inComparison = useComparisonStore((state) =>
    state.countryIds.includes(country.id),
  );
  function clear() {
    const source = useCountryStore.getState().selectionSource;
    selectCountry(null);
    if (source === "search")
      window.dispatchEvent(new Event("globeplay:focus-country-search"));
    else
      document
        .getElementById("globe-exploration")
        ?.focus({ preventScroll: true });
  }
  return (
    <section
      className="country-preview"
      aria-label="Selected country"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          clear();
        }
      }}
    >
      <div className="country-preview-heading">
        <h3>{country.name}</h3>
        <Button
          variant="secondary"
          className="country-preview-disclosure"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => {
            if (!expanded)
              useDiscoveryStore.getState().recordDiscovery(country.id, "facts");
            setExpanded(!expanded);
          }}
        >
          {expanded ? "Less" : "More"}
        </Button>
        <button
          type="button"
          className="country-preview-clear"
          aria-label="Clear country selection"
          onClick={clear}
        >
          <Icon icon={X} size={16} />
        </button>
      </div>
      <p className="country-preview-context">
        Exploring{inComparison ? " · In comparison" : ""}
      </p>
      <div className="country-preview-details">
        <CountryFacts country={country} expanded={false} />
        <div className="country-preview-actions">
          <CompareCountryButton id={country.id} />
        </div>
        <div id={detailsId} hidden={!expanded}>
          {expanded ? <CountryFacts country={country} detailsOnly /> : null}
        </div>
      </div>
    </section>
  );
}
export function CountryPreview() {
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const country = selectedId ? getCountryById(selectedId) : undefined;
  return country ? (
    <SelectedCountry key={country.id} country={country} />
  ) : null;
}
