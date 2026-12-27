import { mulai, modeCoba, KOLEKSI } from './data.js';
import { fotoAktif, antrean, antrekan, kecilkan, kirim } from './foto.js';
import { grafik, banding } from './grafik.js';
import { bukuKerja } from './excel.js';
import { aktif, jual, terima, bersih, jumlahHutang, biayaSemua, sisaHutang, ringkas, rekap, isoLokal, tambahHari, angka, selisihHari, tambahBulan, belumSelesai } from './hitung.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const ribu = n => Math.round(n || 0).toLocaleString('id-ID');
const rp = n => (n < 0 ? '−' : '') + 'Rp' + ribu(Math.abs(n));
const tgl = (iso, o = { day: 'numeric', month: 'short', year: 'numeric' }) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('id-ID', o); };
const KAT = { pupuk: 'Pupuk', herbisida: 'Herbisida', upah: 'Upah', angkutan: 'Angkutan', alat: 'Alat', lain: 'Lainnya' };
const KERJA = { panen: 'Panen', semprot: 'Penyemprotan', pupuk: 'Pemupukan', bersih: 'Pembersihan', lain: 'Lainnya' };
const JADWAL = { pupuk: 'Pemupukan', semprot: 'Penyemprotan', piringan: 'Bersihkan piringan', pangkas: 'Pangkas pelepah', parit: 'Bersihkan parit', hama: 'Hama dan penyakit', lain: 'Lainnya' };
const ULANG = { 0: 'Tidak', 1: '1 bulan', 2: '2 bulan', 3: '3 bulan', 4: '4 bulan', 6: '6 bulan', 12: '1 tahun' };
const UNTUK = { kebun: 'Kebun', rumah: 'Rumah tangga', lama: 'Hutang lama' };
const UKURAN = { 1: 'Biasa', 1.15: 'Besar', 1.3: 'Sangat besar' };
let skala = '1'; try { skala = localStorage.getItem('simkasa-ukuran') || '1'; } catch {}
function ukuran(u) { skala = UKURAN[u] ? String(u) : '1'; document.documentElement.style.setProperty('--s', skala); try { localStorage.setItem('simkasa-ukuran', skala); } catch {} }
ukuran(skala);
let S = { tahap: 'muat' }, api, menu = 'beranda', tahun = new Date().getFullYear(), draf = null;
const baru = (a, b) => b.tanggal.localeCompare(a.tanggal) || (b.dibuat || 0) - (a.dibuat || 0);

let jam; function pesan(t) { $('#pesan').textContent = t; $('#pesan').hidden = false; clearTimeout(jam); jam = setTimeout(() => $('#pesan').hidden = true, 5000); }
function tanya(teks, ya, tidak = 'Batal') {
  const d = $('#tanya'), [a, b] = d.querySelectorAll('button');
  d.querySelector('p').textContent = teks; a.textContent = ya; b.textContent = tidak; d.returnValue = '';
  d.showModal();
  return new Promise(r => { a.onclick = () => d.close('ya'); b.onclick = () => d.close('tidak'); d.onclose = () => { if (!d.open) r(d.returnValue === 'ya'); }; }); // kabar tutup dari pertanyaan sebelumnya diabaikan
}

/* ---------- gambar tandan ---------- */
export const TANDA = '<g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M50 47C47 30 34 22 20 27"/><path d="M50 47C53 30 66 22 80 27"/><path d="M50 47C42 39 29 41 22 53"/><path d="M50 47C58 39 71 41 78 53"/></g><path d="M50 46C43 36 43 25 50 14C57 25 57 36 50 46Z" fill="#fff"/><circle cx="50" cy="67" r="17" fill="#ff7a2f"/>';
const lambang = '<svg class="lambang" viewBox="14 10 72 78" aria-hidden="true">' + TANDA + '</svg>';

/* ---------- halaman ---------- */
const tunda = x => x.tunda ? '<span class="tunda">Tersimpan di HP</span>' : '';
const baris = (k, x, a, b, c, d) => `<button data-buka="${k}" data-id="${esc(x.id)}"><b>${a}</b><b>${b}</b><span>${c}</span><span>${tunda(x) || d || ''}</span></button>`;
const barisPanen = p => p.berat
  ? baris('panen', p, tgl(p.tanggal), rp(jual(p)), `${ribu(p.berat)} kg × ${rp(p.harga)}`, p.potongan || p.om ? `diterima ${rp(terima(p))}` : '')
  : baris('panen', p, tgl(p.tanggal), 'Belum ditimbang', p.tandan ? `${ribu(p.tandan)} tandan` : 'Ketuk untuk mengisi nota', '');
