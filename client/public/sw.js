/* RibhLife service worker (PWA).
   Network-first navigation with an offline fallback page; static
   assets only are cached. NEVER caches API, auth, checkout, payment,
   admin, reseller, shop-owner or order responses, and never caches
   HTML — so a new deploy is never trapped behind stale pages. */
const CACHE = 'ribhlife-static-v1';
const PRECACHE = ['/offline.html', '/site.webmanifest',
  '/favicon-v3-192.png', '/favicon-v3-512.png',
  '/pwa-maskable-192.png', '/pwa-maskable-512.png',
  '/apple-touch-icon-v3.png'];
const NEVER_CACHE = ['/api/', '/admin', '/reseller', '/shop-owner',
  '/checkout', '/payment', '/login', '/register', '/dashboard',
  '/order', '/r/', '/go/', '/media/', '/uploads/'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(PRECACHE))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER_CACHE.some(p => url.pathname.startsWith(p))) return;

  if (request.mode === 'navigate') {
    /* Network-first: fresh HTML after every deploy; offline page
       only when the network really fails. */
    event.respondWith(fetch(request)
      .catch(() => caches.match('/offline.html')));
    return;
  }

  const isStatic = url.pathname.startsWith('/assets/')
    || /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|css|js)$/.test(url.pathname);
  if (!isStatic) return;
  event.respondWith(caches.match(request).then(cached => {
    const network = fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(() => cached);
    return cached || network;
  }));
});
