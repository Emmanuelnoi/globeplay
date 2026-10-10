import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { getCountryById } from "@/lib/countries/country-catalog";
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
    expect(screen.getByRole("button", { name: "Clear all" })).toHaveClass(
      "comparison-clear-all",
    );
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
    expect(screen.queryByText(/October 2025 snapshot/)).not.toBeInTheDocument();
    expect(screen.queryByText("About data")).not.toBeInTheDocument();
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
    expect(screen.getByText(/Add up to five countries/)).toBeVisible();
  });
  it("switches one data representation and selects a real metric", () => {
    render(<CountryComparison />);
    expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByLabelText("Compare by")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Chart" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Compare by"), {
      target: { value: "hdi" },
    });
    expect(screen.getAllByRole("meter")).toHaveLength(2);
    expect(screen.getByRole("meter", { name: /France.*HDI/ })).toHaveAttribute(
      "min",
      "0",
    );
    const franceMeter = screen.getByRole("meter", { name: /France.*HDI/ });
    expect(franceMeter).toHaveAttribute(
      "value",
      String(getCountryById("FRA")!.hdi),
    );
    expect(franceMeter).toHaveAttribute(
      "max",
      String(
        Math.max(getCountryById("FRA")!.hdi!, getCountryById("JPN")!.hdi!),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("table")).toBeVisible();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });
  it("announces clearing with the resulting comparison count", () => {
    render(<CountryComparison />);
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(useWorkspaceStore.getState().announcement).toBe(
      "Comparison cleared. 0 countries in comparison.",
    );
  });
});
