import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PrimaryNavigation } from "./primary-navigation";
import { GlobeStage } from "./globe-stage";
vi.mock("@/lib/globe/globe-engine", () => ({
  GlobeEngine: class {
    initialize = () => new Promise(() => {});
    dispose() {}
    setCountryInteractionEnabled() {}
    setSelectedCountry() {}
    setComparedCountries() {}
  },
}));
it("captures the clicked Account trigger even when pointer activation did not focus it", () => {
  const opened = vi.fn(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Account" }),
    ),
  );
  render(
    <>
      <PrimaryNavigation activeMode="explore" onModeChange={vi.fn()} />
      <GlobeStage onAccountOpen={opened} />
    </>,
  );
  expect(screen.getAllByRole("button", { name: "Account" })).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Account" })).toHaveClass(
    "stage-account-action",
  );
  expect(document.activeElement).toBe(document.body);
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  expect(opened).toHaveBeenCalledOnce();
});
