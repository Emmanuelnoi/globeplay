import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ExpeditionFlight } from "./expedition-flight";
import { useFlightStore } from "@/stores/flight-store";
import { createFlightPilot } from "@/lib/expeditions/flight-pilot";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import type { GlobeFlightReport } from "@/lib/globe/globe-flight.types";

function command(scope = "device:run") {
  return {
    ...createFlightPilot(wonders, 0)!,
    journey: { scope, ordinal: 2, total: 7 },
  };
}
function arrive(id: string) {
  act(() =>
    useFlightStore
      .getState()
      .finish({ id, reason: "arrived" } as GlobeFlightReport),
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  useFlightStore.getState().clear();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("confirms for 180ms without taking focus or announcing extra live messages, then cannot replay", () => {
  const flight = command();
  useFlightStore.getState().start(flight);
  const view = render(
    <>
      <ExpeditionFlight scope="device:run" stopId="taj" />
      <button>Question control</button>
    </>,
  );
  expect(screen.getByRole("button", { name: "Skip travel" })).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Travelling to stop 2 of 7",
  );
  const question = screen.getByRole("button", { name: "Question control" });
  question.focus();
  arrive(flight.id);
  expect(screen.getByText("Ready for the next stop")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(question).toHaveFocus();
  act(() => vi.advanceTimersByTime(179));
  expect(screen.getByText("Ready for the next stop")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
  arrive(flight.id);
  view.rerender(<ExpeditionFlight scope="device:run" stopId="taj" />);
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
});

it("scopes the cue to the exact run/stop and clears timers and hidden-tab cues", () => {
  const first = command();
  useFlightStore.getState().start(first);
  const view = render(
    <ExpeditionFlight scope="other-owner:run" stopId="taj" />,
  );
  expect(
    screen.queryByRole("button", { name: "Skip travel" }),
  ).not.toBeInTheDocument();
  arrive(first.id);
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
  view.rerender(<ExpeditionFlight scope="device:run" stopId="wall" />);
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
  view.rerender(<ExpeditionFlight scope="device:run" stopId="taj" />);
  expect(screen.getByText("Ready for the next stop")).toBeInTheDocument();
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(useFlightStore.getState().arrival).toBeNull();
  const second = command("next-run");
  act(() => useFlightStore.getState().start(second));
  view.rerender(<ExpeditionFlight scope="next-run" stopId="taj" />);
  view.unmount();
  act(() => vi.advanceTimersByTime(1000));
  expect(useFlightStore.getState().command?.id).toBe(second.id);
});

it("reduced motion and already-expired restoration show no cue", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true })),
  );
  const flight = command();
  useFlightStore.getState().start(flight);
  arrive(flight.id);
  const view = render(<ExpeditionFlight scope="device:run" stopId="taj" />);
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
  view.unmount();
  vi.unstubAllGlobals();
  useFlightStore.getState().start(command());
  arrive(useFlightStore.getState().command!.id);
  act(() => vi.advanceTimersByTime(200));
  render(<ExpeditionFlight scope="device:run" stopId="taj" />);
  expect(screen.queryByText("Ready for the next stop")).not.toBeInTheDocument();
});
