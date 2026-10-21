/**
 * Park-N-Go Service Worker — Web Push Notifications
 * ===================================================
 * Handles background push notifications and offline caching.
 * Install via: navigator.serviceWorker.register('/sw.js')
 */

const CACHE_NAME = 'parkingo-v3';
const STATIC_ASSETS = ['/', '/index.html', '/vite.svg'];

/* ── Install: Cache static assets safely ──────────────────── */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const asset of STATIC_ASSETS) {
        try {
          await cache.add(asset);
        } catch (err) {
          // Ignore individual missing asset errors gracefully
        }
      }
    })
  );
  self.skipWaiting();
});

/* ── Activate: Clean old caches ───────────────────────────── */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

/* ── Fetch: Serve from cache when offline ─────────────────── */
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/') || event.request.url.includes(':8000')) return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

/* ── Push: Receive & display push notification ─────────────── */
self.addEventListener('push', (event) => {
  let data = { title: 'Park-N-Go 🅿️', body: 'You have a new notification!', icon: '/favicon.ico' };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/favicon.ico',
    badge: '/favicon.ico',
    tag: data.tag || 'parkingo-notif',
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: data.data?.link || '/', ...data.data },
    actions: [
      { action: 'view',    title: 'View Details', icon: '/favicon.ico' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

/* ── NotificationClick: Open the app on click ─────────────── */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});