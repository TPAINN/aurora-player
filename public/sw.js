const CACHE = 'aurora-shell-v4';
// Every deploy adds new hashed files; keep the recent ones, not all of them.
const MAX_ASSETS = 60;
async function keepAsset(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const assets = (await cache.keys()).filter(item => new URL(item.url).pathname.startsWith('/assets/'));
  await Promise.all(assets.slice(0, -MAX_ASSETS).map(item => cache.delete(item)));
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['/', '/favicon.svg', '/favicon-32.png', '/favicon.ico', '/apple-touch-icon.png', '/manifest.webmanifest'])));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('aurora-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put('/', copy))); }
      return response;
    }).catch(() => caches.match('/')));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      // A page served in place of a missing file must never be remembered as that file.
      if (response.ok && !response.headers.get('content-type')?.includes('text/html')) event.waitUntil(keepAsset(event.request, response.clone()));
      return response;
    })));
  }
});
