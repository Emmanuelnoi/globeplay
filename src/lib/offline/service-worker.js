/* global CONFIG */
/* BUILD_CONFIG */
const PREFIX = "globeplay-offline-";
const CORE = `${PREFIX}core-${CONFIG.release}`;
const MAPS = `${PREFIX}maps-${CONFIG.release}`;
const allowedCore = new Set(CONFIG.core);
const allowedMaps = new Set(CONFIG.assets);

async function download(name, urls, progress = async () => {}) {
  const cache = await caches.open(name);
  // Finite explicit manifest. No API, auth, RSC, or personalized HTML caching.
  for (const url of urls) {
    const response = await fetch(
      new Request(url, { credentials: "omit", cache: "reload" }),
    );
    if (!response.ok || response.redirected)
      throw new Error("Offline download failed");
    await cache.put(url, response);
    await progress();
  }
}
async function prepare(includeCore) {
  const total = (includeCore ? CONFIG.core.length : 0) + CONFIG.assets.length;
  let completed = 0;
  const report = async (state) => {
    const message = {
      type: "OFFLINE_DOWNLOAD",
      release: CONFIG.release,
      state,
      completed,
      total,
    };
    for (const client of await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }))
      client.postMessage?.(message);
  };
  const progress = async () => {
    completed++;
    await report("downloading");
  };
  await report("downloading");
  try {
    if (includeCore) await download(CORE, CONFIG.core, progress);
    await download(MAPS, CONFIG.assets, progress);
    await report("complete");
  } catch (error) {
    await report("failed");
    throw error;
  }
}
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        await prepare(true);
      } catch (error) {
        await Promise.all([caches.delete(CORE), caches.delete(MAPS)]);
        throw error;
      }
      // Existing workers wait for explicit user approval. Never force an update.
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && name !== CORE && name !== MAPS)
          await caches.delete(name);
      }
      // Deliberately no IndexedDB/localStorage deletion, including legacy stores.
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/auth" ||
    url.pathname.startsWith("/auth/") ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/") ||
    request.headers.has("authorization")
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CORE);
          const path =
            url.pathname === "/" || url.pathname === "/offline-workspace"
              ? "/offline-workspace"
              : "/offline";
          return (await cache.match(path)) || Response.error();
        }
      })(),
    );
    return;
  }
  if (
    url.search ||
    (!allowedCore.has(url.pathname) && !allowedMaps.has(url.pathname))
  )
    return;
  const name = allowedMaps.has(url.pathname) ? MAPS : CORE;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      const cached = await cache.match(url.pathname);
      // Cached Response.url is the bare precache URL. Worker bootstraps use a
      // fragment for configuration; propagating that bare URL erases it.
      // A synthetic response keeps the original requested worker URL instead.
      if (
        cached &&
        (request.destination === "worker" ||
          request.destination === "sharedworker")
      )
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: cached.headers,
        });
      // Cleared maps stay uncached until the user explicitly downloads again.
      return cached || fetch(request);
    })(),
  );
});
self.addEventListener("message", (event) => {
  const port = event.ports[0];
  if (
    !port ||
    !event.source ||
    new URL(event.source.url).origin !== self.location.origin
  )
    return;
  event.waitUntil(
    (async () => {
      try {
        switch (event.data?.type) {
          case "STATUS": {
            const core = await caches.open(CORE),
              maps = await caches.open(MAPS);
            const ready =
              (
                await Promise.all(CONFIG.core.map((url) => core.match(url)))
              ).every(Boolean) &&
              (
                await Promise.all(CONFIG.assets.map((url) => maps.match(url)))
              ).every(Boolean);
            port.postMessage({ ok: true, ready, release: CONFIG.release });
            break;
          }
          case "CLEAR_MAPS":
            await caches.delete(MAPS);
            port.postMessage({ ok: true });
            break;
          case "DOWNLOAD_MAPS":
            await prepare(false);
            port.postMessage({ ok: true });
            break;
          case "PREPARE_OFFLINE":
            await prepare(true);
            port.postMessage({ ok: true });
            break;
          case "ACTIVATE": {
            const tabs = await self.clients.matchAll({
              type: "window",
              includeUncontrolled: true,
            });
            if (tabs.length > 1) {
              port.postMessage({ ok: false, reason: "other-tabs" });
              break;
            }
            port.postMessage({ ok: true });
            await self.skipWaiting();
            break;
          }
        }
      } catch {
        port.postMessage({ ok: false, reason: "storage-or-network" });
      }
    })(),
  );
});
