// AXTO — service worker ringan (pemilik, 2 Des 2026: „Buatkan app agar axto bisa di install di semua device“).
// Halaman SELALU dari jaringan (tidak pernah basi setelah deploy); bila luring → /luring.html. Hanya aset tetap (font,
// logo, logo koleksi) yang di-cache. Tidak menyimpan data pengguna, tidak menyentuh API, wallet, atau pemutar NFT.
const V = 'axto-app-v1';
const TETAP = /^\/(fonts|brand|koleksi)\/|^\/(logo-192|logo-512|logo-maskable-512|apple-touch-icon)\.png$/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.add(new Request('/luring.html', { cache: 'reload' }))).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('axto-app-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).catch(async () => (await caches.match('/luring.html')) ?? Response.error()));
    return;
  }
  if (TETAP.test(u.pathname)) {
    e.respondWith(caches.open(V).then(async (c) => (await c.match(r)) ?? fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })));
  }
});
