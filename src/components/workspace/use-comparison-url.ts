"use client";
import { useEffect } from "react";
import {
  readComparisonUrl,
  writeComparisonUrl,
} from "@/lib/countries/country-comparison";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import {
  parseWorkspaceMode,
  useWorkspaceStore,
} from "@/stores/workspace-store";
export function useComparisonUrl() {
  useEffect(() => {
    let restoring = false,
      scheduled = false,
      disposed = false;
    const restore = () => {
      restoring = true;
      const url = new URL(window.location.href),
        state = readComparisonUrl(url);
      useComparisonStore.setState({
        countryIds: state.countryIds,
        sort: state.sort,
        direction: state.direction,
        pendingCountryId: null,
      });
      useCountryStore.setState((current) => ({
        selectedCountryId: state.selectedCountryId,
        selectionSource: null,
        focusVersion: current.focusVersion + (state.selectedCountryId ? 1 : 0),
      }));
      useWorkspaceStore
        .getState()
        .setActiveMode(parseWorkspaceMode(url.searchParams.get("mode")));
      restoring = false;
    };
    const write = () => {
      if (restoring || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (disposed) return;
        const comparison = useComparisonStore.getState();
        const url = writeComparisonUrl(new URL(window.location.href), {
          ...comparison,
          selectedCountryId: useCountryStore.getState().selectedCountryId,
        });
        if (url.href !== window.location.href)
          window.history.pushState({}, "", url);
      });
    };
    restore();
    const unsubscribeComparison = useComparisonStore.subscribe(
      (state, previous) => {
        if (
          state.countryIds !== previous.countryIds ||
          state.sort !== previous.sort ||
          state.direction !== previous.direction
        )
          write();
      },
    );
    const unsubscribeCountry = useCountryStore.subscribe((state, previous) => {
      if (state.selectedCountryId !== previous.selectedCountryId) write();
    });
    window.addEventListener("popstate", restore);
    return () => {
      disposed = true;
      unsubscribeComparison();
      unsubscribeCountry();
      window.removeEventListener("popstate", restore);
    };
  }, []);
}
