import { create } from "zustand";
import { getCountryById } from "@/lib/countries/country-catalog";
import { useWorkspaceStore } from "./workspace-store";
import {
  COMPARISON_LIMIT,
  SORT_KEYS,
  type ComparisonSort,
  type SortDirection,
} from "@/lib/countries/country-comparison";
export type {
  ComparisonSort,
  SortDirection,
} from "@/lib/countries/country-comparison";
interface ComparisonState {
  countryIds: string[];
  sort: ComparisonSort;
  direction: SortDirection;
  pendingCountryId: string | null;
  addCountry: (id: string) => void;
  removeCountry: (id: string) => void;
  replaceCountry: (oldId: string, newId: string) => void;
  clearCountries: () => void;
  setSort: (sort: ComparisonSort) => void;
}
function comparisonCountLabel(count: number) {
  return `${count} ${count === 1 ? "country" : "countries"} in comparison.`;
}
export const useComparisonStore = create<ComparisonState>((set, get) => ({
  countryIds: [],
  sort: "name",
  direction: "asc",
  pendingCountryId: null,
  addCountry: (id) => {
    const country = getCountryById(id);
    if (!country || get().countryIds.includes(id)) return;
    if (get().countryIds.length >= COMPARISON_LIMIT) {
      set({ pendingCountryId: id });
      useWorkspaceStore
        .getState()
        .setAnnouncement(
          "Comparison is full: five countries maximum. Remove or replace a country in the bottom workbench.",
        );
      return;
    }
    set((state) => ({
      countryIds: [...state.countryIds, id],
      pendingCountryId: null,
    }));
    useWorkspaceStore
      .getState()
      .setAnnouncement(
        `${country.name} added to comparison. ${comparisonCountLabel(get().countryIds.length)}`,
      );
  },
  removeCountry: (id) => {
    if (!get().countryIds.includes(id)) return;
    const countryName = getCountryById(id)?.name ?? "Country";
    set((state) => ({
      countryIds: state.countryIds.filter((value) => value !== id),
      pendingCountryId: null,
    }));
    useWorkspaceStore
      .getState()
      .setAnnouncement(
        `${countryName} removed from comparison. ${comparisonCountLabel(get().countryIds.length)}`,
      );
  },
  replaceCountry: (oldId, newId) => {
    if (
      !getCountryById(newId) ||
      !get().countryIds.includes(oldId) ||
      get().countryIds.includes(newId)
    )
      return;
    set((state) => ({
      countryIds: state.countryIds.map((id) => (id === oldId ? newId : id)),
      pendingCountryId: null,
    }));
    useWorkspaceStore
      .getState()
      .setAnnouncement(
        `${getCountryById(oldId)?.name} replaced with ${getCountryById(newId)?.name}. ${comparisonCountLabel(get().countryIds.length)}`,
      );
  },
  clearCountries: () => {
    set({ countryIds: [], pendingCountryId: null });
    useWorkspaceStore
      .getState()
      .setAnnouncement(`Comparison cleared. ${comparisonCountLabel(0)}`);
  },
  setSort: (sort) => {
    if (!SORT_KEYS.includes(sort)) return;
    set((state) => ({
      sort,
      direction:
        state.sort === sort && state.direction === "asc" ? "desc" : "asc",
    }));
  },
}));
