import { createExpeditionRepository } from "./repository";
import type { Expedition } from "./contracts";

export type ExpeditionCatalogEntry = Pick<
  Expedition,
  | "id"
  | "contentVersion"
  | "title"
  | "learningObjective"
  | "topic"
  | "difficulty"
  | "durationMinutes"
  | "locale"
> & {
  bundled: true;
  load: () => Promise<unknown>;
};

/** Only summaries enter the workspace bundle. Full content is imported on demand. */
export const EXPEDITION_CATALOG: readonly ExpeditionCatalogEntry[] = [
  {
    id: "wonders-of-the-world",
    contentVersion: 2,
    title: "Wonders of the World",
    learningObjective:
      "Connect seven cultural and natural landmarks to their countries and landscapes.",
    topic: "landmarks",
    difficulty: "introductory",
    durationMinutes: 14,
    locale: "en",
    bundled: true,
    load: () =>
      import("./content/wonders-of-the-world").then((module) => module.default),
  },
  {
    id: "capital-relay",
    contentVersion: 2,
    title: "Capital Relay",
    learningObjective:
      "Match six capitals to their countries while remembering a cross-regional route.",
    topic: "capitals",
    difficulty: "introductory",
    durationMinutes: 12,
    locale: "en",
    bundled: true,
    load: () =>
      import("./content/capital-relay").then((module) => module.default),
  },
  {
    id: "border-quest",
    contentVersion: 2,
    title: "Border Quest",
    learningObjective:
      "Distinguish direct land neighbors, a connected route, and an enclave using a European journey.",
    topic: "borders",
    difficulty: "intermediate",
    durationMinutes: 12,
    locale: "en",
    bundled: true,
    load: () =>
      import("./content/border-quest").then((module) => module.default),
  },
  {
    id: "climate-lines",
    contentVersion: 2,
    title: "Climate Lines",
    learningObjective:
      "Use latitude and elevation to reason about broad climate patterns without assigning one climate to an entire country.",
    topic: "climate",
    difficulty: "intermediate",
    durationMinutes: 10,
    locale: "en",
    bundled: true,
    load: () =>
      import("./content/climate-lines").then((module) => module.default),
  },
  {
    id: "time-zone-chase",
    contentVersion: 2,
    title: "Time Zone Chase",
    learningObjective:
      "Calculate clock differences from explicitly supplied UTC offsets and distinguish the exercise from live civil time.",
    topic: "time",
    difficulty: "advanced",
    durationMinutes: 12,
    locale: "en",
    bundled: true,
    load: () =>
      import("./content/time-zone-chase").then((module) => module.default),
  },
];

export const expeditionRepository =
  createExpeditionRepository(EXPEDITION_CATALOG);
