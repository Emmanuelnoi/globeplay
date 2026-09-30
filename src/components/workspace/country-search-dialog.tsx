"use client";

import { useEffect, useId, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  COUNTRY_CATALOG,
  searchCountries,
} from "@/lib/countries/country-catalog";
import { useCountryStore } from "@/stores/country-store";
import { useComparisonStore } from "@/stores/comparison-store";

export function CountrySearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectCountry = useCountryStore((state) => state.selectCountry);
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const listId = useId();
  const hintId = useId();
  const results = query.trim()
    ? searchCountries(query, 10)
    : COUNTRY_CATALOG.slice(0, 10);
  const activeId = activeIndex >= 0 ? results[activeIndex]?.id : undefined;
  useEffect(() => {
    if (activeId)
      document
        .getElementById(`${listId}-${activeId}`)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [activeId, listId]);
  function choose(index: number) {
    const country = results[index];
    if (!country) return;
    selectCountry(country.id, true, "search");
    useComparisonStore.getState().addCountry(country.id);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="country-dialog"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("country-search-trigger")?.focus();
        }}
        onOpenAutoFocus={() => {
          setQuery("");
          setActiveIndex(-1);
        }}
      >
        <DialogTitle className="dialog-title">Search countries</DialogTitle>
        <DialogDescription id={hintId} className="dialog-description">
          Search by country, capital, alias, or ISO code. Use arrow keys and
          Enter to select and add to comparison (up to five countries).
        </DialogDescription>
        <label className="country-search-label" htmlFor={`${listId}-input`}>
          Country or capital
        </label>
        <input
          id={`${listId}-input`}
          className="country-search-input"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={listId}
          aria-describedby={hintId}
          aria-activedescendant={
            activeIndex >= 0 && results[activeIndex]
              ? `${listId}-${results[activeIndex].id}`
              : undefined
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              if (!results.length) return;
              setActiveIndex((index) =>
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? results.length - 1
                    : event.key === "ArrowDown"
                      ? (index + 1) % results.length
                      : index <= 0
                        ? results.length - 1
                        : index - 1,
              );
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(activeIndex >= 0 ? activeIndex : 0);
            }
          }}
        />
        <p className="country-search-count" role="status">
          {results.length
            ? `${results.length} results${query.trim() ? "" : " · type to find any country"}`
            : "No countries found. Try another name, capital, or code."}
        </p>
        <ul
          id={listId}
          role="listbox"
          aria-label="Country results"
          className="country-search-results"
        >
          {results.map((country, index) => (
            <li
              id={`${listId}-${country.id}`}
              key={country.id}
              role="option"
              aria-selected={activeIndex === index}
              data-active={activeIndex === index}
              onPointerMove={() => setActiveIndex(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(index)}
            >
              <span>
                <strong>{country.name}</strong>
                <small>
                  {country.capital} · {country.alpha2} / {country.id}
                </small>
              </span>
              {selectedId === country.id ? <small>Selected</small> : null}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
