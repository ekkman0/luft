// Always asks the network first, so an update is never stuck behind an old copy. The cache is for when there's no connection.
const CACHE = 'luft-5';
const SHELL = ['/', '/css/app.css', '/js/app.js', '/icon.svg', '/fonts/figtree-latin-wght-normal.woff2',
  ...[...'wb'].flatMap((c) => [...'PNBRQK'].map((p) => `/pieces/luft/${c}${p}.svg`))];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /^\/(api|auth|live)(\/|$)/.test(url.pathname)) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' && (await caches.match('/'))) || Response.error()));
});
