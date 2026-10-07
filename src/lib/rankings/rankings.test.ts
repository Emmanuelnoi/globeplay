import { describe, expect, it } from "vitest";
import {
  acceptedResultSchema,
  rankingQuerySchema,
  type AcceptedResult,
  type RankingQuery,
} from "./contracts";
import { rankAcceptedResults } from "./aggregation";
import { rankingPeriod } from "./period";

const owner = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const query: RankingQuery = {
  mode: "daily-world",
  period: "daily",
  date: "2026-10-05",
  contentVersion: 1,
  generatorVersion: 1,
  scoringVersion: 1,
  limit: 50,
};
function accepted(
  number: number,
  patch: Partial<AcceptedResult> = {},
): AcceptedResult {
  return {
    id: owner(number + 100),
    ownerId: owner(number),
    displayName: `Explorer ${String(number).padStart(8, "0")}`,
    verification: "server-v1",
    mode: "daily-world",
    contentVersion: 1,
    generatorVersion: 1,
    scoringVersion: 1,
    playedOn: "2026-10-05",
    acceptedAt: "2026-10-05T12:00:00Z",
    score: 300,
    correctAnswers: 3,
    totalQuestions: 3,
    serverDurationMilliseconds: 60_000,
    format: "daily-three-stage",
    ...patch,
  };
}
describe("UTC ranking bounds", () => {
  it("uses Monday weeks, exclusive bounds and real Gregorian dates", () => {
    expect(rankingPeriod("2026-10-04", "weekly")).toEqual({
      start: "2026-09-28",
      end: "2026-10-05",
    });
    expect(rankingPeriod("2026-10-05", "weekly")).toEqual({
      start: "2026-10-05",
      end: "2026-10-12",
    });
    expect(rankingPeriod("2024-02-29", "monthly")).toEqual({
      start: "2024-02-01",
      end: "2024-03-01",
    });
    expect(rankingPeriod("2026-12-31", "daily")).toEqual({
      start: "2026-12-31",
      end: "2027-01-01",
    });
    expect(rankingPeriod("2026-12-31", "monthly")).toEqual({
      start: "2026-12-01",
      end: "2027-01-01",
    });
    expect(rankingPeriod("2026-10-05", "all-time")).toBeNull();
    for (const date of [
      "2026-02-29",
      "2026-04-31",
      "2026-1-01",
      "2026-10-05T00:00:00Z",
      "9999-12-31",
    ])
      expect(() => rankingPeriod(date, "daily")).toThrow();
    expect(() => rankingPeriod("0001-01-01", "weekly")).not.toThrow();
    expect(() => rankingPeriod("9999-12-31", "monthly")).toThrow();
  });
});
describe("trusted-row projection (not result ingestion)", () => {
  it("uses one personal best and competition ranks with genuine ties", () => {
    const rows = [
      accepted(3, { score: 200, correctAnswers: 2 }),
      accepted(1),
      accepted(2),
      accepted(1, { id: owner(200), score: 280 }),
    ];
    const result = rankAcceptedResults(rows, query, owner(3));
    expect(result.rows.map((row) => row.rank)).toEqual([1, 1, 3]);
    expect(result.rows.map((row) => row.score)).toEqual([300, 300, 200]);
    expect(result.participants).toBe(3);
    expect(result.ownRank?.rank).toBe(3);
    expect(rankAcceptedResults([...rows].reverse(), query, owner(3))).toEqual(
      result,
    );
  });
  it("orders accuracy then server duration and finds own rank beyond the page", () => {
    const result = rankAcceptedResults(
      [
        accepted(3, { score: 180, correctAnswers: 2 }),
        accepted(2, { score: 180, serverDurationMilliseconds: 70_000 }),
        accepted(1, { score: 180 }),
      ],
      { ...query, limit: 1 },
      owner(3),
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].displayName).toBe("Explorer 00000001");
    expect(result.ownRank?.rank).toBe(3);
    expect(result.participants).toBe(3);
  });
  it("keeps modes/periods separate and retains only current supported versions", () => {
    const quiz = accepted(2, {
      mode: "find-country",
      format: "quiz-medium-ten",
      totalQuestions: 10,
    });
    const old = accepted(3, { playedOn: "2026-10-04" });
    const future = accepted(4, {
      playedOn: "2026-10-06",
      acceptedAt: "2026-10-06T12:00:00Z",
    });
    expect(
      rankAcceptedResults([accepted(1), quiz, old, future], query).participants,
    ).toBe(1);
    expect(
      rankAcceptedResults([accepted(1), quiz, old, future], {
        ...query,
        period: "all-time",
      }).participants,
    ).toBe(2);
    expect(
      rankAcceptedResults([quiz], { ...query, mode: "find-country" })
        .participants,
    ).toBe(1);
    expect(() =>
      rankingQuerySchema.parse({ ...query, contentVersion: 2 }),
    ).toThrow();
  });
  it("does not project private identity, raw answers or accepted-run IDs", () => {
    const result = rankAcceptedResults([accepted(1)], query);
    expect(JSON.stringify(result)).not.toContain(owner(1));
    expect(JSON.stringify(result)).not.toContain(owner(101));
    expect(result.ownRank).toBeNull();
    expect(Object.keys(result.rows[0]).sort()).toEqual(
      [
        "correctAnswers",
        "displayName",
        "durationMilliseconds",
        "isOwn",
        "rank",
        "score",
        "totalQuestions",
      ].sort(),
    );
  });
  it("fails closed on legacy/local shapes, invalid formats and unbounded queries", () => {
    for (const raw of [
      { ...accepted(1), verification: "local" },
      { ...accepted(1), rank: 1 },
      { ...accepted(1), email: "private@example.com" },
      { ...accepted(1), displayName: "private@example.com" },
      { ...accepted(1), score: 301 },
      { ...accepted(1), correctAnswers: 4 },
      { ...accepted(1), score: 100, correctAnswers: 0 },
      { ...accepted(1), format: "quiz-medium-ten" },
      { ...accepted(1), serverDurationMilliseconds: -1 },
      { ...accepted(1), acceptedAt: "2026-10-04T12:00:00Z" },
      { ...accepted(1), scoringVersion: 2 },
    ])
      expect(acceptedResultSchema.safeParse(raw).success).toBe(false);
    for (const raw of [
      { ...query, limit: 101 },
      { ...query, ownerId: owner(1) },
      { ...query, period: "yearly" },
      { ...query, limit: 0 },
    ])
      expect(rankingQuerySchema.safeParse(raw).success).toBe(false);
  });
});
