import { Group } from "three";
import { expect, it, vi } from "vitest";
import { GlobeEngine } from "./globe-engine";
import { customJourneyRoute, emptyJourney } from "@/lib/custom-journey/model";

it("cancels an inherited camera tween for restored custom routes while preserving authored-route focus", () => {
  const harness = {
    earthGroup: new Group(),
    controls: {},
    disposed: false,
    flightLayer: null,
    routeLayer: { setRoute: vi.fn(), setFlight: vi.fn() },
    routeFocusKey: "previous-authored-stop",
    cancelRouteAnimation: vi.fn(),
    focusSurface: vi.fn(),
    requestRender: vi.fn(),
    publishRouteMetrics: vi.fn(),
  };
  const command = customJourneyRoute({
    ...emptyJourney("device"),
    countries: ["FRA", "JPN", "BRA"],
    phase: "active",
  })!;
  const setRoute = (route: typeof command | null) =>
    GlobeEngine.prototype.setRoute.call(
      harness as unknown as GlobeEngine,
      route,
    );
  setRoute(command);
  expect(harness.cancelRouteAnimation).toHaveBeenCalledOnce();
  expect(harness.focusSurface).not.toHaveBeenCalled();
  setRoute({ ...command, currentStopId: "JPN" });
  expect(harness.focusSurface).not.toHaveBeenCalled();
  setRoute({
    ...command,
    scope: "authored-run",
    focusOnChange: undefined,
    focusAt: performance.now(),
  });
  expect(harness.focusSurface).toHaveBeenCalledWith(
    command.stops[0].latitude,
    command.stops[0].longitude,
    true,
  );
  setRoute(null);
  expect(harness.cancelRouteAnimation).toHaveBeenCalledTimes(3);
});
