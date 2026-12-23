const CACHE = 'pennywise-v7-charts';
const ASSETS = [
  './', './index.html', './style.css', './app.js', './gamify.js', './receipt.js', './receipt.css', './charts.js', './charts.css', './icons.js', './manifest.json', './logo.png',
  './vendor/inter-latin.woff2', './vendor/inter-latin-ext.woff2',
];

// The receipt reader is 7 MB and rarely changes, so it is stored on first use, in a
// cache of its own that an update to the app leaves alone.
const READER = 'pennywise-reader-1';

self.addEventListener('install', e => {
  // Cache each asset independently so one failed request (e.g. a cross-origin
  // CDN that is offline) does not abort the entire precache like addAll would.
  // `reload` skips the browser's HTTP cache: GitHub Pages sends max-age=600, so
  // a plain add() can write the previous release's files into the new cache.
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.allSettled(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' }))))
  ).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => /^pennywise-v\d/.test(k) && k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
      if (res.ok) {
        const clone = res.clone();
        caches.open(e.request.url.includes('/vendor/ocr/') ? READER : CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => cached))
  );
});
