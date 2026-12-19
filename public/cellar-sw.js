// Only this build's public offline reader is cached. Account data belongs in
// IndexedDB. No intercepted API, photo, authentication or server responses.
importScripts("/wv-offline/precache.js");
const name = "wv-archive-" + self.archive.revision;
const files = new Set(self.archive.files);
const reader = "/wv-offline/index.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.put(
        reader,
        new Response(self.archive.html, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      );
      await cache.addAll(
        [...files]
          .filter((url) => url !== reader)
          .map(
            (url) => new Request(url, { cache: "reload", credentials: "omit" }),
          ),
      );
      await self.skipWaiting();
    })(),
  );
});
// Old tabs may still be using the pre-PWA worker's media cache.
self.addEventListener("message", (event) => {
  if (event.data?.type === "CHECK_OFFLINE_READER") {
    event.waitUntil(
      caches.open(name).then(async (cache) => {
        const ready = !!(await cache.match(reader));
        event.source?.postMessage({ type: "OFFLINE_READER", ready });
      }),
    );
  }
  if (event.data?.type === "CLEAR_PRIVATE_MEDIA")
    event.waitUntil(caches.delete("wv-cellar-shell-v1"));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (
          key !== name &&
          (key.startsWith("wv-archive-") || key.startsWith("wv-cellar-shell-"))
        )
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
async function asset(request) {
  const cache = await caches.open(name);
  return (await cache.match(request)) || fetch(request);
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (files.has(url.pathname) && !url.search) {
    event.respondWith(asset(request));
    return;
  }
  if (
    request.mode !== "navigate" ||
    !/^\/(?:cellar|cocktail|profile|wishlist|pair|restaurant|add|wine\/[^/]+)?\/?$/.test(
      url.pathname,
    )
  )
    return;
  // Never persist a navigation response, even on a successful load.
  event.respondWith(
    fetch(request)
      .then((response) => (response.status >= 500 ? asset(reader) : response))
      .catch(() => asset(reader)),
  );
});
