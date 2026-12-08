// Service Worker der Schach-Akademie (übernommen aus Mikas Fassung).
// Startseite: zuerst aus dem Netz (immer aktuell), ohne Netz aus dem Speicher. Icons: aus dem Speicher.
// Firebase-Anfragen laufen an anderen Server und werden nicht angefasst.
const prefix = 'schach-akademie-';
const cacheName = prefix + '2674f8fcdf60de9d';
const scope = new URL(self.registration.scope);
const url = (path) => new URL(path, scope).href;
const shell = url('index.html');
const assets = ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'].map(url);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll([shell, ...assets].map((asset) => new Request(asset, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const address = new URL(req.url);
  if (req.method !== 'GET' || address.origin !== scope.origin || !address.href.startsWith(scope.href)) return;
  if (req.mode === 'navigate' && (address.pathname === scope.pathname || address.pathname === new URL(shell).pathname)) {
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(cacheName).then((c) => c.put(shell, copy)); }
      return res;
    }).catch(() => caches.match(shell, { cacheName })));
  } else if (assets.includes(req.url)) {
    event.respondWith(caches.match(req, { cacheName }).then((cached) => cached || fetch(req)));
  }
});

// Echte Push-Nachricht vom Push-Server (kommt auch, wenn die App geschlossen ist).
self.addEventListener('push', (event) => {
  let msg = {};
  try { msg = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil(self.registration.showNotification(msg.title || '♟ Schach-Akademie', {
    body: msg.body || 'Neuigkeit in der Familien-Lobby', tag: msg.tag || 'schach', renotify: true,
    icon: url('icon-192.png'), badge: url('icon-192.png'), vibrate: [200, 100, 200],
  }));
});

// Tippen auf eine Benachrichtigung (z. B. „… fordert dich heraus“) holt die App nach vorn oder öffnet sie.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => c.url.startsWith(scope.href));
    return open ? open.focus() : self.clients.openWindow(scope.href + '#lobby');
  }));
});
