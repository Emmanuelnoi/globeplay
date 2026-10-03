// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mutateAccount } from "./mutation";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  user: vi.fn(),
  update: vi.fn(),
}));
vi.mock("./request", () => ({ createRequestAuth: mocks.create }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.create.mockReturnValue({
    auth: { getUser: mocks.user, updateUser: mocks.update },
  });
  mocks.user.mockResolvedValue({
    data: { user: { id: "user-a" } },
    error: null,
  });
  mocks.update.mockResolvedValue({ error: null });
});
function request(
  body: unknown = { expectedUserId: "user-a", value: "New name" },
  origin = "https://globe.test",
) {
  return new NextRequest("https://globe.test/auth/profile", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
it("rejects cross-origin requests before touching auth", async () => {
  expect(
    (
      await mutateAccount(
        request(undefined, "https://attacker.test"),
        "display-name",
      )
    ).status,
  ).toBe(403);
  expect(mocks.create).not.toHaveBeenCalled();
});

it("checks the actual Host when Next normalizes the route URL to localhost", async () => {
  const value = new NextRequest("http://localhost:3100/auth/profile", {
    method: "POST",
    headers: {
      host: "127.0.0.1:3100",
      origin: "http://127.0.0.1:3100",
      "content-type": "application/json",
    },
    body: JSON.stringify({ expectedUserId: "user-a", value: "Valid name" }),
  });
  expect((await mutateAccount(value, "display-name")).status).toBe(200);
});
it("validates bounded request bodies and forbids unexpected writable fields", async () => {
  for (const body of [
    { expectedUserId: "user-a", value: "x" },
    { expectedUserId: "user-a", value: "New name", role: "admin" },
  ]) {
    expect((await mutateAccount(request(body), "display-name")).status).toBe(
      400,
    );
  }
  expect(
    (
      await mutateAccount(
        request({ expectedUserId: "user-a", value: "x".repeat(5000) }),
        "display-name",
      )
    ).status,
  ).toBe(413);
  expect(mocks.create).not.toHaveBeenCalled();
});
it("verifies the actual user rather than trusting the form identity", async () => {
  mocks.user.mockResolvedValueOnce({
    data: { user: null },
    error: { message: "private" },
  });
  expect((await mutateAccount(request(), "display-name")).status).toBe(401);
  mocks.user.mockResolvedValueOnce({
    data: { user: { id: "user-b" } },
    error: null,
  });
  expect((await mutateAccount(request(), "display-name")).status).toBe(409);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("updates only the authenticated account and never returns its session or email", async () => {
  const response = await mutateAccount(request(), "display-name");
  expect(response.status).toBe(200);
  expect(mocks.update).toHaveBeenCalledWith({
    data: { display_name: "New name" },
  });
  expect(await response.json()).toEqual({
    ok: true,
    message: "Display name saved.",
  });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});
it("requires fresh identity for password updates too", async () => {
  const response = await mutateAccount(
    request({ expectedUserId: "user-a", value: "long-enough-password" }),
    "password",
  );
  expect(response.status).toBe(200);
  expect(mocks.user).toHaveBeenCalledOnce();
  expect(mocks.update).toHaveBeenCalledWith({
    password: "long-enough-password",
  });
});
it("fails closed with safe messages when configuration or the provider is unavailable", async () => {
  mocks.create.mockReturnValueOnce(null);
  expect((await mutateAccount(request(), "display-name")).status).toBe(503);
  mocks.user.mockRejectedValueOnce(new Error("private provider credential"));
  const response = await mutateAccount(request(), "display-name");
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain(
    "private provider credential",
  );
  expect(mocks.update).not.toHaveBeenCalled();
});
