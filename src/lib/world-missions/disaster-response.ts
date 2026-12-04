export const vehicleNames = {
  truck: "Truck",
  boat: "Boat",
  helicopter: "Helicopter",
} as const;

export type Vehicle = keyof typeof vehicleNames;
type Turn = 1 | 2 | 3 | 4 | 5;

interface Route {
  name: string;
  distance: number;
  capacity: number;
  notes: string;
  closures: Partial<Record<Turn, string>>;
}

const floodedRoad = "Floodwater covers the road.";
const swiftCurrent = "A swift current makes the waterway unsafe.";
const airClosures = {
  1: "Low cloud grounds aircraft.",
  2: "Strong wind gusts ground aircraft.",
  4: "Heavy cloud grounds aircraft.",
};

interface Community {
  name: string;
  terrain: string;
  need: number;
  routes: Partial<Record<Vehicle, Route>>;
}

export const communities = {
  tidehaven: {
    name: "Tidehaven",
    terrain: "Coastal inlet",
    need: 6,
    routes: {
      boat: {
        name: "Inlet crossing",
        distance: 12,
        capacity: 5,
        notes: "The inlet offers a direct crossing to Tidehaven.",
        closures: { 3: swiftCurrent },
      },
      truck: {
        name: "Coast road",
        distance: 24,
        capacity: 6,
        notes: "The coast road takes the longer route around the inlet.",
        closures: { 1: floodedRoad, 2: floodedRoad },
      },
      helicopter: {
        name: "Coastal air route",
        distance: 10,
        capacity: 4,
        notes: "Clear skies let the helicopter fly directly across the inlet.",
        closures: airClosures,
      },
    },
  },
  cedarRidge: {
    name: "Cedar Ridge",
    terrain: "Mountain pass",
    need: 6,
    routes: {
      truck: {
        name: "Mountain pass",
        distance: 26,
        capacity: 6,
        notes:
          "The cleared mountain pass gives the truck access to Cedar Ridge.",
        closures: {
          1: "Road crews are inspecting a landslide on the pass.",
          4: "A new landslide has closed the pass.",
        },
      },
      helicopter: {
        name: "Ridge air route",
        distance: 16,
        capacity: 4,
        notes: "Clear skies let the helicopter reach the ridge above the pass.",
        closures: airClosures,
      },
    },
  },
  reedbank: {
    name: "Reedbank",
    terrain: "River floodplain",
    need: 8,
    routes: {
      boat: {
        name: "Upstream channel",
        distance: 18,
        capacity: 4,
        notes: "The shallow upstream channel limits the boat to four kits.",
        closures: { 3: swiftCurrent },
      },
      truck: {
        name: "Floodplain road",
        distance: 21,
        capacity: 6,
        notes:
          "Floodwater has receded from the road, so the truck can reach Reedbank.",
        closures: { 1: floodedRoad, 2: floodedRoad },
      },
      helicopter: {
        name: "Floodplain air route",
        distance: 13,
        capacity: 4,
        notes: "Clear skies let the helicopter cross the floodplain directly.",
        closures: airClosures,
      },
    },
  },
} satisfies Record<string, Community>;

export type CommunityId = keyof typeof communities;
export const communityIds = Object.keys(communities) as CommunityId[];
export const vehicles = Object.keys(vehicleNames) as Vehicle[];
export const totalNeed = communityIds.reduce(
  (sum, id) => sum + communities[id].need,
  0,
);
export const turnLimit = 5;

export const forecast = {
  1: {
    title: "Floodwater and low cloud",
    notes:
      "Coastal and floodplain roads are flooded. Crews are inspecting the ridge pass. Low cloud grounds aircraft.",
  },
  2: {
    title: "Wind behind the storm",
    notes:
      "The ridge pass reopens. Coastal and floodplain roads are still flooded. Gusts ground aircraft.",
  },
  3: {
    title: "Clear skies, swift current",
    notes:
      "Roads have reopened and aircraft can fly. The swift current pauses boat travel.",
  },
  4: {
    title: "Rain returns",
    notes:
      "Low cloud grounds aircraft and a new slide closes the pass. Coastal roads, the floodplain road and the waterways are open.",
  },
  5: {
    title: "Clear skies, calm water",
    notes: "All mapped roads, waterways and air routes are open.",
  },
} satisfies Record<Turn, { title: string; notes: string }>;

