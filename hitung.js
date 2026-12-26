// Semua rumus ada di sini. Total tidak pernah disimpan, selalu dihitung dari catatan.
export const aktif = l => l.filter(x => !x.hapus);
export const jual = p => (p.berat || 0) * (p.harga || 0);
export const terima = p => jual(p) - (p.potongan || 0);
export const jumlahHutang = h => h.jenis === 'pinjam' ? (h.banyak || 1) * (h.satuan || 0) : (h.jumlah || 0);
// Pinjaman untuk kebun adalah biaya pada hari belanja; cicilannya bukan biaya.
export const biayaSemua = d => [
  ...aktif(d.biaya).map(b => ({ ...b, dari: 'biaya' })),
  ...aktif(d.hutang).filter(h => h.jenis === 'pinjam' && h.untuk === 'kebun')
    .map(h => ({ id: h.id, tanggal: h.tanggal, dibuat: h.dibuat, tunda: h.tunda, kategori: h.kategori, jumlah: jumlahHutang(h), ket: h.ket, dari: 'hutang' }))
];
export const sisaHutang = d =>
  aktif(d.hutang).reduce((s, h) => s + (h.jenis === 'pinjam' ? 1 : -1) * jumlahHutang(h), 0)
  - aktif(d.panen).reduce((s, p) => s + (p.potongan || 0), 0);
export const ringkas = (d, tahun) => {
  const di = x => x.tanggal.startsWith(tahun + '-');
  const p = aktif(d.panen).filter(di);
  const masuk = p.reduce((s, x) => s + jual(x), 0);
  const keluar = biayaSemua(d).filter(di).reduce((s, x) => s + x.jumlah, 0);
  return { masuk, keluar, laba: masuk - keluar, berat: p.reduce((s, x) => s + (x.berat || 0), 0), kali: p.length };
};
export const isoLokal = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
export const tambahHari = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoLokal(new Date(y, m - 1, d + n)); };
export const angka = s => { const x = String(s ?? '').replace(/\D/g, ''); return x ? Number(x) : null; };
