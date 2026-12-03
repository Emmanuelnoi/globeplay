import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import { startJourney, submitJourneyAnswer } from "@/lib/expeditions/journey";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { ExpeditionRoute } from "./expedition-route";
import { RouteItinerary } from "./route-itinerary";
beforeEach(() =>
  useExpeditionRouteStore.setState({ route: null, routeLease: null }),
);

it("only new feedback requests a one-shot focus; restore, replay and stale cleanup stay safe", () => {
  const answering = startJourney(wonders, "device");
  const feedback = submitJourneyAnswer(wonders, answering, "CAN");
  const props = {
    pack: wonders,
    journey: answering,
    owner: "device",
    runId: "run",
  };
  const old = render(<ExpeditionRoute {...props} />);
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(0);
  old.rerender(<ExpeditionRoute {...props} journey={feedback} />);
  expect(useExpeditionRouteStore.getState().route?.focusAt).toEqual(
    expect.any(Number),
  );
  const restored = render(
    <ExpeditionRoute
      {...props}
      runId="restored"
      journey={feedback}
      flightId="separate-flight"
    />,
  );
  const command = useExpeditionRouteStore.getState().route;
  expect(command?.focusAt).toBeUndefined();
  expect(command?.flightId).toBe("separate-flight");
  expect(command?.focusOnChange).toBe(false);
  expect(command?.stops.map((stop) => stop.id)).toEqual(["petra"]);
  old.rerender(<ExpeditionRoute {...props} journey={feedback} />);
  old.unmount();
  expect(useExpeditionRouteStore.getState().route).toBe(command);
  restored.rerender(<ExpeditionRoute {...props} runId="replay" />);
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(0);
  restored.unmount();
  expect(useExpeditionRouteStore.getState().route).toBeNull();
});

it("provides named review only for evaluated stops; current and upcoming rows contain no target label", () => {
  const journey = startJourney(wonders, "device");
  const reviewed = vi.fn();
  const view = render(
    <RouteItinerary
      pack={wonders}
      journey={journey}
      owner="device"
      onReview={reviewed}
    />,
  );
  fireEvent.click(screen.getByText(/Route itinerary/));
  expect(screen.getByText("Current stop")).toBeVisible();
  for (const stop of wonders.stops)
    expect(screen.queryByText(stop.title)).not.toBeInTheDocument();
  view.rerender(
    <RouteItinerary
      pack={wonders}
      journey={submitJourneyAnswer(wonders, journey, "CAN")}
      owner="device"
      onReview={reviewed}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Review stop 1: Petra, Jordan" }),
  );
  expect(reviewed).toHaveBeenCalledWith(0);
  expect(screen.queryByText(wonders.stops[1].title)).not.toBeInTheDocument();
});
