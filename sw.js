const APP_VERSION = '__BUILD_VERSION__';
const CACHE_NAME = `raketak-cache-${APP_VERSION}`;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/styles.css',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/pwa-192.png',
  '/icons/pwa-512.png',
  '/icons/pwa-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/src/main.js',
  '/src/engine/achievements.js',
  '/src/engine/audio.js',
  '/src/engine/backgrounds.js',
  '/src/engine/bosses.js',
  '/src/engine/combat.js',
  '/src/engine/constants.js',
  '/src/engine/controller.js',
  '/src/engine/draw-bosses.js',
  '/src/engine/draw-entities.js',
  '/src/engine/draw-projectiles.js',
  '/src/engine/entities.js',
  '/src/engine/input.js',
  '/src/engine/particles.js',
  '/src/engine/progression.js',
  '/src/engine/pwa.js',
  '/src/engine/renderer.js',
  '/src/engine/sector-fx.js',
  '/src/engine/simulation.js',
  '/src/engine/sprites.js',
  '/src/engine/waves.js',
  '/src/engine/weapons.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('/index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
