import { beforeEach, describe, expect, it } from "vitest";
import { useCountryStore } from "./country-store";

beforeEach(() =>
  useCountryStore.setState({ selectedCountryId: null, focusVersion: 0 }),
);
describe("country intent store", () => {
  it("accepts canonical IDs only and rejects invalid state", () => {
    useCountryStore.getState().selectCountry("FRA");
    useCountryStore.getState().selectCountry("France", true);
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    expect(useCountryStore.getState().focusVersion).toBe(0);
  });
  it("distinguishes selection from explicit camera focus, including repeat selection", () => {
    useCountryStore.getState().selectCountry("FRA", true);
    useCountryStore.getState().selectCountry("FRA", true);
    expect(useCountryStore.getState().focusVersion).toBe(2);
    useCountryStore.getState().selectCountry("USA");
    expect(useCountryStore.getState().focusVersion).toBe(2);
    useCountryStore.getState().selectCountry(null);
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
  });
});
