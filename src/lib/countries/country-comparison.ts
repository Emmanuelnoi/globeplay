import {
  getCountryById,
  resolveCountry,
  type Country,
} from "./country-catalog";
export const COMPARISON_LIMIT = 5;
export const SORT_KEYS = [
  "name",
  "population",
  "gdpPerCapita",
  "hdi",
  "lifeExpectancy",
  "happiness",
] as const;
export type ComparisonSort = (typeof SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";
export function validComparisonIds(ids: readonly string[]) {
  return [...new Set(ids.filter((id) => Boolean(getCountryById(id))))].slice(
    0,
    COMPARISON_LIMIT,
  );
}
export function formatComparisonMetric(
  value: number | null,
  digits = 1,
  currency = false,
) {
  return value === null
    ? "Not available"
    : `${currency ? "$" : ""}${value.toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })}`;
}
export function sortComparedCountries(
  ids: readonly string[],
  sort: ComparisonSort,
  direction: SortDirection,
): Country[] {
  return ids
    .flatMap((id) => {
      const country = getCountryById(id);
      return country ? [country] : [];
    })
    .sort((a, b) => {
      const left = a[sort],
        right = b[sort];
      if (left === null) return right === null ? a.id.localeCompare(b.id) : 1;
      if (right === null) return -1;
      const result =
        typeof left === "string" && typeof right === "string"
          ? left.localeCompare(right)
          : Number(left) - Number(right);
      return result
        ? result * (direction === "asc" ? 1 : -1)
        : a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    });
}
function countryCode(value: string | null) {
  return value && /^[A-Za-z]{2,3}$/.test(value)
    ? (resolveCountry(value)?.id ?? null)
    : null;
}
export function readComparisonUrl(url: URL) {
  const raw = url.searchParams.get("compare") ?? "";
  const countryIds = validComparisonIds(
    raw.length <= 100
      ? raw.split(",").flatMap((code) => {
          const id = countryCode(code);
          return id ? [id] : [];
        })
      : [],
  );
  const candidate = url.searchParams.get("sort");
  return {
    countryIds,
    selectedCountryId: countryCode(url.searchParams.get("country")),
    sort: SORT_KEYS.includes(candidate as ComparisonSort)
      ? (candidate as ComparisonSort)
      : ("name" as const),
    direction:
      url.searchParams.get("direction") === "desc"
        ? ("desc" as const)
        : ("asc" as const),
  };
}
export function writeComparisonUrl(
  url: URL,
  state: ReturnType<typeof readComparisonUrl>,
) {
  for (const key of ["compare", "country", "sort", "direction"])
    url.searchParams.delete(key);
  if (state.countryIds.length)
    url.searchParams.set(
      "compare",
      state.countryIds.map((id) => getCountryById(id)!.alpha2).join(","),
    );
  if (state.selectedCountryId)
    url.searchParams.set(
      "country",
      getCountryById(state.selectedCountryId)!.alpha2,
    );
  if (state.sort !== "name") url.searchParams.set("sort", state.sort);
  if (state.direction !== "asc")
    url.searchParams.set("direction", state.direction);
  return url;
}
