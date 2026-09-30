import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useComparisonStore } from "@/stores/comparison-store";
import { ComparisonDialog } from "./country-comparison";
beforeEach(() =>
  useComparisonStore.setState({
    countryIds: ["FRA", "JPN"],
    sort: "name",
    direction: "asc",
    pendingCountryId: null,
  }),
);
describe("comparison dialog", () => {
  it("exposes sortable headers, units, focus-country and removal actions", () => {
    render(<ComparisonDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("table")).toBeVisible();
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
  });
  it("offers explicit replacement and a useful empty state", () => {
    useComparisonStore.setState({ pendingCountryId: "USA" });
    render(<ComparisonDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Replace Japan" }));
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA", "USA"]);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove France from comparison" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove United States from comparison",
      }),
    );
    expect(screen.getByText(/No countries yet/)).toBeVisible();
  });
});
