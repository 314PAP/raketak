const STATIC_VERSION = '2026-12-23-v12';
const BUILD_TOKEN = '__BUILD_VERSION__';
const APP_VERSION = BUILD_TOKEN.startsWith('__') ? STATIC_VERSION : BUILD_TOKEN;
const CACHE_NAME = `raketak-cache-${APP_VERSION}`;

const PRECACHE_REL = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './firebase-applet-config.json',
  './icons/icon.svg',
  './icons/pwa-192.png',
  './icons/pwa-512.png',
  './icons/pwa-maskable-512.png',
  './icons/apple-touch-icon.png',
  './src/main.js',
  './src/engine/achievements.js',
  './src/engine/audio.js',
  './src/engine/backgrounds.js',
  './src/engine/bosses.js',
  './src/engine/combat.js',
  './src/engine/constants.js',
  './src/engine/controller.js',
  './src/engine/draw-bosses.js',
  './src/engine/draw-entities.js',
  './src/engine/draw-projectiles.js',
  './src/engine/entities.js',
  './src/engine/firebase-lb.js',
  './src/engine/hud-lb.js',
  './src/engine/hud.js',
  './src/engine/input.js',
  './src/engine/particles.js',
  './src/engine/progression.js',
  './src/engine/pwa.js',
  './src/engine/renderer.js',
  './src/engine/sector-fx.js',
  './src/engine/simulation.js',
  './src/engine/sprites.js',
  './src/engine/waves.js',
  './src/engine/weapons.js',
];

const resolveUrls = () => PRECACHE_REL.map((rel) => new URL(rel, self.location).href);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const hadBrokenLegacyCache = keys.includes('raketak-cache-__BUILD_VERSION__');
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(
      resolveUrls().map((url) =>
        cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
      )
    );
    if (hadBrokenLegacyCache) {
      await self.skipWaiting();
    }
  })());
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
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('/sw.js')) return;

  const indexHref = new URL('./index.html', self.location).href;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(indexHref, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(indexHref))
    );
    return;
  }

  // Network-first for code, styles, and manifest so HTML/JS/CSS never fall out of sync on static hosts.
  const isAssetCode = /\.(js|css|html|webmanifest|json)$/i.test(url.pathname);
  if (isAssetCode) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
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
