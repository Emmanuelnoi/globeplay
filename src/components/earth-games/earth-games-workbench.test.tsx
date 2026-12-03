import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EarthGamesWorkbench } from "./earth-games-workbench";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { mysteries } from "@/lib/earth-games/content";
import { newMystery } from "@/lib/earth-games/model";
import { getCountryById } from "@/lib/countries/country-catalog";
import { validRouteCommand } from "@/lib/globe/globe-route-layer";

const key = "globeplay:earth-games:v1:device:mystery";
beforeEach(() => {
  localStorage.clear();
  useExpeditionRouteStore.setState({
    active: false,
    unsaved: false,
    route: null,
    routeLease: null,
    candidateCountryId: null,
    picking: false,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function choose(id: string) {
  const name = getCountryById(id)!.name;
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: name },
  });
  fireEvent.click(screen.getByRole("button", { name }));
}

it("keeps the target off the globe until lock and restores the saved reveal", () => {
  const view = render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Start mysteries" }));
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  expect(screen.queryByText("Kenya", { exact: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Another clue" }));
  choose("KEN");
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Lock guess" }));
  expect(
    screen.getByRole("heading", { name: "Found it: Kenya" }),
  ).toHaveFocus();
  expect(
    useExpeditionRouteStore.getState().route?.stops.length,
  ).toBeGreaterThan(0);
  expect(validRouteCommand(useExpeditionRouteStore.getState().route!)).toBe(
    true,
  );
  view.unmount();
  render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  expect(
    screen.getByRole("heading", { name: "Found it: Kenya" }),
  ).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(key)!).attempts).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Next mystery" }));
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  expect(screen.getByRole("button", { name: "Lock guess" })).toBeDisabled();
});

it("completes five rounds and offers an unscored fresh-clue revisit", () => {
  render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Start mysteries" }));
  mysteries.forEach((round, index) => {
    choose(index === 0 ? "FRA" : round.countryId);
    fireEvent.click(screen.getByRole("button", { name: "Lock guess" }));
    expect(validRouteCommand(useExpeditionRouteStore.getState().route!)).toBe(
      true,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: index === 4 ? "See discoveries" : "Next mystery",
      }),
    );
  });
  expect(screen.getByText("400 / 500 points")).toBeInTheDocument();
  const before = localStorage.getItem(key);
  fireEvent.click(
    screen.getByRole("button", { name: "Try a fresh clue for mystery 1" }),
  );
  expect(screen.getByText(mysteries[0].revisitClue)).toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  choose("KEN");
  fireEvent.click(screen.getByRole("button", { name: "Check revisit" }));
  expect(screen.getByText("You found it!")).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe(before);
});

it("accepts globe selection without auto-submitting and cleans up interaction", () => {
  localStorage.setItem(key, JSON.stringify(newMystery()));
  const view = render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:expedition-country-selected", {
        detail: { countryId: "KEN" },
      }),
    ),
  );
  expect(screen.getByText("Selected: Kenya")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Lock guess" })).toBeEnabled();
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  view.unmount();
  expect(useExpeditionRouteStore.getState().picking).toBe(false);
  expect(useExpeditionRouteStore.getState().active).toBe(false);
});

it("preserves malformed progress until explicit replacement and isolates owners", () => {
  localStorage.setItem(key, "not json");
  const view = render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe("not json");
  view.unmount();
  render(
    <EarthGamesWorkbench
      owner="account:someone"
      game="mystery"
      onBack={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Start mysteries" }));
  expect(localStorage.getItem(key)).toBe("not json");
  expect(
    localStorage.getItem("globeplay:earth-games:v1:account:someone:mystery"),
  ).not.toBeNull();
});

it("retains a failed save and retries without submitting twice", () => {
  localStorage.setItem(key, JSON.stringify(newMystery()));
  render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  choose("KEN");
  const write = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementationOnce(() => {
      throw new Error("quota");
    });
  fireEvent.click(screen.getByRole("button", { name: "Lock guess" }));
  expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
  expect(screen.getByRole("button", { name: "Next mystery" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Back to expeditions" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Retry save" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(key)!).attempts).toHaveLength(1);
  write.mockRestore();
});

it("does not overwrite another tab's checkpoint", () => {
  localStorage.setItem(key, JSON.stringify(newMystery()));
  render(
    <EarthGamesWorkbench owner="device" game="mystery" onBack={() => {}} />,
  );
  const external = JSON.stringify({ ...newMystery(), clues: 2 });
  localStorage.setItem(key, external);
  fireEvent.click(screen.getByRole("button", { name: "Another clue" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Another tab");
  expect(localStorage.getItem(key)).toBe(external);
  fireEvent.click(
    screen.getByRole("button", { name: "Discard unsaved move and reload" }),
  );
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("rejects invalid borders, supports undo and finishes the route", () => {
  render(
    <EarthGamesWorkbench owner="device" game="borders" onBack={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Portugal to France/ }));
  expect(validRouteCommand(useExpeditionRouteStore.getState().route!)).toBe(
    true,
  );
  choose("JPN");
  fireEvent.click(screen.getByRole("button", { name: "Add country" }));
  expect(screen.getByText(/outside this puzzle/)).toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(1);
  choose("ESP");
  fireEvent.click(screen.getByRole("button", { name: "Add country" }));
  fireEvent.click(screen.getByRole("button", { name: "Undo move" }));
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(1);
  choose("ESP");
  fireEvent.click(screen.getByRole("button", { name: "Add country" }));
  choose("FRA");
  fireEvent.click(screen.getByRole("button", { name: "Add country" }));
  expect(
    screen.getByRole("heading", { name: "Route connected!" }),
  ).toHaveFocus();
  expect(screen.getByText(/Your route used 2 moves/)).toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().picking).toBe(false);
});
