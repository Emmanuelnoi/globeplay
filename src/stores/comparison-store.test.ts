import { beforeEach, describe, expect, it } from "vitest";
import { useComparisonStore as store } from "./comparison-store";
import { useDiscoveryStore } from "./discovery-store";
import { useCountryStore } from "./country-store";
import { useWorkspaceStore } from "./workspace-store";
beforeEach(() => {
  store.setState({
    countryIds: [],
    sort: "name",
    direction: "asc",
    pendingCountryId: null,
  });
  useDiscoveryStore.setState({ records: {} });
  useWorkspaceStore.setState({ announcement: "" });
});
describe("comparison and discovery intent", () => {
  it("validates, deduplicates, caps at five and only replaces explicitly", () => {
    for (const id of [
      "FRA",
      "FRA",
      "invalid",
      "JPN",
      "USA",
      "DEU",
      "BRA",
      "AUS",
    ])
      store.getState().addCountry(id);
    expect(store.getState().countryIds).toEqual([
      "FRA",
      "JPN",
      "USA",
      "DEU",
      "BRA",
    ]);
    expect(store.getState().pendingCountryId).toBe("AUS");
    store.getState().replaceCountry("JPN", "AUS");
    expect(store.getState().countryIds).toEqual([
      "FRA",
      "AUS",
      "USA",
      "DEU",
      "BRA",
    ]);
    expect(store.getState().pendingCountryId).toBeNull();
    store.getState().replaceCountry("AUS", "FRA");
    expect(store.getState().countryIds).toHaveLength(5);
    store.getState().removeCountry("FRA");
    expect(useWorkspaceStore.getState().announcement).toBe(
      "France removed from comparison. 4 countries in comparison.",
    );
    store.getState().addCountry("JPN");
    expect(store.getState().countryIds).toHaveLength(5);
    expect(useWorkspaceStore.getState().announcement).toBe(
      "Japan added to comparison. 5 countries in comparison.",
    );
  });
  it("toggles sorting, and deduplicates stable discovery IDs without recording passive restores", () => {
    store.getState().setSort("population");
    expect(store.getState().direction).toBe("asc");
    store.getState().setSort("population");
    expect(store.getState().direction).toBe("desc");
    useCountryStore.getState().selectCountry("FRA", true, "search");
    const record = useDiscoveryStore.getState().records.FRA;
    useDiscoveryStore.getState().recordDiscovery("FRA", "facts");
    useDiscoveryStore.getState().recordDiscovery("invalid", "globe");
    expect(useDiscoveryStore.getState().records).toEqual({ FRA: record });
    useCountryStore.setState({ selectedCountryId: "JPN" });
    expect(useDiscoveryStore.getState().records.JPN).toBeUndefined();
    expect(record.source).toBe("search");
  });
});
