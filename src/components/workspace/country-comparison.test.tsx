import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { CountryComparison } from "./country-comparison";
beforeEach(() => {
  useComparisonStore.setState({
    countryIds: ["FRA", "JPN"],
    sort: "name",
    direction: "asc",
    pendingCountryId: null,
  });
  useCountryStore.setState({ selectedCountryId: "FRA" });
  useWorkspaceStore.setState({ announcement: "" });
});
describe("inline comparison", () => {
  it("exposes sortable headers, units, focus-country and removal actions", () => {
    render(<CountryComparison />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("table")).toBeVisible();
    expect(screen.getByText("2/5 in comparison")).toBeVisible();
    expect(screen.getByRole("row", { name: /France/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByRole("row", { name: /France/ })).toHaveTextContent(
      "Exploring",
    );
    expect(
      screen.getByRole("columnheader", { name: /Population \(people\)/ }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Remove France from comparison" }),
    ).toHaveClass("comparison-remove");
    expect(
      screen.getByRole("button", { name: "Clear comparison" }),
    ).toHaveClass("comparison-remove");
    fireEvent.click(screen.getByRole("button", { name: /Population/ }));
    expect(
      screen.getByRole("columnheader", { name: /Population/ }),
    ).toHaveAttribute("aria-sort", "ascending");
    fireEvent.click(screen.getByRole("button", { name: /Population/ }));
    expect(
      screen.getByRole("columnheader", { name: /Population/ }),
    ).toHaveAttribute("aria-sort", "descending");
    fireEvent.click(
      screen.getByRole("button", { name: "Remove France from comparison" }),
    );
    expect(useComparisonStore.getState().countryIds).toEqual(["JPN"]);
    expect(
      screen.getByText(/Not available means missing, not zero/),
    ).toBeVisible();
    const disclosure = screen.getByText("About these indicators");
    expect(disclosure.closest("details")).not.toHaveAttribute("open");
    fireEvent.click(disclosure);
    expect(disclosure.closest("details")).toHaveAttribute("open");
    expect(screen.getByText(/not personal income/)).toBeVisible();
  });
  it("offers explicit replacement and a useful empty state", () => {
    useComparisonStore.setState({ pendingCountryId: "USA" });
    render(<CountryComparison />);
    fireEvent.click(screen.getByRole("button", { name: "Replace Japan" }));
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA", "USA"]);
    expect(useWorkspaceStore.getState().announcement).toBe(
      "Japan replaced with United States. 2 countries in comparison.",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove France from comparison" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove United States from comparison",
      }),
    );
    expect(
      screen.getByText(/Explore a country, then choose Add to comparison/),
    ).toBeVisible();
  });
  it("announces clearing with the resulting comparison count", () => {
    render(<CountryComparison />);
    fireEvent.click(screen.getByRole("button", { name: "Clear comparison" }));
    expect(useWorkspaceStore.getState().announcement).toBe(
      "Comparison cleared. 0 countries in comparison.",
    );
  });
});
