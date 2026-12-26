// Foto nota: dikecilkan, disimpan di HP, lalu dikirim ke Google Drive saat ada sinyal.
import { fotoUrl } from './config.js';
export const fotoAktif = !!fotoUrl;
const db = () => new Promise((ya, tidak) => {
  const r = indexedDB.open('simkasa-foto', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('antre', { keyPath: 'kunci' });
  r.onsuccess = () => ya(r.result); r.onerror = () => tidak(r.error);
});
const jalan = async (mode, f) => { const d = await db(); try { return await new Promise((ya, tidak) => { const t = d.transaction('antre', mode), q = f(t.objectStore('antre')); t.oncomplete = () => ya(q.result); t.onerror = t.onabort = () => tidak(t.error); }); } finally { d.close(); } };
export const antrean = () => fotoAktif ? jalan('readonly', s => s.getAll()).catch(() => []) : Promise.resolve([]);
export async function kecilkan(file) {
  const g = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(g.width, g.height)), c = document.createElement('canvas');
  c.width = Math.round(g.width * k); c.height = Math.round(g.height * k);
  c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); g.close();
  return new Promise((ya, tidak) => c.toBlob(b => b ? ya(b) : tidak(Error('foto')), 'image/jpeg', .82));
}
export async function antrekan(panenId, tanggal, berat, blob) {
  // Foto baru menggantikan foto lama yang belum terkirim untuk panen yang sama.
  for (const a of await antrean()) if (a.panenId === panenId) await jalan('readwrite', s => s.delete(a.kunci));
  await jalan('readwrite', s => s.put({ kunci: `${panenId}-${Date.now().toString(36)}`, panenId, tanggal, berat, blob }));
}
const base64 = b => new Promise((ya, tidak) => { const r = new FileReader(); r.onload = () => ya(r.result.split(',')[1]); r.onerror = tidak; r.readAsDataURL(b); });
let sibuk = false;
// Mengembalikan pesan galat bila server menolak; gangguan jaringan dibiarkan untuk dicoba lagi nanti.
export async function kirim(token, berhasil) {
  if (!fotoAktif || sibuk || !navigator.onLine) return; sibuk = true;
  try {
    for (const a of await antrean()) {
      const r = await fetch(fotoUrl, { method: 'POST', body: JSON.stringify({ token: await token(), kunci: a.kunci, tanggal: a.tanggal, berat: a.berat, data: await base64(a.blob) }) });
      const j = await r.json();
      if (!j.ok) return `Foto nota belum terkirim (${j.galat}).`;
      berhasil(a.panenId, j.id);
      await jalan('readwrite', s => s.delete(a.kunci));
    }
  } catch {} finally { sibuk = false; }
}
