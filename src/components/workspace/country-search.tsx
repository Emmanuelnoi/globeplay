"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { searchCountries } from "@/lib/countries/country-catalog";
import { useCountryStore } from "@/stores/country-store";
import { useComparisonStore } from "@/stores/comparison-store";

export function CountrySearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectCountry = useCountryStore((state) => state.selectCountry);
  const selectedId = useCountryStore((state) => state.selectedCountryId);
  const comparedIds = useComparisonStore((state) => state.countryIds);
  const addCountry = useComparisonStore((state) => state.addCountry);
  const listId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const pointerActivatingResult = useRef(false);
  const hasQuery = query.trim().length > 0;
  const showResults = open && hasQuery;
  const results = hasQuery ? searchCountries(query, 10) : [];
  const activeId =
    showResults && activeIndex >= 0 ? results[activeIndex]?.id : undefined;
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
    setQuery(country.name);
    setActiveIndex(-1);
    inputRef.current?.focus();
    setOpen(false);
  }
  function addToComparison(index: number) {
    const country = results[index];
    if (!country || comparedIds.includes(country.id)) return;
    addCountry(country.id);
    if (useComparisonStore.getState().pendingCountryId === country.id) {
      setOpen(false);
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".comparison-replace")?.focus();
      });
    }
  }
  return (
    <div
      className="country-search"
      onBlur={(event) => {
        // WebKit can report a null relatedTarget when a result button is
        // activated. Keep the row mounted until its click handler has run.
        if (pointerActivatingResult.current) return;
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onPointerDownCapture={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest(".country-search-results")
        )
          pointerActivatingResult.current = true;
      }}
      onClick={() => {
        pointerActivatingResult.current = false;
      }}
      onPointerCancel={() => {
        pointerActivatingResult.current = false;
      }}
      onKeyDownCapture={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        inputRef.current?.focus();
        setActiveIndex(-1);
        setOpen(false);
      }}
    >
      <label className="country-search-label" htmlFor="country-search-input">
        Country or capital
      </label>
      <div className="country-search-field">
        <Icon icon={Search} size={18} />
        <input
          ref={inputRef}
          id="country-search-input"
          className="country-search-input"
          role="combobox"
          placeholder="Search countries"
          autoComplete="off"
          aria-autocomplete="list"
          aria-haspopup="grid"
          aria-expanded={showResults}
          aria-controls={showResults ? listId : undefined}
          aria-describedby={hintId}
          aria-activedescendant={activeId ? `${listId}-${activeId}` : undefined}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
              if (!hasQuery) return;
              event.preventDefault();
              setOpen(true);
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
            } else if (event.key === "Enter" && showResults) {
              event.preventDefault();
              choose(activeIndex >= 0 ? activeIndex : 0);
            }
          }}
        />
        {query.length > 0 ? (
          <button
            type="button"
            className="country-search-clear"
            aria-label="Clear search"
            onClick={() => {
              inputRef.current?.focus();
              setQuery("");
              setActiveIndex(-1);
              setOpen(false);
            }}
          >
            <Icon icon={X} size={18} />
          </button>
        ) : null}
      </div>
      <p id={hintId} className="sr-only">
        Search by country, capital, alias, or ISO code. Use arrow keys and Enter
        to explore a country. Tab moves through its Explore and Add actions.
        Escape dismisses results.
      </p>
      {showResults ? (
        <>
          <p className="country-search-count" role="status">
            {results.length
              ? `${results.length} results`
              : "No countries found. Try another name, capital, or code."}
          </p>
          <div
            id={listId}
            role="grid"
            aria-label="Country results"
            aria-rowcount={results.length}
            className="country-search-results"
          >
            {results.map((country, index) => (
              <div
                id={`${listId}-${country.id}`}
                key={country.id}
                role="row"
                aria-selected={activeIndex === index}
                data-active={activeIndex === index}
              >
                <div role="gridcell">
                  <button
                    type="button"
                    className="country-search-result-country"
                    aria-label={`Explore ${country.name}`}
                    onClick={() => choose(index)}
                  >
                    <span>
                      <strong>{country.name}</strong>
                      <small>
                        {country.capital} · {country.alpha2} / {country.id}
                      </small>
                    </span>
                    {selectedId === country.id ? (
                      <small>Exploring</small>
                    ) : comparedIds.includes(country.id) ? (
                      <small>In comparison</small>
                    ) : null}
                  </button>
                </div>
                <div role="gridcell">
                  <button
                    type="button"
                    className="country-search-result-add"
                    aria-label={
                      comparedIds.includes(country.id)
                        ? `${country.name} is in comparison`
                        : `Add ${country.name} to comparison`
                    }
                    aria-disabled={
                      comparedIds.includes(country.id) ? "true" : undefined
                    }
                    onClick={() => addToComparison(index)}
                  >
                    {!comparedIds.includes(country.id) ? (
                      <Icon icon={Plus} size={16} />
                    ) : null}
                    {comparedIds.includes(country.id) ? "Added" : "Add"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
