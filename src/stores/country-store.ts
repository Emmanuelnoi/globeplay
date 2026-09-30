import { create } from "zustand";
import { getCountryById } from "@/lib/countries/country-catalog";
import { useWorkspaceStore } from "./workspace-store";

interface CountryState {
  selectedCountryId: string | null;
  focusVersion: number;
  selectCountry: (countryId: string | null, focus?: boolean) => void;
}

/** Serializable UI intent only; Three.js objects remain inside the engine. */
export const useCountryStore = create<CountryState>((set) => ({
  selectedCountryId: null,
  focusVersion: 0,
  selectCountry: (countryId, focus = false) => {
    if (countryId !== null && !getCountryById(countryId)) return;
    set((state) => ({
      selectedCountryId: countryId,
      focusVersion: state.focusVersion + (focus ? 1 : 0),
    }));
    const country = countryId ? getCountryById(countryId) : undefined;
    useWorkspaceStore
      .getState()
      .setAnnouncement(
        country
          ? `${country.name} selected. View country facts or search for another country.`
          : "Country selection cleared.",
      );
  },
}));
