/* Eisenlog – Offline-Speicher für die App-Dateien.
   Bei jeder neuen Version VERSION hochzählen, dann holt sich das iPhone die neuen Dateien. */
const VERSION = 'eisenlog-4.2.0';
const FILES = ['./', 'index.html', 'app.css', 'logic.js', 'app.js', 'food.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', ev => {
  // ?v= sorgt dafür, dass GitHub nie eine alte Datei aus seinem Zwischenspeicher mitliefert
  ev.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(u => fetch(new Request(`${u}?v=${VERSION}`, { cache: 'reload' }))
    .then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); })))));
});
self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', ev => { if (ev.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    ev.respondWith(caches.match('index.html', { ignoreSearch: true }).then(r => r || fetch(req)));
    return;
  }
  ev.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
