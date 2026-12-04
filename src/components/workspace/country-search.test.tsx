import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useCountryStore } from "@/stores/country-store";
import { getCountryById } from "@/lib/countries/country-catalog";
import { CountrySearch } from "./country-search";
import { CountryFacts, CountryPreview } from "./country-facts";
import { CountryComparison } from "./country-comparison";
import { useComparisonStore } from "@/stores/comparison-store";

beforeEach(() => {
  useCountryStore.setState({
    selectedCountryId: null,
    selectionSource: null,
    focusVersion: 0,
  });
  useComparisonStore.setState({ countryIds: [], pendingCountryId: null });
});
describe("country search and facts", () => {
  it("clears text and suggestions without changing exploration or comparison", () => {
    useCountryStore.setState({ selectedCountryId: "FRA" });
    useComparisonStore.setState({ countryIds: ["CAN"] });
    render(<CountrySearch />);
    const input = screen.getByRole("combobox");
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.change(input, { target: { value: "Korea" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    expect(useComparisonStore.getState().countryIds).toEqual(["CAN"]);
    fireEvent.change(input, { target: { value: " " } });
    expect(screen.getByRole("button", { name: "Clear search" })).toBeVisible();
  });
  it("keeps suggestions hidden until a non-whitespace query is entered", () => {
    render(<CountrySearch />);
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter"])
      fireEvent.keyDown(input, { key });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
    fireEvent.change(input, { target: { value: "   " } });
    expect(screen.queryByRole("grid")).toBeNull();
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getByRole("grid")).toBeVisible();
    expect(input).toHaveAttribute("aria-activedescendant");
    fireEvent.change(input, { target: { value: "" } });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-controls");
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("supports keyboard search and selecting by capital without WebGL", () => {
    render(<CountrySearch />);
    const input = screen.getByRole("combobox", { name: "Country or capital" });
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toContain("FRA");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    expect(useCountryStore.getState().focusVersion).toBe(1);
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(useComparisonStore.getState().countryIds).toEqual([]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("only adds a browsed country after explicit comparison intent and dismisses on local Escape", () => {
    render(
      <>
        <CountrySearch />
        <CountryPreview />
      </>,
    );
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(useComparisonStore.getState().countryIds).toEqual([]);
    expect(
      screen.getByRole("button", { name: "Add to comparison" }),
    ).toHaveClass("country-comparison-add", "bg-accent");
    expect(screen.getByRole("button", { name: "More" })).toHaveClass(
      "country-preview-disclosure",
      "border-border",
    );
    fireEvent.click(screen.getByRole("button", { name: "Add to comparison" }));
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA"]);
    expect(
      screen.getByRole("region", { name: "Selected country" }),
    ).toHaveTextContent("Exploring · In comparison");
    expect(
      screen.getByRole("button", { name: "Remove from comparison" }),
    ).toHaveClass("comparison-remove");
    fireEvent.keyDown(screen.getByRole("button", { name: "More" }), {
      key: "Escape",
    });
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA"]);
  });

  it("navigates Home/End and reports no results without stale selection", () => {
    render(<CountrySearch />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Korea" } });
    fireEvent.keyDown(input, { key: "End" });
    expect(screen.getByRole("row", { selected: true })).toHaveTextContent(
      "South Korea",
    );
    fireEvent.keyDown(input, { key: "Home" });
    expect(screen.getByRole("row", { selected: true })).toHaveTextContent(
      "North Korea",
    );
    fireEvent.change(input, { target: { value: "Atlantis" } });
    expect(screen.getByRole("status")).toHaveTextContent("No countries found");
    expect(input).not.toHaveAttribute("aria-activedescendant");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
  });

  it("dismisses suggestions on Escape and blur without clearing selection", () => {
    useCountryStore.setState({ selectedCountryId: "FRA" });
    render(<CountrySearch />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Paris" } });
    fireEvent.focus(input);
    expect(screen.getByRole("grid")).toBeVisible();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("grid")).toBeNull();
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("quick-adds without exploring and keeps the query and focusable Added action", () => {
    render(<CountrySearch />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Canada" } });
    const add = screen.getByRole("button", {
      name: "Add Canada to comparison",
    });
    fireEvent.click(add);
    expect(useComparisonStore.getState().countryIds).toEqual(["CAN"]);
    expect(useCountryStore.getState().selectedCountryId).toBeNull();
    expect(input).toHaveValue("Canada");
    expect(screen.getByRole("grid")).toBeVisible();
    const added = screen.getByRole("button", {
      name: "Canada is in comparison",
    });
    expect(added).toHaveTextContent("Added");
    expect(added).toHaveAttribute("aria-disabled", "true");
    added.focus();
    expect(added).toHaveFocus();
    fireEvent.click(added);
    expect(useComparisonStore.getState().countryIds).toEqual(["CAN"]);
    fireEvent.keyDown(added, { key: "Escape" });
    expect(input).toHaveFocus();
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("dismisses suggestions and focuses replacement choices at the limit", async () => {
    useComparisonStore.setState({
      countryIds: ["FRA", "JPN", "USA", "DEU", "BRA"],
    });
    render(
      <>
        <CountrySearch />
        <CountryComparison />
      </>,
    );
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "Australia" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Add Australia to comparison" }),
    );
    expect(useComparisonStore.getState().countryIds).toEqual([
      "FRA",
      "JPN",
      "USA",
      "DEU",
      "BRA",
    ]);
    expect(useComparisonStore.getState().pendingCountryId).toBe("AUS");
    expect(screen.queryByRole("grid")).toBeNull();
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Replace a comparison country" }),
      ).toHaveFocus(),
    );
  });

  it("shows exactly four facts and expands inline, resetting for a new country", () => {
    useCountryStore.setState({ selectedCountryId: "FRA" });
    render(<CountryPreview />);
    const preview = screen.getByRole("region", { name: "Selected country" });
    expect(
      preview.querySelectorAll(".country-facts-grid > div > dt"),
    ).toHaveLength(4);
    expect(preview).toHaveTextContent("Capital");
    expect(preview).toHaveTextContent("Population");
    expect(preview).toHaveTextContent("GDP per capita (USD)");
    expect(preview).toHaveTextContent("HDI (0–1)");
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("button", { name: "Less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(preview).toHaveTextContent("Time zones");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Less" }));
    expect(
      preview.querySelectorAll(".country-facts-grid > div > dt"),
    ).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    act(() => useCountryStore.setState({ selectedCountryId: "JPN" }));
    expect(screen.getByRole("button", { name: "More" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      screen
        .getByRole("region", { name: "Selected country" })
        .querySelectorAll(".country-facts-grid > div > dt"),
    ).toHaveLength(4);
    fireEvent.click(
      screen.getByRole("button", { name: "Clear country selection" }),
    );
    expect(
      screen.queryByRole("region", { name: "Selected country" }),
    ).toBeNull();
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
    expect(screen.getByText("Life expectancy (years)")).toBeVisible();
    expect(
      screen.getByText(/km²$/, { selector: ".country-facts-grid > div > dd" }),
    ).toBeVisible();
  });
});
