
"use strict";

/*
 * AllWays v1.5
 * Service Worker
 */

const CACHE_NAME =
  "allways-v1.5";

const CACHE_PREFIX =
  "allways-";

const APP_FILES = [

  "./",

  "./index.html",

  "./style.css",

  "./app.js",

  "./environment.js",

  "./map.js",

  "./manifest.json",

  "./icon.svg"
];

const MAP_SCRIPT =

  '<script src="./map.js" defer>' +

  '</script>';

/* Install */

self.addEventListener(

  "install",

  event => {

    event.waitUntil(

      caches.open(CACHE_NAME)

        .then(cache => {

          const requests =
            APP_FILES.map(file =>

              new Request(

                new URL(

                  file,

                  self.registration.scope
                ),

                {
                  cache: "reload"
                }
              )
            );

          return cache.addAll(
            requests
          );
        })

        .then(() =>
          self.skipWaiting()
        )
    );
  }
);

/* Activate */

self.addEventListener(

  "activate",

  event => {

    event.waitUntil(

      caches.keys()

        .then(keys =>

          Promise.all(

            keys.filter(key =>

              key.startsWith(
                CACHE_PREFIX
              ) &&

              key !== CACHE_NAME

            ).map(key =>

              caches.delete(key)
            )
          )
        )

        .then(() =>

          self.clients.claim()
        )
    );
  }
);

/* Attach map module */

async function attachMapModule(response) {

  const type =
    response.headers.get(
      "Content-Type"
    ) || "";

  if (

    !response.ok ||

    !type.includes("text/html")

  ) {

    return response;
  }

  let html =
    await response.text();

  if (!html.includes('src="./map.js"')) {

    html = html.replace(

      /<\/head>/i,

      MAP_SCRIPT + "\n</head>"
    );
  }

  const headers =
    new Headers(
      response.headers
    );

  headers.delete(
    "Content-Length"
  );

  headers.delete(
    "Content-Encoding"
  );

  headers.delete(
    "ETag"
  );

  headers.set(

    "Content-Type",

    "text/html; charset=utf-8"
  );

  return new Response(

    html,

    {

      status: response.status,

      statusText:
        response.statusText,

      headers
    }
  );
}

/* Network-first loading */

self.addEventListener(

  "fetch",

  event => {

    const request =
      event.request;

    if (request.method !== "GET") {

      return;
    }

    const url =
      new URL(request.url);

    /*
      External map tiles, GPS data,
      DEM and vegetation APIs are
      not cached by this worker.
    */

    if (

      url.origin !==
      self.location.origin

    ) {

      return;
    }

    const scope =
      new URL(
        self.registration.scope
      );

    if (

      !url.pathname.startsWith(
        scope.pathname
      )

    ) {

      return;
    }

    const paths =
      APP_FILES.map(file =>

        new URL(
          file,
          scope
        ).pathname
      );

    const navigation =
      request.mode === "navigate";

    const appPage =

      navigation &&

      (

        url.pathname ===
          scope.pathname ||

        url.pathname ===

          new URL(
            "./index.html",
            scope
          ).pathname
      );

    if (

      !appPage &&

      !paths.includes(url.pathname)

    ) {

      return;
    }

    event.respondWith(

      (async () => {

        const cache =
          await caches.open(
            CACHE_NAME
          );

        let response;

        try {

          response = await fetch(

            request,

            {
              cache: "no-cache"
            }
          );

          if (

            response.ok &&

            response.type === "basic"

          ) {

            try {

              await cache.put(

                request,

                response.clone()
              );

            } catch (error) {

              console.warn(
                "Cache update failed."
              );
            }
          }

        } catch (error) {

          response =
            await cache.match(
              request
            );

          if (!response && appPage) {

            response =
              await cache.match(

                new URL(

                  "./index.html",

                  scope
                )
              );
          }
        }

        if (!response) {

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

        return appPage

          ? attachMapModule(response)

          : response;

      })()
    );
  }
);
