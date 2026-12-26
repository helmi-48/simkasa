// Pembuat .xlsx kecil tanpa pustaka luar, supaya cadangan bisa diunduh walau tanpa internet.
import { aktif, jual, terima, jumlahHutang, biayaSemua, sisaHutang, rekap } from './hitung.js';
const enc = new TextEncoder();
const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TABEL = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = TABEL[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(berkas) {
  const isi = [], pusat = []; let pos = 0;
  for (const [nama, teks] of berkas) {
    const n = enc.encode(nama), d = enc.encode(teks), c = crc(d);
    const u = (v, b) => Array.from({ length: b }, (_, i) => (v >>> (8 * i)) & 255);
    const inti = [...u(20, 2), ...u(0x800, 2), ...u(0, 2), ...u(0, 2), ...u(0x5c21, 2), ...u(c, 4), ...u(d.length, 4), ...u(d.length, 4), ...u(n.length, 2), ...u(0, 2)];
    const kepala = new Uint8Array([...u(0x04034b50, 4), ...inti, ...n]);
    isi.push(kepala, d);
    pusat.push(new Uint8Array([...u(0x02014b50, 4), ...u(20, 2), ...inti, ...u(0, 2), ...u(0, 2), ...u(0, 2), ...u(0, 4), ...u(pos, 4), ...n]));
    pos += kepala.length + d.length;
  }
  const p = pusat.reduce((s, a) => s + a.length, 0), u = (v, b) => Array.from({ length: b }, (_, i) => (v >>> (8 * i)) & 255);
  return new Blob([...isi, ...pusat, new Uint8Array([...u(0x06054b50, 4), ...u(0, 4), ...u(berkas.length, 2), ...u(berkas.length, 2), ...u(p, 4), ...u(pos, 4), ...u(0, 2)])],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const huruf = i => String.fromCharCode(65 + i);
const seri = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 + 25569; };
// Jenis kolom: teks, angka, tgl. Sel {f, v} adalah rumus beserta hasilnya.
function lembar({ kolom, baris, total }) {
  const sel = (v, j, i, r, tebal) => {
    const a = huruf(i) + r;
    if (v == null || v === '') return '';
    if (typeof v === 'object') return `<c r="${a}" s="${tebal ? 4 : 2}"><f>${x(v.f)}</f><v>${v.v}</v></c>`;
    if (j === 'tgl' && /^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${a}" s="3"><v>${seri(v)}</v></c>`;
    if (typeof v === 'number') return `<c r="${a}" s="${tebal ? 4 : 2}"><v>${v}</v></c>`;
    return `<c r="${a}" t="inlineStr" s="${tebal ? 5 : 0}"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  };
  const brs = (b, r, t) => `<row r="${r}">${b.map((v, i) => sel(v, kolom[i][1], i, r, t)).join('')}</row>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${kolom.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k[2]}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${kolom.map((k, i) => `<c r="${huruf(i)}1" t="inlineStr" s="1"><is><t>${x(k[0])}</t></is></c>`).join('')}</row>${baris.map((b, i) => brs(b, i + 2)).join('')}${total && baris.length ? brs(total(baris.length + 1), baris.length + 2, true) : ''}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
export function bukuKerja(d, L) {
  const urut = l => aktif(l).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.dibuat || 0) - (b.dibuat || 0));
  const jml = (k, r, v) => ({ f: `SUM(${k}2:${k}${r})`, v }), s = (l, f) => l.reduce((t, y) => t + (f(y) || 0), 0);
  const P = urut(d.panen), B = biayaSemua(d).sort((a, b) => a.tanggal.localeCompare(b.tanggal)), HT = urut(d.hutang), J = urut(d.jadwal);
  const tahun = [...new Set([...P, ...B].map(y => y.tanggal.slice(0, 4)))].sort(), R = tahun.map(t => rekap(d, Number(t)));
  const mut = tahun.length || HT.length ? [...new Set([...HT, ...P].map(y => y.tanggal.slice(0, 4)))].sort().flatMap(t => rekap(d, Number(t)).mutasi) : [];
  const lbr = [
    ['Rekap tahunan', { kolom: [['Tahun', 'teks', 10], ['Kali panen', 'angka', 12], ['Berat (kg)', 'angka', 13], ['Harga rata-rata', 'angka', 16], ['Penjualan', 'angka', 16], ['Ongkos mobil', 'angka', 15], ['Hasil bersih', 'angka', 16], ['Biaya', 'angka', 16], ['Laba', 'angka', 16]],
      baris: R.map((r, i) => [tahun[i], r.kali, r.berat, Math.round(r.hargaRata), r.kotor, r.ongkos, { f: `E${i + 2}-F${i + 2}`, v: r.masuk }, r.keluar, { f: `G${i + 2}-H${i + 2}`, v: r.masuk - r.keluar }]) }],
    ['Panen', { kolom: [['Tanggal', 'tgl', 13], ['Tandan', 'angka', 10], ['Berat (kg)', 'angka', 12], ['Harga per kg', 'angka', 13], ['Penjualan', 'angka', 15], ['Angsuran hutang', 'angka', 17], ['Ongkos mobil', 'angka', 15], ['Diterima', 'angka', 15], ['Total di nota', 'angka', 15], ['Catatan', 'teks', 55], ['Dicatat oleh', 'teks', 28], ['Foto nota', 'teks', 60]],
      baris: P.map((p, i) => [p.tanggal, p.tandan, p.berat, p.harga, { f: `C${i + 2}*D${i + 2}`, v: jual(p) }, p.potongan, p.om, { f: `E${i + 2}-F${i + 2}-G${i + 2}`, v: terima(p) }, p.nota, p.ket, p.oleh, p.foto ? 'https://drive.google.com/file/d/' + p.foto + '/view' : '']),
      total: r => ['Total', jml('B', r, s(P, p => p.tandan)), jml('C', r, s(P, p => p.berat)), '', jml('E', r, s(P, jual)), jml('F', r, s(P, p => p.potongan)), jml('G', r, s(P, p => p.om)), jml('H', r, s(P, terima)), '', '', '', ''] }],
    ['Biaya', { kolom: [['Tanggal', 'tgl', 13], ['Jenis', 'teks', 14], ['Pekerjaan', 'teks', 16], ['Jumlah', 'angka', 15], ['Sumber', 'teks', 16], ['Keterangan', 'teks', 45]],
      baris: B.map(b => [b.tanggal, L.KAT[b.kategori] || 'Lainnya', b.kerja ? L.KERJA[b.kerja] : '', b.jumlah, b.dari === 'hutang' ? 'Hutang ke toko' : 'Menu Biaya', b.ket]), total: r => ['Total', '', '', jml('D', r, s(B, b => b.jumlah)), '', ''] }],
    ['Hutang', { kolom: [['Tanggal', 'tgl', 13], ['Jenis', 'teks', 22], ['Untuk', 'teks', 16], ['Perubahan', 'angka', 15], ['Sisa', 'angka', 15], ['Keterangan', 'teks', 45]],
      baris: mut.map((h, i) => [h.tanggal, { pinjam: 'Berhutang', bayar: 'Membayar', nota: 'Angsuran di nota' }[h.jenis], L.UNTUK[h.untuk] || '', h.ubah, { f: i ? `E${i + 1}+D${i + 2}` : 'D2', v: h.sisa }, h.ket]) }],
    ['Jadwal', { kolom: [['Rencana', 'tgl', 13], ['Pekerjaan', 'teks', 24], ['Bahan', 'teks', 20], ['Jumlah (kg)', 'angka', 13], ['Selesai', 'tgl', 13], ['Ulang (bulan)', 'angka', 14], ['Keterangan', 'teks', 45]],
      baris: J.map(j => [j.tanggal, L.JADWAL[j.jenis], j.bahan, j.kg, j.selesai, j.ulang, j.ket]) }],
    ['Data mentah', { kolom: [['Kumpulan', 'teks', 12], ['ID', 'teks', 24], ['Isi (jangan diubah, untuk pemulihan)', 'teks', 100]],
      baris: [['kebun', 'utama', JSON.stringify(d.kebun)], ...['panen', 'biaya', 'hutang', 'jadwal'].flatMap(k => d[k].map(({ id, tunda, ...v }) => [k, id, JSON.stringify(v)]))] }]
  ];
  const R0 = 'http://schemas.openxmlformats.org/', K = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml', `${K}<Types xmlns="${R0}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lbr.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${K}<Relationships xmlns="${R0}package/2006/relationships"><Relationship Id="rId1" Type="${R0}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${K}<workbook xmlns="${R0}spreadsheetml/2006/main" xmlns:r="${R0}officeDocument/2006/relationships"><sheets>${lbr.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${K}<Relationships xmlns="${R0}package/2006/relationships">${lbr.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R0}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${R0}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${K}<styleSheet xmlns="${R0}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12382A"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="3" fontId="2" applyNumberFormat="1" applyFont="1"/><xf fontId="2" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...lbr.map(([, l], i) => [`xl/worksheets/sheet${i + 1}.xml`, lembar(l)])
  ]);
}
