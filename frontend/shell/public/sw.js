/*
 * SmartCity Accra service worker. It exists so the app can be installed on a phone and still opens
 * when the signal drops. It only keeps the app's own files. Live data never goes through a cache:
 * /api, /health and /openapi requests are not touched at all, so readings are always fresh.
 *
 *  - Page loads (navigations): network first, the last good page shell when offline.
 *  - Content-hashed bundles (name.1a2b3c4d.js): cache first, they never change under one name.
 *  - Other files of ours (remoteEntry.js, icons, manifest): network first, cached copy when offline.
 *
 * __BUILD_ID__ is replaced at build time, so every release gets a fresh cache and old ones are deleted.
 */
const VERSION = '__BUILD_ID__';
const CACHE = `smartcity-shell-${VERSION}`;
const SHELL_URL = '/index.html';
const NEVER_CACHE = /^\/(api|health|openapi)(\/|$)/;
const HASHED = /\.[0-9a-f]{8}\.js$/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([SHELL_URL, '/manifest.webmanifest', '/icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('smartcity-shell-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function keep(request, response) {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    void caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Other sites (fonts, map tiles) and all live data go straight to the network.
  if (url.origin !== self.location.origin || NEVER_CACHE.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(SHELL_URL, copy));
          }
          return response;
        })
        .catch(() => caches.match(SHELL_URL).then((cached) => cached || Response.error())),
    );
    return;
  }

  if (HASHED.test(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => keep(request, response))));
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => keep(request, response))
      .catch(() => caches.match(request).then((cached) => cached || Response.error())),
  );
});
