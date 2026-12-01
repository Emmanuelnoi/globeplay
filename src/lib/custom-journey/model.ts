import { getCountryById, type Country } from "@/lib/countries/country-catalog";
import { formatComparisonMetric } from "@/lib/countries/country-comparison";
import type { GlobeRouteCommand } from "@/lib/globe/globe-engine.types";

export type CustomJourney = {
  schemaVersion: 1;
  owner: string;
  countries: string[];
  phase: "draft" | "active" | "complete";
  index: number;
  revision: number;
  updatedAt: string;
};
export const validOwner = (owner: string) =>
  /^(device|account:[a-f0-9-]{36})$/.test(owner);
export function emptyJourney(owner: string): CustomJourney {
  if (!validOwner(owner)) throw new Error("Invalid journey owner");
  return {
    schemaVersion: 1,
    owner,
    countries: [],
    phase: "draft",
    index: 0,
    revision: 0,
    updatedAt: new Date().toISOString(),
  };
}
export function validStops(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (id): id is string =>
              typeof id === "string" && Boolean(getCountryById(id)),
          ),
        ),
      ].slice(0, 5)
    : [];
}
/** Damaged or future records can supply safe draft IDs, never an active run. */
export function restoreCustomJourney(raw: unknown, owner: string) {
  const empty = emptyJourney(owner);
  if (raw === null || raw === undefined)
    return { record: empty, repaired: false };
  if (!raw || typeof raw !== "object") return { record: empty, repaired: true };
  const value = raw as Partial<CustomJourney>;
  if (value.owner !== owner) return { record: empty, repaired: true };
  const countries = validStops(value.countries);
  const revision =
    Number.isSafeInteger(value.revision) &&
    value.revision! >= 0 &&
    value.revision! < Number.MAX_SAFE_INTEGER - 1
      ? value.revision!
      : 0;
  const valid =
    value.schemaVersion === 1 &&
    JSON.stringify(countries) === JSON.stringify(value.countries) &&
    ["draft", "active", "complete"].includes(value.phase ?? "") &&
    Number.isSafeInteger(value.index) &&
    (value.phase === "draft"
      ? value.index === 0
      : countries.length >= 3 &&
        value.index! >= 0 &&
        value.index! < countries.length) &&
    (value.phase !== "complete" || value.index === countries.length - 1) &&
    revision === value.revision &&
    typeof value.updatedAt === "string" &&
    Number.isFinite(Date.parse(value.updatedAt));
  return {
    record: valid
      ? ({
          schemaVersion: 1,
          owner,
          countries,
          phase: value.phase!,
          index: value.index!,
          revision,
          updatedAt: value.updatedAt!,
        } as CustomJourney)
      : { ...empty, countries, revision },
    repaired: !valid,
  };
}

type Reference = Pick<Country, "latitude" | "longitude">;
// NASA Earth Fact Sheet, volumetric mean radius; checked 2026-10-23.
// https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html
export const EARTH_RADIUS_KM = 6371;
export function distanceKm(a: Reference, b: Reference) {
  if (
    ![a.latitude, a.longitude, b.latitude, b.longitude].every(
      Number.isFinite,
    ) ||
    Math.abs(a.latitude) > 90 ||
    Math.abs(b.latitude) > 90 ||
    Math.abs(a.longitude) > 180 ||
    Math.abs(b.longitude) > 180
  )
    return null;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return Math.round(
    EARTH_RADIUS_KM *
      2 *
      Math.atan2(
        Math.sqrt(Math.min(1, Math.max(0, h))),
        Math.sqrt(1 - Math.min(1, Math.max(0, h))),
      ),
  );
}
export const capitalLabel = (country: Pick<Country, "capital">) =>
  country.capital.trim() || "Capital data unavailable";
export function journeyLegs(ids: readonly string[]) {
  return ids.slice(1).map((id, i) => {
    const a = getCountryById(ids[i]),
      b = getCountryById(id);
    return { from: ids[i], to: id, km: a && b ? distanceKm(a, b) : null };
  });
}
export function journeyTotal(ids: readonly string[]) {
  const legs = journeyLegs(ids);
  return legs.some((leg) => leg.km === null)
    ? null
    : legs.reduce((sum, leg) => sum + leg.km!, 0);
}
export function comparisonRows(country: Country) {
  const metric = (value: number | null, digits: number) =>
    formatComparisonMetric(
      value !== null && Number.isFinite(value) && value >= 0 ? value : null,
      digits,
    );
  return [
    ["Population (people)", metric(country.population, 0)],
    ["Area (km²)", metric(country.area, 0)],
    ["Life expectancy (years)", metric(country.lifeExpectancy, 1)],
  ];
}
export function customJourneyRoute(
  record: CustomJourney,
): GlobeRouteCommand | null {
  if (record.phase === "draft" || record.countries.length < 3) return null;
  const stops = record.countries.flatMap((id) => {
    const country = getCountryById(id);
    return country &&
      Number.isFinite(country.latitude) &&
      Number.isFinite(country.longitude)
      ? [{ id, latitude: country.latitude, longitude: country.longitude }]
      : [];
  });
  if (stops.length !== record.countries.length) return null;
  return {
    scope: `custom-journey:${record.owner}`,
    stops,
    legs: stops
      .slice(1)
      .map((stop, index) => ({ fromId: stops[index].id, toId: stop.id })),
    currentStopId: record.countries[record.index],
    progress: { current: record.index + 1, total: stops.length },
    focusOnChange: false,
  };
}
