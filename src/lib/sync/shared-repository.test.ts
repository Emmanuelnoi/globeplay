// @vitest-environment node
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SharedDatabase } from "./shared-database-contract";
import { createSharedProgressReader } from "./shared-repository";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const time = "2026-10-02T12:00:00Z";
const quiz = {
  id,
  user_id: owner,
  mode: "capital-match",
  score: 100,
  total_questions: 1,
  correct_answers: 1,
  incorrect_answers: 0,
  best_streak: 1,
  time_taken: 2,
  completed: true,
  start_time: time,
  end_time: time,
  results: [],
};
function fixture() {
  const getUser = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: owner } }, error: null });
  const result: { data: unknown[]; error: unknown } = {
    data: [quiz],
    error: null,
  };
  const eq = vi.fn().mockReturnThis(),
    gt = vi.fn().mockReturnThis();
  const profile = vi.fn().mockResolvedValue({
    data: { id: owner, display_name: "Explorer", avatar_url: null },
    error: null,
  });
  const query = {
    eq,
    gt,
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: profile,
    then: (resolve: (value: typeof result) => unknown) =>
      Promise.resolve(result).then(resolve),
  };
  const from = vi
    .fn()
    .mockReturnValue({ select: vi.fn().mockReturnValue(query) });
  const client = {
    auth: { getUser },
    from,
  } as unknown as SupabaseClient<SharedDatabase>;
  return {
    reader: createSharedProgressReader(client, owner),
    getUser,
    from,
    eq,
    gt,
    result,
    profile,
    query,
  };
}
it("reads the existing shared tables with explicit owner filters and no writes", async () => {
  const f = fixture();
  await expect(f.reader.quizPage()).resolves.toMatchObject({
    quizzes: [{ id, score: 100 }],
    next: null,
  });
  expect(f.from).toHaveBeenCalledWith("quiz_sessions");
  expect(f.eq).toHaveBeenCalledWith("user_id", owner);
  await expect(f.reader.profile()).resolves.toEqual({
    id: owner,
    displayName: "Explorer",
    avatarUrl: null,
  });
  expect(f.from).toHaveBeenCalledWith("profiles");
  expect(f.eq).toHaveBeenCalledWith("id", owner);
});
it("exposes a keyset cursor instead of silently truncating history at 100 rows", async () => {
  const f = fixture();
  f.result.data = Array.from({ length: 100 }, () => quiz);
  await expect(f.reader.quizPage(id)).resolves.toMatchObject({ next: id });
  expect(f.gt).toHaveBeenCalledWith("id", id);
  expect(f.query.limit).toHaveBeenCalledWith(100);
});
it("refuses another account before any shared-table query", async () => {
  const f = fixture();
  f.getUser.mockResolvedValue({ data: { user: { id: other } }, error: null });
  await expect(f.reader.quizPage()).rejects.toThrow(/Account/);
  await expect(f.reader.profile()).rejects.toThrow(/Account/);
  expect(f.from).not.toHaveBeenCalled();
});
it("ignores pending shared results after an account switch", async () => {
  const f = fixture();
  f.getUser
    .mockResolvedValueOnce({ data: { user: { id: owner } }, error: null })
    .mockResolvedValue({ data: { user: { id: other } }, error: null });
  await expect(f.reader.quizPage()).rejects.toThrow(/Account/);
});
it("rejects foreign and broken rows instead of partially importing them", async () => {
  const f = fixture();
  f.result.data = [quiz, { ...quiz, user_id: other }];
  await expect(f.reader.quizPage()).rejects.toThrow(/account/);
  f.result.data = [{ ...quiz, score: -1 }];
  await expect(f.reader.quizPage()).rejects.toThrow();
});
it("canonicalizes discovery aliases while paging on the original DB row ID", async () => {
  const f = fixture();
  f.result.data = Array.from({ length: 100 }, () => ({
    id,
    user_id: owner,
    country_code: "FR",
    country_name: "France",
    discovery_method: "search",
    first_discovered_at: time,
    last_interacted_at: time,
    interaction_count: 1,
  }));
  const page = await f.reader.discoveryPage();
  expect(f.from).toHaveBeenCalledWith("country_discoveries");
  expect(page.next).toBe(id);
  expect(page.discoveries[0].id).toBe("FRA");
});
it("keeps failures distinct from an empty account and suppresses provider details", async () => {
  const f = fixture();
  f.result.error = { message: "private-provider-detail" };
  await expect(f.reader.quizPage()).rejects.toThrow(
    "Shared quiz history unavailable; local progress retained",
  );
  f.result.error = null;
  f.result.data = [];
  await expect(f.reader.quizPage()).resolves.toEqual({
    quizzes: [],
    next: null,
  });
});
