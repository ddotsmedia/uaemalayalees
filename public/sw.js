// UAE Malayalees service worker: installable app shell and web push alerts.
// Pages are always fetched from the network so members never see stale content.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => event.respondWith(fetch(event.request)));

self.addEventListener('push', event => {
  let data = { title: 'UAE Malayalees', body: 'You have a new update', url: '/alerts' };
  try {
    data = { ...data, ...event.data.json() };
  } catch (e) {
    // Malformed payloads fall back to the default text.
  }
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: '/icon.svg', data: { url: data.url } }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/alerts';
  event.waitUntil(self.clients.openWindow(url));
});
