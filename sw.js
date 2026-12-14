
"use strict";

const CACHE_PREFIX = "allways-";
const CACHE_NAME = "allways-phase1-v1.0";

const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icon.svg"
];

/* Cache the application shell */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

/* Remove outdated AllWays caches */

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* Network-first strategy */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  const scope = new URL(self.registration.scope);

  if (!url.pathname.startsWith(scope.pathname)) {
    return;
  }

  const allowedPaths = APP_FILES.map(
    file => new URL(file, scope).pathname
  );

  const isNavigation = request.mode === "navigate";

  if (
    !isNavigation &&
    !allowedPaths.includes(url.pathname)
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async response => {

        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);

          try {
            await cache.put(
              request,
              response.clone()
            );
          } catch (error) {
            console.warn("Cache update failed.", error);
          }
        }

        return response;
      })
      .catch(async () => {

        const cached = await caches.match(request);

        if (cached) {
          return cached;
        }

        if (isNavigation) {
          const app = await caches.match("./index.html");

          if (app) {
            return app;
          }
        }

        return new Response(
          "AllWays is currently unavailable offline.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      })
  );
});
