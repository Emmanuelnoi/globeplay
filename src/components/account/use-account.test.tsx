import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useAccount } from "./use-account";

const mocks = vi.hoisted(() => ({
  browser: vi.fn(),
  user: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock("@/lib/auth/browser", () => ({ getBrowserAuthClient: mocks.browser }));
const alice = {
  id: "a",
  email: "a@example.test",
  user_metadata: { display_name: "Alice" },
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ data: { user: alice }, error: null });
  mocks.subscribe.mockReturnValue({
    data: { subscription: { unsubscribe: mocks.unsubscribe } },
  });
  mocks.browser.mockReturnValue({
    auth: { getUser: mocks.user, onAuthStateChange: mocks.subscribe },
  });
});
it("loads lazily, returns presentation fields only, and cleans up subscriptions", async () => {
  const { result, unmount } = renderHook(() => useAccount());
  await waitFor(() => expect(result.current.status).toBe("ready"));
  expect(result.current.user).toEqual({
    id: "a",
    email: "a@example.test",
    displayName: "Alice",
  });
  unmount();
  expect(mocks.unsubscribe).toHaveBeenCalledOnce();
});
it("handles unconfigured accounts without touching the provider", async () => {
  mocks.browser.mockReturnValue(null);
  const { result } = renderHook(() => useAccount());
  await waitFor(() => expect(result.current.status).toBe("disabled"));
  expect(mocks.user).not.toHaveBeenCalled();
});
it("immediately hides the previous account on an auth event before deferred verification", async () => {
  const { result } = renderHook(() => useAccount());
  await waitFor(() => expect(result.current.user?.id).toBe("a"));
  const callback = mocks.subscribe.mock.calls[0][0];
  mocks.user.mockReturnValue(new Promise(() => {}));
  act(() => callback("SIGNED_OUT"));
  expect(result.current.status).toBe("loading");
  expect(result.current.user).toBeNull();
});
it("invalidates an in-flight verification synchronously on account changes", async () => {
  let resolve: (value: unknown) => void = () => {};
  mocks.user.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { result } = renderHook(() => useAccount());
  await waitFor(() => expect(mocks.subscribe).toHaveBeenCalledOnce());
  mocks.user.mockReturnValue(new Promise(() => {}));
  await act(async () => {
    mocks.subscribe.mock.calls[0][0]("SIGNED_IN");
    resolve({ data: { user: alice }, error: null });
  });
  expect(result.current.status).toBe("loading");
  expect(result.current.user).toBeNull();
});
it("ignores stale account verification after retry and fails closed on network errors", async () => {
  let resolve: (value: unknown) => void = () => {};
  mocks.user
    .mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    )
    .mockResolvedValueOnce({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });
  const { result } = renderHook(() => useAccount());
  await waitFor(() => expect(mocks.user).toHaveBeenCalledOnce());
  act(() => result.current.refresh());
  await waitFor(() => expect(result.current.status).toBe("ready"));
  await act(async () => {
    resolve({ data: { user: alice }, error: null });
  });
  expect(result.current.user).toBeNull();
  mocks.user.mockRejectedValueOnce(new Error("private provider failure"));
  act(() => result.current.refresh());
  await waitFor(() => expect(result.current.status).toBe("error"));
  expect(result.current.user).toBeNull();
});
