import { COUNTRY_DATA } from "@/data/country-data";
import type { CountryDataRecord } from "@/data/country.types";
import { COUNTRY_IDENTITIES } from "./country-identities";
import { withSourcedIndicators } from "./sourced-country";

export interface Country extends Omit<CountryDataRecord, "timezones"> {
  readonly alpha2: string;
  readonly numericCode?: string;
  readonly aliases: readonly string[];
  readonly timezones: readonly string[];
}

/** Accent-, punctuation-, and case-insensitive; never uses substring identity matching. */
export function normalizeCountryQuery(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const sourceById = new Map(
  COUNTRY_DATA.map((country) => [country.id, country]),
);
const byId = new Map<string, Country>();
const byIdentity = new Map<string, Set<Country>>();
const searchEntries: Array<{ country: Country; keys: readonly string[] }> = [];

const countries = COUNTRY_IDENTITIES.map((identity): Country => {
  // Keep the legacy Kosovo facts, but use a stable application ID rather than UNK.
  const source = sourceById.get(identity.id === "XKX" ? "UNK" : identity.id);
  if (!source || byId.has(identity.id)) {
    throw new Error(`Missing or duplicate country: ${identity.id}`);
  }
  const country: Country = Object.freeze({
    ...withSourcedIndicators(source, identity.id),
    id: identity.id,
    code: identity.id,
    alpha2: identity.alpha2,
    ...("numericCode" in identity ? { numericCode: identity.numericCode } : {}),
    aliases: Object.freeze([...identity.aliases]),
    timezones: Object.freeze([...source.timezones]),
  });
  byId.set(country.id, country);
  const keys = [
    ...new Set(
      [
        country.id,
        country.alpha2,
        country.numericCode ?? "",
        country.name,
        ...country.aliases,
      ]
        .map(normalizeCountryQuery)
        .filter(Boolean),
    ),
  ];
  for (const key of keys) {
    const matches = byIdentity.get(key) ?? new Set<Country>();
    matches.add(country);
    byIdentity.set(key, matches);
  }
  searchEntries.push({
    country,
    keys: [...keys, normalizeCountryQuery(country.capital)].filter(Boolean),
  });
  return country;
});

if (countries.length !== COUNTRY_DATA.length) {
  throw new Error(
    "Country identity metadata does not cover the packaged catalog",
  );
}

function compareCountries(a: Country, b: Country): number {
  const first = normalizeCountryQuery(a.name);
  const second = normalizeCountryQuery(b.name);
  return first < second
    ? -1
    : first > second
      ? 1
      : a.id < b.id
        ? -1
        : a.id > b.id
          ? 1
          : 0;
}

export const COUNTRY_CATALOG: readonly Country[] = Object.freeze(
  countries.sort(compareCountries),
);

/** Strict canonical-ID lookup for store/URL state; aliases belong at input boundaries. */
export function getCountryById(id: string): Country | undefined {
  return byId.get(id);
}

/** Exact identities only. Ambiguous names stay unresolved; capitals are search-only. */
export function resolveCountry(value: string): Country | undefined {
  const matches = byIdentity.get(normalizeCountryQuery(value));
  return matches?.size === 1 ? matches.values().next().value : undefined;
}

/** Capital/name/code/alias search: exact > prefix > substring, then stable alphabetical order. */
export function searchCountries(query: string, limit = 10): readonly Country[] {
  const key = normalizeCountryQuery(query);
  if (!key || !Number.isFinite(limit) || limit < 1) return [];
  return searchEntries
    .map(({ country, keys }) => ({
      country,
      rank: Math.min(
        ...keys.map((candidate) =>
          candidate === key
            ? 0
            : candidate.startsWith(key)
              ? 1
              : candidate.includes(key)
                ? 2
                : 3,
        ),
      ),
    }))
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank || compareCountries(a.country, b.country))
    .slice(0, Math.floor(limit))
    .map(({ country }) => country);
}
