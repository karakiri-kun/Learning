const CACHE_NAME = '__PWA_CACHE_NAME__';
const NAVIGATE_NETWORK_TIMEOUT_MS = 1500;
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

  // SPA navigation: 1.5s network-race stale-while-revalidate fallback to cached index.html
  if (request.mode === 'navigate') {
    const networkFetch = fetch(request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches
          .open(CACHE_NAME)
          .then((cache) => cache.put('/index.html', copy))
          .catch(() => undefined);
      }
      return res;
    });

    // Keep the in-flight navigation fetch alive to refresh the cache even if timeout wins
    event.waitUntil(networkFetch.catch(() => undefined));

    event.respondWith(
      new Promise((resolve, reject) => {
        let settled = false;
        const timerId = setTimeout(() => {
          caches
            .match('/index.html')
            .then((cached) => {
              if (!settled && cached) {
                settled = true;
                resolve(cached);
              }
            })
            .catch(() => undefined);
        }, NAVIGATE_NETWORK_TIMEOUT_MS);

        networkFetch.then(
          (res) => {
            clearTimeout(timerId);
            if (!settled) {
              settled = true;
              resolve(res);
            }
          },
          (err) => {
            clearTimeout(timerId);
            if (!settled) {
              caches.match('/index.html').then(
                (cached) => {
                  if (!settled) {
                    settled = true;
                    if (cached) {
                      resolve(cached);
                    } else {
                      reject(err);
                    }
                  }
                },
                () => {
                  if (!settled) {
                    settled = true;
                    reject(err);
                  }
                }
              );
            }
          }
        );
      })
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
      caches.match(request).then(async (cached) => {
        if (cached) {
          const cachedContentType = (cached.headers.get('content-type') || '').toLowerCase();
          if (url.pathname.startsWith('/assets/') && cachedContentType.includes('text/html')) {
            await caches
              .open(CACHE_NAME)
              .then((cache) => cache.delete(request))
              .catch(() => undefined);
          } else {
            return cached;
          }
        }

        const res = await fetch(request);
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (url.pathname.startsWith('/assets/') && contentType.includes('text/html')) {
          return new Response('Stale asset not found', {
            status: 404,
            statusText: 'Not Found',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
        if (res.ok) {
          const copy = res.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => undefined);
        }
        return res;
      })
    );
  }
});
