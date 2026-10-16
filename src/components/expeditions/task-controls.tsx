"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  getCountryById,
  searchCountries,
} from "@/lib/countries/country-catalog";
import type { ExpeditionTask } from "@/lib/expeditions/contracts";

export function answerLabel(task: ExpeditionTask, answer: string | string[]) {
  if (task.type === "locate-country")
    return getCountryById(String(answer))?.name ?? String(answer);
  if (task.type === "order-places")
    return (Array.isArray(answer) ? answer : [answer])
      .map((id) => task.places.find((place) => place.id === id)?.label ?? id)
      .join(" → ");
  return (
    task.options.find((option) => option.id === answer)?.label ?? String(answer)
  );
}

export function TaskControls({
  task,
  answer,
  onChange,
  preserveOptionOrder = false,
  disabled = false,
  showPrompt = true,
}: {
  task: ExpeditionTask;
  answer: string | string[];
  onChange: (answer: string | string[]) => void;
  preserveOptionOrder?: boolean;
  disabled?: boolean;
  showPrompt?: boolean;
}) {
  const [query, setQuery] = useState("");
  if (task.type === "locate-country") {
    const results = query.trim() ? searchCountries(query, 8) : [];
    return (
      <div className="expedition-country-search">
        {showPrompt ? <p>{task.accessiblePrompt}</p> : null}
        <label htmlFor="expedition-country-search">Find a country</label>
        <input
          id="expedition-country-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by country name"
          autoComplete="off"
          disabled={disabled}
        />
        <ul aria-label="Country answer results">
          {results.map((country) => (
            <li key={country.id}>
              <Button
                type="button"
                disabled={disabled}
                onClick={() => onChange(country.id)}
                aria-pressed={answer === country.id}
              >
                {country.name}
              </Button>
            </li>
          ))}
        </ul>
        {query.trim() && results.length === 0 ? (
          <p role="status">No matching countries.</p>
        ) : null}
        <p role="status">
          {answer
            ? `Selected: ${answerLabel(task, answer)}`
            : "Select on the globe or search above, then confirm."}
        </p>
      </div>
    );
  }
  if (task.type === "order-places") {
    const order = Array.isArray(answer)
      ? answer
      : task.places.map((place) => place.id);
    const move = (index: number, direction: number) => {
      const next = [...order];
      [next[index], next[index + direction]] = [
        next[index + direction],
        next[index],
      ];
      onChange(next);
    };
    return (
      <div>
        {showPrompt ? <p>{task.accessiblePrompt}</p> : null}
        <p className="expedition-order-instructions">
          Use the up and down buttons to arrange the list. The top item comes
          first.
        </p>
        <ol className="expedition-order">
          {order.map((id, index) => {
            const label =
              task.places.find((place) => place.id === id)?.label ?? id;
            return (
              <li key={id}>
                <span>
                  <span
                    className="expedition-order-position"
                    aria-hidden="true"
                  >
                    {index + 1}.
                  </span>{" "}
                  {label}
                </span>
                <Button
                  type="button"
                  size="icon"
                  disabled={disabled || index === 0}
                  aria-label={`Move ${label} up`}
                  onClick={() => move(index, -1)}
                >
                  <Icon icon={ArrowUp} size={16} />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  disabled={disabled || index === order.length - 1}
                  aria-label={`Move ${label} down`}
                  onClick={() => move(index, 1)}
                >
                  <Icon icon={ArrowDown} size={16} />
                </Button>
              </li>
            );
          })}
        </ol>
        <p role="status">Current order: {answerLabel(task, order)}</p>
      </div>
    );
  }
  return (
    <div>
      {task.type === "compare-insight" ? (
        <div className="expedition-comparison">
          <p>{task.metric}</p>
          <table>
            <caption>Sourced comparison</caption>
            <thead>
              <tr>
                <th scope="col">Country</th>
                <th scope="col">Measure</th>
              </tr>
            </thead>
            <tbody>
              {task.measurements?.map((row) => (
                <tr key={row.countryId}>
                  <th scope="row">
                    {getCountryById(row.countryId)?.name ?? row.countryId}
                  </th>
                  <td>
                    {row.label}: {row.value} {row.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <fieldset className="quiz-choices">
        <legend className={showPrompt ? undefined : "sr-only"}>
          {task.accessiblePrompt}
        </legend>
        {[...task.options]
          .sort((a, b) =>
            preserveOptionOrder
              ? 0
              : choiceRank(task.prompt + a.id) - choiceRank(task.prompt + b.id),
          )
          .map((option) => (
            <label
              key={option.id}
              className="quiz-choice"
              data-selected={answer === option.id}
            >
              <input
                type="radio"
                disabled={disabled}
                name="expedition-answer"
                checked={answer === option.id}
                onChange={() => onChange(option.id)}
              />
              <span>{option.label}</span>
            </label>
          ))}
      </fieldset>
    </div>
  );
}

function choiceRank(value: string) {
  let hash = 2166136261;
  for (const character of value)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}
