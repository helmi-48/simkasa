// Grafik SVG sederhana. Ketuk batang atau titik untuk membaca angkanya di bawah grafik.
const L = 340, KIRI = 54, KANAN = 8;
const kelipatan = maks => { const b = 10 ** Math.floor(Math.log10(maks / 3)), n = maks / 3 / b; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * b; };
const polos = h => h.replace(/<br>/g, ', ').replace(/<i[^>]*><\/i>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const atas = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return h <= 0 ? '' : `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };
const f = n => +n.toFixed(1);
// data: [{ x: label bawah, baca: kalimat, v: [angka, ...] }]; opsi: { id, judul, format, jenis: 'batang' | 'garis' }
export function grafik(data, { id, judul, format, jenis = 'batang', pilih }) {
  const semua = data.flatMap(d => d.v), maks = Math.max(...semua, 1), min = jenis === 'garis' ? Math.min(...semua) : 0;
  const T = 26, B = 150, H = B - T, step = kelipatan((maks - min) || maks), bawah = Math.floor(min / step) * step, puncak = Math.max(Math.ceil(maks / step) * step, bawah + step);
  const y = v => f(B - (v - bawah) / (puncak - bawah) * H), slot = (L - KIRI - KANAN) / data.length, cx = i => f(KIRI + slot * (i + .5));
  const i0 = Math.min(pilih ?? data.length - 1, data.length - 1), n = data[0].v.length;
  let g = '', batas = -99;
  for (let v = bawah; v <= puncak + step / 9; v += step) g += `<line x1="${KIRI}" x2="${L - KANAN}" y1="${y(v)}" y2="${y(v)}" class="gr"/><text x="${KIRI - 7}" y="${y(v) + 5}" text-anchor="end">${format(v)}</text>`;
  const w = Math.min(24, n > 1 ? slot * .36 : slot * .68);
  const tanda = data.map((d, i) => jenis === 'garis' ? '' : d.v.map((v, k) => `<path d="${atas(f(cx(i) - (n * w + (n - 1) * 2) / 2 + k * (w + 2)), y(v), f(w), f(B - y(v)))}" class="s${k}"/>`).join('')).join('');
  const garis = jenis === 'garis' ? `<path d="M${data.map((d, i) => `${cx(i)} ${y(d.v[0])}`).join('L')}" class="ln"/>${data.map((d, i) => `<circle cx="${cx(i)}" cy="${y(d.v[0])}" r="${i === i0 ? 6.5 : 4}" class="ti"/>`).join('')}` : '';
  const label = data.map((d, i) => { if (!d.x || cx(i) - batas < 36) return ''; batas = cx(i); return `<text x="${cx(i)}" y="${B + 19}" text-anchor="middle">${d.x}</text>`; }).join('');
  const kena = data.map((d, i) => `<rect x="${f(KIRI + slot * i)}" y="0" width="${f(slot)}" height="${B + 24}" fill="transparent" data-g="${id}" data-i="${i}"/>`).join('');
  return `<figure class="grafik"><figcaption>${judul}</figcaption><svg viewBox="0 0 ${L} ${B + 26}" role="img" aria-label="${polos(judul)}. ${polos(data[i0].baca)}"><rect x="${f(KIRI + slot * i0)}" y="${T - 12}" width="${f(slot)}" height="${B - T + 36}" rx="6" class="pl"/>${g}${tanda}${garis}${label}${kena}</svg><p class="baca" aria-live="polite">${data[i0].baca}</p></figure>`;
}
// Batang mendatar untuk membandingkan jenis; angkanya selalu terlihat.
export const banding = (baris, format) => { const m = Math.max(...baris.map(b => b[1]), 1); return `<div class="banding">${baris.map(([n, v]) => `<div><span>${n}</span><b>${format(v)}</b><i style="width:${Math.max(1, v / m * 100).toFixed(1)}%"></i></div>`).join('')}</div>`; };
