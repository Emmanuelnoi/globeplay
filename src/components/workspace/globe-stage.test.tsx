import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GlobeEngineOptions } from "@/lib/globe/globe-engine.types";
import { useComparisonStore } from "@/stores/comparison-store";
import { useCountryStore } from "@/stores/country-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { GlobeStage } from "./globe-stage";
import { useFlightStore } from "@/stores/flight-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { createFlightPilot } from "@/lib/expeditions/flight-pilot";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import { useQuizStore } from "@/stores/quiz-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { useLandmarkStore } from "@/stores/landmark-store";
import { useDiscoverySceneStore } from "@/stores/discovery-scene-store";
import type { LandmarkSceneCommand } from "@/lib/globe/globe-landmark.types";
import { useGeographyLayerStore } from "@/stores/geography-layer-store";
import equator from "@/lib/geography/data/equator";
import { useSceneryStore } from "@/stores/scenery-store";
import { useCustomJourneySceneStore } from "@/stores/custom-journey-scene-store";
import { customJourneyRoute, emptyJourney } from "@/lib/custom-journey/model";

const mock = vi.hoisted(() => ({
  options: [] as GlobeEngineOptions[],
  initialize: vi.fn(),
  dispose: vi.fn(),
  focus: vi.fn(),
  selected: vi.fn(),
  route: vi.fn(),
  landmarks: vi.fn(),
  scene: vi.fn(),
  flight: vi.fn(),
  endFlight: vi.fn(),
  geographyLayers: vi.fn(),
  scenery: vi.fn(),
}));
vi.mock("@/lib/globe/globe-engine", async () => {
  const { WebGLUnavailableError } =
    await import("@/lib/globe/globe-engine.types");
  return {
    WebGLUnavailableError,
    GlobeEngine: class {
      constructor(_host: HTMLElement, options: GlobeEngineOptions) {
        mock.options.push(options);
      }
      initialize = mock.initialize;
      dispose = mock.dispose;
      setCountryInteractionEnabled() {}
      setSelectedCountry = mock.selected;
      setComparedCountries() {}
      setRoute = mock.route;
      setLandmarks = mock.landmarks;
      setLandmarkScene = (command: LandmarkSceneCommand) => {
        mock.scene(command);
        mock.landmarks(command.run);
      };
      startFlight = mock.flight;
      endFlight = mock.endFlight;
      setGeographyLayers = mock.geographyLayers;
      setScenery = mock.scenery;
      focusCountry = mock.focus;
    },
  };
});
beforeEach(() => {
  localStorage.clear();
  mock.scenery.mockReset();
  useSceneryStore.setState({
    preference: "auto",
    availability: "ready",
    tier: undefined,
    storageUnavailable: false,
  });
  useCustomJourneySceneStore.setState({ route: null, lease: null });
  useGeographyLayerStore.setState({ selected: [], layers: {} });
  mock.geographyLayers.mockReset();
  usePreferencesStore.setState({ expeditionTravel: "animated" });
  useFlightStore.getState().clear();
  mock.route.mockReset();
  mock.landmarks.mockReset();
  mock.scene.mockReset();
  useDiscoverySceneStore.setState({ lease: null, command: null });
  useLandmarkStore.setState({ lease: null, command: null });
  mock.flight.mockReset();
  mock.endFlight.mockReset();
  useQuizStore.getState().reset();
  useExpeditionRouteStore.setState({
    active: false,
    unsaved: false,
    picking: false,
    candidateCountryId: null,
    route: null,
  });
  mock.options.length = 0;
  mock.initialize.mockReset();
  mock.dispose.mockReset();
  mock.focus.mockReset();
  mock.selected.mockReset();
  useWorkspaceStore.setState({ activeMode: "explore" });
  useCountryStore.setState({ selectedCountryId: "FRA", focusVersion: 1 });
  useComparisonStore.setState({ countryIds: ["FRA", "JPN"] });
});
describe("globe retry isolation", () => {
  it("suppresses scenery outside Explore and replays current Off during context recovery", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => mock.options[0].onReady?.());
    expect(mock.scenery).toHaveBeenLastCalledWith({
      preference: "auto",
      visible: true,
    });
    act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
    expect(mock.scenery).toHaveBeenLastCalledWith({
      preference: "auto",
      visible: false,
    });
    act(() => mock.options[0].onLifecycleChange?.("context-lost"));
    act(() => useSceneryStore.getState().setPreference("off"));
    act(() => mock.options[0].onLifecycleChange?.("ready"));
    expect(mock.scenery).toHaveBeenLastCalledWith({
      preference: "off",
      visible: false,
    });
    act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
    expect(mock.scenery).toHaveBeenLastCalledWith({
      preference: "off",
      visible: true,
    });
    for (const activeMode of ["expeditions", "rankings"] as const) {
      act(() => useWorkspaceStore.setState({ activeMode }));
      expect(mock.scenery).toHaveBeenLastCalledWith({
        preference: "off",
        visible: false,
      });
    }
  });
  it("keeps custom routes in Explore and focuses only explicit current-owner requests", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => mock.options[0].onReady?.());
    mock.focus.mockClear();
    const route = customJourneyRoute({
      ...emptyJourney("device"),
      countries: ["FRA", "JPN", "BRA"],
      phase: "active",
    })!;
    act(() => useCustomJourneySceneStore.getState().publish(Symbol(), route));
    expect(mock.route).toHaveBeenLastCalledWith(route);
    expect(mock.focus).not.toHaveBeenCalled();
    const focus = (owner: string) =>
      window.dispatchEvent(
        new CustomEvent("globeplay:custom-journey-focus", {
          detail: { owner, id: "JPN" },
        }),
      );
    act(() => focus("wrong-owner"));
    expect(mock.focus).not.toHaveBeenCalled();
    act(() => focus("device"));
    expect(mock.focus).toHaveBeenLastCalledWith("JPN");
    mock.focus.mockClear();
    act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
    expect(mock.route).toHaveBeenLastCalledWith(null);
    act(() => focus("device"));
    expect(mock.focus).not.toHaveBeenCalled();
    act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
    expect(mock.route).toHaveBeenLastCalledWith(route);
    expect(mock.focus).not.toHaveBeenCalled();
    act(() => useCustomJourneySceneStore.setState({ route: null }));
    expect(mock.route).toHaveBeenLastCalledWith(null);
  });
  it("suppresses teaching layers throughout assessments and context recovery while retaining Explore preferences", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      useGeographyLayerStore.setState({
        selected: ["equator"],
        layers: { equator: { status: "ready", data: equator } },
      });
      mock.options[0].onReady?.();
    });
    expect(mock.geographyLayers).toHaveBeenLastCalledWith([equator]);
    act(() => mock.options[0].onLifecycleChange?.("context-lost"));
    act(() => useWorkspaceStore.setState({ activeMode: "expeditions" }));
    expect(mock.geographyLayers).toHaveBeenLastCalledWith([]);
    act(() => mock.options[0].onLifecycleChange?.("ready"));
    expect(mock.geographyLayers).toHaveBeenLastCalledWith([]);
    act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
    expect(mock.geographyLayers).toHaveBeenLastCalledWith([]);
    expect(useGeographyLayerStore.getState().selected).toEqual(["equator"]);
    act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
    expect(mock.geographyLayers).toHaveBeenLastCalledWith([equator]);
    expect(mock.initialize).toHaveBeenCalledOnce();
  });
  it("reconciles one visibility command and accepts only current-owner Explore model selections", async () => {
    const discovery = {
      scope: "owner-A",
      landmarks: [
        {
          id: "petra",
          kind: "petra" as const,
          latitude: 30.33,
          longitude: 35.44,
        },
      ],
      selectedId: null,
      focusVersion: 0,
    };
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      mock.options[0].onReady?.();
      useDiscoverySceneStore.setState({ command: discovery });
    });
    expect(mock.scene).toHaveBeenLastCalledWith({ run: null, discovery });
    const selected = vi.fn();
    window.addEventListener("globeplay:discovery-selected", selected);
    try {
      act(() => mock.options[0].onDiscoverySelect?.("stale-owner", "petra"));
      expect(selected).not.toHaveBeenCalled();
      act(() => mock.options[0].onDiscoverySelect?.("owner-A", "petra"));
      expect(selected).toHaveBeenCalledOnce();
      act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
      expect(mock.scene).toHaveBeenLastCalledWith({
        run: null,
        discovery: null,
      });
      act(() => mock.options[0].onDiscoverySelect?.("owner-A", "petra"));
      expect(selected).toHaveBeenCalledOnce();
      expect(mock.initialize).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener("globeplay:discovery-selected", selected);
    }
  });
  it("replays current landmark commands on readiness and clears them on mode change without a second engine", async () => {
    const command = {
      scope: "device:run",
      landmarks: [
        {
          id: "petra",
          kind: "petra" as const,
          latitude: 30.33,
          longitude: 35.44,
        },
      ],
    };
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      useWorkspaceStore.setState({ activeMode: "expeditions" });
      useLandmarkStore.setState({ command });
      mock.options[0].onReady?.();
    });
    await waitFor(() =>
      expect(mock.landmarks).toHaveBeenLastCalledWith(command),
    );
    act(() => mock.options[0].onLifecycleChange?.("context-lost"));
    act(() => useLandmarkStore.setState({ command: null }));
    expect(mock.landmarks).toHaveBeenLastCalledWith(null);
    act(() => {
      mock.options[0].onLifecycleChange?.("ready");
      useWorkspaceStore.setState({ activeMode: "explore" });
    });
    expect(mock.landmarks).toHaveBeenLastCalledWith(null);
    expect(mock.initialize).toHaveBeenCalledOnce();
  });
  it("clears the latest route during context loss and replays only the current owner on readiness", async () => {
    const command = {
      scope: "owner-A:run",
      stops: [{ id: "petra", latitude: 30.33, longitude: 35.44 }],
      legs: [],
      currentStopId: "petra",
      progress: { current: 1, total: 7 },
    };
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      useWorkspaceStore.setState({ activeMode: "expeditions" });
      useExpeditionRouteStore.setState({ route: command });
      mock.options[0].onReady?.();
    });
    expect(mock.route).toHaveBeenLastCalledWith(command);
    act(() => mock.options[0].onLifecycleChange?.("context-lost"));
    act(() => useExpeditionRouteStore.setState({ route: null }));
    expect(mock.route).toHaveBeenLastCalledWith(null);
    act(() => mock.options[0].onLifecycleChange?.("ready"));
    expect(mock.route).toHaveBeenLastCalledWith(null);
    act(() =>
      useExpeditionRouteStore.setState({
        route: { ...command, scope: "owner-B:run" },
      }),
    );
    expect(mock.route).toHaveBeenLastCalledWith({
      ...command,
      scope: "owner-B:run",
    });
    act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
    expect(mock.route).toHaveBeenLastCalledWith(null);
    expect(mock.initialize).toHaveBeenCalledOnce();
  });
  it("routes competitive quiz candidates through the existing adapter without changing local exploration", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      mock.options[0].onReady?.();
      useWorkspaceStore.setState({ activeMode: "quiz" });
      useExpeditionRouteStore.setState({
        active: true,
        picking: true,
        candidateCountryId: "JPN",
      });
    });
    await waitFor(() => expect(mock.selected).toHaveBeenLastCalledWith("JPN"));
    expect(mock.focus).toHaveBeenLastCalledWith("JPN");
    const listener = vi.fn();
    window.addEventListener("globeplay:expedition-country-selected", listener);
    act(() => mock.options[0].onCountrySelect?.("CAN"));
    expect(listener).toHaveBeenCalledOnce();
    expect(useExpeditionRouteStore.getState().candidateCountryId).toBe("CAN");
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    expect(useQuizStore.getState().session).toBeNull();
    expect(mock.initialize).toHaveBeenCalledOnce();
    window.removeEventListener(
      "globeplay:expedition-country-selected",
      listener,
    );
  });
  it("rotates and highlights country choices, keeps timer ticks from refocusing and restores Explore framing", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledTimes(1));
    act(() => {
      mock.options[0].onReady?.();
      useWorkspaceStore.setState({ activeMode: "quiz" });
    });
    await act(async () => {
      await useQuizStore.getState().start({
        mode: "flag-id",
        difficulty: "easy",
        questionCount: 5,
        seed: "focus",
      });
    });
    const session = useQuizStore.getState().session!;
    const question = session.questions[0];
    act(() =>
      useQuizStore.getState().dispatch({
        type: "select",
        questionId: question.id,
        answer: question.correctAnswer,
        now: Date.now(),
      }),
    );
    expect(mock.focus).toHaveBeenLastCalledWith(question.metadata.countryId);
    expect(mock.selected).toHaveBeenLastCalledWith(question.metadata.countryId);
    const focuses = mock.focus.mock.calls.length;
    act(() =>
      useQuizStore.getState().dispatch({
        type: "tick",
        questionId: question.id,
        now: Date.now() + 250,
      }),
    );
    expect(mock.focus).toHaveBeenCalledTimes(focuses);
    act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
    expect(mock.focus).toHaveBeenLastCalledWith("FRA");
    expect(mock.initialize).toHaveBeenCalledTimes(1);
  });
  it("routes quiz picks to candidates without overwriting exploration or recreating the engine", async () => {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledTimes(1));
    act(() => {
      mock.options[0].onReady?.();
      useWorkspaceStore.setState({ activeMode: "quiz" });
    });
    await act(async () => {
      await useQuizStore.getState().start({
        mode: "find-country",
        difficulty: "easy",
        questionCount: 5,
        seed: "picking",
      });
    });
    act(() => mock.options[0].onCountrySelect?.("JPN"));
    expect(useQuizStore.getState().session!.selected).toBe("JPN");
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    const session = useQuizStore.getState().session!;
    act(() =>
      useQuizStore.getState().dispatch({
        type: "confirm",
        questionId: session.questions[0].id,
        now: Date.now(),
      }),
    );
    act(() => mock.options[0].onCountrySelect?.("BRA"));
    expect(useQuizStore.getState().session!.selected).toBe("JPN");
    expect(mock.initialize).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("region", { name: "Selected country" }),
    ).toBeNull();
  });
  it("only recreates the engine for explicit retry, retaining stores and rejecting stale callbacks", async () => {
    mock.initialize
      .mockRejectedValueOnce(new Error("setup failed"))
      .mockImplementationOnce(() => new Promise(() => {}));
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await screen.findByRole("heading", { name: "Could not load globe" });
    act(() => useWorkspaceStore.setState({ activeMode: "quiz" }));
    expect(mock.initialize).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Retry globe" }));
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledTimes(2));
    expect(mock.dispose).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Globe initialization" }),
      ).toHaveFocus(),
    );
    act(() => mock.options[0].onReady?.());
    expect(screen.getByRole("progressbar")).toBeVisible();
    expect(useComparisonStore.getState().countryIds).toEqual(["FRA", "JPN"]);
    expect(useCountryStore.getState().selectedCountryId).toBe("FRA");
    act(() => mock.options[1].onReady?.());
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(
      screen.getByRole("group", { name: "Globe exploration" }),
    ).toHaveFocus();
  });
});

