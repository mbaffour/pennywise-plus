const CACHE = 'pennywise-v41-summary';
const ASSETS = [
  './', './index.html', './style.css', './app.js', './gamify.js', './receipt.js', './sorter.js', './repeat.js', './owed.js', './receipt.css', './ask.js', './statement.js', './finance-import.js', './charts.js', './charts.css', './art.js', './fun.js', './challenge.js', './carry.js', './undo.js', './fun.css', './art.css', './icons.js', './manifest.json', './logo.png',
  './vendor/inter-latin.woff2', './vendor/inter-latin-ext.woff2',
  './art/coin-penny.webp', './art/coin-nickel.webp', './art/coin-dime.webp', './art/coin-quarter.webp', './art/coin-half-dollar.webp', './art/coin-silver-dollar.webp', './art/coin-gold-eagle.webp', './art/coin-platinum.webp', './art/medal-bronze.webp', './art/medal-silver.webp', './art/medal-gold.webp', './art/medal-platinum.webp',
  './art/page-pig.webp', './art/page-bag.webp', './art/page-lens.webp', './art/page-story.webp', './art/page-wand.webp', './art/page-box.webp', './art/page-gear.webp', './art/page-cup.webp',
  './art/jar-0.webp', './art/jar-1.webp', './art/jar-2.webp', './art/jar-3.webp', './art/jar-4.webp', './art/jar-5.webp', './art/jar-6.webp', './art/jar-7.webp', './art/jar-8.webp', './art/jar-9.webp', './art/jar-10.webp',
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
