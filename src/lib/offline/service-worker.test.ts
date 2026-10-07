// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const source = readFileSync("src/lib/offline/service-worker.js", "utf8");
function harness(release = "new") {
  const stores = new Map<string, Map<string, unknown>>();
  const handlers: Record<string, (event: unknown) => void> = {};
  const fetch = vi.fn(async () => ({ ok: true, redirected: false }));
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        put: async (url: string, response: unknown) => {
          store.set(url, response);
        },
        match: async (url: string) => store.get(url),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const skipWaiting = vi.fn(async () => {}),
    claim = vi.fn(async () => {});
  const broadcast = vi.fn();
  const matchAll = vi.fn(async () => [
    { url: "https://globe.test/", postMessage: broadcast },
  ]);
  runInNewContext(
    source.replace(
      "/* BUILD_CONFIG */",
      `const CONFIG = ${JSON.stringify({ release, core: ["/offline-workspace", "/offline", "/_next/static/chunk.js"], assets: ["/textures/map.jpg"] })};`,
    ),
    {
      caches,
      fetch,
      URL,
      Response,
      Request: class {
        constructor(public url: string) {}
      },
      self: {
        addEventListener: (name: string, handler: (event: unknown) => void) => {
          handlers[name] = handler;
        },
        location: { origin: "https://globe.test" },
        clients: { claim, matchAll },
        skipWaiting,
      },
    },
  );
  async function event(name: string, fields = {}) {
    let task: Promise<unknown> | undefined;
    handlers[name]({
      ...fields,
      waitUntil: (promise: Promise<unknown>) => {
        task = promise;
      },
      respondWith: (promise: Promise<unknown>) => {
        task = promise;
      },
    });
    return task;
  }
  async function message(type: string) {
    const postMessage = vi.fn();
    await event("message", {
      data: { type },
      source: { url: "https://globe.test/" },
      ports: [{ postMessage }],
    });
    return postMessage.mock.calls[0]?.[0];
  }
  return {
    stores,
    fetch,
    event,
    message,
    skipWaiting,
    claim,
    matchAll,
    broadcast,
  };
}
it("installs an explicit manifest and never automatically skips a waiting update", async () => {
  const test = harness();
  await test.event("install");
  expect(test.fetch).toHaveBeenCalledTimes(4);
  expect(test.skipWaiting).not.toHaveBeenCalled();
  expect(await test.message("STATUS")).toMatchObject({ ok: true, ready: true });
  expect(test.broadcast.mock.calls[0][0]).toMatchObject({
    state: "downloading",
    completed: 0,
    total: 4,
  });
  expect(test.broadcast.mock.calls.at(-1)![0]).toMatchObject({
    state: "complete",
    completed: 4,
    total: 4,
  });
});
it("failed installs leave previous caches and unrelated caches intact", async () => {
  const test = harness();
  test.stores.set("globeplay-offline-core-old", new Map());
  test.stores.set("unrelated", new Map());
  test.fetch.mockRejectedValueOnce(new Error("quota"));
  await expect(test.event("install")).rejects.toThrow();
  expect(test.broadcast.mock.calls.at(-1)![0]).toMatchObject({
    state: "failed",
  });
  expect([...test.stores.keys()]).toEqual([
    "globeplay-offline-core-old",
    "unrelated",
  ]);
});
it("activates by removing only owned replaceable caches, not legacy/user databases", async () => {
  const test = harness();
  test.stores.set("globeplay-offline-core-old", new Map());
  test.stores.set("angular-cache", new Map());
  await test.event("install");
  await test.event("activate");
  expect(test.stores.has("globeplay-offline-core-old")).toBe(false);
  expect(test.stores.has("angular-cache")).toBe(true);
  expect(test.claim).toHaveBeenCalledOnce();
});
it("requires single-tab approval to activate an update", async () => {
  const test = harness();
  test.matchAll.mockResolvedValueOnce([
    { url: "https://globe.test/", postMessage: test.broadcast },
    { url: "https://globe.test/", postMessage: test.broadcast },
  ]);
  expect(await test.message("ACTIVATE")).toMatchObject({
    ok: false,
    reason: "other-tabs",
  });
  expect(test.skipWaiting).not.toHaveBeenCalled();
  expect(await test.message("ACTIVATE")).toEqual({ ok: true });
  expect(test.skipWaiting).toHaveBeenCalledOnce();
});
it("falls back to anonymous shell on offline navigation and never intercepts auth/API/RSC", async () => {
  const test = harness();
  await test.event("install");
  const shell = test.stores
    .get("globeplay-offline-core-new")!
    .get("/offline-workspace");
  test.fetch.mockRejectedValueOnce(new Error("offline"));
  expect(
    await test.event("fetch", {
      request: {
        url: "https://globe.test/?compare=FR,JP",
        method: "GET",
        mode: "navigate",
        headers: new Headers(),
      },
    }),
  ).toBe(shell);
  for (const url of [
    "https://other.test/map",
    "https://globe.test/api/profile",
    "https://globe.test/?_rsc=test",
  ]) {
    expect(
      await test.event("fetch", {
        request: { url, method: "GET", mode: "cors", headers: new Headers() },
      }),
    ).toBeUndefined();
  }
});
it("clears maps only, reports not-ready, and supports an explicit re-download", async () => {
  const test = harness();
  await test.event("install");
  await test.message("CLEAR_MAPS");
  expect(await test.message("STATUS")).toMatchObject({ ready: false });
  expect(test.stores.has("globeplay-offline-core-new")).toBe(true);
  await test.message("DOWNLOAD_MAPS");
  expect(await test.message("STATUS")).toMatchObject({ ready: true });
});

it("never intercepts auth or API navigations, even when offline", async () => {
  const test = harness();
  for (const path of [
    "/auth/callback?code=private",
    "/auth/error",
    "/api/account",
  ]) {
    expect(
      await test.event("fetch", {
        request: {
          url: `https://globe.test${path}`,
          method: "GET",
          mode: "navigate",
          headers: new Headers(),
        },
      }),
    ).toBeUndefined();
  }
  expect(test.fetch).not.toHaveBeenCalled();
  expect(test.stores.size).toBe(0);
});

it("keeps worker bootstrap request identity instead of propagating a bare cached URL", async () => {
  for (const destination of ["worker", "sharedworker"]) {
    const test = harness();
    await test.event("install");
    const cached = new Response("self.bootstrap = location.hash", {
      headers: { "content-type": "text/javascript" },
    });
    Object.defineProperty(cached, "url", {
      value: "https://globe.test/_next/static/chunk.js",
    });
    test.stores
      .get("globeplay-offline-core-new")!
      .set("/_next/static/chunk.js", cached);
    const response = (await test.event("fetch", {
      request: {
        url: "https://globe.test/_next/static/chunk.js",
        method: "GET",
        mode: "same-origin",
        destination,
        headers: new Headers(),
      },
    })) as Response;
    expect(response.url).toBe("");
    expect(await response.text()).toBe("self.bootstrap = location.hash");
    expect(response.headers.get("content-type")).toBe("text/javascript");
    expect(test.fetch).toHaveBeenCalledTimes(4);
  }
});
