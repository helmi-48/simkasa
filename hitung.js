// Semua rumus ada di sini. Total tidak pernah disimpan, selalu dihitung dari catatan.
export const aktif = l => l.filter(x => !x.hapus);
export const jual = p => (p.berat || 0) * (p.harga || 0);
export const terima = p => jual(p) - (p.potongan || 0) - (p.om || 0);
export const jumlahHutang = h => h.jenis === 'pinjam' ? (h.banyak || 1) * (h.satuan || 0) : (h.jumlah || 0);
// Pinjaman untuk kebun adalah biaya pada hari belanja; cicilannya bukan biaya.
export const biayaSemua = d => [
  ...aktif(d.biaya).map(b => ({ ...b, dari: 'biaya' })),
  ...aktif(d.hutang).filter(h => h.jenis === 'pinjam' && h.untuk === 'kebun')
    .map(h => ({ id: h.id, tanggal: h.tanggal, dibuat: h.dibuat, tunda: h.tunda, kategori: h.kategori, jumlah: jumlahHutang(h), ket: h.ket, dari: 'hutang' })),
  // Om dipotong toko dari penjualan dan tidak mengurangi bon, jadi dihitung sebagai biaya.
  ...aktif(d.panen).filter(p => p.om).map(p => ({ id: p.id, tanggal: p.tanggal, dibuat: p.dibuat, tunda: p.tunda, kategori: 'om', jumlah: p.om, panenId: p.id, ket: 'Dipotong di nota', dari: 'panen' }))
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
const hariKe = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const urut = (a, b) => a.tanggal.localeCompare(b.tanggal) || (a.dibuat || 0) - (b.dibuat || 0);
export const rekap = (d, tahun) => {
  const di = x => x.tanggal.startsWith(tahun + '-'), jml = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const semua = aktif(d.panen).sort(urut).map((p, i, l) => ({ ...p, jarak: i ? hariKe(p.tanggal) - hariKe(l[i - 1].tanggal) : null, sebelum: l[i - 1]?.tanggal }));
  const panen = semua.filter(di), timbang = panen.filter(p => p.berat), biaya = biayaSemua(d).filter(di);
  const berat = jml(timbang, p => p.berat), masuk = jml(timbang, jual);
  const bulan = [...new Set([...panen, ...biaya].map(x => x.tanggal.slice(0, 7)))].sort().map(b => {
    const p = panen.filter(x => x.tanggal.startsWith(b)), k = jml(biaya.filter(x => x.tanggal.startsWith(b)), x => x.jumlah), m = jml(p, jual);
    return { bulan: b, kali: p.length, berat: jml(p, x => x.berat || 0), masuk: m, keluar: k, hasil: m - k };
  });
  const kategori = Object.entries(biaya.reduce((o, b) => { const k = b.kategori || 'lain'; o[k] = (o[k] || 0) + b.jumlah; return o; }, {})).sort((a, b) => b[1] - a[1]);
  let sisa = 0;
  const mutasi = [...aktif(d.hutang).map(h => ({ ...h, ubah: (h.jenis === 'pinjam' ? 1 : -1) * jumlahHutang(h) })),
    ...aktif(d.panen).filter(p => p.potongan).map(p => ({ ...p, jenis: 'nota', ubah: -p.potongan }))].sort(urut).map(x => ({ ...x, sisa: sisa += x.ubah }));
  const harga = [...timbang].sort((a, b) => a.harga - b.harga), kg = [...timbang].sort((a, b) => a.berat - b.berat);
  return { panen, bulan, kategori, berat, masuk, keluar: jml(biaya, b => b.jumlah), kali: timbang.length,
    potongan: jml(timbang, p => p.potongan || 0), hargaRata: berat ? masuk / berat : 0, beratRata: timbang.length ? berat / timbang.length : 0,
    murah: harga[0], mahal: harga.at(-1), ringan: kg[0], berat1: kg.at(-1),
    mutasi: mutasi.filter(di), saldoAwal: mutasi.filter(x => x.tanggal < tahun + '-01-01').at(-1)?.sisa || 0,
    renggang: panen.filter(p => p.jarak > (d.kebun?.jarak || 14) * 1.5) };
};
export const selisihHari = (a, b) => hariKe(a) - hariKe(b);
export const tambahBulan = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoLokal(new Date(y, m - 1 + n, Math.min(d, new Date(y, m + n, 0).getDate()))); };
export const belumSelesai = d => aktif(d.jadwal).filter(j => !j.selesai).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
