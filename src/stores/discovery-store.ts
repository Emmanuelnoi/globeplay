import { create } from "zustand";
import { getCountryById } from "@/lib/countries/country-catalog";
import type {
  DiscoveryIntent,
  DiscoverySource,
} from "@/lib/storage/discovery-intent";
export type { DiscoverySource } from "@/lib/storage/discovery-intent";
export type DiscoveryRecord = DiscoveryIntent;
/** UI can explore immediately; the persistence controller owns durable commits. */
export const useDiscoveryStore = create<{
  records: Record<string, DiscoveryRecord>;
  recordDiscovery: (id: string, source: DiscoverySource) => void;
  hydrate: (records: DiscoveryRecord[]) => void;
}>((set) => ({
  records: {},
  hydrate: (records) =>
    set((state) => {
      const merged = { ...state.records };
      let changed = false;
      for (const record of records) {
        const current = merged[record.countryId];
        if (
          !current ||
          Date.parse(record.firstDiscoveredAt) <
            Date.parse(current.firstDiscoveredAt)
        ) {
          merged[record.countryId] = record;
          changed = true;
        }
      }
      return changed ? { records: merged } : state;
    }),
  recordDiscovery: (id, source) => {
    if (!getCountryById(id)) return;
    set((state) =>
      state.records[id]
        ? state
        : {
            records: {
              ...state.records,
              [id]: {
                countryId: id,
                source,
                firstDiscoveredAt: new Date().toISOString(),
              },
            },
          },
    );
  },
}));
