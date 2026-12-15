
"use strict";

/*
 * AllWays v1.8 Service Worker
 */

const CACHE_NAME =
  "allways-v1.8";

const CACHE_PREFIX =
  "allways-";

const FILES = [

  "./",

  "./index.html",

  "./style.css",

  "./app.js",

  "./environment.js",

  "./environment.js?v=1.7",

  "./environment.js?v=1.8",

  "./manifest.json",

  "./icon.svg"
];

/* Install */

self.addEventListener(

  "install",

  event => {

    event.waitUntil(

      (async () => {

        const cache =

          await caches.open(CACHE_NAME);

        await Promise.allSettled(

          FILES.map(async file => {

            const url = new URL(

              file,

              self.registration.scope
            );

            const response =

              await fetch(url, {

                cache: "reload"
              });

            if (response.ok) {

              await cache.put(

                url,

                response
              );
            }
          })
        );

        await self.skipWaiting();

      })()
    );
  }
);

/* Clear outdated caches */

self.addEventListener(

  "activate",

  event => {

    event.waitUntil(

      (async () => {

        const keys =
          await caches.keys();

        await Promise.all(

          keys.filter(key =>

            key.startsWith(CACHE_PREFIX) &&

            key !== CACHE_NAME

          ).map(key => caches.delete(key))
        );

        await self.clients.claim();

      })()
    );
  }
);

/* Network-first */

self.addEventListener(

  "fetch",

  event => {

    const request = event.request;

    if (request.method !== "GET") {

      return;
    }

    const url = new URL(request.url);

    const scope = new URL(

      self.registration.scope
    );

    if (

      url.origin !== scope.origin ||

      !url.pathname.startsWith(

        scope.pathname
      )

    ) return;

    const navigation =

      request.mode === "navigate";

    const allowed = FILES.map(file =>

      new URL(file, scope).pathname
    );

    if (

      !navigation &&

      !allowed.includes(url.pathname)

    ) return;

    event.respondWith(

      (async () => {

        const cache =

          await caches.open(CACHE_NAME);

        try {

          const response =

            await fetch(request, {

              cache: "no-cache"
            });

          if (response.ok) {

            try {

              await cache.put(

                request,

                response.clone()
              );

            } catch (error) {

              console.warn(error);
            }
          }

          return response;

        } catch (error) {

          const cached =

            await cache.match(request);

          if (cached) return cached;

          if (navigation) {

            const fallback =

              await cache.match(

                new URL(

                  "./index.html",

                  scope
                )
              );

            if (fallback) {

              return fallback;
            }
          }

          return new Response(

            "AllWays is unavailable offline.",

            {

              status: 503,

              headers: {

                "Content-Type":

                  "text/plain; charset=utf-8"
              }
            }
          );
        }

      })()
    );
  }
);
