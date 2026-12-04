import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useFlightStore } from "@/stores/flight-store";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import {
  startJourney,
  submitJourneyAnswer,
  continueJourney,
} from "@/lib/expeditions/journey";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { ExpeditionWorkbench } from "./expedition-workbench";
import { useLandmarkStore } from "@/stores/landmark-store";
import type { GlobeFlightReport } from "@/lib/globe/globe-flight.types";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  load: vi.fn(),
  list: vi.fn(),
  account: { status: "disabled", user: null as { id: string } | null },
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => mocks.account,
}));
vi.mock("@/lib/expeditions/progress-repository", () => ({
  saveExpeditionProgress: mocks.save,
  loadExpeditionProgress: mocks.load,
  listExpeditionProgress: mocks.list,
}));
// These tests exercise owner/save/navigation safeguards, not lazy pack loading.
// Resolve one validated bundled fixture before tests start so a cold dynamic
// catalog transform cannot consume Testing Library's element-wait timeout.
vi.mock("@/lib/expeditions/catalog", async () => {
  const [{ default: pack }, { createExpeditionRepository }] = await Promise.all(
    [
      import("@/lib/expeditions/content/wonders-of-the-world"),
      import("@/lib/expeditions/repository"),
    ],
  );
  const catalog = [{ ...pack, bundled: true, load: async () => pack }];
  return {
    EXPEDITION_CATALOG: catalog,
    expeditionRepository: createExpeditionRepository(catalog),
  };
});
beforeEach(() => {
  useFlightStore.getState().clear();
  useLandmarkStore.setState({ lease: null, command: null });
  mocks.account.status = "disabled";
  mocks.account.user = null;
  window.history.replaceState(null, "", "/?mode=expeditions");
  useExpeditionRouteStore.setState({
    active: false,
    unsaved: false,
    route: null,
  });
  usePreferencesStore.setState({ collapsed: {}, expeditionTravel: "animated" });
  mocks.load.mockReset().mockResolvedValue({ status: "empty" });
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.save
    .mockReset()
    .mockImplementation(async (_owner, _pack, journey, options) => ({
      status: "ready",
      record: {
        revision: options.expectedRevision + 1,
        runId: options.runId,
        journey,
        activeMilliseconds: options.activeMilliseconds,
      },
    }));
});

it("pins a failed checkpoint to its original owner through auth loading and account switch", async () => {
  const ownerA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const ownerB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  mocks.account.status = "ready";
  mocks.account.user = { id: ownerA };
  const view = render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(screen.getByRole("button", { name: /Hint 1/ }));
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  mocks.account.status = "loading";
  mocks.account.user = null;
  view.rerender(<ExpeditionWorkbench />);
  expect(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  ).toBeInTheDocument();
  mocks.account.status = "ready";
  mocks.account.user = { id: ownerB };
  view.rerender(<ExpeditionWorkbench />);
  expect(screen.getByText(/checkpoint remains pinned/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  );
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  expect(mocks.save.mock.calls.at(-1)![0]).toBe(`account:${ownerA}`);
  await waitFor(() =>
    expect(mocks.list).toHaveBeenCalledWith(`account:${ownerB}`),
  );
});
async function start() {
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Preview route" }))[0],
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Start expedition" }),
  );
  await screen.findByLabelText("Find a country");
}
it("keeps unsaved feedback without revealing geography, then clears the scene when identity changes", async () => {
  mocks.account.status = "ready";
  mocks.account.user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
  const view = render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: "Canada" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Canada$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(0);
  mocks.account.status = "loading";
  mocks.account.user = null;
  view.rerender(<ExpeditionWorkbench />);
  expect(useLandmarkStore.getState().command).toBeNull();
  expect(useExpeditionRouteStore.getState().route).toBeNull();
  expect(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  ).toBeInTheDocument();
});
it("resets dock scroll and focuses feedback and the next question", async () => {
  const view = render(<ExpeditionWorkbench />);
  await start();
  const dock = view.container.querySelector(".expedition-workbench-body")!;
  expect(useLandmarkStore.getState().command?.landmarks).toEqual([]);
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(0);
  dock.scrollTop = 250;
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: "Jordan" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Jordan$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  const feedback = await screen.findByRole("heading", {
    name: "Correct · 100 points",
  });
  await waitFor(() => expect(feedback).toHaveFocus());
  expect(
    useLandmarkStore.getState().command?.landmarks.map((item) => item.id),
  ).toEqual(["petra"]);
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(1);
  expect(
    screen.getByText(/Petra, Jordan revealed on the globe/),
  ).toBeInTheDocument();
  expect(dock.scrollTop).toBe(0);
  const next = screen.getByRole("button", { name: "Continue to next stop" });
  await waitFor(() => expect(next).toBeEnabled());
  dock.scrollTop = 400;
  fireEvent.click(next);
  expect(useFlightStore.getState().command).toBeNull();
  expect(
    useLandmarkStore.getState().command?.landmarks.map((item) => item.id),
  ).toEqual(["petra"]);
  const question = await screen.findByRole("heading", {
    name: wonders.stops[1].task.prompt,
  });
  await waitFor(() => expect(question).toHaveFocus());
  expect(dock.scrollTop).toBe(0);
  fireEvent.click(screen.getByRole("radio", { name: "Mausoleum" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  await screen.findByRole("button", { name: "Skip travel" });
  expect(useFlightStore.getState().command?.to.id).toBe(wonders.stops[1].id);
  expect(useExpeditionRouteStore.getState().route?.focusOnChange).toBe(false);
  act(() => useFlightStore.getState().clear());
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Correct · 100 points" }),
    ).toHaveFocus(),
  );
});
it("marks unsaved synchronously, preserves failed hints across history, warns on unload and retries", async () => {
  render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(screen.getByRole("button", { name: /Hint 1/ }));
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  act(() => {
    window.history.replaceState(null, "", "/?mode=expeditions");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  );
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  expect(mocks.save.mock.calls.at(-1)![2].currentHints).toEqual([0]);
});
it("keeps a CAS-conflicting answer until the explicitly labelled discard action", async () => {
  render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockResolvedValueOnce({ status: "conflict" });
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: "Canada" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Canada$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  await screen.findByText(/Another tab saved this journey/);
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  expect(screen.getByText("Your answer: Canada")).toBeInTheDocument();
  expect(
    useLandmarkStore.getState().command?.landmarks.map((item) => item.id),
  ).toEqual([]);
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard unsaved answer and reload saved progress",
    }),
  );
  await screen.findByRole("button", { name: "Start expedition" });
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
  expect(useLandmarkStore.getState().command).toBeNull();
});

