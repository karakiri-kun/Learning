const CACHE_NAME = '__PWA_CACHE_NAME__';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];
const PRECACHE_ASSETS = /*__PWA_PRECACHE_ASSETS__*/ [];

self.addEventListener('install', (event) => {
  const appShellSet = new Set(APP_SHELL);
  const extraAssets = Array.from(new Set(PRECACHE_ASSETS)).filter((u) => !appShellSet.has(u));
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        // Cache core app shell upfront; course chunks & KaTeX fonts cache on demand via fetch handler
        await cache.addAll(APP_SHELL).catch(() => undefined);
        const batchSize = 8;
        for (let i = 0; i < extraAssets.length; i += batchSize) {
          const slice = extraAssets.slice(i, i + batchSize);
          await Promise.allSettled(
            slice.map((url) =>
              cache.match(url).then((hit) => (hit ? undefined : cache.add(url)))
            )
          );
        }
      })
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('mastery-workbench-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // SPA navigation: network-first, instant fallback to cached index.html offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Hashed static bundles, CSS & KaTeX fonts: cache-first for <100ms offline loads
  if (
    url.pathname.startsWith('/assets/') ||
    APP_SHELL.includes(url.pathname) ||
    PRECACHE_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
      )
    );
  }
});
