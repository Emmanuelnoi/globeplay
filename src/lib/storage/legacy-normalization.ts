import { z } from "zod";
import { resolveCountry } from "@/lib/countries/country-catalog";
import { encodeStoredValue } from "./checksum";
import {
  achievementSchema,
  discoverySchema,
  discoveryMethodSchema,
  sessionSchema,
  statsSchema,
  timestampSchema,
  type Discovery,
  type EntityRecords,
  type EntityStore,
} from "./schemas";

const legacyDiscoverySchema = z
  .object({
    countryCode: z.string().min(1),
    countryName: z.string().min(1),
    discoveryMethod: discoveryMethodSchema,
    firstDiscoveredAt: timestampSchema,
    lastInteractedAt: timestampSchema,
    interactionCount: z.number().int().nonnegative(),
  })
  .passthrough();

export function normalizeLegacyRecord(
  store: EntityStore,
  key: IDBValidKey,
  raw: unknown,
): EntityRecords[EntityStore] {
  const identity = z.object({ id: z.string().min(1) }).passthrough();
  if (store === "discoveries") {
    const legacy = legacyDiscoverySchema.parse(raw);
    if (key !== legacy.countryCode)
      throw new Error("Legacy discovery key mismatch");
    const country = resolveCountry(legacy.countryCode);
    if (!country) throw new Error("Unresolved legacy country identity");
    return discoverySchema.parse({
      schemaVersion: 1,
      id: country.id,
      data: { ...legacy, countryId: country.id },
    });
  }
  const original = identity.parse(raw);
  if (key !== original.id) throw new Error("Legacy record key mismatch");
  if (store === "sessions")
    return sessionSchema.parse({
      schemaVersion: 1,
      id: original.id,
      data: raw,
    });
  if (store === "achievements")
    return achievementSchema.parse({
      schemaVersion: 1,
      id: original.id,
      data: raw,
      archived: original.id === "bird-watcher",
    });
  if (store === "stats" && original.id === "user_stats_v1")
    return statsSchema.parse({
      schemaVersion: 1,
      id: original.id,
      data: original.data,
    });
  throw new Error("Unknown legacy record; retained in archive");
}

/** Aliases may describe overlapping history: never invent interactions by summing. */
export function mergeLegacyDiscoveries(a: Discovery, b: Discovery): Discovery {
  const aFirst = Date.parse(a.data.firstDiscoveredAt);
  const bFirst = Date.parse(b.data.firstDiscoveredAt);
  const first =
    aFirst < bFirst ||
    (aFirst === bFirst && encodeStoredValue(a) < encodeStoredValue(b))
      ? a
      : b;
  return discoverySchema.parse({
    ...first,
    data: {
      ...first.data,
      firstDiscoveredAt: new Date(Math.min(aFirst, bFirst)).toISOString(),
      lastInteractedAt: new Date(
        Math.max(
          Date.parse(a.data.lastInteractedAt),
          Date.parse(b.data.lastInteractedAt),
        ),
      ).toISOString(),
      interactionCount: Math.max(
        a.data.interactionCount,
        b.data.interactionCount,
      ),
    },
  });
}
