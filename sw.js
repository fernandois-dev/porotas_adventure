const CACHE = 'porota-v18';
const FILES = ['./', 'index.html', 'game.js', 'red.js', 'fx.js', 'fluido.js', 'historia.js', 'personajes.js', 'memorice.js', 'portada.js', 'fredoka-600.woff2', 'fredoka-700.woff2', 'sim.js', 'peerjs.min.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'sticker-conejo.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Primero la red (para recibir arreglos al tiro); si no hay internet, lo guardado.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
