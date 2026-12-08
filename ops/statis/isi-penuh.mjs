// Every grid of cards ends on a full row. On a phone, a tablet or a desktop alike the grid looks at how many columns it
// really has, then either takes one column more or fewer, or lets the last cards widen, so no row is left half empty.
// A widened card lays its picture beside its text, so it keeps the height of its neighbours.
const KISI = '.grid,.gen,.alat-grid,.ra-grid,.istimewa,.langkah,.kasir-grid,.dasbor-grid,.dua-mata';
const MENDATAR = 'kartu,alat-kartu';

// lays n cards with their base widths into c columns and widens the cards of every short row until it is full
export function rencana(c, dasar) {
  const span = dasar.map((s) => Math.min(s, c));
  const baris = [];
  let isi = [], pakai = 0;
  span.forEach((s, i) => {
    if (pakai + s > c) { baris.push([isi, c - pakai]); isi = []; pakai = 0; }
    isi.push(i); pakai += s;
    if (pakai === c) { baris.push([isi, 0]); isi = []; pakai = 0; }
  });
  if (isi.length) baris.push([isi, c - pakai]);
  let tambah = 0, raksasa = 0;
  for (const [r, sisa] of baris) {
    if (!sisa) continue;
    tambah += sisa;
    // the extra room goes to the last cards of the row first
    r.slice().reverse().forEach((i, k) => { span[i] += Math.floor(sisa / r.length) + (k < sisa % r.length ? 1 : 0); });
  }
  span.forEach((s, i) => { if (s - dasar[i] > 1) raksasa += s - dasar[i] - 1; });
  return { span, tambah, raksasa };
}

// the best number of columns for n cards when the screen gives C: full rows first, then the fewest widened cards
export function pilihKolom(C, dasar) {
  const calon = [[C, 0], [C - 1, 1.5], ...(C >= 3 ? [[C + 1, 2]] : [])];
  let terbaik = null;
  for (const [c, ongkos] of calon) {
    if (c < 1) continue;
    const r = rencana(c, dasar);
    const skor = r.tambah + ongkos + r.raksasa * 0.5;
    if (!terbaik || skor < terbaik.skor) terbaik = { ...r, c, skor };
  }
  return terbaik;
}

function susun(kisi) {
  const anak = [...kisi.children].filter((e) => getComputedStyle(e).display !== 'none' && !e.hidden);
  for (const e of anak) { e.style.gridColumn = ''; e.style.gridTemplateColumns = ''; e.classList.remove('lebar-isi'); }
  kisi.style.gridTemplateColumns = '';
  if (getComputedStyle(kisi).display !== 'grid' || !anak.length) return;
  const C = getComputedStyle(kisi).gridTemplateColumns.split(' ').filter((x) => x && x !== 'none').length;
  if (C < 2) return;
  const dasar = anak.map((e) => (e.classList.contains('utama') && C >= 3 ? 2 : 1));
  const p = pilihKolom(C, dasar);
  if (!p) return;
  if (p.c !== C) kisi.style.gridTemplateColumns = `repeat(${p.c},minmax(0,1fr))`;
  anak.forEach((e, i) => {
    const s = p.span[i];
    e.style.gridColumn = `span ${s}`;
    if (s > dasar[i] && MENDATAR.split(',').some((k) => e.classList.contains(k))) {
      e.classList.add('lebar-isi');
      e.style.gridTemplateColumns = `minmax(0,1fr) minmax(0,${s - 1}fr)`;
    }
  });
}

export function pasangIsiPenuh(akar = document) {
  if (typeof ResizeObserver === 'undefined') return;
  const tunda = new Map();
  const jadwal = (k) => { if (tunda.has(k)) return; tunda.set(k, requestAnimationFrame(() => { tunda.delete(k); susun(k); })); };
  const lebar = new WeakMap();
  const ro = new ResizeObserver((xs) => { for (const x of xs) { const w = Math.round(x.contentRect.width); if (lebar.get(x.target) !== w) { lebar.set(x.target, w); jadwal(x.target); } } });
  const mo = new MutationObserver((xs) => { for (const x of xs) if (x.type === 'childList') jadwal(x.target); });
  for (const k of akar.querySelectorAll(KISI)) { ro.observe(k); mo.observe(k, { childList: true }); jadwal(k); }
}
