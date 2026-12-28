// Courter's offline helper (a "service worker"). The browser runs it in the background once the
// site has been opened from a real web address. It keeps a copy of every page you open, so:
//   - quizzes you've opened before load instantly and work with no signal;
//   - the copy is refreshed in the background whenever you're online.
// The build stamps a new version below each time anything changes; phones then drop the old copies.
const CACHE = 'courter-__VERSION__';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('courter-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Fetch a fresh copy and save it; meanwhile answer from the saved copy if there is one.
  const fresh = fetch(req).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(req, res.clone());
    return res;
  });
  e.respondWith(caches.match(req, { ignoreSearch: true })
    .then(saved => saved || fresh)
    .catch(() => caches.match('./index.html')));
  e.waitUntil(fresh.catch(() => {}));
});
