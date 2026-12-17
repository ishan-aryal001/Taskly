// Service worker: receives Web Push messages from the backend and shows them as notifications,
// even when the app page is closed. Registered by js/notifications.js.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const VIBRATION = { off: [], low: [100], medium: [200, 100, 200], high: [400, 150, 400, 150, 400] };

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Taskly', body: event.data ? event.data.text() : '' };
  }
  const options = {
    body: data.body || '',
    tag: data.tag || 'taskly',
    icon: 'assets/icons/icon-192.png',
    badge: 'assets/icons/favicon-32.png',
    vibrate: VIBRATION[data.vibration] || VIBRATION.medium,
    silent: data.sound === false, // "Sound" setting off = silent notification
    renotify: true,
    data: { url: data.url || 'app.html' }
  };
  event.waitUntil(self.registration.showNotification(data.title || 'Taskly', options));
});

// Clicking a notification focuses the app (or opens it).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || 'app.html', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
