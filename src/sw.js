// Courter service worker. build.js replaces __VERSION__ with a hash of everything in docs/,
// so every change to the site gets a new cache name and the old cache is cleaned up.
const CACHE = 'courter-__VERSION__';

// The app shell: enough to open the home page offline. Quiz pages are big (up to ~1 MB each),
// so they are not stored up front; each one is kept the first time you open it.
const SHELL = [
  './', 'index.html', 'courter.css', 'manifest.webmanifest',
  'fonts/outfit-latin-wght.woff2',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

// Only keep good, same-site responses.
const cacheable = res => res && res.status === 200 && res.type === 'basic';

// Install: store the app shell, then take over without waiting for old tabs to close.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// Activate: delete the caches of older versions, then control the open pages right away.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n.startsWith('courter-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Pages: try the network first, so updates show up. If we already have a saved copy of this page and the network
// takes more than 4 seconds, show the saved copy instead. If we have no copy, keep waiting for the network,
// because showing the home page when you tapped a quiz would be worse than a slow load.
// Only when the network really fails (offline or error) and there is no copy do we fall back to the home page.
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  // Fetch, and keep a copy of good responses (this carries on even after we gave up waiting).
  const fresh = fetch(request).then(res => {
    if (cacheable(res)) cache.put(request, res.clone());
    return res;
  });
  try {
    if (!saved) return await fresh;
    const timeout = new Promise(resolve => setTimeout(() => resolve(saved), 4000));
    return await Promise.race([fresh, timeout]);
  } catch (err) {
    return saved || (await cache.match('index.html')) || Response.error();
  }
}

// Everything else (css, font, flags, icons): use the saved copy, or fetch it and save it for next time.
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request));
});
