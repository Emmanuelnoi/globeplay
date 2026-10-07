// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  initialRankedDailyCheckpoint,
  type DailyRun,
} from "@/lib/rankings/daily-acceptance";
import { generateDailyChallenge } from "@/lib/daily/challenge";
const mocks = vi.hoisted(() => ({
  factory: vi.fn(),
  auth: vi.fn(),
  user: vi.fn(),
  issue: vi.fn(),
  read: vi.fn(),
  commit: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.auth }));
vi.mock("@/lib/rankings/daily-store.server", () => ({
  createDailyAcceptanceStore: mocks.factory,
}));
import { POST } from "./route";
const owner = "11111111-1111-4111-8111-111111111111";
const runId = "22222222-2222-4222-8222-222222222222";
function issued(): DailyRun {
  return {
    id: runId,
    ownerId: owner,
    date: "2026-10-05",
    revision: 1,
    checkpoint: initialRankedDailyCheckpoint(owner, "2026-10-05"),
  };
}
const action = () => ({
  operation: "action",
  runId,
  expectedRevision: 1,
  requestId: "33333333-3333-4333-8333-333333333333",
  action: { type: "hint", stageId: "locate" },
});
const issue = () => ({
  operation: "issue",
  consent: true,
  expectedUserId: owner,
});
function request(
  input: unknown,
  headers: Record<string, string> = {},
  suffix = "",
) {
  return new NextRequest(`https://globeplay.test/api/daily${suffix}`, {
    method: "POST",
    headers: {
      origin: "https://globeplay.test",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(input),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.factory.mockReturnValue({
    issue: mocks.issue,
    read: mocks.read,
    commit: mocks.commit,
  });
  mocks.auth.mockImplementation((_request, response) => {
    response.cookies.set("refreshed-fixture", "safe", { httpOnly: true });
    return { auth: { getUser: mocks.user } };
  });
  mocks.user.mockResolvedValue({ data: { user: { id: owner } }, error: null });
  mocks.issue.mockResolvedValue(issued());
  mocks.read.mockResolvedValue(issued());
  mocks.commit.mockImplementation(async (input) => ({
    status: "ready",
    run: { ...issued(), revision: 2, checkpoint: input.checkpoint },
  }));
});
it("issues only to a verified account, strips keys/identity and preserves private cookie headers", async () => {
  const response = await POST(request(issue()));
  expect(response.status).toBe(200);
  expect(mocks.issue).toHaveBeenCalledWith(owner);
  const body = await response.json();
  expect(body.run.task.id).toBe("locate");
  for (const field of [
    "ownerId",
    "checkpoint",
    "answerCountryId",
    "explanation",
    "hints",
  ])
    expect(JSON.stringify(body)).not.toContain(field);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("vary")).toBe("Cookie");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.cookies.get("refreshed-fixture")?.value).toBe("safe");
});
it("rejects cross-origin, missing origin and deceptive media types before accessing auth/store", async () => {
  const rejectedHeaders: Record<string, string>[] = [
    { origin: "https://evil.test" },
    { origin: "" },
    { "sec-fetch-site": "cross-site" },
  ];
  for (const headers of rejectedHeaders)
    expect((await POST(request(issue(), headers))).status).toBe(403);
  expect(
    (await POST(request(issue(), { "content-type": "application/jsonx" })))
      .status,
  ).toBe(415);
  expect(mocks.factory).not.toHaveBeenCalled();
  expect(mocks.auth).not.toHaveBeenCalled();
});
it("rejects owner/date/score/clock/checkpoint overrides and malformed actions", async () => {
  for (const input of [
    { ...issue(), ownerId: owner },
    { ...issue(), date: "2026-10-04" },
    { operation: "issue", consent: false, expectedUserId: owner },
    { ...action(), score: 300 },
    { ...action(), timestamp: "2026-10-05T00:00:00Z" },
    { ...action(), checkpoint: issued().checkpoint },
    { ...action(), expectedRevision: 0 },
    { ...action(), requestId: "invalid" },
    {
      ...action(),
      action: { type: "hint", stageId: "locate", hintIndices: [] },
    },
  ])
    expect((await POST(request(input))).status).toBe(400);
  expect(
    (await POST(request({ operation: "issue" }, {}, "?owner=another"))).status,
  ).toBe(400);
  expect(mocks.factory).not.toHaveBeenCalled();
});
it("requires issue consent for the currently verified account", async () => {
  expect(
    (
      await POST(
        request({ operation: "issue", consent: true, expectedUserId: runId }),
      )
    ).status,
  ).toBe(403);
  expect(mocks.issue).not.toHaveBeenCalled();
});
it("bounds streamed bodies and fails closed without deployment or verified identity", async () => {
  expect((await POST(request({ data: "x".repeat(2100) }))).status).toBe(413);
  mocks.factory.mockReturnValue(null);
  expect((await POST(request(issue()))).status).toBe(503);
  expect(mocks.auth).not.toHaveBeenCalled();
  mocks.factory.mockReturnValue({
    issue: mocks.issue,
    read: mocks.read,
    commit: mocks.commit,
  });
  mocks.user.mockResolvedValue({ data: { user: null }, error: null });
  expect((await POST(request(issue()))).status).toBe(401);
  expect(mocks.issue).not.toHaveBeenCalled();
});
it("reveals a persisted hint and computes its own fingerprint without accepting a client hash", async () => {
  const response = await POST(request(action()));
  expect(response.status).toBe(200);
  expect(mocks.commit).toHaveBeenCalledWith(
    expect.objectContaining({
      ownerId: owner,
      runId,
      expectedRevision: 1,
      fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      acceptance: null,
      checkpoint: expect.objectContaining({ currentHints: [0] }),
    }),
  );
  expect((await response.json()).run.task.hint).toBeTruthy();
});
it("recomputes answer score and persists feedback before exposing it", async () => {
  const challenge = generateDailyChallenge("2026-10-05");
  const task = challenge.stages[0].task;
  if (task.type !== "locate-country") throw new Error("Expected locate");
  const response = await POST(
    request({
      ...action(),
      action: {
        type: "answer",
        stageId: "locate",
        answer: task.answerCountryId,
      },
    }),
  );
  expect(response.status).toBe(200);
  expect(mocks.commit.mock.calls[0][0].acceptance).toBeNull();
  const body = await response.json();
  expect(body.run.phase).toBe("feedback");
  expect(body.run.task).toBeNull();
  expect(body.run.feedback.earnedPoints).toBe(100);
});
it("passes lost-response retries to atomic receipt lookup without applying actions twice", async () => {
  const newer = {
    ...issued(),
    revision: 3,
    checkpoint: { ...issued().checkpoint, currentHints: [0] as [0] },
  };
  mocks.read.mockResolvedValue(newer);
  mocks.commit.mockResolvedValue({
    status: "ready",
    run: { ...newer, revision: 2 },
  });
  const response = await POST(request(action()));
  expect(response.status).toBe(200);
  expect((await response.json()).run.revision).toBe(2);
  expect(mocks.commit.mock.calls[0][0].checkpoint).toEqual(newer.checkpoint);
  expect(mocks.commit.mock.calls[0][0].acceptance).toBeNull();
});
it("handles conflicts/expiry/missing runs without leaking private store data", async () => {
  for (const [status, code] of [
    ["conflict", 409],
    ["expired", 410],
    ["missing", 404],
    ["complete", 409],
  ] as const) {
    mocks.commit.mockResolvedValue({ status });
    expect((await POST(request(action()))).status).toBe(code);
  }
  mocks.read.mockResolvedValue({ ...issued(), ownerId: runId });
  expect((await POST(request({ operation: "resume", runId }))).status).toBe(
    404,
  );
  mocks.issue.mockRejectedValue(new Error("secret-provider-message"));
  const error = await POST(request(issue()));
  expect(error.status).toBe(503);
  expect(JSON.stringify(await error.json())).not.toContain(
    "secret-provider-message",
  );
});
it("refuses out-of-order actions and incompatible stored snapshots", async () => {
  expect(
    (
      await POST(
        request({
          ...action(),
          action: { type: "answer", stageId: "route", answer: "test" },
        }),
      )
    ).status,
  ).toBe(422);
  expect(mocks.commit).not.toHaveBeenCalled();
  mocks.issue.mockResolvedValue({
    ...issued(),
    checkpoint: { ...issued().checkpoint, contentVersion: 2 },
  });
  expect((await POST(request(issue()))).status).toBe(503);
});
