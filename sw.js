
/* AllWays v2.2 */

const CACHE_NAME = 'allways-v2.2';

const FILES = [

  './',

  './index.html',

  './style.css',

  './app.js',

  './map.js',

  './environment.js',

  './environment.js?v=2.1',

  './environment.js?v=2.2',

  './slope.js',

  './slope.js?v=2.2',

  './terrain.json?v=2.0',

  './paths.json?v=2.2'

];

// =====================================
// Installation
// =====================================

self.addEventListener('install', event => {

  event.waitUntil((async () => {

    const cache = await caches.open(
      CACHE_NAME
    );

    await Promise.allSettled(

      FILES.map(async file => {

        const request = new Request(

          new URL(
            file,
            self.registration.scope
          ),

          {cache:'reload'}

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
// Delete old caches
// =====================================

self.addEventListener('activate', event => {

  event.waitUntil((async () => {

    await Promise.all(

      (await caches.keys())

        .filter(k =>
          k.startsWith('allways-') &&
          k !== CACHE_NAME
        )

        .map(k => caches.delete(k))

    );

    await self.clients.claim();

  })());

});

// =====================================
// Network-first loading
// =====================================

self.addEventListener('fetch', event => {

  const request = event.request;

  if (
    request.method !== 'GET' ||
    !request.url.startsWith(
      self.registration.scope
    )
  ) return;

  event.respondWith((async () => {

    const cache = await caches.open(
      CACHE_NAME
    );

    try {

      const response = await fetch(
        request,
        {cache:'no-cache'}
      );

      if (response.ok) {

        await cache.put(
          request,
          response.clone()
        );

      }

      return response;

    } catch (error) {

      return

        (await cache.match(request))

        ||

        (
          request.mode === 'navigate' &&

          await cache.match('./index.html')
        )

        ||

        new Response(

          'AllWays: resource unavailable.',

          {status:503}

        );

    }

  })());

});

// =====================================
// Update service worker
// =====================================

self.addEventListener('message', event => {

  if (event.data?.type === 'SKIP_WAITING') {

    self.skipWaiting();

  }

});
