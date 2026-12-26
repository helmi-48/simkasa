// Menyimpan berkas aplikasi di HP supaya bisa dibuka tanpa sinyal.
const NAMA = 'simkasa-10';
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const BERKAS = ['./', 'index.html', 'app.js', 'data.js', 'hitung.js', 'excel.js', 'foto.js', 'grafik.js', 'config.js', 'manifest.webmanifest', 'logo-192.png',
  FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAMA).then(c => c.addAll(BERKAS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('simkasa-') && n !== NAMA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url, milik = u.startsWith(self.registration.scope);
  if (e.request.method !== 'GET' || !(milik || u.startsWith(FB))) return;
  e.respondWith(caches.open(NAMA).then(async c => {
    const ada = await c.match(e.request, { ignoreSearch: milik });
    if (ada && !milik) return ada;
    const baru = fetch(e.request, milik ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (ada) { e.waitUntil(baru.catch(() => {})); return ada; }
    return baru;
  }));
});
