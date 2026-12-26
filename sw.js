// Menyimpan satu versi utuh aplikasi di HP. Versi baru dipasang lengkap dulu, baru menggantikan yang lama,
// sehingga berkas lama dan baru tidak pernah tercampur. Naikkan versi dengan: sh versi.sh 12
const NAMA = 'simkasa-13';
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
const MILIK = ['./', 'index.html', 'app.js', 'data.js', 'hitung.js', 'excel.js', 'foto.js', 'grafik.js', 'config.js', 'manifest.webmanifest', 'logo-192.png'];
const LUAR = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => FB + f);
self.addEventListener('install', e => e.waitUntil(caches.open(NAMA)
  .then(c => Promise.all([c.addAll(MILIK.map(u => new Request(u, { cache: 'reload' }))), c.addAll(LUAR)])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('simkasa-13') && n !== NAMA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url, milik = u.startsWith(self.registration.scope);
  if (e.request.method !== 'GET' || !(milik || u.startsWith(FB))) return;
  e.respondWith(caches.open(NAMA).then(c => c.match(e.request, { ignoreSearch: milik })).then(ada => ada || fetch(e.request)));
});
