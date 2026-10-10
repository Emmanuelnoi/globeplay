import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchRankings, readPublicRankings } from "./browser-rankings";
import type { RankingQuery } from "./contracts";
const query: RankingQuery = {
  mode: "daily-world",
  period: "daily",
  date: "2026-10-05",
  contentVersion: 1,
  generatorVersion: 1,
  scoringVersion: 1,
  limit: 50,
};
const row = {
  rank: 1,
  displayName: "Explorer ABCD1234",
  score: 300,
  correctAnswers: 3,
  totalQuestions: 3,
  durationMilliseconds: 12000,
  isOwn: true,
};
const dto = () => ({
  status: "ready",
  snapshot: { query, rows: [{ ...row }], ownRank: { ...row }, participants: 1 },
  fetchedAt: "2026-10-05T00:00:00.000Z",
});
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());
it("validates public results while caching no private own-rank markers", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(dto()), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  const result = await fetchRankings(query, new AbortController().signal);
  expect(result.status).toBe("ready");
  const cached = readPublicRankings(query)!;
  expect(cached.snapshot.ownRank).toBeNull();
  expect(cached.snapshot.rows[0].isOwn).toBe(false);
  expect(JSON.stringify(cached)).not.toContain("ownerId");
  expect(fetch.mock.calls[0][1]).toMatchObject({
    credentials: "same-origin",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
});
it.each([
  "private-field",
  "wrong-query",
  "false-format",
  "false-tie",
  "future-date",
])("rejects invalid %s snapshots without storing them", async (kind) => {
  const value = dto();
  if (kind === "private-field")
    Object.assign(value.snapshot.rows[0], { email: "private@example.com" });
  if (kind === "wrong-query")
    value.snapshot.query = { ...query, period: "weekly" };
  if (kind === "false-format")
    value.snapshot.rows[0] = { ...row, totalQuestions: 10 };
  if (kind === "false-tie") {
    value.snapshot.participants = 2;
    value.snapshot.rows.push({
      ...row,
      displayName: "Explorer EFGH5678",
      rank: 2,
      isOwn: false,
    });
  }
  if (kind === "future-date") value.fetchedAt = "9999-01-01T00:00:00.000Z";
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(value), { status: 200 })),
  );
  await expect(
    fetchRankings(query, new AbortController().signal),
  ).rejects.toThrow();
  expect(localStorage.length).toBe(0);
});
it("does not reuse a snapshot for a different filter and rejects tampered private cache", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(dto()), { status: 200 })),
  );
  await fetchRankings(query, new AbortController().signal);
  expect(readPublicRankings({ ...query, period: "monthly" })).toBeNull();
  const key = localStorage.key(0)!;
  const raw = JSON.parse(localStorage.getItem(key)!);
  raw.snapshot.ownRank = row;
  localStorage.setItem(key, JSON.stringify(raw));
  expect(readPublicRankings(query)).toBeNull();
});
it("represents disabled deployment honestly without caching fake rows", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "unavailable" }), {
        status: 503,
      }),
    ),
  );
  expect(await fetchRankings(query, new AbortController().signal)).toEqual({
    status: "unavailable",
  });
  expect(localStorage.length).toBe(0);
});
