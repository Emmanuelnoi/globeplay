import { z } from "zod";
import {
  rankingQuerySchema,
  type RankingQuery,
  type RankingSnapshot,
} from "./contracts";

const rowSchema = z.strictObject({
  rank: z.number().int().positive(),
  displayName: z.string().regex(/^Explorer [A-Z0-9]{8}$/),
  score: z.number().int().min(0).max(3000),
  correctAnswers: z.number().int().min(0).max(10),
  totalQuestions: z.union([z.literal(3), z.literal(10)]),
  durationMilliseconds: z.number().int().min(0).max(86_400_000),
  isOwn: z.boolean(),
});
const snapshotSchema = z.strictObject({
  query: rankingQuerySchema,
  rows: z.array(rowSchema).max(100),
  ownRank: rowSchema.nullable(),
  participants: z.number().int().nonnegative(),
});
const readySchema = z.strictObject({
  status: z.literal("ready"),
  snapshot: snapshotSchema,
  fetchedAt: z.iso.datetime(),
});
const cacheSchema = z.strictObject({
  schemaVersion: z.literal(1),
  snapshot: snapshotSchema,
  fetchedAt: z.iso.datetime(),
});
const PREFIX = "globeplay-public-rankings-v1:";
const key = (query: RankingQuery) =>
  PREFIX + JSON.stringify(rankingQuerySchema.parse(query));

function validate(
  snapshot: RankingSnapshot,
  expected: RankingQuery,
  fetchedAt: string,
) {
  if (
    JSON.stringify(snapshot.query) !==
      JSON.stringify(rankingQuerySchema.parse(expected)) ||
    snapshot.rows.length > expected.limit ||
    snapshot.rows.length > snapshot.participants ||
    Date.parse(fetchedAt) > Date.now() + 300_000
  )
    throw new Error("Invalid ranking snapshot");
  const daily = expected.mode === "daily-world";
  const rows = [
    ...snapshot.rows,
    ...(snapshot.ownRank ? [snapshot.ownRank] : []),
  ];
  if (
    rows.some(
      (row) =>
        row.rank > snapshot.participants ||
        row.totalQuestions !== (daily ? 3 : 10) ||
        row.correctAnswers > row.totalQuestions ||
        row.score > row.correctAnswers * (daily ? 100 : 300),
    )
  )
    throw new Error("Invalid ranking result");
  if (snapshot.ownRank && !snapshot.ownRank.isOwn)
    throw new Error("Invalid own rank");
  if (
    snapshot.rows.filter((row) => row.isOwn).length > 1 ||
    new Set(snapshot.rows.map((row) => row.displayName)).size !==
      snapshot.rows.length
  )
    throw new Error("Invalid ranking projection");
  for (let index = 1; index < snapshot.rows.length; index++) {
    const previous = snapshot.rows[index - 1],
      next = snapshot.rows[index];
    const tie =
      previous.score === next.score &&
      previous.correctAnswers === next.correctAnswers &&
      previous.durationMilliseconds === next.durationMilliseconds;
    if (
      next.rank < previous.rank ||
      next.score > previous.score ||
      (next.score === previous.score &&
        next.correctAnswers > previous.correctAnswers) ||
      (next.score === previous.score &&
        next.correctAnswers === previous.correctAnswers &&
        next.durationMilliseconds < previous.durationMilliseconds) ||
      tie !== (previous.rank === next.rank)
    )
      throw new Error("Invalid ranking order");
  }
  return snapshot;
}

export function readPublicRankings(query: RankingQuery) {
  try {
    const raw = localStorage.getItem(key(query));
    if (!raw || raw.length > 100_000) return null;
    const parsed = cacheSchema.parse(JSON.parse(raw));
    const snapshot = validate(parsed.snapshot, query, parsed.fetchedAt);
    if (snapshot.ownRank !== null || snapshot.rows.some((row) => row.isOwn))
      return null;
    return { snapshot, fetchedAt: parsed.fetchedAt };
  } catch {
    return null;
  }
}

export async function fetchRankings(query: RankingQuery, signal: AbortSignal) {
  const validated = rankingQuerySchema.parse(query);
  const params = new URLSearchParams(
    Object.entries(validated).map(([name, value]) => [name, String(value)]),
  );
  const response = await fetch(`/api/rankings?${params}`, {
    signal,
    credentials: "same-origin",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: { Accept: "application/json" },
  });
  const raw: unknown = await response.json();
  if (!response.ok) {
    const unavailable = z
      .strictObject({ status: z.literal("unavailable") })
      .safeParse(raw);
    if (response.status === 503 && unavailable.success)
      return { status: "unavailable" as const };
    throw new Error("Rankings unavailable");
  }
  const result = readySchema.parse(raw);
  validate(result.snapshot, validated, result.fetchedAt);
  let cached = false;
  try {
    const publicSnapshot = {
      ...result.snapshot,
      ownRank: null,
      rows: result.snapshot.rows.map((row) => ({ ...row, isOwn: false })),
    };
    localStorage.setItem(
      key(validated),
      JSON.stringify({
        schemaVersion: 1,
        snapshot: publicSnapshot,
        fetchedAt: result.fetchedAt,
      }),
    );
    cached = true;
    const keys = Object.keys(localStorage).filter((name) =>
      name.startsWith(PREFIX),
    );
    if (keys.length > 24)
      localStorage.removeItem(keys.find((name) => name !== key(validated))!);
  } catch {
    /* Cache is optional. Never report offline availability on failure. */
  }
  return { ...result, cached };
}
