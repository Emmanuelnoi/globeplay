// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  createRankedQuizQuestions,
  type RankedQuizRun,
} from "@/lib/rankings/quiz-acceptance";

const mocks = vi.hoisted(() => ({
  factory: vi.fn(),
  auth: vi.fn(),
  user: vi.fn(),
  issue: vi.fn(),
  read: vi.fn(),
  commit: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.auth }));
vi.mock("@/lib/rankings/quiz-store.server", () => ({
  createRankedQuizStore: mocks.factory,
}));
import { POST } from "./route";

const owner = "11111111-1111-4111-8111-111111111111";
const runId = "22222222-2222-4222-8222-222222222222";
function run(): RankedQuizRun {
  return {
    id: runId,
    ownerId: owner,
    mode: "flag-id",
    date: "2026-10-05",
    revision: 1,
    phase: "answering",
    index: 0,
    score: 0,
    correctAnswers: 0,
    questionStartedAt: "2026-10-05T12:00:00Z",
    serverNow: "2026-10-05T12:00:10Z",
    questions: createRankedQuizQuestions("flag-id").map((question) => ({
      ...question,
      metadata: { ...question.metadata },
      choices: question.choices ? [...question.choices] : undefined,
    })),
    feedback: null,
  };
}
function request(input: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("https://globeplay.test/api/competitive-quiz", {
    method: "POST",
    headers: {
      origin: "https://globeplay.test",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(input),
  });
}
const issue = () => ({
  operation: "issue",
  mode: "flag-id",
  consent: true,
  expectedUserId: owner,
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.factory.mockReturnValue({
    issue: mocks.issue,
    read: mocks.read,
    commit: mocks.commit,
  });
  mocks.auth.mockReturnValue({ auth: { getUser: mocks.user } });
  mocks.user.mockResolvedValue({ data: { user: { id: owner } }, error: null });
  mocks.issue.mockResolvedValue(run());
  mocks.read.mockResolvedValue(run());
  mocks.commit.mockResolvedValue({
    status: "ready",
    run: {
      ...run(),
      revision: 2,
      phase: "feedback",
      feedback: {
        answer: "Canada",
        correctAnswer: "Canada",
        isCorrect: true,
        pointsEarned: 275,
        explanation: "This is the flag of Canada.",
        countryId: "CAN",
      },
    },
  });
});

it("issues a bounded public view only after consent and actor equality", async () => {
  const response = await POST(request(issue()));
  expect(response.status).toBe(200);
  expect(mocks.issue).toHaveBeenCalledWith(owner, "flag-id");
  const body = await response.json();
  expect(body.source).toBe("server-quiz-v1");
  expect(body.run.totalQuestions).toBe(10);
  expect(body.run.question.flagCode).toMatch(/^[A-Z]{2}$/);
  for (const privateField of [
    "ownerId",
    "questions",
    "correctAnswer",
    "explanation",
    "concept",
  ])
    expect(JSON.stringify(body)).not.toContain(privateField);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
});

it("rejects missing consent, actor changes, owner overrides and cross-origin requests", async () => {
  for (const input of [
    { ...issue(), consent: false },
    { ...issue(), ownerId: owner },
  ])
    expect((await POST(request(input))).status).toBe(400);
  expect(
    (await POST(request({ ...issue(), expectedUserId: runId }))).status,
  ).toBe(403);
  expect(
    (await POST(request(issue(), { origin: "https://evil.test" }))).status,
  ).toBe(403);
});

it("accepts the validated Host origin used by a local or proxied Next server", async () => {
  const proxied = new NextRequest(
    "http://127.0.0.1:3100/api/competitive-quiz",
    {
      method: "POST",
      headers: {
        host: "localhost:3100",
        origin: "http://localhost:3100",
        "content-type": "application/json",
      },
      body: JSON.stringify(issue()),
    },
  );
  expect((await POST(proxied)).status).toBe(200);
});

it("commits exact actions directly so stale receipt retries reach the store", async () => {
  const input = {
    operation: "action",
    runId,
    expectedRevision: 1,
    requestId: "33333333-3333-4333-8333-333333333333",
    action: { type: "answer", answer: "Canada" },
  };
  const response = await POST(request(input));
  expect(response.status).toBe(200);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.commit).toHaveBeenCalledWith(
    expect.objectContaining({
      ownerId: owner,
      runId,
      expectedRevision: 1,
      action: input.action,
      fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
    }),
  );
  expect((await response.json()).run.feedback.pointsEarned).toBe(275);
});

it("fails closed when disabled and maps terminal store states without details", async () => {
  mocks.factory.mockReturnValue(null);
  expect((await POST(request(issue()))).status).toBe(503);
  expect(mocks.auth).not.toHaveBeenCalled();
  mocks.factory.mockReturnValue({
    issue: mocks.issue,
    read: mocks.read,
    commit: mocks.commit,
  });
  for (const [status, code] of [
    ["missing", 404],
    ["expired", 410],
    ["invalid", 422],
    ["conflict", 409],
    ["complete", 409],
  ] as const) {
    mocks.commit.mockResolvedValue({ status });
    const response = await POST(
      request({
        operation: "action",
        runId,
        expectedRevision: 1,
        requestId: crypto.randomUUID(),
        action: { type: "skip" },
      }),
    );
    expect(response.status).toBe(code);
  }
});