async function openPilotQuestion() {
  let journey = startJourney(wonders, "device");
  for (const answer of ["JOR", "tomb", "CHN", "australia"]) {
    journey = submitJourneyAnswer(wonders, journey, answer);
    if (journey.checkpoint.attempts.length < 4)
      journey = continueJourney(wonders, journey);
  }
  journey = continueJourney(wonders, journey);
  mocks.load.mockResolvedValue({
    status: "ready",
    record: {
      revision: 8,
      runId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      journey,
      activeMilliseconds: 1000,
    },
  });
  window.history.replaceState(
    null,
    "",
    "/?mode=expeditions&expedition=wonders-of-the-world",
  );
  render(<ExpeditionWorkbench />);
  const input = await screen.findByLabelText("Find a country");
  fireEvent.change(input, { target: { value: "Tanzania" } });
  fireEvent.click(screen.getByRole("button", { name: "Tanzania" }));
  return screen.getByRole("button", { name: "Confirm answer" });
}

it("starts travel only after the destination answer commits and hides feedback during flight", async () => {
  const fly = await openPilotQuestion();
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(4);
  expect(useLandmarkStore.getState().command?.reveal).toBeUndefined();
  let resolveSave!: (value: unknown) => void;
  mocks.save.mockImplementationOnce(
    (_owner, _pack, journey, options) =>
      new Promise((resolve) => {
        resolveSave = () =>
          resolve({
            status: "ready",
            record: {
              revision: 9,
              runId: options.runId,
              journey,
              activeMilliseconds: 1000,
            },
          });
      }),
  );
  fireEvent.click(fly);
  expect(useFlightStore.getState().command).toBeNull();
  await act(async () => {
    resolveSave(undefined);
  });
  expect(useFlightStore.getState().command?.to.id).toBe("serengeti");
  expect(screen.getByRole("button", { name: "Skip travel" })).toHaveFocus();
  expect(
    screen.queryByRole("button", { name: "Confirm answer" }),
  ).not.toBeInTheDocument();
  act(() => useFlightStore.getState().clear());
  expect(
    await screen.findByRole("button", { name: "Continue to next stop" }),
  ).toBeInTheDocument();
});

it("natural arrival opens saved feedback immediately, focuses it once and performs no checkpoint write", async () => {
  const fly = await openPilotQuestion();
  fireEvent.click(fly);
  await screen.findByRole("button", { name: "Skip travel" });
  const command = useFlightStore.getState().command!;
  const writes = mocks.save.mock.calls.length;
  vi.useFakeTimers();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  try {
    act(() =>
      useFlightStore
        .getState()
        .finish({ id: command.id, reason: "arrived" } as GlobeFlightReport),
    );
    const question = screen.getByRole("heading", {
      name: "Correct · 100 points",
    });
    expect(question).toHaveFocus();
    expect(
      focus.mock.contexts.filter((target) => target === question),
    ).toHaveLength(1);
    expect(screen.getByText("Location revealed")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to next stop" }),
    ).toBeInTheDocument();
    expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(5);
    expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(5);
    act(() => vi.advanceTimersByTime(180));
    expect(screen.queryByText("Location revealed")).not.toBeInTheDocument();
    expect(question).toHaveFocus();
    expect(
      focus.mock.contexts.filter((target) => target === question),
    ).toHaveLength(1);
    expect(mocks.save).toHaveBeenCalledTimes(writes);
    expect(mocks.save.mock.calls.at(-1)![2].checkpoint.attempts).toHaveLength(
      5,
    );
  } finally {
    focus.mockRestore();
    vi.useRealTimers();
  }
});

