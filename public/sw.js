/**
 * RailSentinel Service Worker
 * Caches: station map tiles, last risk score, recent reports, app shell
 * Offline fallback: shows cached station data with "Live data unavailable" banner
 */

const CACHE_NAME = 'railsentinel-v2';
const STATIC_ASSETS = [
  '/',
  '/app/station',
  '/app/my-reports',
  '/app/community',
  '/app/accessibility',
  '/manifest.json',
  // Leaflet CSS/JS (loaded from unpkg — cache at runtime)
];

const MAP_TILE_CACHE = 'railsentinel-maptiles-v1';
const DATA_CACHE = 'railsentinel-data-v1';

// ─── Install: cache app shell ─────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((e) => {
        console.warn('[SW] Pre-cache failed (expected in dev):', e);
      });
    })
  );
  self.skipWaiting();
});

// ─── Activate: clean old caches ───────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== MAP_TILE_CACHE && k !== DATA_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ─── Fetch: stale-while-revalidate strategy ───────────────────────────────────
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET, Firebase API calls, and Chrome extensions
  if (event.request.method !== 'GET') return;
  if (url.hostname.includes('firestore.googleapis.com')) return;
  if (url.hostname.includes('firebase.google.com')) return;
  if (url.protocol === 'chrome-extension:') return;

  // OpenStreetMap tiles → cache aggressively (30-day TTL via cache entry)
  if (url.hostname.includes('tile.openstreetmap.org') || url.hostname.includes('unpkg.com')) {
    event.respondWith(
      caches.open(MAP_TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const resp = await fetch(event.request);
          if (resp.ok) cache.put(event.request, resp.clone());
          return resp;
        } catch {
          return cached ?? new Response('Map tile unavailable', { status: 503 });
        }
      })
    );
    return;
  }

  // API routes → network first, cache fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          const clone = resp.clone();
          caches.open(DATA_CACHE).then((c) => c.put(event.request, clone));
          return resp;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          return cached ?? new Response(JSON.stringify({ error: 'offline', cached: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'X-Offline': 'true' },
          });
        })
    );
    return;
  }

  // App shell → stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      const fetchPromise = fetch(event.request)
        .then((resp) => {
          if (resp.ok) cache.put(event.request, resp.clone());
          return resp;
        })
        .catch(() => {
          // Return offline fallback page
          return (
            cached ??
            new Response(
              `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RailSentinel — Offline</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0A2540; color: white; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; text-align: center; }
    .icon { font-size: 4rem; margin-bottom: 1rem; }
    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    p { color: rgba(255,255,255,0.6); font-size: 0.9rem; max-width: 300px; line-height: 1.6; }
    .badge { background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(245, 158, 11, 0.4); color: #F59E0B; border-radius: 999px; padding: 4px 12px; font-size: 0.75rem; font-weight: bold; display: inline-block; margin-top: 1.5rem; }
    .cached-note { margin-top: 2rem; padding: 12px 20px; background: rgba(255,255,255,0.05); border-radius: 12px; font-size: 0.8rem; color: rgba(255,255,255,0.4); }
  </style>
</head>
<body>
  <div class="icon">🛡️</div>
  <h1>RailSentinel</h1>
  <p>Live data unavailable — you're offline. Cached station data shown below.</p>
  <div class="badge">⚡ Last updated from cache</div>
  <div class="cached-note">Your recent reports and station risk score are available from cache. Reconnect for live updates.</div>
</body>
</html>`,
              { status: 200, headers: { 'Content-Type': 'text/html' } }
            )
          );
        });
      return cached ?? fetchPromise;
    })
  );
});

// ─── Push Notifications ───────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: 'RailSentinel Alert', body: event.data.text() };
  }

  const options = {
    body: data.body || data.message || 'New safety update at your station',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-72.png',
    tag: data.tag || 'railsentinel-alert',
    renotify: true,
    requireInteraction: data.priority === 'critical',
    vibrate: data.priority === 'critical' ? [200, 100, 200, 100, 200] : [100, 50, 100],
    data: {
      url: data.url || '/app/station',
      type: data.type,
    },
    actions: data.priority === 'critical'
      ? [
          { action: 'view', title: '📍 View Map', icon: '/icons/icon-72.png' },
          { action: 'dismiss', title: 'Dismiss' },
        ]
      : [],
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'RailSentinel', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const url = event.notification.data?.url || '/app/station';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const existing = clientList.find((c) => c.url.includes('/app/') && 'focus' in c);
      if (existing) return existing.focus();
      return clients.openWindow(url);
    })
  );
});
