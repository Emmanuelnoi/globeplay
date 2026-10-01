import { create } from "zustand";
import { getCountryById } from "@/lib/countries/country-catalog";
export type DiscoverySource = "globe" | "search" | "facts";
export interface DiscoveryRecord {
  countryId: string;
  firstDiscoveredAt: string;
  source: DiscoverySource;
}
/** Session-only event seam. Sprint 4 owns persistence and migrations. */
export const useDiscoveryStore = create<{
  records: Record<string, DiscoveryRecord>;
  recordDiscovery: (id: string, source: DiscoverySource) => void;
}>((set) => ({
  records: {},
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
