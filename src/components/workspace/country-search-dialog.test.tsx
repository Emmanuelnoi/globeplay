import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCountryStore } from "@/stores/country-store";
import { getCountryById } from "@/lib/countries/country-catalog";
import { CountrySearchDialog } from "./country-search-dialog";
import { CountryFacts } from "./country-facts";

beforeEach(() =>
  useCountryStore.setState({ selectedCountryId: null, focusVersion: 0 }),
);
describe("country search and facts", () => {
  it("supports keyboard search and selecting by capital without WebGL", () => {
    const onOpenChange = vi.fn();
    render(<CountrySearchDialog open onOpenChange={onOpenChange} />);
    const input = screen.getByRole("combobox", { name: "Country or capital" });
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toContain("FRA");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    expect(useCountryStore.getState().focusVersion).toBe(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("navigates Home/End and reports no results without stale selection", () => {
    render(<CountrySearchDialog open onOpenChange={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Korea" } });
    fireEvent.keyDown(input, { key: "End" });
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(
      "South Korea",
    );
    fireEvent.keyDown(input, { key: "Home" });
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(
      "North Korea",
    );
    fireEvent.change(input, { target: { value: "Atlantis" } });
    expect(screen.getByRole("status")).toHaveTextContent("No countries found");
    expect(input).not.toHaveAttribute("aria-activedescendant");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
  });

  it("renders nullable indicators as unavailable, with units and honest freshness", () => {
    const france = getCountryById("FRA")!;
    render(
      <CountryFacts
        country={{ ...france, hdi: null, happiness: null, gdpPerCapita: null }}
      />,
    );
    expect(screen.getAllByText("Not available")).toHaveLength(3);
    expect(screen.getByText(/not live data/)).toBeVisible();
    expect(screen.getByText(/years$/)).toBeVisible();
    expect(screen.getByText(/km²$/)).toBeVisible();
  });
});
