"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCountryById, type Country } from "@/lib/countries/country-catalog";
import { useCountryStore } from "@/stores/country-store";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { CompareCountryButton } from "./country-comparison";

const numberFormat = new Intl.NumberFormat("en-US");
function value(number: number | null, suffix = "", digits = 1) {
  return number === null
    ? "Not available"
    : `${number.toLocaleString("en-US", { maximumFractionDigits: digits })}${suffix}`;
}

export function CountryFacts({ country }: { country: Country }) {
  const facts = [
    ["Capital", country.capital || "Not available"],
    ["Region", `${country.region} · ${country.subregion}`],
    ["Population", numberFormat.format(country.population)],
    [
      "GDP per capita",
      country.gdpPerCapita === null
        ? "Not available"
        : `$${numberFormat.format(country.gdpPerCapita)}`,
    ],
    ["Human Development Index", value(country.hdi, " / 1", 3)],
    ["Life expectancy", value(country.lifeExpectancy, " years")],
    ["Happiness", value(country.happiness, " / 10", 2)],
    ["Area", `${numberFormat.format(country.area)} km²`],
  ];
  return (
    <>
      <dl className="country-facts-grid">
        {facts.map(([label, fact]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{fact}</dd>
          </div>
        ))}
      </dl>
      <p className="country-data-note">
        Packaged October 2025 dataset, not live data. Coverage varies; some
        indicators are estimated.
      </p>
    </>
  );
}

export function CountryPreview({ onDetails }: { onDetails: () => void }) {
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const selectCountry = useCountryStore((state) => state.selectCountry);
  const country = selectedId ? getCountryById(selectedId) : undefined;
  if (!country) return null;
  return (
    <section className="country-preview" aria-label="Selected country">
      <button
        type="button"
        className="country-preview-clear"
        aria-label="Clear country selection"
        onClick={() => {
          selectCountry(null);
          (
            document.getElementById("country-search-trigger") ??
            document.getElementById("workspace-content")
          )?.focus();
        }}
      >
        <Icon icon={X} size={16} />
      </button>
      <p className="eyebrow">Selected / {country.alpha2}</p>
      <h2>{country.name}</h2>
      <p>{country.capital}</p>
      <Button
        id="country-facts-trigger"
        variant="secondary"
        aria-label="View country facts"
        onClick={() => {
          useDiscoveryStore.getState().recordDiscovery(country.id, "facts");
          onDetails();
        }}
      >
        <span className="country-facts-label--wide">View country facts</span>
        <span className="country-facts-label--compact" aria-hidden="true">
          Facts
        </span>
      </Button>
    </section>
  );
}

export function CountryFactsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const country = selectedId ? getCountryById(selectedId) : undefined;
  return (
    <Dialog open={open && Boolean(country)} onOpenChange={onOpenChange}>
      {country ? (
        <DialogContent
          className="country-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("country-facts-trigger")?.focus();
          }}
        >
          <p className="eyebrow">
            Country / {country.alpha2} · {country.id}
          </p>
          <DialogTitle className="dialog-title">{country.name}</DialogTitle>
          <DialogDescription className="dialog-description">
            Country facts from the packaged GlobePlay catalog.
          </DialogDescription>
          <CountryFacts country={country} />
          <CompareCountryButton id={country.id} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
