import { firebaseConfig } from './config.js';
export const KOLEKSI = ['panen', 'biaya', 'hutang', 'jadwal'];
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
export const modeCoba = !firebaseConfig.apiKey;

// ubah(state) dipanggil setiap kali data berubah; galat(pesan) bila penyimpanan ditolak.
export async function mulai(ubah, galat) {
  return modeCoba ? lokal(ubah, galat) : awan(ubah, galat);
}

function lokal(ubah, galat) {
  const K = 'simkasa-coba';
  let d = { panen: [], biaya: [], hutang: [], jadwal: [], kebun: { nama: 'Kebun Sawit', luas: 2, jarak: 14, anggota: [] } };
  try { d = { ...d, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch {}
  const s = { tahap: 'siap', email: null, pemilik: true, ...d };
  const simpan = () => {
    try { localStorage.setItem(K, JSON.stringify({ panen: s.panen, biaya: s.biaya, hutang: s.hutang, jadwal: s.jadwal, kebun: s.kebun })); }
    catch { galat('Penyimpanan di HP ini tidak tersedia. Catatan hilang saat halaman ditutup.'); }
    ubah(s);
  };
  ubah(s);
  return {
    tambah(k, v, id) { s[k] = [...s[k], { ...v, id: id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), hapus: false, dibuat: Date.now() }]; simpan(); },
    ubah(k, id, v) { s[k] = s[k].map(x => x.id === id ? { ...x, ...v, diubah: Date.now() } : x); simpan(); },
    kebun(v) { s.kebun = { ...s.kebun, ...v }; simpan(); }
  };
}

async function awan(ubah, galat) {
  const s = { tahap: 'muat', email: null, pemilik: false, kebun: null, panen: [], biaya: [], hutang: [], jadwal: [] };
  ubah(s);
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${FB}firebase-${n}.js`)));
  const app = A.initializeApp(firebaseConfig);
  const auth = U.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const akar = F.doc(db, 'kebun', 'utama');
  navigator.storage?.persist?.().catch(() => {});
  let lepas = [], dengar = false;
  const tolak = e => galat(e.code === 'permission-denied'
    ? 'Perubahan ditolak. Akun ini tidak punya izin, atau catatannya sudah dihapus.' : 'Gagal menyimpan: ' + (e.code || e.message));
  const putus = () => { lepas.forEach(f => f()); lepas = []; dengar = false; };

  function dengarkan() {
    if (dengar) return; dengar = true;
    for (const k of KOLEKSI) lepas.push(F.onSnapshot(F.collection(akar, k), { includeMetadataChanges: true }, q => {
      s[k] = q.docs.map(x => ({ ...x.data(), id: x.id, tunda: x.metadata.hasPendingWrites }));
      ubah(s);
    }, tolak));
  }
  U.onAuthStateChanged(auth, u => {
    putus();
    Object.assign(s, { email: u?.email?.toLowerCase() || null, kebun: null, panen: [], biaya: [], hutang: [], jadwal: [], tahap: u ? 'muat' : 'masuk' });
    ubah(s);
    if (!u) return;
    lepas.push(F.onSnapshot(akar, { includeMetadataChanges: true }, q => {
      if (q.exists()) {
        s.kebun = q.data(); s.pemilik = s.kebun.pemilik === s.email; s.tahap = 'siap';
        dengarkan();
      } else s.tahap = q.metadata.fromCache ? 'butuhInternet' : 'kebunBaru';
      ubah(s);
    }, e => { s.tahap = e.code === 'permission-denied' ? 'ditolak' : 'butuhInternet'; ubah(s); }));
  });
  // Penulisan sengaja tidak ditunggu: tanpa sinyal, Firestore menyimpannya di HP lalu mengirim sendiri.
  return {
    masuk: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
    keluar: () => U.signOut(auth),
    token: () => auth.currentUser.getIdToken(),
    tambah(k, v, id) { F.setDoc(id ? F.doc(akar, k, id) : F.doc(F.collection(akar, k)), { ...v, hapus: false, oleh: s.email, dibuat: Date.now() }).catch(tolak); },
    ubah(k, id, v) { F.updateDoc(F.doc(akar, k, id), { ...v, diubahOleh: s.email, diubah: Date.now() }).catch(tolak); },
    kebun(v) { F.setDoc(akar, s.kebun ? v : { ...v, pemilik: s.email }, { merge: true }).catch(tolak); }
  };
}
