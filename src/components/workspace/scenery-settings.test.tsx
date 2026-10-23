import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { useSceneryStore } from "@/stores/scenery-store";
import { ScenerySettings } from "./scenery-settings";
beforeEach(() =>
  useSceneryStore.setState({
    preference: "auto",
    availability: "unavailable",
    storageUnavailable: false,
  }),
);
it("exposes one labeled Auto/Off setting and reports errors only inside the open disclosure", async () => {
  const view = render(<ScenerySettings suppressed />);
  expect(screen.queryByText("Scenery unavailable.")).toBeNull();
  view.container.querySelector("details")!.open = true;
  fireEvent(view.container.querySelector("details")!, new Event("toggle"));
  expect(await screen.findByText("Scenery unavailable.")).toBeVisible();
  expect(screen.getByText(/hidden outside Explore/)).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Off" }));
  expect(screen.getByRole("radio", { name: "Off" })).toBeChecked();
  expect(useSceneryStore.getState().preference).toBe("off");
  fireEvent.keyDown(screen.getByRole("radio", { name: "Off" }), {
    key: "Escape",
  });
  expect(view.container.querySelector("details")!.open).toBe(false);
  expect(view.container.querySelector("summary")).toHaveFocus();
});
