/**
 * RentEase – Service Worker (sw.js)
 * Enables offline use + "Add to Home Screen" / PWA install.
 * Cache-first strategy for static assets, network-first for cloud sync.
 */

const CACHE_NAME  = 'rentease-v2';
const SYNC_HOSTS  = ['jsonblob.com', 'json.extendsclass.com', 'firebaseio.com', 'googleapis.com'];

const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './security.js',
  './sync.js',
  './firebase-config.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// ── Install: cache all static assets ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: remove old caches ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Fetch: smart routing ──
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Network-first for cloud sync APIs (always want fresh data)
  if (SYNC_HOSTS.some(h => url.hostname.includes(h))) {
    event.respondWith(
      fetch(event.request)
        .catch(() => new Response('{"error":"offline"}', {
          headers: { 'Content-Type': 'application/json' }
        }))
    );
    return;
  }

  // Network-first for Google Fonts (fresh, fall back to cache)
  if (url.hostname.includes('fonts.google') || url.hostname.includes('fonts.gstatic')) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-first for all other requests (app shell)
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(res => {
        // Cache fresh responses for static files
        if (res.ok && event.request.method === 'GET') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return res;
      }).catch(() => {
        // Offline fallback: return the cached index.html for navigation requests
        if (event.request.destination === 'document') {
          return caches.match('./index.html');
        }
      });
    })
  );
});

// ── Background Sync placeholder (for future offline write queuing) ──
self.addEventListener('sync', event => {
  if (event.tag === 'sync-rooms') {
    // Future: flush queued writes when back online
    console.log('[SW] Background sync triggered');
  }
});
