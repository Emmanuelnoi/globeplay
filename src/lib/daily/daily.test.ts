import { describe, expect, it, vi } from "vitest";
import { getCountryById } from "../countries/country-catalog";
import { DAILY_VERSIONS, dailyDateSchema, utcDailyDate } from "./contracts";
import {
  DAILY_CAPITAL_POOL,
  DAILY_CAPITAL_SNAPSHOT,
  DAILY_POOL_START,
} from "./snapshot";
import {
  dailyPublicView,
  evaluateDailyAnswers,
  generateDailyChallenge,
  type DailyChallenge,
} from "./challenge";
import {
  continueDailyJourney,
  revealDailyHint,
  restoreDailyJourney,
  startDailyJourney,
  submitDailyAnswer,
} from "./journey";
import { dailyStreak } from "./history";

function correctAnswer(challenge: DailyChallenge, index: number) {
  const task = challenge.stages[index].task;
  if (task.type === "locate-country") return task.answerCountryId;
  if ("answerId" in task) return task.answerId;
  throw new Error("Unsupported fixture task");
}
const attempts = (challenge: DailyChallenge) =>
  challenge.stages.map((stage, index) => ({
    stageId: stage.id,
    answer: correctAnswer(challenge, index),
    hintIndices: [] as number[],
  }));

describe("strict daily UTC dates and versions", () => {
  it.each(["2024-02-29", "2000-02-29", "0001-01-01", "9999-12-31"])(
    "accepts Gregorian %s",
    (date) => expect(dailyDateSchema.safeParse(date).success).toBe(true),
  );
  it.each([
    "2023-02-29",
    "1900-02-29",
    "2026-04-31",
    "2026-00-01",
    "2026-13-01",
    "0000-01-01",
    "2026-1-01",
    "2026-01-1",
    "2026-01-01T00:00:00Z",
    " 2026-01-01",
  ])("rejects rather than normalizes %s", (date) =>
    expect(dailyDateSchema.safeParse(date).success).toBe(false),
  );
  it("converts explicit-offset instants to UTC without accepting local timezone strings", () => {
    expect(utcDailyDate("2026-10-04T23:30:00-07:00")).toBe("2026-10-05");
    expect(utcDailyDate("2026-10-05T00:30:00+02:00")).toBe("2026-10-04");
    expect(utcDailyDate(new Date("2026-10-05T00:00:00Z"))).toBe("2026-10-05");
    for (const value of ["2026-10-05T12:00:00", "2026-10-05", NaN])
      expect(() => utcDailyDate(value)).toThrow();
  });
  it("does not mix content, generator or scoring versions", () => {
    for (const field of [
      "contentVersion",
      "generatorVersion",
      "scoringVersion",
    ] as const)
      expect(() =>
        generateDailyChallenge("2026-10-05", {
          ...DAILY_VERSIONS,
          [field]: 2,
        } as typeof DAILY_VERSIONS),
      ).toThrow();
  });
});