const barisBiaya = b => baris(b.dari, b, esc(b.dari === 'biaya' && b.kategori === 'upah' ? 'Upah ' + (KERJA[b.kerja] || '').toLowerCase() : KAT[b.kategori] || 'Lainnya'), rp(b.jumlah), [tgl(b.tanggal), esc(b.ket)].filter(Boolean).join(', '), b.dari === 'hutang' ? 'dibon' : '');
const kapan = iso => { const n = selisihHari(iso, isoLokal()); return n < 0 ? `<span class="salah">Terlambat ${-n} hari</span>` : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`; };
const namaKerja = j => esc(j.jenis === 'lain' && j.ket ? j.ket : JADWAL[j.jenis]);
const barisJadwal = j => baris('jadwal', j, namaKerja(j), j.selesai ? 'Selesai' : kapan(j.tanggal), [tgl(j.selesai || j.tanggal), [esc(j.bahan), j.kg && ribu(j.kg) + ' kg'].filter(Boolean).join(' '), j.jenis === 'lain' ? '' : esc(j.ket)].filter(Boolean).join(', '), !j.selesai && j.ulang ? `tiap ${ULANG[j.ulang] || j.ulang + ' bulan'}` : '');
let cadang = null; try { cadang = localStorage.getItem('simkasa-cadang'); } catch {}
const perluCadang = () => S.pemilik && !modeCoba && S.panen.length + S.biaya.length + S.hutang.length && (!cadang || selisihHari(isoLokal(), cadang) >= 30);
const daftar = (l, f, kosong) => l.length ? `<div class="daftar">${l.map(f).join('')}</div>` : `<p class="kosong">${kosong}</p>`;

const ik = d => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IKON = { beranda: ik('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'), panen: ik('<path d="M12 11C11 6 7 4 4 6M12 11c1-5 5-7 8-5M12 10V3"/><circle cx="12" cy="16" r="5"/>'), biaya: ik('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'), hutang: ik('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'), jadwal: ik('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>') };
const pilihan = {}, rinci = new Set(); // titik grafik dan rincian yang sedang dibuka
const juta = v => v ? (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : '0';
const pendek = { day: 'numeric', month: 'short' };
const grafikBerat = (p, judul) => { let b = ''; return grafik(p.map(x => { const m = tgl(x.tanggal, { month: 'short' }), l = m === b ? '' : m; b = m; return { x: l, v: [x.berat], baca: `<b>${ribu(x.berat)} kg</b> pada ${tgl(x.tanggal, pendek)}` }; }), { id: 'berat', judul, format: ribu, pilih: pilihan.berat }); };
const CATAT = { panen: '+ Catat panen', biaya: '+ Catat biaya', hutang: '+ Catat hutang', jadwal: '+ Tambah jadwal' };
const lipat = (id, judul, isi) => `<details data-rinci="${id}" ${rinci.has(id) ? 'open' : ''}><summary>${judul}</summary>${isi}</details>`;
const H = {
  beranda() {
    const r = ringkas(S, tahun), p = aktif(S.panen).sort(baru), t = p[0], kini = isoLokal();
    const nanti = t && tambahHari(t.tanggal, S.kebun.jarak || 14);
    const g = p.filter(x => x.berat).slice(0, 8).reverse();
    return `<section class="hero">${lambang}<div class="thn"><button data-thn="-1" aria-label="Tahun sebelumnya">‹</button><b>${r.laba < 0 ? 'Rugi' : 'Laba'} tahun ${tahun}</b><button data-thn="1" aria-label="Tahun berikutnya" ${tahun >= new Date().getFullYear() ? 'hidden' : ''}>›</button></div>
      <p class="besar">${rp(r.laba)}</p><dl><div><dt>Hasil ${r.kali} kali panen${r.belum ? `, ${r.belum} belum ditimbang` : ''}</dt><dd>${rp(r.masuk)}</dd></div><div><dt>Biaya kebun</dt><dd>${rp(r.keluar)}</dd></div></dl></section>
    <h2>Catat baru</h2><div class="catatbaru">${[['panen', 'Panen'], ['biaya', 'Biaya'], ['hutang', 'Hutang'], ['jadwal', 'Jadwal']].map(([k, t]) => `<button data-baru="${k}" data-hal="${k}">${IKON[k]}${t}</button>`).join('')}</div>
    <div class="fakta"><div class="penuh"><span>Sisa hutang ke toko</span><b>${rp(sisaHutang(S))}</b></div>
      <div><span>Panen terakhir</span><b>${t ? tgl(t.tanggal, { day: 'numeric', month: 'long' }) : 'Belum ada'}</b></div>
      <div><span>Panen berikutnya</span><b>${nanti ? tgl(nanti, { day: 'numeric', month: 'long' }) : 'Belum ada'}</b>${nanti && nanti < kini ? '<span class="salah">Sudah lewat</span>' : ''}</div>
    </div>
    ${belumSelesai(S).length ? `<h2>Pekerjaan terdekat</h2>${daftar(belumSelesai(S).slice(0, 3), barisJadwal)}` : ''}
    ${g.length > 1 ? grafikBerat(g, `Berat ${g.length} panen terakhir (kg)`) : p.length ? '' : '<p class="kosong">Belum ada catatan. Ketuk Panen di atas untuk memulai dari panen terakhir.</p>'}
    ${p.length ? '<p style="padding-top:18px"><button class="biasa" data-m="rekap">Lihat rekap tahun ini</button></p>' : ''}
    ${perluCadang() ? `<div class="catatan"><p style="margin-bottom:10px">${cadang ? `Cadangan terakhir dari perangkat ini ${tgl(cadang)}.` : 'Data belum pernah dicadangkan dari perangkat ini.'}</p><button class="biasa" data-aksi="unduh">Unduh cadangan Excel</button></div>` : ''}`;
  },
  panen: () => `<h2>Panen</h2>${daftar(aktif(S.panen).sort(baru), barisPanen, 'Belum ada panen. Ketuk + Catat panen, nota bisa diisi belakangan.')}`,
  biaya: () => `<h2>Biaya kebun</h2><p class="ket">Belanja kebun yang dihutang ke toko ikut tampil di sini.</p>${daftar(biayaSemua(S).sort(baru), barisBiaya, 'Belum ada biaya.')}`,
  hutang() {
    const l = [...aktif(S.hutang).map(h => ({ ...h, k: 'hutang' })), ...aktif(S.panen).filter(p => p.potongan).map(p => ({ ...p, k: 'panen' }))].sort(baru);
    return `<h2>Hutang ke toko</h2><div class="fakta"><div class="penuh"><span>Sisa hutang</span><b>${rp(sisaHutang(S))}</b></div></div>${daftar(l, h => h.k === 'panen'
      ? baris('panen', h, 'Dipotong di nota', '−' + rp(h.potongan), tgl(h.tanggal))
      : h.jenis === 'bayar' ? baris('hutang', h, 'Dibayar', '−' + rp(h.jumlah), [tgl(h.tanggal), esc(h.ket)].filter(Boolean).join(', '))
        : baris('hutang', h, esc(h.ket || UNTUK[h.untuk]), rp(jumlahHutang(h)), `${tgl(h.tanggal)}${h.banyak > 1 ? `, ${ribu(h.banyak)} × ${rp(h.satuan)}` : ''}`, UNTUK[h.untuk]), 'Belum ada hutang.')}`;
  },
  jadwal() {
    const b = belumSelesai(S), s = aktif(S.jadwal).filter(j => j.selesai).sort((a, b) => b.selesai.localeCompare(a.selesai));
    return `<h2>Akan dikerjakan</h2>${daftar(b, barisJadwal, 'Belum ada jadwal. Ketuk + Tambah jadwal, misalnya untuk menabur pupuk.')}${s.length ? `<h2>Sudah selesai</h2>${daftar(s, barisJadwal)}` : ''}`;
  },
  rekap() {
    const r = rekap(S, tahun), hb = { day: 'numeric', month: 'short' };
    const fakta = l => `<div class="fakta">${l.map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b>${c ? `<span>${c}</span>` : ''}</div>`).join('')}</div>`;
    const tabel = (kepala, baris, kaki) => `<table><thead><tr>${kepala.map(k => `<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>${baris}</tbody>${kaki ? `<tfoot><tr>${kaki.map(k => `<td>${k}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
    const tr = (sel, ket) => `<tr${ket ? ' class="ada"' : ''}>${sel.map(x => `<td>${x}</td>`).join('')}</tr>${ket ? `<tr class="anak"><td colspan="${sel.length}">${ket}</td></tr>` : ''}`;
    const nm = b => tgl(b + '-01', { month: 'short' });
    return `<div class="thn" style="padding-top:8px"><button data-thn="-1" aria-label="Tahun sebelumnya">‹</button><b>Rekap ${tahun}</b><button data-thn="1" aria-label="Tahun berikutnya" ${tahun >= new Date().getFullYear() ? 'hidden' : ''}>›</button></div>
    ${!r.panen.length && !r.bulan.length && !r.mutasi.length ? `<p class="kosong">Belum ada catatan di tahun ${tahun}.</p>` : `
    <div class="fakta"><div class="penuh"><span>${r.masuk < r.keluar ? 'Rugi' : 'Laba'}</span><b>${rp(r.masuk - r.keluar)}</b></div><div><span>Hasil panen</span><b>${rp(r.masuk)}</b></div><div><span>Biaya kebun</span><b>${rp(r.keluar)}</b></div></div>
    ${r.bulan.length ? grafik(r.bulan.map(b => ({ x: nm(b.bulan), v: [b.masuk, b.keluar], baca: `<b>${tgl(b.bulan + '-01', { month: 'long' })}</b><br>Panen ${rp(b.masuk)}<br>Biaya ${rp(b.keluar)}` })), { id: 'bulan', judul: 'Panen dan biaya per bulan <span class="kunci"><i class="k0"></i>Panen <i class="k1"></i>Biaya</span>', format: juta, pilih: pilihan.bulan }) : ''}
    ${r.kali > 1 ? grafikBerat(r.panen.filter(p => p.berat), 'Berat tiap panen (kg)') : ''}
    ${r.kali > 1 ? (() => { let b = ''; return grafik(r.panen.filter(p => p.berat).map(p => { const m = nm(p.tanggal.slice(0, 7)), l = m === b ? '' : m; b = m; return { x: l, v: [p.harga], baca: `<b>${rp(p.harga)}</b> per kg pada ${tgl(p.tanggal, hb)}` }; }), { id: 'harga', judul: 'Harga per kg (rupiah)', format: ribu, jenis: 'garis', pilih: pilihan.harga }); })() : ''}
    ${r.kategori.length ? `<figure class="grafik"><figcaption>Biaya paling besar</figcaption>${banding(r.kategori.map(([k, n]) => [KAT[k] || 'Lainnya', n]), rp)}</figure>` : ''}
    ${r.renggang.length ? `<p class="catatan">Mungkin ada nota yang belum dicatat: ${r.renggang.map(p => `${tgl(p.sebelum, hb)} ke ${tgl(p.tanggal, hb)}`).join(', ')}.</p>` : ''}
    <h2>Angka lengkap</h2>
    ${lipat('angka', 'Ringkasan setahun', fakta([['Total berat', ribu(r.berat) + ' kg', `${r.kali} kali panen`], ['Per hektar', ribu(r.berat / (S.kebun.luas || 1)) + ' kg'], ['Rata-rata panen', ribu(r.beratRata) + ' kg'], ['Harga rata-rata', rp(r.hargaRata) + '/kg'], ['Penjualan di nota', rp(r.kotor)], ['Ongkos mobil', rp(r.ongkos)], ['Angsuran tercatat', rp(r.potongan), 'di kolom Angsuran hutang'], ['Sisa hutang', rp(sisaHutang(S)), 'saat ini'], ...(r.kali > 1 ? [['Harga tertinggi', rp(r.mahal.harga), tgl(r.mahal.tanggal, hb)], ['Harga terendah', rp(r.murah.harga), tgl(r.murah.tanggal, hb)], ['Panen terberat', ribu(r.berat1.berat) + ' kg', tgl(r.berat1.tanggal, hb)], ['Panen teringan', ribu(r.ringan.berat) + ' kg', tgl(r.ringan.tanggal, hb)]] : [])]))}
    ${lipat('bulan', 'Per bulan', `<p class="ket">Dalam rupiah. Panen sudah dikurangi ongkos mobil.</p><div class="geser">${tabel(['Bulan', 'Panen', 'Biaya', 'Sisa'], r.bulan.map(b => tr([nm(b.bulan), ribu(b.masuk), ribu(b.keluar), (b.hasil < 0 ? '−' : '') + ribu(Math.abs(b.hasil))], b.kali ? `${b.kali} kali panen, ${ribu(b.berat)} kg` : 'Tidak ada panen')).join(''), ['Total', ribu(r.masuk), ribu(r.keluar), (r.masuk < r.keluar ? '−' : '') + ribu(Math.abs(r.masuk - r.keluar))])}</div>`)}
    ${lipat('panen', 'Per panen', r.panen.length ? '<div class="geser">' + tabel(['Tanggal', 'Kg', 'Harga', 'Penjualan'], r.panen.map(p => { const k = biayaSemua(S).filter(b => b.panenId === p.id).reduce((s, b) => s + b.jumlah, 0);
      return tr([tgl(p.tanggal, hb), p.berat ? ribu(p.berat) : '–', p.harga ? ribu(p.harga) : '–', p.berat ? ribu(jual(p)) : 'Belum'], [p.jarak != null && `${p.jarak} hari dari panen sebelumnya`, p.tandan && `${ribu(p.tandan)} tandan`, p.potongan && `Angsuran ${rp(p.potongan)}`, p.om && `Ongkos mobil ${rp(p.om)}`, (p.potongan || p.om) && `Diterima ${rp(terima(p))}`, k && `Biaya panen ${rp(k)}`, esc(p.ket)].filter(Boolean).join('. ')); }).join(''), ['Total', ribu(r.berat), ribu(r.hargaRata), ribu(r.kotor)]) + '</div>' : '<p class="kosong">Belum ada panen.</p>')}
    ${lipat('hutang', 'Hutang ke toko', r.mutasi.length ? tabel(['Tanggal', 'Perubahan', 'Sisa'], (r.saldoAwal ? tr(['Awal tahun', '', ribu(r.saldoAwal)]) : '') + r.mutasi.map(h => tr([tgl(h.tanggal, hb), (h.ubah < 0 ? '−' : '+') + ribu(Math.abs(h.ubah)), ribu(h.sisa)], h.jenis === 'nota' ? 'Angsuran di nota panen' : esc(h.ket) || (h.jenis === 'bayar' ? 'Pembayaran' : UNTUK[h.untuk]))).join('')) : '<p class="kosong">Belum ada hutang.</p>')}`}
    <p style="padding-top:24px;display:grid;gap:10px"><button class="biasa" data-aksi="unduh">Unduh Excel</button><button class="biasa" data-m="beranda">Kembali ke Beranda</button></p>`;
  }
};
const TAHAP = {
  muat: () => '<p class="kosong">Membuka catatan…</p>',
  masuk: () => `<section class="hero" style="min-height:330px">${lambang}<p class="besar" style="margin:20px 0">Catatan kebun sawit keluarga</p><p style="max-width:22ch">Masuk dengan akun Google yang sudah didaftarkan pemilik.</p></section><p style="padding:24px 0"><button class="utama" data-aksi="masuk">Masuk dengan Google</button></p>`,
  ditolak: () => `<h2>Akun belum terdaftar</h2><p class="kosong">${esc(S.email)} belum diberi akses. Minta pemilik menambahkan email ini di menu Atur.</p><button class="biasa" data-aksi="keluar">Ganti akun</button>`,
  butuhInternet: () => '<h2>Perlu internet sekali</h2><p class="kosong">Buka aplikasi di tempat bersinyal untuk pertama kali. Setelah itu mencatat bisa tanpa sinyal.</p><button class="biasa" data-aksi="ulang">Coba lagi</button>',
  kebunBaru: () => '<h2>Siapkan kebun</h2><p class="kosong">Isi data kebun sekali saja, lalu daftarkan email keluarga.</p><button class="utama" data-aksi="atur">Mulai</button>'
};
// Warna bilah status HP mengikuti kepala halaman yang sedang tampil.
const warnaBar = () => { $('meta[name=theme-color]').content = getComputedStyle($('#layar').hidden ? $('header') : $('.atas')).backgroundColor; };
function gambar() {
  const siap = S.tahap === 'siap';
  document.body.dataset.hal = siap ? menu : ''; warnaBar();
  $('#isi').innerHTML = (siap && modeCoba ? '<p class="pita">Mode coba: catatan hanya tersimpan di perangkat ini.</p>' : '') + (siap ? H[menu]() : TAHAP[S.tahap]());
  $('#judul').textContent = S.kebun?.nama || 'SIMKASA';
  $('#catat').textContent = CATAT[menu] || '';
  for (const s of ['#menu', '#atur']) $(s).hidden = !siap;
  $('#catat').hidden = !siap || !CATAT[menu];
  document.querySelectorAll('#menu button').forEach(b => b.dataset.m === menu ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const n = siap ? KOLEKSI.flatMap(k => S[k]).filter(x => x.tunda).length : 0;
  $('#status').textContent = !siap || modeCoba ? '' : n ? `${n} menunggu sinyal` : navigator.onLine ? 'Terkirim' : 'Tanpa sinyal';
}

/* ---------- layar isian ---------- */
let terbuka = false, kotor = false; // kotor: ada isian yang belum disimpan
function buka(judul, isi, hal = 'atur') {
  kotor = false; $('#layar').dataset.hal = hal;
  $('#layar').innerHTML = `<div class="atas"><h2 id="jl">${judul}</h2><button data-aksi="tutup">Tutup</button></div>${isi}`;
  $('#layar').hidden = false; $('#layar').scrollTop = 0; warnaBar();
  if (!terbuka) { terbuka = true; try { history.pushState({ l: 1 }, ''); } catch {} }
  $('#layar [data-aksi=tutup]').focus();
}
function sembunyi() { terbuka = kotor = false; $('#layar').hidden = true; $('#layar').innerHTML = ''; warnaBar(); simpanDraf(null); if (muatUlang) setTimeout(() => location.reload(), 1500); }
function tutup() { if (!terbuka) return; sembunyi(); try { if (history.state?.l) history.back(); } catch {} }
const lepas = async () => !kotor || tanya('Perubahan di catatan ini belum disimpan. Lanjut tanpa menyimpan?', 'Lanjut', 'Kembali');
const tutupAman = async () => { if (!kotor || await tanya('Isian ini belum disimpan. Buang saja?', 'Buang', 'Lanjut mengisi')) tutup(); };
addEventListener('popstate', e => { if (terbuka && kotor) { try { history.pushState({ l: 1 }, ''); } catch {} if (!$('#tanya').open) tutupAman(); } else if (terbuka) sembunyi(); else if (menu === 'rekap' && !e.state?.r) { menu = 'beranda'; gambar(); } });
function simpanDraf(d) { draf = d; try { d ? localStorage.setItem('simkasa-draf', JSON.stringify(d)) : localStorage.removeItem('simkasa-draf'); } catch {} }

const teks = (n, l, v, o = '', p = '') => `<label class="f"><span>${l}</span>${p ? `<small>${p}</small>` : ''}<input id="i-${n}" name="${n}" value="${esc(v)}" ${o}></label>`;
const uang = (n, l, v, o = '', p = '') => teks(n, l, v == null ? '' : ribu(v), `inputmode="numeric" autocomplete="off" data-angka ${o}`, p);
const pil = (n, l, m, v) => `<fieldset><legend>${l}</legend><div class="pil">${Object.entries(m).map(([k, t]) => `<label><input type="radio" name="${n}" id="i-${n}-${k}" value="${k}" ${k === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
const kaki = id => `<p class="salah" id="salah" role="alert" hidden></p><button class="utama">Simpan</button>${id ? '<button type="button" class="biasa hapus" data-aksi="hapus">Hapus catatan</button>' : ''}`;
const hari = v => teks('tanggal', 'Tanggal', v || isoLokal(), `type="date" required max="${isoLokal()}"`) + `<div class="cepat"><button type="button" data-hari="0">Hari ini</button><button type="button" data-hari="-1">Kemarin</button></div>`;
const berikut = x => x.id + '-n';

const F = {
  panen: {
    judul: 'Panen',
    isi(x) {
      const h = aktif(S.panen).filter(p => p.harga && p.id !== x.id).sort(baru)[0]?.harga;
      const b = x.id ? biayaSemua(S).filter(y => y.panenId === x.id).reduce((s, y) => s + y.jumlah, 0) : 0;
      return `<div class="kel">${hari(x.tanggal)}</div>
      <h3>Salin dari nota</h3><p class="ket">Belum ada nota? Langsung tekan Simpan di bawah, isi nanti setelah ditimbang.</p>
      <div class="dua">${uang('berat', 'Berat (kg)', x.berat, '', 'Di nota: Netto 2')}${uang('harga', 'Harga per kg', x.harga, h ? `placeholder="${ribu(h)}"` : '', 'Di nota: Harga')}</div>
      <div class="dua">${uang('om', 'Ongkos mobil', x.om, '', 'Di nota: om')}${uang('potongan', 'Angsuran hutang', x.potongan, '', 'Di nota: Ans')}</div>
      ${uang('nota', 'Uang diterima', x.nota, '', 'Angka paling bawah di nota')}
      <div class="hit" id="hit" aria-live="polite"></div>
      ${fotoAktif ? `<div class="f"><span>Foto nota</span>${x.foto ? `<a href="https://drive.google.com/file/d/${esc(encodeURIComponent(x.foto))}/view" target="_blank" rel="noopener">Lihat foto di Google Drive</a>` : ''}<img id="pratinjau" alt="Foto nota yang dipilih" hidden><label class="biasa pilihfoto">${x.foto ? 'Ganti foto' : 'Ambil atau pilih foto'}<input type="file" id="i-foto" accept="image/*"></label><small id="fotoket"></small></div>` : ''}
      ${uang('tandan', 'Jumlah tandan (boleh kosong)', x.tandan)}${teks('ket', 'Catatan (boleh kosong)', x.ket)}
      ${x.id ? `<p class="ket">Biaya panen ini: ${rp(b)}${x.berat ? `. Hasil bersihnya ${rp(bersih(x) - b)}.` : ''}</p><button type="button" class="biasa" data-aksi="biayaPanen">+ Biaya panen ini</button>` : ''}`;
    },
    baca: v => ({ tanggal: v.tanggal, tandan: angka(v.tandan), berat: angka(v.berat), harga: angka(v.harga), potongan: angka(v.potongan), om: angka(v.om), nota: angka(v.nota), ket: v.ket.trim() }),
    hidup(d) {
      const t = terima(d), ada = d.berat && d.harga;
      $('#hit').hidden = !ada;
      $('#hit').innerHTML = `<span>Penjualan</span><b>${rp(jual(d))}</b>${d.om ? `<span>Ongkos mobil</span><b>−${rp(d.om)}</b>` : ''}${d.potongan ? `<span>Angsuran hutang</span><b>−${rp(d.potongan)}</b>` : ''}<span class="akhir">Diterima</span><b class="akhir">${rp(t)}</b>${d.nota != null ? (Math.abs(d.nota - t) < 1000 ? `<p class="cocok">Cocok dengan nota${d.nota === t ? '' : ' (toko membulatkan)'}.</p>` : `<p class="beda">Berbeda ${rp(Math.abs(d.nota - t))} dari nota. Coba periksa angkanya satu per satu.</p>`) : ''}`;
    },
    salah: d => !!d.berat !== !!d.harga ? 'Isi berat dan harga dua-duanya.' : (d.potongan || d.om || d.nota) && !d.berat ? 'Isi berat dan harga dulu.' : terima(d) < 0 ? 'Ongkos mobil dan angsuran melebihi penjualan. Periksa angkanya.' : '',
    async cek(d, x) {
      if (!x.id && aktif(S.panen).some(p => p.tanggal === d.tanggal) && !await tanya(`Sudah ada catatan panen tanggal ${tgl(d.tanggal)}. Tetap buat yang baru?`, 'Buat baru')) return false;
      const sisa = sisaHutang(S) + (x.potongan || 0);
      return !(d.potongan > sisa) || tanya(`Angsuran ${rp(d.potongan)} lebih besar dari sisa hutang yang tercatat, ${rp(sisa)}. Mungkin ada hutang lama yang belum dicatat.`, 'Tetap simpan', 'Periksa lagi');
    }
  },
  biaya: {
    judul: 'Biaya',
    isi: x => `${pil('kategori', 'Untuk apa?', KAT, x.kategori || 'upah')}<div id="bk">${pil('kerja', 'Pekerjaan', KERJA, x.kerja || 'panen')}</div>${uang('jumlah', 'Jumlah dibayar (Rp)', x.jumlah)}${hari(x.tanggal)}
      <label class="f"><span>Terkait panen</span><select name="panenId" id="i-panenId"><option value="">Tidak terkait</option>${aktif(S.panen).sort(baru).filter((p, i) => i < 12 || p.id === x.panenId).map(p => `<option value="${esc(p.id)}" ${p.id === x.panenId ? 'selected' : ''}>${tgl(p.tanggal)}</option>`).join('')}</select></label>
      ${teks('ket', 'Keterangan (boleh kosong)', x.ket)}<p class="ket">Kalau barangnya dihutang ke toko, catat di Hutang saja supaya tidak terhitung dua kali.</p>`,
    baca: v => ({ tanggal: v.tanggal, kategori: v.kategori, kerja: v.kategori === 'upah' ? v.kerja : null, jumlah: angka(v.jumlah), panenId: v.panenId || null, ket: v.ket.trim() }),
    hidup: d => $('#bk').hidden = d.kategori !== 'upah',
    salah: d => d.jumlah ? '' : 'Isi jumlah yang dibayar.'
  },
  hutang: {
    judul: 'Hutang ke toko',
    isi: x => `${pil('jenis', 'Jenis', { pinjam: 'Berhutang', bayar: 'Membayar' }, x.jenis || 'pinjam')}
      <div id="hp" class="f" style="gap:16px">${pil('untuk', 'Untuk apa?', UNTUK, x.untuk || 'kebun')}<p class="ket" id="hk"></p><div id="hkat">${pil('kategori', 'Jenis barang', { pupuk: 'Pupuk', herbisida: 'Herbisida', alat: 'Alat', lain: 'Lainnya' }, x.kategori || 'pupuk')}</div>
      <div class="dua">${uang('banyak', 'Banyaknya', x.banyak ?? 1)}${uang('satuan', 'Harga satuan', x.satuan)}</div></div>
      <div id="hb">${uang('jumlah', 'Jumlah dibayar (Rp)', x.jumlah)}<p class="ket">Angsuran di nota panen sudah mengurangi hutang sendiri. Jangan dicatat lagi di sini.</p></div>
      <div class="hit" id="hit" aria-live="polite"></div>${hari(x.tanggal)}${teks('ket', 'Nama barang atau keterangan', x.ket, 'placeholder="Contoh: pupuk TSP"')}`,
    baca: v => v.jenis === 'bayar'
      ? { jenis: 'bayar', tanggal: v.tanggal, jumlah: angka(v.jumlah), untuk: null, kategori: null, banyak: null, satuan: null, ket: v.ket.trim() }
      : { jenis: 'pinjam', tanggal: v.tanggal, untuk: v.untuk, kategori: v.untuk === 'kebun' ? v.kategori : null, banyak: angka(v.banyak), satuan: angka(v.satuan), jumlah: null, ket: v.ket.trim() },
    hidup(d) {
      const p = d.jenis === 'pinjam';
      $('#hp').hidden = !p; $('#hb').hidden = p; $('#hkat').hidden = d.untuk !== 'kebun';
      $('#hk').textContent = { kebun: 'Masuk biaya kebun pada tanggal belanja.', rumah: 'Tidak masuk biaya kebun.', lama: 'Sisa hutang sebelum memakai aplikasi. Tidak masuk biaya kebun.' }[d.untuk] || '';
      $('#hit').hidden = !p || !d.satuan; $('#hit').innerHTML = `<span class="akhir">Total</span><b class="akhir">${rp(jumlahHutang(d))}</b>`;
    },
    salah: d => d.jenis === 'pinjam' ? (d.banyak && d.satuan ? '' : 'Isi banyaknya dan harga satuan.') : d.jumlah ? '' : 'Isi jumlah yang dibayar.'
  }
};
F.jadwal = {
  judul: 'Jadwal', nanti: true,
  isi: x => `${pil('jenis', 'Pekerjaan', JADWAL, x.jenis || 'pupuk')}${teks('tanggal', 'Rencana tanggal', x.tanggal || isoLokal(), 'type="date" required')}
    <div id="jb" class="dua">${teks('bahan', 'Nama bahan', x.bahan, 'placeholder="Contoh: TSP"')}${uang('kg', 'Jumlah (kg)', x.kg)}</div>
    ${pil('ulang', 'Ulangi setiap', ULANG, String(x.ulang || 0))}${teks('ket', 'Keterangan (boleh kosong)', x.ket)}
    ${x.id ? `${teks('selesai', 'Tanggal selesai (kosongkan bila belum)', x.selesai, `type="date" max="${isoLokal()}"`)}${x.selesai ? '' : '<button type="button" class="biasa" data-aksi="selesai">Tandai selesai hari ini</button>'}<button type="button" class="biasa" data-aksi="biayaKerja">+ Biaya pekerjaan ini</button>` : ''}`,
  baca: v => ({ jenis: v.jenis, tanggal: v.tanggal, bahan: /pupuk|semprot|hama/.test(v.jenis) ? v.bahan.trim() : '', kg: /pupuk|semprot|hama/.test(v.jenis) ? angka(v.kg) : null, ulang: Number(v.ulang) || null, ket: v.ket.trim(), selesai: v.selesai || null }),
  hidup: d => $('#jb').hidden = !/pupuk|semprot|hama/.test(d.jenis),
  salah: d => d.jenis === 'lain' && !d.ket ? 'Tulis pekerjaannya di Keterangan.' : d.selesai && d.selesai > isoLokal() ? 'Tanggal selesainya belum terjadi.' : '',
  // Pekerjaan berulang membuat jadwal berikutnya. ID-nya tetap, jadi dua HP tidak membuat jadwal ganda.
  sesudah(d, x) {
    if (!x.id || !d.selesai || x.selesai || !d.ulang || S.jadwal.some(j => j.id === berikut(x))) return '';
    const t = tambahBulan(d.selesai, d.ulang);
    api.tambah('jadwal', { ...d, tanggal: t, selesai: null }, berikut(x));
    return ` Jadwal berikutnya ${tgl(t)}.`;
  }
};
const nilai = () => Object.fromEntries(new FormData($('#layar form')));
let kini = null; // { k, x } yang sedang diisi
let foto = null; // foto nota yang baru dipilih, belum disimpan
function isian(k, x = {}) {
  kini = { k, x }; foto = null;
  buka((x.id ? 'Ubah: ' : 'Catat: ') + F[k].judul, `<form novalidate>${F[k].isi(x)}${kaki(x.id)}</form>`, k);
  F[k].hidup(F[k].baca(nilai()));
  if (k === 'panen' && fotoAktif && x.id) antrean().then(a => { if (kini.x === x && a.some(y => y.panenId === x.id) && $('#fotoket')) $('#fotoket').textContent = 'Foto tersimpan di HP ini dan menunggu dikirim.'; });
}
async function pilihFoto(f) {
  if (!f) return;
  const x = kini.x;
  try { const b = await kecilkan(f); if (kini.x !== x || !$('#pratinjau')) return; foto = b; $('#pratinjau').src = URL.createObjectURL(b); $('#pratinjau').hidden = false; $('#fotoket').textContent = 'Foto siap. Tekan Simpan.'; }
  catch { if ($('#fotoket')) $('#fotoket').textContent = 'Foto tidak bisa dibuka. Coba foto lain.'; }
}
const kirimFoto = async () => { if (S.tahap !== 'siap' || !api?.token) return; const g = await kirim(api.token, (id, f) => api.ubah('panen', id, { foto: f })); if (g) pesan(g); };
function pulihDraf() {
  if (terbuka) return; // isian yang sedang dibuka jangan ditimpa
  let d; try { d = JSON.parse(localStorage.getItem('simkasa-draf')); } catch {}
  if (!d || !F[d.k]) return;
  const x = d.id ? S[d.k].find(y => y.id === d.id && !y.hapus) : {};
  if (!x) return simpanDraf(null);
  isian(d.k, x);
  for (const e of $('#layar form').elements) if (e.name in d.v) e.type === 'radio' ? e.checked = e.value === d.v[e.name] : e.value = d.v[e.name];
  F[d.k].hidup(F[d.k].baca(nilai())); simpanDraf(d); kotor = true; pesan('Isian yang belum disimpan dibuka lagi.');
}
function pengaturan() {
  const k = S.kebun || {}, boleh = S.pemilik || S.tahap === 'kebunBaru';
  const h = KOLEKSI.flatMap(c => (S[c] || []).filter(x => x.hapus).map(x => ({ ...x, c }))).sort(baru);
  kini = { k: 'kebun' };
  buka('Atur', `<div class="isi" style="padding-bottom:0"><h3>Ukuran tulisan</h3><div class="pilukuran">${Object.keys(UKURAN).sort().map(u => `<button data-ukuran="${u}" aria-pressed="${u === skala}" style="font-size:${18 * u}px">${UKURAN[u]}</button>`).join('')}</div></div>${boleh ? `<form novalidate>${teks('nama', 'Nama kebun', k.nama || 'Kebun Sawit')}
    <div class="dua">${teks('luas', 'Luas (hektar)', String(k.luas ?? 2).replace('.', ','), 'inputmode="decimal"')}${uang('jarak', 'Jarak panen (hari)', k.jarak ?? 14)}</div>
    ${uang('pohon', 'Jumlah pohon (boleh kosong)', k.pohon)}
    ${modeCoba ? '' : `<label class="f"><span>Email keluarga yang boleh membuka</span><textarea name="anggota" id="i-anggota" rows="4" autocapitalize="none">${esc((k.anggota || []).join('\n'))}</textarea><small>Satu alamat Gmail per baris. Semua yang terdaftar bisa mencatat serta melihat laba dan hutang.</small></label>`}
    <p class="salah" id="salah" role="alert" hidden></p><button class="utama">Simpan</button></form>` : ''}
    <div class="isi">${h.length && boleh ? `<h2>Catatan terhapus</h2><div class="daftar">${h.map(x => `<button data-pulih="${x.c}" data-id="${esc(x.id)}"><b>${F[x.c].judul}</b><b>Pulihkan</b><span>${tgl(x.tanggal)} ${x.c === 'jadwal' ? namaKerja(x) : rp(x.c === 'panen' ? jual(x) : x.c === 'hutang' ? jumlahHutang(x) : x.jumlah)}</span></button>`).join('')}</div>` : ''}
    ${S.kebun ? `<h2>Cadangan</h2><p class="ket">Berkas Excel berisi semua catatan. Simpan di Google Drive atau kirim ke diri sendiri lewat WhatsApp.${cadang ? ` Terakhir diunduh dari perangkat ini ${tgl(cadang)}.` : ''}</p><button class="biasa" data-aksi="unduh">Unduh Excel</button>` : ''}<p class="ket" id="siapOffline"></p>${S.email ? `<p class="ket">Masuk sebagai ${esc(S.email)}</p><button class="biasa" data-aksi="keluar">Keluar</button>` : ''}</div>`);
  if (!modeCoba) $('#siapOffline').textContent = navigator.serviceWorker?.controller ? 'Siap dibuka tanpa sinyal.' : 'Belum siap tanpa sinyal. Tutup lalu buka lagi aplikasi saat ada internet.';
}
function simpanKebun(v) {
  const luas = Number(v.luas.replace(',', '.')), jarak = angka(v.jarak);
  const m = v.anggota == null ? null : [...new Set(v.anggota.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  const salah = !(luas > 0) ? 'Luas kebun belum benar.' : !jarak ? 'Isi jarak panen.' : m?.find(e => !/^\S+@\S+\.\S+$/.test(e)) ? 'Ada alamat email yang belum benar.' : '';
  if (salah) return gagal(salah);
  api.kebun({ nama: v.nama.trim() || 'Kebun Sawit', luas, jarak, pohon: angka(v.pohon), ...(m ? { anggota: m } : {}) });
  tutup(); pesan('Data kebun disimpan.');
}
function gagal(t) { $('#salah').textContent = t; $('#salah').hidden = false; $('#salah').scrollIntoView({ block: 'center' }); }

let menyimpan = false; // mencegah catatan ganda bila Simpan tertekan dua kali
async function simpan() {
  if (menyimpan || !terbuka) return;
  menyimpan = true;
  try { await prosesSimpan(); } finally { menyimpan = false; }
}
async function prosesSimpan() {
  const v = nilai(); if (kini.k === 'kebun') return simpanKebun(v);
  const { k, x } = kini, d = F[k].baca(v);
  const s = !/^\d{4}-\d\d-\d\d$/.test(d.tanggal) ? 'Isi tanggalnya.' : !F[k].nanti && d.tanggal > isoLokal() ? 'Tanggalnya belum terjadi.' : F[k].salah(d);
  if (s) return gagal(s);
  if (F[k].cek && !await F[k].cek(d, x)) return;
  const id = x.id || (k === 'panen' && foto ? 'p' + crypto.randomUUID().replace(/-/g, '') : undefined);
  if (foto) try { await antrekan(id, d.tanggal, d.berat, foto); } catch { return gagal('Foto tidak bisa disimpan di HP ini. Kosongkan ruang penyimpanan, atau simpan tanpa foto.'); }
  if (x.id) { // hanya kolom yang berubah yang dikirim
    const beda = Object.fromEntries(Object.entries(d).filter(([n, w]) => (x[n] ?? null) !== w && !(w === '' && !x[n])));
    if (Object.keys(beda).length) api.ubah(k, x.id, beda);
  } else { api.tambah(k, d, id); menu = k; gambar(); }
  if (foto) { foto = null; setTimeout(kirimFoto, 300); }
  const lagi = F[k].sesudah?.(d, x) || '';
  tutup(); pesan((modeCoba || navigator.onLine ? 'Tersimpan.' : 'Tersimpan di HP. Akan terkirim saat ada sinyal.') + lagi);
}
document.querySelectorAll('#menu button').forEach(b => b.insertAdjacentHTML('afterbegin', IKON[b.dataset.m]));
const AKSI = {
  tutup: tutupAman, atur: pengaturan, ulang: () => location.reload(),
  masuk: () => api?.masuk().catch(e => pesan(/popup-closed|cancelled/.test(e.code) ? 'Belum jadi masuk.' : 'Gagal masuk: ' + (e.code || e.message))),
  async keluar() {
    const n = KOLEKSI.flatMap(k => S[k]).filter(x => x.tunda).length;
    if (n && !await tanya(`${n} catatan belum terkirim. Tunggu ada sinyal dulu sebelum keluar.`, 'Tetap keluar')) return;
    tutup(); api.keluar();
  },
  async hapus() {
    const { k, x } = kini;
    if (!await tanya(S.pemilik ? 'Hapus catatan ini? Bisa dipulihkan lagi dari menu Atur.' : 'Hapus catatan ini? Hanya pemilik yang bisa memulihkannya.', 'Hapus')) return;
    api.ubah(k, x.id, { hapus: true }); tutup(); pesan('Catatan dihapus.');
  },
  unduh() {
    const n = `SIMKASA_${isoLokal()}.xlsx`, a = document.createElement('a');
    a.href = URL.createObjectURL(bukuKerja(S, { KAT, KERJA, UNTUK, JADWAL })); a.download = n;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    cadang = isoLokal(); try { localStorage.setItem('simkasa-cadang', cadang); } catch {}
    gambar(); pesan(`${n} diunduh. Pindahkan ke Google Drive supaya aman.`);
  },
  selesai() { $('#i-selesai').value = isoLokal(); simpan(); },
  async biayaKerja() { if (!await lepas()) return; const j = kini.x; simpanDraf(null); isian('biaya', { kerja: { pupuk: 'pupuk', semprot: 'semprot', hama: 'semprot', lain: 'lain' }[j.jenis] || 'bersih', tanggal: j.selesai || isoLokal(), ket: j.jenis === 'lain' ? j.ket : JADWAL[j.jenis] }); },
  biayaPanen: async () => { if (!await lepas()) return; const p = kini.x; simpanDraf(null); isian('biaya', { panenId: p.id, tanggal: p.tanggal }); }
};
document.addEventListener('toggle', e => { const d = e.target.dataset?.rinci; if (d) e.target.open ? rinci.add(d) : rinci.delete(d); }, true);
document.addEventListener('click', e => {
  const g = e.target.closest('[data-g]'); if (g) { pilihan[g.dataset.g] = Number(g.dataset.i); return gambar(); }
  const b = e.target.closest('button'); if (!b || b.closest('dialog')) return;
  const d = b.dataset;
  if (d.m) { menu = d.m; for (const k in pilihan) delete pilihan[k]; if (menu === 'rekap') try { history.pushState({ r: 1 }, ''); } catch {} gambar(); scrollTo(0, 0); }
  else if (b.id === 'catat') isian(menu); else if (b.id === 'atur') pengaturan();
  else if (d.hari) { const e = $('#i-tanggal'); e.value = tambahHari(isoLokal(), Number(d.hari)); e.dispatchEvent(new Event('input', { bubbles: true })); }
  else if (d.ukuran) { ukuran(d.ukuran); document.querySelectorAll('[data-ukuran]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  else if (d.thn) { for (const k in pilihan) delete pilihan[k]; tahun += Number(d.thn); gambar(); }
  else if (d.buka) { const x = S[d.buka].find(y => y.id === d.id); if (x) isian(d.buka, x); }
  else if (d.baru) isian(d.baru);
  else if (d.pulih) { api.ubah(d.pulih, d.id, { hapus: false }); tutup(); pesan('Catatan dipulihkan.'); }
  else if (d.aksi) AKSI[d.aksi]();
});
document.addEventListener('input', e => {
  const t = e.target; if (!t.closest('#layar form')) return;
  if ('angka' in t.dataset) { // titik ribuan sambil mengetik, posisi kursor dijaga
    const kanan = t.value.slice(t.selectionStart).replace(/\D/g, '').length, a = angka(t.value);
    t.value = a == null ? '' : ribu(a);
    let i = t.value.length, n = 0; while (i > 0 && n < kanan) if (/\d/.test(t.value[--i])) n++;
    t.setSelectionRange(i, i);
  }
  $('#salah').hidden = true; kotor = true;
  if (kini.k !== 'kebun') { const v = nilai(); F[kini.k].hidup(F[kini.k].baca(v)); simpanDraf({ k: kini.k, id: kini.x.id, v }); }
});
document.addEventListener('change', e => { if (e.target.id === 'i-foto') pilihFoto(e.target.files[0]); });
document.addEventListener('submit', e => { e.preventDefault(); simpan(); });
let tahunIni = new Date().getFullYear();
document.addEventListener('visibilitychange', () => { const t = new Date().getFullYear(); if (!document.hidden) { if (t !== tahunIni) { if (tahun === tahunIni) tahun = t; tahunIni = t; } gambar(); kirimFoto(); } });
addEventListener('online', () => { gambar(); kirimFoto(); }); addEventListener('offline', gambar);

// Begitu versi baru terpasang lengkap, halaman dimuat ulang sendiri, kecuali sedang ada isian terbuka.
let muatUlang = false;
if (!modeCoba && navigator.serviceWorker) {
  const lama = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!lama || muatUlang) return; muatUlang = true; if (!terbuka) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(d => document.addEventListener('visibilitychange', () => { if (!document.hidden) d.update().catch(() => {}); })).catch(() => {});
}
let sudah = false;
const terima_ = s => { S = s; gambar(); if (S.tahap === 'siap' && !sudah) { sudah = true; setTimeout(kirimFoto, 2500); if (modeCoba) queueMicrotask(pulihDraf); else setTimeout(pulihDraf, 600); } };
mulai(terima_, pesan).then(a => { api = a; }).catch(() => { S = { tahap: 'butuhInternet' }; gambar(); });
