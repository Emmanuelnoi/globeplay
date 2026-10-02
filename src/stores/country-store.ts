import { create } from "zustand";
import { getCountryById } from "@/lib/countries/country-catalog";
import { useWorkspaceStore } from "./workspace-store";
import { useDiscoveryStore, type DiscoverySource } from "./discovery-store";

interface CountryState {
  selectedCountryId: string | null;
  selectionSource: DiscoverySource | null;
  focusVersion: number;
  selectCountry: (
    countryId: string | null,
    focus?: boolean,
    source?: DiscoverySource,
  ) => void;
}

/** Serializable UI intent only; Three.js objects remain inside the engine. */
export const useCountryStore = create<CountryState>((set) => ({
  selectedCountryId: null,
  selectionSource: null,
  focusVersion: 0,
  selectCountry: (countryId, focus = false, source = "globe") => {
    if (countryId !== null && !getCountryById(countryId)) return;
    if (countryId)
      useDiscoveryStore.getState().recordDiscovery(countryId, source);
    set((state) => ({
      selectedCountryId: countryId,
      selectionSource: countryId ? source : null,
      focusVersion: state.focusVersion + (focus ? 1 : 0),
    }));
    const country = countryId ? getCountryById(countryId) : undefined;
    useWorkspaceStore
      .getState()
      .setAnnouncement(
        country
          ? `${country.name} selected. Four facts are beside the globe; choose More for all facts, or add to comparison.`
          : "Country selection cleared.",
      );
  },
}));
