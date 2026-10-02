"use client";
import { useId, useState } from "react";
import { searchCountries } from "@/lib/countries/country-catalog";
import { selectQuizCountry } from "@/stores/quiz-store";

export function QuizCountryAnswer({ disabled }: { disabled: boolean }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const results = query.trim() ? searchCountries(query, 6) : [];
  return (
    <div className="quiz-country-search">
      <label htmlFor={id}>Choose a country by name</label>
      <input
        id={id}
        type="search"
        value={query}
        autoComplete="off"
        disabled={disabled}
        placeholder="Search countries"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (results[0]) selectQuizCountry(results[0].id);
          }
          if (event.key === "Escape") setQuery("");
        }}
      />
      <p className="quiz-hint">
        Select on the globe or search, then confirm. Enter chooses the first
        search result.
      </p>
      {query.trim() ? (
        <ul
          aria-label="Quiz country search results"
          className="quiz-country-results"
        >
          {results.map((country) => (
            <li key={country.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => selectQuizCountry(country.id)}
              >
                {country.name}
              </button>
            </li>
          ))}
          {!results.length ? <li>No matching countries.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
