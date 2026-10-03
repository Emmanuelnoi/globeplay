// @vitest-environment node
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createModernProgressRepository } from "./modern-repository";
import { completedCloudSessionSchema, readModernQuiz } from "./modern-records";

const owner = "11111111-1111-4111-8111-111111111111";
const id = "33333333-3333-4333-8333-333333333333";
const time = "2026-10-02T12:00:00Z";
const session = {
  schemaVersion: 1,
  id,
  data: {
    id,
    configuration: {
      mode: "capital-match",
      difficulty: "easy",
      questionCount: 1,
      seed: "fixture",
      practice: true,
    },
    questions: [
      {
        id: "q1",
        type: "capital-match",
        prompt: "France?",
        correctAnswer: "Paris",
      },
    ],
    results: [
      {
        questionId: "q1",
        selectedAnswer: "Paris",
        correctAnswer: "Paris",
        isCorrect: true,
        timeSpent: 2,
        pointsEarned: 100,
        streakAtTime: 1,
      },
    ],
    startTime: time,
    endTime: time,
    finalScore: 100,
    bestStreak: 1,
    completed: true,
  },
};
const record = {
  schemaVersion: 1,
  id,
  source: "native",
  contentVersion: "v1",
  scoringVersion: "v1",
  session,
};
function fixture() {
  const getUser = vi.fn().mockResolvedValue({
    data: {
      user: { id: owner, user_metadata: { display_name: "Explorer" } },
    },
    error: null,
  });
  const result: { data: unknown[]; error: unknown } = {
    data: [{ owner_id: owner, quiz_id: id, model_version: 1, record }],
    error: null,
  };
  const query = {
    eq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    then: (resolve: (value: typeof result) => unknown) =>
      Promise.resolve(result).then(resolve),
  };
  const from = vi
    .fn()
    .mockReturnValue({ select: vi.fn().mockReturnValue(query) });
  const rpc = vi.fn().mockResolvedValue({
    data: { ownerId: owner, deliveryKey: "quiz:key" },
    error: null,
  });
  const repository = createModernProgressRepository(
    { auth: { getUser }, from, rpc } as unknown as SupabaseClient,
    owner,
  );
  return { repository, getUser, result, query, from, rpc };
}
it("uses only modern tables and returns full practice/question snapshots", async () => {
  const f = fixture();
  expect((await f.repository.quizPage(id)).quizzes[0]).toEqual(record);
  expect(f.from).toHaveBeenCalledWith("globeplay_quizzes");
  expect(f.query.eq).toHaveBeenCalledWith("owner_id", owner);
  expect(f.query.gt).toHaveBeenCalledWith("quiz_id", id);
  expect(await f.repository.profile()).toEqual({
    id: owner,
    displayName: "Explorer",
  });
  expect(f.from).toHaveBeenCalledTimes(1);
});
it("does not fall back to Angular or pretend a missing migration is empty history", async () => {
  const f = fixture();
  f.result.error = { message: "missing table" };
  await expect(f.repository.quizPage()).rejects.toThrow(/no legacy fallback/);
  expect(f.from).toHaveBeenCalledTimes(1);
});
it("rejects account switches and malformed or cross-account rows", async () => {
  const f = fixture();
  f.getUser
    .mockResolvedValueOnce({ data: { user: { id: owner } } })
    .mockResolvedValueOnce({ data: { user: null } });
  await expect(f.repository.quizPage()).rejects.toThrow(/Account changed/);
  expect(() =>
    readModernQuiz(
      { owner_id: id, quiz_id: id, model_version: 1, record },
      owner,
    ),
  ).toThrow(/identity mismatch/);
  expect(() =>
    readModernQuiz(
      { owner_id: owner, quiz_id: id, model_version: 2, record },
      owner,
    ),
  ).toThrow();
});
it("validates snapshots and requires an exact account-bound durable receipt", async () => {
  const f = fixture();
  await expect(
    f.repository.saveQuiz(session, "quiz:key", "v1", "v1"),
  ).resolves.toEqual({ ownerId: owner, deliveryKey: "quiz:key" });
  expect(f.rpc).toHaveBeenCalledWith("globeplay_save_quiz", {
    p_key: "quiz:key",
    p_session: session,
    p_content_version: "v1",
    p_scoring_version: "v1",
  });
  f.rpc.mockResolvedValue({
    data: { ownerId: id, deliveryKey: "quiz:key" },
    error: null,
  });
  await expect(
    f.repository.saveQuiz(session, "quiz:key", "v1", "v1"),
  ).rejects.toThrow(/acknowledgement/);
  expect(
    completedCloudSessionSchema.safeParse({
      ...session,
      data: { ...session.data, finalScore: 101 },
    }).success,
  ).toBe(false);
});
it("uses stable discovery event IDs and canonical country cursors", async () => {
  const f = fixture();
  f.result.data = [
    {
      owner_id: owner,
      country_id: "FRA",
      first_discovered_at: time,
      last_interacted_at: time,
      legacy_count: 3,
      event_count: 2,
    },
  ];
  expect(
    (await f.repository.discoveryPage("FRA")).discoveries[0],
  ).toMatchObject({
    countryId: "FRA",
    countryName: "France",
    interactionCount: 5,
  });
  expect(f.query.gt).toHaveBeenCalledWith("country_id", "FRA");
  f.rpc.mockResolvedValue({
    data: { ownerId: owner, deliveryKey: `discovery:${id}` },
    error: null,
  });
  await f.repository.recordDiscovery({
    eventId: id,
    countryId: "FRA",
    source: "quiz",
    occurredAt: time,
  });
  expect(f.rpc).toHaveBeenCalledWith("globeplay_record_discovery", {
    p_event_id: id,
    p_country_id: "FRA",
    p_source: "quiz",
    p_occurred_at: time,
  });
  await expect(
    f.repository.recordDiscovery({
      eventId: id,
      countryId: "FR",
      source: "quiz",
      occurredAt: time,
    }),
  ).rejects.toThrow();
});