describe("deterministic immutable daily snapshot", () => {
  it("freezes sourced six-capital content independent of the mutable country catalog", () => {
    expect(DAILY_CAPITAL_SNAPSHOT).toHaveLength(6);
    expect(Object.isFrozen(DAILY_CAPITAL_SNAPSHOT[0].source)).toBe(true);
    expect(DAILY_CAPITAL_SNAPSHOT.map((place) => place.countryId)).toEqual([
      "CAN",
      "BRA",
      "FRA",
      "KEN",
      "JPN",
      "AUS",
    ]);
    expect(
      DAILY_CAPITAL_SNAPSHOT.every(
        (place) =>
          place.source.url.startsWith("https:") &&
          place.source.accessedOn === "2026-10-04",
      ),
    ).toBe(true);
  });
  it("locks a golden date across clocks, global random and locale sorting", () => {
    const random = vi.spyOn(Math, "random").mockImplementation(() => {
      throw new Error("Must not use random");
    });
    const locale = vi
      .spyOn(String.prototype, "localeCompare")
      .mockImplementation(() => {
        throw new Error("Must not use locale sort");
      });
    try {
      const a = generateDailyChallenge("2026-10-05"),
        b = generateDailyChallenge("2026-10-05");
      expect(a).toEqual(b);
      expect(a.stages.map((stage) => stage.task.type)).toEqual([
        "locate-country",
        "compare-insight",
        "route-clue",
      ]);
      expect([
        correctAnswer(a, 0),
        correctAnswer(a, 1),
        correctAnswer(a, 2),
      ]).toEqual(["KEN", "tokyo", "brasilia"]);
      expect(
        a.stages[1].task.type === "compare-insight"
          ? a.stages[1].task.options.map((option) => option.id)
          : [],
      ).toEqual(["tokyo", "canberra"]);
      expect(Object.isFrozen(a.stages[1].task)).toBe(true);
      expect(Object.isFrozen(a.sources)).toBe(true);
      expect(() => {
        a.stages[0].task.points = 900;
      }).toThrow();
    } finally {
      random.mockRestore();
      locale.mockRestore();
    }
  });
  it("creates validated three-stage exercises across leap days, century boundaries and repeated days", () => {
    for (const day of [
      "2000-02-29",
      "2024-02-29",
      "2026-12-31",
      "2027-01-01",
      "2100-03-01",
    ]) {
      const daily = generateDailyChallenge(day);
      expect(daily.stages).toHaveLength(3);
      expect(evaluateDailyAnswers(daily, attempts(daily))).toMatchObject({
        score: 300,
        correctAnswers: 3,
        completed: true,
      });
    }
  });
  it("projects answer-free public tasks without explanations or answer targets", () => {
    const publicView = dailyPublicView(generateDailyChallenge("2026-10-05"));
    const text = JSON.stringify(publicView);
    for (const key of [
      "answerId",
      "answerCountryId",
      "correctAnswer",
      "explanation",
      "answerOrder",
    ])
      expect(text).not.toContain(`"${key}"`);
    expect(publicView.stages).toHaveLength(3);
    expect(Object.isFrozen(publicView.stages[0].task)).toBe(true);
  });
});

describe("daily answers are recomputed, not competitive proof", () => {
  const challenge = generateDailyChallenge("2026-10-05");
  it("uses supplied comparison labels and units and caps scoring at 300", () => {
    const task = challenge.stages[1].task;
    if (task.type !== "compare-insight") throw new Error("Expected comparison");
    expect(task.measurements?.map((row) => row.label)).toEqual([
      "Canberra",
      "Tokyo",
    ]);
    expect(task.measurements?.every((row) => row.unit === "° latitude")).toBe(
      true,
    );
    expect(evaluateDailyAnswers(challenge, attempts(challenge))).toMatchObject({
      score: 300,
      correctAnswers: 3,
      hintsUsed: 0,
      completed: true,
    });
  });
  it("charges a valid hint once, rejects duplicates and ignores forged private answer keys", () => {
    const valid = attempts(challenge);
    valid[0].hintIndices = [0];
    expect(evaluateDailyAnswers(challenge, valid)).toMatchObject({
      score: 280,
      hintsUsed: 1,
    });
    expect(
      evaluateDailyAnswers(challenge, [{ ...valid[0], hintIndices: [0, 0] }]),
    ).toBeNull();
    const forged = structuredClone(challenge);
    forged.stages[0].task.points = 1000;
    const first = forged.stages[0].task;
    if (first.type === "locate-country") first.answerCountryId = "USA";
    expect(evaluateDailyAnswers(forged, attempts(challenge))).toMatchObject({
      score: 300,
    });
  });
  it("rejects reorder, duplicate stages, invalid options, extra totals and excess attempts", () => {
    const valid = attempts(challenge);
    for (const raw of [
      [valid[1], valid[0]],
      [valid[0], valid[0]],
      [{ ...valid[0], score: 1000 }],
      [{ ...valid[0], answer: "ZZZ" }],
      [valid[0], { ...valid[1], answer: "unknown" }],
      [...valid, valid[2]],
      { attempts: valid, score: 300 },
    ])
      expect(evaluateDailyAnswers(challenge, raw)).toBeNull();
  });
  it("counts incorrect answers without blocking the learning path", () => {
    const wrong = [{ stageId: "locate", answer: "USA", hintIndices: [] }];
    expect(evaluateDailyAnswers(challenge, wrong)).toMatchObject({
      score: 0,
      correctAnswers: 0,
      completed: false,
    });
  });
});

