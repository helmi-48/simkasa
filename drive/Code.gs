// Penerima foto nota SIMKASA. Berjalan di akun pemilik dan hanya bisa menyentuh berkas yang dibuatnya sendiri.
const PROYEK = 'simkasa';
const MAKS = 6 * 1024 * 1024; // panjang base64

function doPost(e) {
  try {
    const m = JSON.parse(e.postData.contents);
    if (!anggota(m.token)) return balas({ ok: false, galat: 'ditolak' });
    if (!/^[\w-]{6,80}$/.test(m.kunci) || !/^\d{4}-\d\d-\d\d$/.test(m.tanggal) || typeof m.data !== 'string' || m.data.length > MAKS)
      return balas({ ok: false, galat: 'isi tidak sah' });
    const isi = Utilities.base64Decode(m.data);
    if ((isi[0] & 255) !== 0xff || (isi[1] & 255) !== 0xd8) return balas({ ok: false, galat: 'bukan JPEG' });
    const kunci = LockService.getScriptLock();
    kunci.waitLock(25000);
    try {
      // Kiriman ulang dengan kunci sama tidak membuat berkas ganda.
      const ada = Drive.Files.list({ q: `appProperties has { key='kunci' and value='${m.kunci}' } and trashed=false`, fields: 'files(id)' }).files;
      if (ada && ada.length) return balas({ ok: true, id: ada[0].id });
      const tahun = map(m.tanggal.slice(0, 4), map('SIMKASA Nota', 'root'));
      const kg = /^\d{1,6}$/.test(String(m.berat)) ? `_${m.berat}kg` : '';
      const b = Drive.Files.create({ name: `${m.tanggal}_nota${kg}.jpg`, parents: [tahun], appProperties: { kunci: m.kunci } },
        Utilities.newBlob(isi, 'image/jpeg'), { fields: 'id' });
      return balas({ ok: true, id: b.id });
    } finally { kunci.releaseLock(); }
  } catch (g) {
    console.error(g);
    return balas({ ok: false, galat: /quota/i.test(String(g)) ? 'Google Drive pemilik penuh' : 'gagal' });
  }
}

// Aturan Firestore yang memutuskan: hanya email terdaftar yang bisa membaca dokumen kebun.
function anggota(token) {
  if (typeof token !== 'string' || token.length < 100) return false;
  const r = UrlFetchApp.fetch(`https://firestore.googleapis.com/v1/projects/${PROYEK}/databases/(default)/documents/kebun/utama?mask.fieldPaths=nama`,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200;
}

function map(nama, induk) {
  const s = PropertiesService.getScriptProperties(), k = 'map_' + nama, id = s.getProperty(k);
  if (id) try { if (!Drive.Files.get(id, { fields: 'trashed' }).trashed) return id; } catch (g) {}
  const b = Drive.Files.create({ name: nama, mimeType: 'application/vnd.google-apps.folder', parents: [induk] }, null, { fields: 'id' });
  s.setProperty(k, b.id);
  return b.id;
}

const balas = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