type Dispatch = {
  kind: "dispatch";
  destination: CommunityId;
  vehicle: Vehicle;
};
type MissionAction = Dispatch | { kind: "wait" };
export type Mission = { version: 1; actions: MissionAction[] };
type MissionLogEntry =
  | { kind: "wait"; turn: Turn }
  | (Dispatch & { turn: Turn; kits: number; route: Route });

export const newMission = (): Mission => ({ version: 1, actions: [] });

function getRoute(destination: CommunityId, vehicle: Vehicle) {
  const community: Community = communities[destination];
  return community.routes[vehicle];
}

export function summarizeMission(mission: Mission) {
  const delivered = { tidehaven: 0, cedarRidge: 0, reedbank: 0 };
  const sorties = { boat: 2, truck: 2, helicopter: 2 };
  const history = mission.actions.map((action, index): MissionLogEntry => {
    const turn = (index + 1) as Turn;
    if (action.kind === "wait") return { kind: "wait", turn };
    const { destination, vehicle } = action;
    // Saved actions are validated by replay before the mission is restored.
    const route = getRoute(destination, vehicle)!;
    const kits = Math.min(
      route.capacity,
      communities[destination].need - delivered[destination],
    );
    delivered[destination] += kits;
    sorties[vehicle] -= 1;
    return { ...action, turn, kits, route };
  });
  const totalDelivered = communityIds.reduce(
    (sum, id) => sum + delivered[id],
    0,
  );
  const success = totalDelivered === totalNeed;
  const finished = success || history.length === turnLimit;
  return {
    delivered,
    sorties,
    history,
    totalDelivered,
    success,
    finished,
    turn: finished ? null : ((history.length + 1) as Turn),
  };
}

export function planDispatch(
  progress: ReturnType<typeof summarizeMission>,
  destination: CommunityId,
  vehicle: Vehicle,
) {
  const route = getRoute(destination, vehicle);
  const remaining =
    communities[destination].need - progress.delivered[destination];
  const kits = route ? Math.min(route.capacity, remaining) : 0;
  let blocked = "";
  if (progress.turn === null) blocked = "The mission has ended.";
  else if (!remaining) blocked = "This community is fully supplied.";
  else if (!route) blocked = "There is no navigable waterway to Cedar Ridge.";
  else if (!progress.sorties[vehicle]) blocked = "Both sorties have been used.";
  else blocked = route.closures[progress.turn] ?? "";
  return { route, kits, blocked };
}

export function advanceMission(
  mission: Mission,
  action: MissionAction,
): Mission {
  const progress = summarizeMission(mission);
  if (progress.finished) return mission;
  if (
    action.kind === "dispatch" &&
    planDispatch(progress, action.destination, action.vehicle).blocked
  )
    return mission;
  return { ...mission, actions: [...mission.actions, action] };
}

export function parseMission(value: unknown): Mission | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("actions" in value) ||
    !Array.isArray(value.actions) ||
    value.actions.length > turnLimit
  )
    return null;
  let mission = newMission();
  for (const action of value.actions) {
    if (!action || typeof action !== "object") return null;
    let next: Mission;
    if (action.kind === "wait") {
      next = advanceMission(mission, { kind: "wait" });
    } else if (
      action.kind === "dispatch" &&
      communityIds.includes(action.destination) &&
      vehicles.includes(action.vehicle)
    ) {
      next = advanceMission(mission, {
        kind: "dispatch",
        destination: action.destination,
        vehicle: action.vehicle,
      });
    } else {
      return null;
    }
    if (next === mission) return null;
    mission = next;
  }
  return mission;
}