describe("daily pinned journey and phase recovery", () => {
  const challenge = generateDailyChallenge("2026-10-05");
  it("retains hints, feedback and strict owner/day/versions across restoration", () => {
    const initial = startDailyJourney(challenge, "device");
    const hinted = revealDailyHint(challenge, initial, 0);
    expect(revealDailyHint(challenge, hinted, 0)).toBe(hinted);
    expect(initial.checkpoint.currentHints).toEqual([]);
    expect(
      restoreDailyJourney(challenge, "device", hinted.checkpoint),
    ).toMatchObject({
      status: "ready",
      journey: { checkpoint: { currentHints: [0] } },
    });
    const answered = submitDailyAnswer(
      challenge,
      hinted,
      correctAnswer(challenge, 0),
    );
    expect(answered.result.score).toBe(80);
    expect(
      restoreDailyJourney(challenge, "device", answered.checkpoint),
    ).toMatchObject({
      status: "ready",
      journey: { checkpoint: { phase: "feedback" } },
    });
    expect(
      restoreDailyJourney(
        challenge,
        "account:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        answered.checkpoint,
      ),
    ).toEqual({ status: "incompatible" });
    expect(
      restoreDailyJourney(
        generateDailyChallenge("2026-10-06"),
        "device",
        answered.checkpoint,
      ),
    ).toEqual({ status: "incompatible" });
    for (const field of [
      "schemaVersion",
      "contentVersion",
      "generatorVersion",
      "scoringVersion",
    ])
      expect(
        restoreDailyJourney(challenge, "device", {
          ...answered.checkpoint,
          [field]: 2,
        }),
      ).toEqual({ status: "incompatible" });
  });
  it("requires feedback continuation, handles incorrect responses and completes once", () => {
    let journey = startDailyJourney(challenge, "device");
    expect(submitDailyAnswer(challenge, journey, "ZZZ")).toBe(journey);
    journey = submitDailyAnswer(challenge, journey, "USA");
    expect(submitDailyAnswer(challenge, journey, "KEN")).toBe(journey);
    expect(revealDailyHint(challenge, journey, 0)).toBe(journey);
    journey = continueDailyJourney(challenge, journey);
    expect(journey.checkpoint.phase).toBe("answering");
    for (let index = 1; index < 3; index++)
      journey = continueDailyJourney(
        challenge,
        submitDailyAnswer(challenge, journey, correctAnswer(challenge, index)),
      );
    expect(journey.checkpoint.phase).toBe("complete");
    expect(journey.result).toMatchObject({ score: 200, correctAnswers: 2 });
    expect(continueDailyJourney(challenge, journey)).toBe(journey);
    expect(submitDailyAnswer(challenge, journey, "KEN")).toBe(journey);
  });
  it("never retargets an active journey at UTC rollover", () => {
    const journey = startDailyJourney(challenge, "device");
    const tomorrow = generateDailyChallenge("2026-10-06");
    expect(submitDailyAnswer(tomorrow, journey, "KEN")).toBe(journey);
    expect(journey.checkpoint.date).toBe("2026-10-05");
  });
  it("rejects forged derived scores, unknown checkpoint keys and impossible phases", () => {
    const raw = startDailyJourney(challenge, "device").checkpoint;
    for (const value of [
      { ...raw, score: 900 },
      { ...raw, phase: "complete" },
      { ...raw, phase: "feedback" },
      { ...raw, currentHints: [0, 0] },
      {
        ...raw,
        attempts: [{ stageId: "compare", answer: "tokyo", hintIndices: [] }],
      },
    ])
      expect(restoreDailyJourney(challenge, "device", value)).toEqual({
        status: "invalid",
      });
    const forged = {
      ...startDailyJourney(challenge, "device"),
      result: {
        evaluations: [],
        score: 9999,
        correctAnswers: 3,
        completed: true,
        hintsUsed: 0,
      },
    };
    expect(submitDailyAnswer(challenge, forged, "KEN").result.score).toBe(100);
  });
});

