/**
 * Pemeriksa mutu mahakarya (Chromium lewat Playwright). Karya buatan mesin hanya terbit bila LOLOS semua:
 *  - kode aman (engine/src/mahakarya.js periksaKode) dan bisa dikompilasi;
 *  - lukisan besar (100.000 panggilan makro) cepat, bervariasi (bukan polos / bukan derau acak semata);
 *  - petak mini: cepat digambar, warnanya dekat warna dasar (mozaik tetap terbaca), bertekstur, BERGERAK, dan tiap petak
 *    berbeda satu sama lain;
 *  - tidak mirip mahakarya lain (sidik dHash 64-bit, jarak Hamming ≥ BEDA_MIN) — „pastikan tidak ada yg sama“.
 */
import { BANTU, COLS, ROWS, periksaKode, MAKS_MAKRO, MAKS_MIKRO, pemainHtml } from '../engine/src/mahakarya.js';

export const BEDA_MIN = 12;
export const AMBANG = { makroMs: 4000, lumStd: 14, warnaUnik: 200, mikroMs: 45, warnaDekat: 0.75, tekstur: 0.7, gerak: 0.6, unik: 0.5 };

export const hamming = (a, b) => {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n;
};

/** Jalankan semua uji di halaman `page`. `lain` = [{n, dhash}] mahakarya yang sudah ada. */
export async function periksaMutu(page, k, lain = []) {
  const err = periksaKode(k.makro, MAKS_MAKRO) || periksaKode(k.mikro, MAKS_MIKRO);
  if (err) return { ok: false, alasan: err };
  const palet = (k.palet ?? []).filter((x) => /^#[0-9a-fA-F]{6}$/.test(x));
  if (palet.length < 3) return { ok: false, alasan: 'palet harus berisi minimal 3 warna hex #rrggbb' };
  await page.setContent('<!doctype html><html><body></body></html>');
  const h = await page.evaluate(async ({ bantu, palet: pl, makro, mikro, COLS: C, ROWS: R }) => {
    // eslint-disable-next-line no-eval
    const H = (0, eval)(bantu)(pl);
    let fMa;
    let fMi;
    try { fMa = new Function('u', 'v', 'H', makro); fMi = new Function('g', 's', 't', 'c', 'k', 'H', mikro); } catch (e) { return { alasan: `sintaks: ${e.message}` }; }
    const N = C * R;
    const war = new Float32Array(N * 3);
    const t0 = performance.now();
    for (let r = 0; r < R; r += 1) {
      for (let c = 0; c < C; c += 1) {
        let w;
        try { w = fMa((c + 0.5) / C, (r + 0.5) / R, H); } catch (e) { return { alasan: `makro galat: ${e.message}` }; }
        if (!w || w.length < 3 || ![w[0], w[1], w[2]].every((x) => Number.isFinite(x))) return { alasan: `makro harus mengembalikan [r,g,b] angka (petak ${r * C + c} memberi ${JSON.stringify(w)?.slice(0, 60)})` };
        const i = (r * C + c) * 3;
        war[i] = Math.min(255, Math.max(0, w[0])); war[i + 1] = Math.min(255, Math.max(0, w[1])); war[i + 2] = Math.min(255, Math.max(0, w[2]));
      }
      if (performance.now() - t0 > 15000) return { alasan: 'makro terlalu lambat (>15 detik untuk 100.000 petak)' };
    }
    const makroMs = performance.now() - t0;
    let s1 = 0; let s2 = 0;
    const unik = new Set();
    const lum = new Float32Array(N);
    for (let i = 0; i < N; i += 1) {
      const L = 0.2126 * war[i * 3] + 0.7152 * war[i * 3 + 1] + 0.0722 * war[i * 3 + 2];
      lum[i] = L; s1 += L; s2 += L * L;
      unik.add(((war[i * 3] >> 4) << 8) | ((war[i * 3 + 1] >> 4) << 4) | (war[i * 3 + 2] >> 4));
    }
    const lumStd = Math.sqrt(Math.max(0, s2 / N - (s1 / N) ** 2));
    // dHash 9×8 dari kecerahan lukisan besar
    const blok = [];
    for (let by = 0; by < 8; by += 1) {
      for (let bx = 0; bx < 9; bx += 1) {
        let s = 0; let n = 0;
        const x0 = Math.floor(bx * C / 9); const x1 = Math.floor((bx + 1) * C / 9); const y0 = Math.floor(by * R / 8); const y1 = Math.floor((by + 1) * R / 8);
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { s += lum[y * C + x]; n += 1; }
        blok.push(s / n);
      }
    }
    let bits = '';
    for (let by = 0; by < 8; by += 1) for (let bx = 0; bx < 8; bx += 1) bits += blok[by * 9 + bx] < blok[by * 9 + bx + 1] ? '1' : '0';
    const dhash = BigInt(`0b${bits}`).toString(16).padStart(16, '0');

    // petak mini: 400 contoh tersebar di seluruh kanvas, ukuran 48 px
    const S = 48; const K = 400;
    const cv = document.createElement('canvas'); cv.width = 20 * S; cv.height = 20 * S;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const ids = Array.from({ length: K }, (_, j) => Math.floor((j + 0.37) * N / K) % N);
    const warna = (k) => [war[k * 3], war[k * 3 + 1], war[k * 3 + 2]];
    let galat = null;
    const lukis = (t, s = S) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height);
      for (let j = 0; j < K; j += 1) {
        const x = (j % 20) * s; const y = Math.floor(j / 20) * s;
        g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.translate(x, y);
        try { fMi(g, s, t, warna(ids[j]), ids[j], H); } catch (e) { galat ??= `mikro galat (petak ${ids[j]}, s=${s}): ${e.message}`; }
        g.restore();
      }
    };
    lukis(0.1); if (galat) return { alasan: galat };
    const ms = [];
    for (const t of [0.4, 1.1, 2.3]) { const a = performance.now(); lukis(t); ms.push(performance.now() - a); }
    ms.sort((a, b) => a - b);
    const mikroMs = ms[1];
    lukis(0.7); const A = g.getImageData(0, 0, cv.width, cv.height).data;
    lukis(1.9); const B = g.getImageData(0, 0, cv.width, cv.height).data;
    let dekat = 0; let bertekstur = 0; let bergerak = 0;
    const sidik = new Set();
    for (let j = 0; j < K; j += 1) {
      const x0 = (j % 20) * S; const y0 = Math.floor(j / 20) * S;
      let r = 0; let gg = 0; let b = 0; let l1 = 0; let l2 = 0; let d = 0; let n = 0;
      const sub = new Float32Array(16); const subN = new Float32Array(16);
      for (let y = 0; y < S; y += 2) {
        for (let x = 0; x < S; x += 2) {
          const p = ((y0 + y) * cv.width + x0 + x) * 4;
          r += A[p]; gg += A[p + 1]; b += A[p + 2];
          const L = 0.2126 * A[p] + 0.7152 * A[p + 1] + 0.0722 * A[p + 2];
          l1 += L; l2 += L * L;
          d += (Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]) + Math.abs(A[p + 2] - B[p + 2])) / 3;
          const si = Math.floor(y / (S / 4)) * 4 + Math.floor(x / (S / 4)); sub[si] += L; subN[si] += 1;
          n += 1;
        }
      }
      const c = warna(ids[j]);
      const beda = (Math.abs(r / n - c[0]) + Math.abs(gg / n - c[1]) + Math.abs(b / n - c[2])) / 3;
      if (beda < 70) dekat += 1;
      const sd = Math.sqrt(Math.max(0, l2 / n - (l1 / n) ** 2));
      if (sd > 8) bertekstur += 1;
      if (d / n > 3) bergerak += 1;
      const rata = l1 / n;
      sidik.add(Array.from(sub, (v, i) => { const z = v / subN[i] - rata; return z > 10 ? 2 : z < -10 ? 0 : 1; }).join(''));
    }
    // ukuran kecil tidak boleh galat
    lukis(1.3, 10); if (galat) return { alasan: galat };
    lukis(1.3, 160); if (galat) return { alasan: galat };
    return { makroMs, lumStd, warnaUnik: unik.size, dhash, mikroMs, warnaDekat: dekat / K, tekstur: bertekstur / K, gerak: bergerak / K, unik: sidik.size / K };
  }, { bantu: BANTU, palet, makro: k.makro, mikro: k.mikro, COLS, ROWS });
  if (h.alasan) return { ok: false, alasan: h.alasan };
  const A = AMBANG;
  const salah = [];
  if (h.makroMs > A.makroMs) salah.push(`makro lambat: ${Math.round(h.makroMs)} ms untuk 100.000 petak (maks ${A.makroMs})`);
  if (h.lumStd < A.lumStd) salah.push(`lukisan besar terlalu datar (simpangan kecerahan ${h.lumStd.toFixed(1)} < ${A.lumStd})`);
  if (h.warnaUnik < A.warnaUnik) salah.push(`warna lukisan besar terlalu sedikit (${h.warnaUnik} < ${A.warnaUnik})`);
  if (h.mikroMs > A.mikroMs) salah.push(`mikro lambat: ${h.mikroMs.toFixed(1)} ms untuk 400 petak 48 px (maks ${A.mikroMs})`);
  if (h.warnaDekat < A.warnaDekat) salah.push(`warna rata-rata petak menyimpang dari c (${Math.round(h.warnaDekat * 100)}% dekat, minimal ${A.warnaDekat * 100}%)`);
  if (h.tekstur < A.tekstur) salah.push(`petak terlalu polos (${Math.round(h.tekstur * 100)}% bertekstur, minimal ${A.tekstur * 100}%)`);
  if (h.gerak < A.gerak) salah.push(`petak kurang bergerak (${Math.round(h.gerak * 100)}% bergerak antara t=0,7 dan t=1,9; minimal ${A.gerak * 100}%)`);
  if (h.unik < A.unik) salah.push(`petak terlalu seragam (${Math.round(h.unik * 100)}% pola berbeda, minimal ${A.unik * 100}%)`);
  for (const o of lain) {
    if (o.dhash && hamming(o.dhash, h.dhash) < BEDA_MIN) salah.push(`lukisan besar terlalu mirip mahakarya #${o.n} (jarak sidik ${hamming(o.dhash, h.dhash)} < ${BEDA_MIN})`);
  }
  return { ok: salah.length === 0, alasan: salah.join('; '), stat: h, dhash: h.dhash };
}

/** Tangkapan layar pratinjau 1600×1000 (seluruh lukisan) dari pemutar asli → PNG. */
export async function pratinjau(page, k) {
  const html = pemainHtml(k);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route('https://pratinjau.axto.test/**', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.goto('https://pratinjau.axto.test/karya?pratinjau=1');
  await page.waitForFunction(() => window.__siap === true, null, { timeout: 120_000 });
  await page.waitForTimeout(150);
  const png = await page.screenshot({ type: 'png' });
  await page.unroute('https://pratinjau.axto.test/**');
  return png;
}
