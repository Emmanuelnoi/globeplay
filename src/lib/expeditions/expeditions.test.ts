import { describe, expect, it, vi } from "vitest";
import { completionKey, expeditionSchema } from "./contracts";
import { createExpeditionRepository } from "./repository";

function fixture() {
  return {
    schemaVersion: 1,
    id: "test-route",
    contentVersion: 1,
    title: "Test route",
    learningObjective: "Synthetic validation fixture, not launch content",
    topic: "testing",
    difficulty: "introductory",
    durationMinutes: 10,
    locale: "en",
    review: { status: "reviewed", reviewedOn: "2026-10-03" },
    sources: [
      {
        id: "test-source",
        title: "Fixture",
        url: "https://example.com",
        accessedOn: "2026-10-03",
      },
    ],
    prerequisiteIds: [],
    scoringVersion: 1,
    completionRule: "all-stops",
    stamp: { id: "test-stamp", title: "Test stamp" },
    offlineAssets: [],
    stops: ["first", "second", "third"].map((id, index) => ({
      id,
      countryId: "USA",
      title: "Fixture stop",
      story: "Synthetic story",
      ...(index ? { routeFromStopId: index === 1 ? "first" : "second" } : {}),
      camera: { latitude: 0, longitude: 0, distance: 6.5 },
      task: {
        version: 1,
        type: "locate-country",
        prompt: "Fixture",
        accessiblePrompt: "Choose a country by name",
        explanation: "Fixture explanation",
        sourceIds: ["test-source"],
        points: 10,
        hints: [],
        answerCountryId: "USA",
      },
    })),
  };
}

describe("expedition contracts", () => {
  it("validates an ordered, sourced pack", () => {
    expect(expeditionSchema.safeParse(fixture()).success).toBe(true);
  });
  it.each([
    (pack: ReturnType<typeof fixture>) => {
      pack.schemaVersion = 2;
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.stops[0].countryId = "ZZZ";
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.stops[0].task.version = 2;
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.stops[0].task.sourceIds = ["missing"];
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.stops[2].routeFromStopId = "first";
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.stops[1].id = "first";
    },
    (pack: ReturnType<typeof fixture>) => {
      pack.sources[0].url = "http://example.com";
    },
  ])("rejects incompatible or inconsistent content %#", (mutate) => {
    const pack = fixture();
    mutate(pack);
    expect(expeditionSchema.safeParse(pack).success).toBe(false);
  });
  it("validates each task and rejects invalid answer references", () => {
    const pack = fixture();
    const common = pack.stops[0].task;
    for (const task of [
      {
        ...common,
        answerCountryId: undefined,
        type: "multiple-choice",
        options: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        answerId: "a",
      },
      {
        ...common,
        answerCountryId: undefined,
        type: "route-clue",
        options: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        answerId: "a",
      },
      {
        ...common,
        answerCountryId: undefined,
        type: "compare-insight",
        countryIds: ["USA", "CAN"],
        metric: "Fixture metric",
        options: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        answerId: "a",
      },
      {
        ...common,
        answerCountryId: undefined,
        type: "order-places",
        places: [
          { id: "a", label: "A", countryId: "USA" },
          { id: "b", label: "B", countryId: "CAN" },
        ],
        answerOrder: ["a", "b"],
      },
    ]) {
      const { answerCountryId: _unused, ...value } = task;
      void _unused;
      const candidate = {
        ...pack,
        stops: [{ ...pack.stops[0], task: value }, ...pack.stops.slice(1)],
      };
      expect(expeditionSchema.safeParse(candidate).success).toBe(true);
      expect(
        expeditionSchema.safeParse({
          ...candidate,
          stops: [
            {
              ...candidate.stops[0],
              task: {
                ...value,
                ...("answerId" in value
                  ? { answerId: "missing" }
                  : { answerOrder: ["a", "a"] }),
              },
            },
            ...candidate.stops.slice(1),
          ],
        }).success,
      ).toBe(false);
    }
  });
  it("keys completion by owner, pack, and content version", () => {
    expect(completionKey("guest", { id: "route", contentVersion: 1 })).not.toBe(
      completionKey("account", { id: "route", contentVersion: 1 }),
    );
    expect(completionKey("guest", { id: "route", contentVersion: 1 })).not.toBe(
      completionKey("guest", { id: "route", contentVersion: 2 }),
    );
  });
});

describe("lazy expedition repository", () => {
  it("deduplicates loads and protects cached content from caller mutation", async () => {
    const loader = vi.fn(async () => fixture());
    const repository = createExpeditionRepository([
      { id: "test-route", contentVersion: 1, load: loader },
    ]);
    expect(loader).not.toHaveBeenCalled();
    const [a, b] = await Promise.all([
      repository.load("test-route"),
      repository.load("test-route"),
    ]);
    expect(loader).toHaveBeenCalledTimes(1);
    if (a.status !== "ready" || b.status !== "ready")
      throw new Error("Expected ready");
    a.pack.title = "Changed";
    expect(b.pack.title).toBe("Test route");
    expect(await repository.load("test-route", 2)).toEqual({
      status: "unavailable",
      reason: "version-mismatch",
    });
  });
  it("isolates broken packs and permits retries", async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue(fixture());
    const repository = createExpeditionRepository([
      { id: "test-route", contentVersion: 1, load: loader },
      {
        id: "broken",
        contentVersion: 1,
        load: async () => ({ schemaVersion: 2 }),
      },
    ]);
    expect(await repository.load("broken")).toEqual({
      status: "unavailable",
      reason: "invalid-content",
    });
    expect(await repository.load("test-route")).toEqual({
      status: "unavailable",
      reason: "load-failed",
    });
    expect((await repository.load("test-route")).status).toBe("ready");
    expect(await repository.load("missing")).toEqual({
      status: "unavailable",
      reason: "not-found",
    });
  });
  it("rejects unreviewed content, oversized payloads, and identity mismatch", async () => {
    for (const raw of [
      { ...fixture(), review: { status: "draft" } },
      " ".repeat(256001),
      { ...fixture(), id: "other" },
    ]) {
      const repository = createExpeditionRepository([
        { id: "test-route", contentVersion: 1, load: async () => raw },
      ]);
      expect((await repository.load("test-route")).status).toBe("unavailable");
    }
  });
});