it("a replay can display its first question while the prior completed record is still being replaced", async () => {
  let journey = startJourney(wonders, "device");
  for (const answer of [
    "JOR",
    "tomb",
    "CHN",
    "australia",
    "TZA",
    "pair",
    "peru",
  ]) {
    journey = continueJourney(
      wonders,
      submitJourneyAnswer(wonders, journey, answer),
    );
  }
  mocks.load.mockResolvedValue({
    status: "ready",
    record: {
      revision: 14,
      runId: "completed-run",
      journey,
      activeMilliseconds: 1000,
    },
  });
  window.history.replaceState(
    null,
    "",
    "/?mode=expeditions&expedition=wonders-of-the-world",
  );
  render(<ExpeditionWorkbench />);
  const replay = await screen.findByRole("button", {
    name: "Replay expedition",
  });
  let finish!: () => void;
  mocks.save.mockImplementationOnce(
    (_owner, _pack, next, options) =>
      new Promise((resolve) => {
        finish = () =>
          resolve({
            status: "ready",
            record: {
              revision: 15,
              runId: options.runId,
              journey: next,
              activeMilliseconds: 0,
            },
          });
      }),
  );
  fireEvent.click(replay);
  expect(screen.getByLabelText("Find a country")).toBeInTheDocument();
  expect(screen.queryByText("Location revealed")).not.toBeInTheDocument();
  expect(useFlightStore.getState().command).toBeNull();
  await act(async () => finish());
  expect(screen.getByLabelText("Find a country")).toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(0);
});

it("save failure cannot depart; retry preserves the pilot intent", async () => {
  const fly = await openPilotQuestion();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(fly);
  const retry = await screen.findByRole("button", {
    name: "Retry checkpoint save",
  });
  expect(useFlightStore.getState().command).toBeNull();
  fireEvent.click(retry);
  await screen.findByRole("button", { name: "Skip travel" });
  expect(useFlightStore.getState().command?.from.id).toBe("reef");
});

it("does not reveal a destination while its answer save is pending and still travels after a wrong answer", async () => {
  const submit = await openPilotQuestion();
  expect(useFlightStore.getState().command).toBeNull();
  expect(screen.queryByText("Serengeti, Tanzania")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: "Canada" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Canada" }));
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(submit);
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  expect(useFlightStore.getState().command).toBeNull();
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(4);
  expect(useLandmarkStore.getState().command?.landmarks).toHaveLength(4);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  );
  await screen.findByRole("button", { name: "Skip travel" });
  expect(useFlightStore.getState().command?.to.id).toBe("serengeti");
  expect(useFlightStore.getState().command?.journey?.ordinal).toBe(5);
  act(() => useFlightStore.getState().clear());
  expect(
    await screen.findByRole("heading", { name: "Not quite · 0 points" }),
  ).toBeVisible();
});

it("instant travel reveals the saved answer without starting an aircraft", async () => {
  usePreferencesStore.setState({ expeditionTravel: "instant" });
  const submit = await openPilotQuestion();
  fireEvent.click(submit);
  expect(
    await screen.findByRole("heading", { name: "Correct · 100 points" }),
  ).toBeVisible();
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  expect(useFlightStore.getState().command).toBeNull();
  expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(5);
});

it("excludes travel from the persisted active learning time", async () => {
  const fly = await openPilotQuestion();
  fireEvent.click(fly);
  await screen.findByRole("button", { name: "Skip travel" });
  const before = mocks.save.mock.calls.at(-1)![3].activeMilliseconds;
  vi.useFakeTimers();
  try {
    act(() => vi.advanceTimersByTime(10_000));
    act(() => useFlightStore.getState().clear());
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to next stop" }),
    );
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Hint 1/ }));
    await act(async () => {});
    expect(mocks.save.mock.calls.at(-1)![3].activeMilliseconds).toBe(before);
    act(() => vi.advanceTimersByTime(2_000));
    fireEvent.click(
      screen.getByRole("radio", { name: "Argentina and Brazil" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
    await act(async () => {});
    expect(mocks.save.mock.calls.at(-1)![3].activeMilliseconds).toBeGreaterThan(
      before,
    );
  } finally {
    vi.useRealTimers();
  }
});

it("hides unfinished games and ignores their links unless the build opts in", async () => {
  const buttons = ["Try Disaster Response", "Find Me on Earth", "Border Dash"];
  vi.stubEnv("NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES", "");
  try {
    for (const game of ["disaster", "mystery", "borders"]) {
      window.history.replaceState(null, "", `/?mode=expeditions&game=${game}`);
      const view = render(<ExpeditionWorkbench />);
      expect(
        (await screen.findAllByRole("button", { name: "Preview route" }))[0],
      ).toBeInTheDocument();
      for (const name of buttons)
        expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      view.unmount();
    }
    window.history.replaceState(null, "", "/?mode=expeditions");
    vi.stubEnv("NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES", "1");
    render(<ExpeditionWorkbench />);
    for (const name of buttons)
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
  } finally {
    vi.unstubAllEnvs();
  }
});
