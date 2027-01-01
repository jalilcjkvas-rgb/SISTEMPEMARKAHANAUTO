// Menyimpan paparan portal sahaja. Markah dan log masuk tidak pernah disimpan di sini.
const SIMPANAN = 'markah-v1';
const FAIL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'aset/tema.webp', 'aset/ikon.svg', 'aset/ikon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(SIMPANAN).then(c => c.addAll(FAIL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('markah-') && n !== SIMPANAN).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Internet dahulu supaya versi terbaharu sentiasa digunakan; simpanan hanya jika tiada internet
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const s = r.clone(); e.waitUntil(caches.open(SIMPANAN).then(c => c.put(e.request, s))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
