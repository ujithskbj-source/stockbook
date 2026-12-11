/* Stockbook offline support. Change VERSION whenever app files change so phones pick up the update. */
const VERSION = 'stockbook-v7';
const FILES = ['./', './index.html', './app.js', './cse-companies.js', './styles.css', './manifest.webmanifest', './stockbook-icon.png',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first (so updates and today's prices arrive when online), falling back to the saved copy when offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // prices.json is asked for with a ?t=... cache-buster; keep just one saved copy of it.
  const key = url.pathname.endsWith('/prices.json') ? new Request(url.origin + url.pathname) : e.request;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(key, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
