
/* AllWays v2.0 Service Worker */

const CACHE_NAME = "allways-v2.0";

const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./map.js",
  "./environment.js",
  "./environment.js?v=1.7",
  "./environment.js?v=1.8",
  "./environment.js?v=1.9",
  "./slope.js",
  "./slope.js?v=1.9",
  "./slope.js?v=2.0",
  "./terrain.json",
  "./terrain.json?v=2.0"
];

// ========================================
// Install
// ========================================

self.addEventListener("install", event => {

  event.waitUntil(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      await Promise.allSettled(

        FILES.map(async file => {

          const request = new Request(file, {
            cache: "reload"
          });

          const response = await fetch(request);

          if (response.ok) {

            await cache.put(request, response);

          }

        })

      );

      await self.skipWaiting();

    })()

  );

});

// ========================================
// Activate
// ========================================

self.addEventListener("activate", event => {

  event.waitUntil(

    (async () => {

      const keys = await caches.keys();

      await Promise.all(

        keys
          .filter(key =>
            key.startsWith("allways-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))

      );

      await self.clients.claim();

    })()

  );

});

// ========================================
// Fetch
// ========================================

self.addEventListener("fetch", event => {

  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // External map tiles and APIs
  // are not cached by this service worker.

  if (url.origin !== self.location.origin) {
    return;
  }

  if (!url.pathname.startsWith(
    new URL(self.registration.scope).pathname
  )) {
    return;
  }

  // Network-first strategy

  event.respondWith(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      try {

        const response = await fetch(request, {
          cache: "no-cache"
        });

        if (response.ok) {

          await cache.put(
            request,
            response.clone()
          );

          return response;

        }

        const cached = await cache.match(request);

        return cached || response;

      } catch (error) {

        const cached = await cache.match(request);

        if (cached) return cached;

        if (request.mode === "navigate") {

          const home = await cache.match(
            "./index.html"
          );

          if (home) return home;

        }

        return new Response(
          "AllWays: resource unavailable.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain"
            }
          }
        );

      }

    })()

  );

});

// ========================================
// Force service worker update
// ========================================

self.addEventListener("message", event => {

  if (event.data?.type === "SKIP_WAITING") {

    self.skipWaiting();

  }

});