describe("non-punitive UTC streaks", () => {
  it("deduplicates dates and preserves yesterday's current streak before today is completed", () => {
    expect(
      dailyStreak(["2026-10-03", "2026-10-04", "2026-10-04"], "2026-10-05"),
    ).toEqual({
      current: 2,
      longest: 2,
      totalCompletedDates: 2,
      completedToday: false,
    });
    expect(
      dailyStreak(["2026-10-03", "2026-10-04", "2026-10-05"], "2026-10-05"),
    ).toEqual({
      current: 3,
      longest: 3,
      totalCompletedDates: 3,
      completedToday: true,
    });
  });
  it("preserves the longest/lifetime history after a gap and excludes invalid/future dates", () => {
    expect(
      dailyStreak(
        ["2024-02-28", "2024-02-29", "2024-03-01", "2026-10-06", "2026-02-30"],
        "2026-10-05",
      ),
    ).toEqual({
      current: 0,
      longest: 3,
      totalCompletedDates: 3,
      completedToday: false,
    });
    expect(
      dailyStreak(["2026-12-31", "2027-01-01"], "2027-01-02").current,
    ).toBe(2);
    expect(() => dailyStreak([], "2026-02-30")).toThrow();
  });
});

it("gives each stage a specific hint", () => {
  for (const date of ["2026-10-05", "2026-12-03", "2027-02-14"]) {
    const { stages } = generateDailyChallenge(date);
    const hints = stages.map(({ task }) => task.hints[0].text);
    expect(new Set(hints).size).toBe(3);
    for (const hint of hints) expect(hint).toMatch(/\d+°/);
  }
});

describe("wider capital pool", () => {
  const from = (offset: number) =>
    new Date(Date.parse(DAILY_POOL_START) + offset * 86_400_000)
      .toISOString()
      .slice(0, 10);
  const places = (date: string) =>
    generateDailyChallenge(date).sources.map((source) => source.id);

  it("has unique, valid places", () => {
    expect(DAILY_CAPITAL_POOL).toHaveLength(52);
    for (const key of ["id", "countryId", "capital"] as const)
      expect(new Set(DAILY_CAPITAL_POOL.map((place) => place[key])).size).toBe(
        52,
      );
    for (const place of DAILY_CAPITAL_POOL) {
      const country = getCountryById(place.countryId);
      expect(country?.name).toBe(place.country);
      expect(country?.capital).toBe(place.capital);
    }
  });
  it("keeps the original six places before the start date", () => {
    const original = new Set<string>(
      DAILY_CAPITAL_SNAPSHOT.map((place) => place.id),
    );
    for (let offset = -60; offset < 0; offset++)
      expect(places(from(offset)).every((id) => original.has(id))).toBe(true);
  });
  it("uses every place once per 13-day cycle", () => {
    for (let cycle = 0; cycle < 20; cycle++) {
      const used = Array.from({ length: 13 }, (_, day) =>
        places(from(cycle * 13 + day)),
      ).flat();
      expect(new Set(used).size).toBe(52);
    }
  });
  it("keeps comparisons clear and route options distinct", () => {
    for (let offset = 0; offset < 1000; offset++) {
      const { stages } = generateDailyChallenge(from(offset));
      const compare = stages[1].task;
      const route = stages[2].task;
      if (compare.type !== "compare-insight" || route.type !== "route-clue")
        throw new Error("Unexpected stage order");
      const [left, right] = compare.measurements!.map(({ value }) => value);
      expect(Math.abs(left - right)).toBeGreaterThanOrEqual(2);
      expect(new Set(route.options.map(({ id }) => id)).size).toBe(4);
      expect(route.options.map(({ id }) => id)).toContain(route.answerId);
    }
  });
});
