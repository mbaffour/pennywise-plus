const CACHE = 'pennywise-v4-rank';
const ASSETS = [
  './', './index.html', './style.css', './app.js', './gamify.js', './icons.js', './manifest.json', './logo.png',
  './vendor/chart.umd.js', './vendor/inter-latin.woff2', './vendor/inter-latin-ext.woff2',
];

self.addEventListener('install', e => {
  // Cache each asset independently so one failed request (e.g. a cross-origin
  // CDN that is offline) does not abort the entire precache like addAll would.
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.allSettled(ASSETS.map(a => c.add(a)))
  ).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k.startsWith('pennywise-') && k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
      if (res.ok) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => cached))
  );
});