it("scopes skip events, bypasses arrival on instant preference and clears natural cues on mode exit", async () => {
  render(<GlobeStage onAccountOpen={vi.fn()} />);
  await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
  const command = {
    ...createFlightPilot(wonders, 0)!,
    journey: { scope: "run", ordinal: 2, total: 7 },
  };
  act(() => {
    mock.options[0].onReady?.();
    useWorkspaceStore.setState({ activeMode: "expeditions" });
    useFlightStore.getState().start(command);
  });
  mock.endFlight.mockClear();
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:skip-flight", {
        detail: { id: "old-flight" },
      }),
    ),
  );
  expect(mock.endFlight).not.toHaveBeenCalled();
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:skip-flight", { detail: { id: command.id } }),
    ),
  );
  expect(mock.endFlight).toHaveBeenCalledWith("skipped");
  expect(useFlightStore.getState().command).toBeNull();
  const calls = mock.endFlight.mock.calls.length;
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:skip-flight", { detail: { id: command.id } }),
    ),
  );
  expect(mock.endFlight).toHaveBeenCalledTimes(calls);
  act(() => {
    useFlightStore.getState().start(command);
    usePreferencesStore.setState({ expeditionTravel: "instant" });
  });
  expect(mock.endFlight).toHaveBeenCalledWith("instant");
  expect(useFlightStore.getState().command).toBeNull();
  expect(useFlightStore.getState().arrival).toBeNull();
  act(() => {
    usePreferencesStore.setState({ expeditionTravel: "animated" });
    useFlightStore.getState().start(command);
  });
  act(() =>
    mock.options[0].onFlightEnd?.({
      id: command.id,
      reason: "arrived",
    } as Parameters<NonNullable<GlobeEngineOptions["onFlightEnd"]>>[0]),
  );
  expect(useFlightStore.getState().arrival?.id).toBe(command.id);
  act(() => mock.options[0].onLifecycleChange?.("context-lost"));
  expect(useFlightStore.getState().arrival).toBeNull();
  act(() => {
    mock.options[0].onLifecycleChange?.("ready");
    useFlightStore.getState().start(command);
  });
  act(() =>
    mock.options[0].onFlightEnd?.({
      id: command.id,
      reason: "arrived",
    } as Parameters<NonNullable<GlobeEngineOptions["onFlightEnd"]>>[0]),
  );
  expect(useFlightStore.getState().arrival?.id).toBe(command.id);
  act(() => useWorkspaceStore.setState({ activeMode: "explore" }));
  expect(useFlightStore.getState().arrival).toBeNull();
});

