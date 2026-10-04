// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  create: vi.fn(),
  user: vi.fn(),
  signIn: vi.fn(),
  isolatedSignOut: vi.fn(),
  signOut: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.request }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.create }));
import { GET, POST } from "./route";
const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222";
const body = {
  expectedUserId: a,
  confirmation: "DELETE SHARED ACCOUNT",
  password: "fixture-password-only",
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fixture.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_fixture_only");
  vi.stubEnv("GLOBEPLAY_ACCOUNT_DELETION_ENABLED", "true");
  mocks.user.mockResolvedValue({
    data: { user: { id: a, email: "fixture@example.test" } },
    error: null,
  });
  mocks.request.mockReturnValue({
    auth: { getUser: mocks.user, signOut: mocks.signOut },
  });
  mocks.signIn.mockResolvedValue({ data: { user: { id: a } }, error: null });
  mocks.isolatedSignOut.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.create.mockImplementation((_url, key) =>
    key === "sb_secret_fixture_only"
      ? { auth: { admin: { deleteUser: mocks.remove } } }
      : {
          auth: {
            signInWithPassword: mocks.signIn,
            signOut: mocks.isolatedSignOut,
          },
        },
  );
});
afterEach(() => vi.unstubAllEnvs());
function request(value: unknown = body, origin = "https://globe.test") {
  return new NextRequest("https://globe.test/auth/data", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}
it("keeps admin deletion disabled by default and never exposes server credentials", async () => {
  vi.stubEnv("GLOBEPLAY_ACCOUNT_DELETION_ENABLED", "");
  expect((await POST(request())).status).toBe(503);
  const info = await GET(new NextRequest("https://globe.test/auth/data"));
  expect(await info.json()).toMatchObject({ available: false });
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(info.headers.get("cache-control")).toContain("no-store");
});
it("requires same origin, bounded exact confirmation and no extra target fields", async () => {
  expect((await POST(request(body, "https://attacker.test"))).status).toBe(403);
  expect(
    (await POST(request({ ...body, confirmation: "DELETE" }))).status,
  ).toBe(400);
  expect((await POST(request({ ...body, targetUserId: b }))).status).toBe(400);
  expect(
    (await POST(request({ ...body, password: "x".repeat(5000) }))).status,
  ).toBe(413);
  expect(mocks.create).not.toHaveBeenCalled();
});
it("admin targets only the verified and reauthenticated same owner", async () => {
  const reply = await POST(request());
  expect(reply.status).toBe(200);
  expect(await reply.json()).toMatchObject({ ok: true, deletedOwnerId: a });
  expect(mocks.signIn).toHaveBeenCalledExactlyOnceWith({
    email: "fixture@example.test",
    password: body.password,
  });
  expect(mocks.isolatedSignOut).toHaveBeenCalledExactlyOnceWith({
    scope: "local",
  });
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(a);
  expect(mocks.signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  expect(reply.headers.get("referrer-policy")).toBe("no-referrer");
});
it("rejects stale user assertions and wrong password without constructing an admin client", async () => {
  expect((await POST(request({ ...body, expectedUserId: b }))).status).toBe(
    409,
  );
  expect(mocks.create).not.toHaveBeenCalled();
  mocks.signIn.mockResolvedValue({
    error: { message: "private provider output" },
    data: { user: null },
  });
  const reply = await POST(request());
  expect(reply.status).toBe(401);
  expect(JSON.stringify(await reply.json())).not.toContain("private provider");
  expect(mocks.remove).not.toHaveBeenCalled();
});
it("rechecks identity after isolated reauthentication and rejects an account switch", async () => {
  mocks.user
    .mockResolvedValueOnce({
      data: { user: { id: a, email: "fixture@example.test" } },
      error: null,
    })
    .mockResolvedValueOnce({ data: { user: { id: b } }, error: null });
  expect((await POST(request())).status).toBe(409);
  expect(mocks.remove).not.toHaveBeenCalled();
});
it("does not report deletion success when Auth rejects dependencies or storage ownership", async () => {
  mocks.remove.mockResolvedValue({
    error: { message: "private storage dependency" },
  });
  const reply = await POST(request());
  expect(reply.status).toBe(503);
  expect(await reply.json()).toMatchObject({
    ok: false,
    message: expect.stringContaining("Device progress has not been removed"),
  });
  expect(mocks.signOut).not.toHaveBeenCalled();
});
