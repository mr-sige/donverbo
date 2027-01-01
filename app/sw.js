// Service worker: makes DonVerbo work offline.
// Everything is cached on install. Afterwards:
//  - app files (HTML, JS, CSS, icons): network first, so a new deploy shows at once; the cache is the
//    fallback when offline or when the network takes longer than 3 s.
//  - the verb data (5 MB): cache first, refreshed in the background (the next visit gets the update).
// Change VERSION only when the list of files changes.
const VERSION = 'donverbo-v5';
const FILES = [
  './',
  'index.html',
  'about.html',
  'practice.html',
  'tenses.html',
  'themes.html',
  'css/style.css',
  'js/app.js',
  'js/analytics.js',
  'js/search.js',
  'js/render.js',
  'js/guide.js',
  'js/practice.js',
  'js/quiz.js',
  'js/switcher.js',
  'js/theme.js',
  'js/themes.js',
  'js/lib/cells.js',
  'js/lib/data.js',
  'js/lib/dom.js',
  'js/lib/guide.js',
  'js/lib/irregular.js',
  'js/lib/lookup.js',
  'js/lib/spanish.js',
  'js/lib/tenses.js',
  'js/lib/themes.js',
  'data/verbs.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const NETWORK_TIMEOUT = 3000;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // Navigations (any #hash) all use the app page.
    const key = req.mode === 'navigate' && !new URL(req.url).pathname.endsWith('.html')
      ? new URL('index.html', self.registration.scope).href : req;
    const cached = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) cache.put(key, res.clone());
      return res;
    });

    if (new URL(req.url).pathname.endsWith('/data/verbs.json')) {
      if (cached) {
        event.waitUntil(fresh.catch(() => {}));
        return cached;
      }
      return fresh;
    }
    if (!cached) return fresh;
    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT));
    return Promise.race([fresh.catch(() => cached), timeout]);
  })());
});
