const SHELL = __SHELL_ASSETS__;
const BUILD = __BUILD_ID__;
const PREFIX = "sidequest-react-shell-";
// The asset hash list changes with any production JS/CSS update.
const CACHE = PREFIX + BUILD;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const path of SHELL) {
        const response = await fetch(path, {
          cache: "reload",
          credentials: "same-origin",
          redirect: "error",
        });
        if (
          !response.ok ||
          response.redirected ||
          (path === "/" &&
            !(response.headers.get("content-type") || "").includes(
              "text/html",
            )) ||
          (path !== "/" &&
            (response.headers.get("content-type") || "").includes("text/html"))
        )
          throw new Error("Shell unavailable");
        await cache.put(path, response);
      }
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          (key.startsWith(PREFIX) || key.startsWith("sidequest-shell-")) &&
          key !== CACHE
        )
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
  if (event.data?.type === "GET_OFFLINE_STATUS" && event.ports[0])
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE);
        event.ports[0].postMessage({
          ready: (
            await Promise.all(SHELL.map((path) => cache.match(path)))
          ).every(Boolean),
        });
      })(),
    );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/cdn-cgi/")
  )
    return;
  if (!SHELL.includes(url.pathname) && url.pathname !== "/index.html") return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (event.request.mode === "navigate") {
        // Reopening online can reach Access sign-in. Never put login responses,
        // redirects, or API responses into the offline cache.
        try {
          return await fetch(event.request);
        } catch {
          return (await cache.match("/")) || Response.error();
        }
      }
      return (await cache.match(url.pathname)) || fetch(event.request);
    })(),
  );
});
