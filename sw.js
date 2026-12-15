
/*
 * AllWays v3.0
 * Service Worker
 */

const CACHE_NAME = "allways-v3.0";

const FILES = [

  "./",

  "./index.html",

  "./style.css",

  "./app.js",

  "./map.js",

  "./environment.js",

  "./environment.js?v=2.2",

  "./slope.js",

  "./slope.js?v=2.2",

  "./terrain.json",

  "./terrain.json?v=2.0",

  "./paths.json",

  "./paths.json?v=2.2",

  "./ui.js",

  "./ui.js?v=3.0",

  "./icon.svg",

  "./manifest.json"

];

// =====================================
// Install
// =====================================

self.addEventListener("install", event => {

  event.waitUntil((async () => {

    const cache = await caches.open(CACHE_NAME);

    await Promise.allSettled(

      FILES.map(async file => {

        const request = new Request(

          new URL(
            file,
            self.registration.scope
          ),

          {
            cache: "reload"
          }

        );

        const response = await fetch(request);

        if (response.ok) {

          await cache.put(
            request,
            response
          );
        }

      })

    );

    await self.skipWaiting();

  })());

});

// =====================================
// Activate
// =====================================

self.addEventListener("activate", event => {

  event.waitUntil((async () => {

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

  })());

});

// =====================================
// Fetch
// =====================================

self.addEventListener("fetch", event => {

  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  const scope = new URL(
    self.registration.scope
  );

  if (url.origin !== scope.origin) return;

  if (!url.pathname.startsWith(scope.pathname)) {
    return;
  }

  event.respondWith((async () => {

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

      }

      return response;

    } catch (error) {

      const cached = await cache.match(request);

      if (cached) return cached;

      if (request.mode === "navigate") {

        const home = await cache.match(

          new URL(
            "./index.html",
            self.registration.scope
          )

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

  })());

});

// =====================================
// Update
// =====================================

self.addEventListener("message", event => {

  if (event.data?.type === "SKIP_WAITING") {

    event.waitUntil(
      self.skipWaiting()
    );

  }

});
