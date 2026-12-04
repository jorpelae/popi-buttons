// Offline support: everything is cached on first visit, then served from the cache and
// refreshed in the background (so an update shows up the second time the app is opened).
const CACHE = 'popi-141e5719';

const SHELL = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.webmanifest',
  'sounds.json',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  ...Array.from({ length: 10 }, (_, i) => `img/button_${i}.png`),
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    const files = await (await fetch('sounds.json', { cache: 'no-cache' })).json();
    await cache.addAll(files.map((f) => 'sounds/' + encodeURIComponent(f)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const refresh = fetch(req)
      .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
      .catch(() => hit);
    if (hit) { event.waitUntil(refresh); return hit; }
    return refresh;
  })());
});
