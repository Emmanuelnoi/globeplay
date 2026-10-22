import { render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import { startJourney, submitJourneyAnswer } from "@/lib/expeditions/journey";
import { useLandmarkStore } from "@/stores/landmark-store";
import { ExpeditionLandmarks } from "./expedition-landmarks";

beforeEach(() => useLandmarkStore.setState({ lease: null, command: null }));

it("animates a newly evaluated answer once, restores feedback statically and clears replay/owner changes", () => {
  const answering = startJourney(wonders, "device");
  const feedback = submitJourneyAnswer(wonders, answering, "CAN");
  const props = {
    pack: wonders,
    owner: "device",
    runId: "first",
    journey: answering,
  };
  const view = render(<ExpeditionLandmarks {...props} />);
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(0);
  view.rerender(<ExpeditionLandmarks {...props} journey={feedback} />);
  expect(useLandmarkStore.getState().command?.reveal?.id).toBe("petra");
  view.rerender(<ExpeditionLandmarks {...props} journey={{ ...feedback }} />);
  expect(useLandmarkStore.getState().command?.reveal).toBeUndefined();
  view.rerender(<ExpeditionLandmarks {...props} runId="replay" />);
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(0);
  view.rerender(
    <ExpeditionLandmarks {...props} journey={feedback} owner="changed" />,
  );
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(0);
  view.unmount();
  expect(useLandmarkStore.getState().command).toBeNull();
  const restored = render(
    <ExpeditionLandmarks {...props} journey={feedback} />,
  );
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(1);
  expect(useLandmarkStore.getState().command?.reveal).toBeUndefined();
  restored.unmount();
});

it("an older session cannot overwrite or clear a newer session's scene", () => {
  const props = {
    pack: wonders,
    owner: "device",
    runId: "first",
    journey: startJourney(wonders, "device"),
  };
  const old = render(<ExpeditionLandmarks {...props} />);
  const feedback = submitJourneyAnswer(wonders, props.journey, "JOR");
  const current = render(
    <ExpeditionLandmarks {...props} runId="new" journey={feedback} />,
  );
  const command = useLandmarkStore.getState().command;
  old.rerender(<ExpeditionLandmarks {...props} journey={feedback} />);
  expect(useLandmarkStore.getState().command).toBe(command);
  old.unmount();
  expect(useLandmarkStore.getState().command).toBe(command);
  current.unmount();
  expect(useLandmarkStore.getState().command).toBeNull();
});