it("a reduced-motion change ends an active flight immediately without arrival", async () => {
  const motion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => motion),
  );
  try {
    render(<GlobeStage onAccountOpen={vi.fn()} />);
    await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
    act(() => {
      mock.options[0].onReady?.();
      useWorkspaceStore.setState({ activeMode: "expeditions" });
      useFlightStore.getState().start(createFlightPilot(wonders, 0)!);
    });
    act(() => {
      motion.matches = true;
      motion.dispatchEvent(new Event("change"));
    });
    expect(mock.endFlight).toHaveBeenCalledWith("reduced-motion");
    expect(useFlightStore.getState().command).toBeNull();
    expect(useFlightStore.getState().arrival).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("zooms quiz review to the closest view and refocuses repeat clicks on the same country", async () => {
  render(<GlobeStage onAccountOpen={vi.fn()} />);
  await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
  act(() => {
    mock.options[0].onReady?.();
    useWorkspaceStore.setState({ activeMode: "quiz" });
    useQuizStore.setState((state) => ({
      reviewCountryId: "DJI",
      reviewFocusVersion: state.reviewFocusVersion + 1,
    }));
  });
  await waitFor(() =>
    expect(mock.focus).toHaveBeenLastCalledWith("DJI", { zoom: "maximum" }),
  );
  mock.focus.mockClear();
  act(() =>
    useQuizStore.setState((state) => ({
      reviewFocusVersion: state.reviewFocusVersion + 1,
    })),
  );
  await waitFor(() =>
    expect(mock.focus).toHaveBeenCalledWith("DJI", { zoom: "maximum" }),
  );
});

it("waits for the committed destination route before starting flight", async () => {
  render(<GlobeStage onAccountOpen={vi.fn()} />);
  await waitFor(() => expect(mock.initialize).toHaveBeenCalledOnce());
  const command = createFlightPilot(wonders, 3)!;
  const stops = wonders.stops.map((stop) => ({
    id: stop.id,
    countryId: stop.countryId,
    ...stop.camera,
  }));
  act(() => {
    mock.options[0].onReady?.();
    useWorkspaceStore.setState({ activeMode: "expeditions" });
    useExpeditionRouteStore.getState().setRoute({
      scope: "run",
      stops: stops.slice(0, 4),
      legs: [],
      currentStopId: "reef",
      progress: { current: 4, total: 7 },
    });
    useFlightStore.getState().start(command);
  });
  expect(mock.flight).not.toHaveBeenCalled();
  act(() =>
    useExpeditionRouteStore.getState().setRoute({
      scope: "run",
      stops: stops.slice(0, 4),
      legs: [],
      currentStopId: null,
      progress: { current: 5, total: 7 },
      flightId: command.id,
    }),
  );
  expect(mock.flight).toHaveBeenCalledWith(command);
  expect(mock.route.mock.invocationCallOrder.at(-1)).toBeLessThan(
    mock.flight.mock.invocationCallOrder[0],
  );
});
