// Minimal web-push service worker for the Secret Sushi Kitchen admin panel.
// Registered from src/lib/push.ts; messages arrive from the Supabase Edge
// Function `notify-new-order`.

self.addEventListener('install', () => {
  // Activate immediately so a fresh deploy picks up pushes right away.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Secret Sushi Kitchen';
  const body = data.body || 'New order in the kitchen!';
  const tag = data.tag || 'sora-new-order';
  const url = data.url || '/#kitchen';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag,
      renotify: true,
      data: { url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/#kitchen';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus an already-open kitchen window instead of spawning duplicates.
      for (const client of clientList) {
        if (client.url.includes('/#kitchen') && 'focus' in client) {
          return client.focus();
        }
      }
      // Fall back to any window of this origin, then open a fresh one.
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
