/**
 * Generator kendaraan jalan raya seri II (pemilik, 30 Nov 2026: „misal mobil, gambar seluruh jenis mobil baik yg sudah ada
 * maupun jenis mobil masa depan, dan jadikan animasi interaktif dengan suara“). Setiap petak memilih satu JENIS dari daftar
 * subjeknya, lalu proporsi, warna, velg, jendela & aksesori diacak per petak — jadi 100.000 kendaraan tidak ada yang sama.
 * Kode yang dihasilkan adalah badan fungsi mikro (koordinat lokal −50..50, tanah di y = 8, menghadap kanan).
 */

/** Pengaturan per jenis (kode JS yang mengubah variabel bentuk). Hanya jenis milik subjek yang ikut ke kode petak. */
export const JENIS = {
  sedan: '',
  hatch: 'L = q(40, 56, 66); c0 = 0.1; rw = 3; c1 = q(41, 0.58, 0.66);',
  wagon: 'c0 = 0.06; rw = 2; rak = H.rnd(k, 42) < 0.5; jn2 = 3;',
  coupe: 'hr = q(43, 6.5, 8.5); c0 = 0.36; c1 = 0.62; rw = 14; jn2 = 1;',
  convertible: 'atap = false;',
  suv: 'hb = q(44, 15, 18); hr = q(45, 11, 13); cl = q(46, 4, 6); R = q(47, 8.5, 10); c0 = 0.08; rw = 2; rak = H.rnd(k, 48) < 0.6; jn2 = 3;',
  pickup: 'hb = 14; cl = 5; R = 9.5; c0 = 0.44; c1 = 0.7; rw = 1; bak = true;',
  minivan: 'hb = 16; hr = 13; c0 = 0.05; c1 = 0.78; rw = 2; fw = 16; nose = 10; jn2 = 3;',
  limo: 'L = q(49, 104, 118); jn2 = 4; c0 = 0.2; c1 = 0.72;',
  jip: 'hb = 16; hr = 13; cl = 7; R = 10; c0 = 0.12; rw = 0; fw = 3; nose = 1; cadangan = true;',
  sport: 'hb = 9; hr = 7; cl = 0.5; c0 = 0.38; c1 = 0.6; fw = 16; rw = 18; nose = 14; spoiler = true; jn2 = 1;',
  supercar: 'hb = 8; hr = 6; cl = 0.3; c0 = 0.34; c1 = 0.56; fw = 20; rw = 22; nose = 18; jn2 = 1; baji = true;',
  mini: 'L = q(50, 44, 52); hb = 13; hr = 14; c0 = 0.12; c1 = 0.82; rw = 2; fw = 7; R = 6; jn2 = 1;',
  klasik: 'spatbor = true; hb = 11; hr = 12; R = 7; c0 = 0.3; c1 = 0.58;',
  kodok: 'kubah = true; L = 62; R = 7;',
  muscle: 'L = 86; hb = 12; hr = 8; c0 = 0.34; c1 = 0.56; rw = 16; garisBalap = true; skop = true;',
  listrik: 'led = true; tutupVelg = true; c0 = 0.18; c1 = 0.7; fw = 18; rw = 16; nose = 12;',
  cyber: 'baji = true; led = true; hb = 14; hr = 10; c0 = 0.3; c1 = 0.5; tutupVelg = true; jn2 = 1;',
  terbang: 'terbang = true; sayap = true; led = true;',
  pod: 'pod = true; led = true;',
  otonom: 'kotak = true; hb = 22; c0 = 0.04; c1 = 0.96; fw = 4; jn2 = 1; led = true; tutupVelg = true; L = 56;',
  surya: 'hb = 7; hr = 5; c0 = 0.42; c1 = 0.58; panel = true; tutupVelg = true; L = 84; fw = 14; rw = 14; nose = 18;',
  // balap
  f1: 'f1 = true; atap = false; L = 84; hb = 6; R = 8; cl = 0;',
  lemans: 'baji = true; hb = 9; hr = 7; cl = 0.2; c0 = 0.4; c1 = 0.6; spoiler = true; tutupVelg = H.rnd(k, 52) < 0.5;',
  reli: 'L = 62; c0 = 0.1; rw = 3; cl = 4; R = 8; skop = true; garisBalap = true; lumpur = true;',
  stockcar: 'L = 84; hb = 11; hr = 8; c0 = 0.32; c1 = 0.56; rw = 12; spoiler = true; garisBalap = true; nomorBulat = true;',
  dragster: 'drag = true; atap = false; L = 110; hb = 5; R = 6; cl = 0;',
  gokar: 'gokar = true; atap = false; L = 40; hb = 4; R = 5; cl = 0;',
  balapmasa: 'baji = true; terbang = H.rnd(k, 53) < 0.5; led = true; hb = 7; hr = 5; c0 = 0.38; c1 = 0.56; tutupVelg = true;',
  // klasik
  roadster: 'spatbor = true; atap = false; hb = 10; R = 7.5; L = 70;',
  modelt: 'spatbor = true; hb = 12; hr = 16; R = 9; L = 58; c0 = 0.2; c1 = 0.62; rw = 0; fw = 0; nose = 2; jn2 = 1;',
  woodie: 'c0 = 0.06; rw = 2; kayu = true; spatbor = H.rnd(k, 54) < 0.5;',
  // bus
  kota: 'kotak = true; L = q(51, 108, 124); hb = 30; c0 = 0.02; c1 = 0.98; fw = 3; jn2 = 7; R = 8;',
  tingkat: 'kotak = true; L = q(51, 96, 110); hb = 42; c0 = 0.02; c1 = 0.98; fw = 2; jn2 = 6; tingkat = true; R = 8;',
  sekolah: 'kotak = true; L = 110; hb = 28; c0 = 0.02; c1 = 0.86; fw = 2; jn2 = 6; moncong = true; R = 8;',
  gandeng: 'kotak = true; L = 132; hb = 28; c0 = 0.02; c1 = 0.98; fw = 3; jn2 = 9; gandeng = true; R = 7.5;',
  minibus: 'kotak = true; L = 70; hb = 24; c0 = 0.03; c1 = 0.9; fw = 9; jn2 = 4; R = 7.5;',
  pariwisata: 'kotak = true; L = 120; hb = 34; c0 = 0.02; c1 = 0.97; fw = 8; jn2 = 6; kacaBesar = true; R = 8;',
  troli: 'kotak = true; L = 112; hb = 30; c0 = 0.02; c1 = 0.98; fw = 3; jn2 = 7; tiang = true; R = 8;',
  busmasa: 'kotak = true; L = 108; hb = 30; c0 = 0.02; c1 = 0.98; fw = 14; jn2 = 1; led = true; tutupVelg = true; kacaBesar = true; R = 7.5;',
  // truk
  boks: 'truk = 1; L = 112; R = 8.5;',
  trailer: 'truk = 2; L = 134; R = 8;',
  tangki: 'truk = 3; L = 120; R = 8;',
  jungkit: 'truk = 4; L = 104; R = 9.5;',
  bakTerbuka: 'truk = 5; L = 112; R = 8;',
  pengangkut: 'truk = 6; L = 134; R = 8;',
  molen: 'truk = 7; L = 104; R = 9;',
  trukmasa: 'truk = 8; L = 128; R = 8; led = true; tutupVelg = true;',
  // pemadam
  pompa: 'truk = 1; L = 104; R = 8.5; merah = true;',
  tangga: 'truk = 9; L = 118; R = 8.5; merah = true;',
  bandara: 'truk = 10; L = 112; R = 10; merah = true;',
  pemadammasa: 'truk = 8; L = 118; R = 8; merah = true; led = true; tutupVelg = true;',
  // monster
  monsterpickup: 'pickupBak = true; monster = true;',
  monstersuv: 'monster = true; hb = 16; hr = 12; c0 = 0.1; rw = 2;',
  monstersport: 'monster = true; hb = 10; hr = 7; c0 = 0.36; c1 = 0.6; fw = 16; rw = 16; nose = 12;',
  monsterbus: 'monster = true; kotak = true; L = 84; hb = 24; c0 = 0.03; c1 = 0.97; fw = 4; jn2 = 4;',
  monstermasa: 'monster = true; baji = true; led = true; hb = 12; hr = 9; c0 = 0.3; c1 = 0.55;',
};

/** Badan fungsi mikro untuk satu subjek. `daftar` = jenis yang mungkin, `dekor` = ciri subjek (taksi/polisi/ambulans/…). */
export function kodeJalan(daftar, dekor = '') {
  const kasus = daftar.map((j) => `case ${JSON.stringify(j)}: ${JENIS[j] ?? ''} break;`).join('\n  ');
  return `const JN = ${JSON.stringify(daftar)}, jn = JN[Math.floor(H.rnd(k, 11) * JN.length)];
const q = (j, a, b) => a + (b - a) * H.rnd(k, j);
const pil = (j, arr) => arr[Math.floor(H.rnd(k, j) * arr.length)];
let cat = H.mixc(c, H.pal[Math.floor(H.rnd(k, 12) * 5)], 0.4 + H.rnd(k, 13) * 0.35);
const cat2 = H.mixc(cat, H.rnd(k, 14) < 0.5 ? [255, 255, 255] : [25, 25, 35], 0.55);
const kaca = H.rgb(H.mixc(dk, [150, 205, 255], 0.45)), gelap = H.rgb(H.mixc(dk, [0, 0, 0], 0.4));
let L = q(20, 70, 86), hb = q(21, 11, 15), hr = q(22, 9, 12), R = q(23, 6.5, 8.5), cl = q(24, 1, 3), c0 = q(25, 0.28, 0.36), c1 = q(26, 0.6, 0.7), fw = q(27, 6, 11), rw = q(28, 5, 10), nose = q(29, 4, 9);
let atap = true, bak = false, kotak = false, terbang = false, pod = false, sayap = false, spoiler = H.rnd(k, 30) < 0.15, rak = H.rnd(k, 31) < 0.1, garisBalap = H.rnd(k, 32) < 0.16, duaWarna = H.rnd(k, 33) < 0.3;
let spatbor = false, led = false, panel = false, baji = false, kubah = false, tutupVelg = H.rnd(k, 34) < 0.15, jn2 = 2, cadangan = false, skop = false, f1 = false, drag = false, gokar = false, lumpur = false, nomorBulat = false, kayu = false;
let tingkat = false, moncong = false, gandeng = false, kacaBesar = false, tiang = false, truk = 0, merah = false, monster = false, pickupBak = false;
switch (jn) {
  ${kasus}
  default: break;
}
if (pickupBak) { hb = 14; c0 = 0.44; c1 = 0.7; rw = 1; bak = true; }
const DK = ${JSON.stringify(dekor)};
if (merah || DK === 'pemadam') cat = H.mixc(cat, [215, 35, 30], 0.6);
if (DK === 'taksi') cat = H.mixc(cat, pil(55, [[250, 200, 40], [40, 160, 220], [240, 240, 240], [30, 30, 30]]), 0.55);
if (DK === 'polisi') cat = H.mixc(cat, pil(55, [[245, 245, 250], [20, 30, 60], [30, 30, 30]]), 0.55);
if (DK === 'ambulans') cat = H.mixc(cat, [245, 245, 245], 0.6);
if (monster) { R = R * 1.9 + 4; cl = cl + 9; }
const boost = typeof AKTIF === 'number' ? AKTIF : 0;
const laju = sp * (1 + boost * 4);
const bob = terbang || pod ? Math.sin(t * 2.2 + ph) * 3 - 6 : Math.sin(t * 11 * laju + ph) * 0.35 + (monster ? Math.abs(Math.sin(t * 3 + ph)) * -3 : 0);
g.translate(0, 12 + bob);
const skl = Math.min(1.3, 112 / (L + 8)); g.scale(skl, skl);
const xr = -L / 2, xf = L / 2, yg = 8, yb = yg - R * 0.55 - cl, yh = yb - hb, yr = yh - hr, cx0 = xr + L * c0, cx1 = xr + L * c1;
const cR = H.rgb(cat), cR2 = H.rgb(cat2);
if (!terbang && !pod) el(0, yg + 1.2, L * 0.48, 1.6, 0, H.rgb(dk, 0.35));
else { const hv = 0.4 + 0.3 * Math.sin(t * 9 + ph); el(-L * 0.25, yg - 2, 9, 2.5, 0, H.rgb([120, 220, 255], hv)); el(L * 0.25, yg - 2, 9, 2.5, 0, H.rgb([120, 220, 255], hv)); }
const pelek = (x0) => {
  if (terbang || pod) return;
  const y0 = yg - R, a = t * 9 * laju;
  el(x0, y0, R, R, 0, gelap);
  if (tutupVelg) { el(x0, y0, R * 0.62, R * 0.62, 0, H.rgb(H.mixc(cat, [230, 230, 235], 0.5))); garis(x0 - Math.cos(a) * R * 0.5, y0 - Math.sin(a) * R * 0.5, x0 + Math.cos(a) * R * 0.5, y0 + Math.sin(a) * R * 0.5, R * 0.08, H.rgb(dk, 0.6)); return; }
  el(x0, y0, R * 0.6, R * 0.6, 0, H.rgb([205, 208, 215]));
  if (halus) { const n = 4 + Math.floor(H.rnd(k, 35) * 5); for (let i = 0; i < n; i++) garis(x0, y0, x0 + Math.cos(a + i * H.TAU / n) * R * 0.56, y0 + Math.sin(a + i * H.TAU / n) * R * 0.56, Math.max(0.6, R * 0.1), H.rgb(dk)); }
  el(x0, y0, R * 0.16, R * 0.16, 0, H.rgb(dk));
};
const lampuDepan = (x0, y0) => { el(x0, y0, 2, 1.5, 0, H.rgb([255, 245, 190])); if (halus) { const lg = g.createRadialGradient(x0, y0, 0, x0, y0, 14); lg.addColorStop(0, H.rgb([255, 245, 190], 0.35 + boost * 0.4)); lg.addColorStop(1, H.rgb([255, 245, 190], 0)); g.fillStyle = lg; g.fillRect(x0, y0 - 14, 14, 28); } };
const lampuBelakang = (x0, y0) => el(x0, y0, 1.4, 1.6, 0, H.rgb([255, 50, 50], 0.85));
const sirine = (x0, y0, w) => { const kd = Math.sin(t * 12 + ph) > 0; rect(x0 - w / 2, y0 - 2.5, w, 2.5, H.rgb(dk)); el(x0 - w / 4, y0 - 2.5, w / 4, 2, 0, H.rgb(kd ? [255, 50, 50] : [60, 110, 255])); el(x0 + w / 4, y0 - 2.5, w / 4, 2, 0, H.rgb(kd ? [60, 110, 255] : [255, 50, 50])); if (halus && kd) el(x0, y0 - 3, w, 4, 0, H.rgb([255, 80, 80], 0.25)); };
const gandar = (xs) => { for (const x0 of xs) pelek(x0); };
if (truk > 0) {
  const kab = truk === 8 ? 24 : 20, tinggiKab = 22, xk = xf - kab;
  const tinggiBak = truk === 2 || truk === 6 ? 26 : truk === 9 || truk === 10 ? 24 : 22;
  if (truk === 3) { rect(xr, yb - 4, xk - xr - 3, 4, gelap); el((xr + xk - 3) / 2, yb - 13, (xk - xr - 3) / 2, 10, 0, H.rgb(H.mixc(cat, [220, 220, 225], 0.6))); g.fillStyle = H.rgb(cat); g.fillRect(xr + 4, yb - 14, xk - xr - 11, 2); }
  else if (truk === 4) { const ang = -0.25 - Math.max(0, Math.sin(t * 0.7 + ph)) * 0.35 * (1 + boost); g.save(); g.translate(xr + 4, yb - 4); g.rotate(ang); poly([0, 0, xk - xr - 8, 0, xk - xr - 4, -16, -2, -16], cR); rect(2, -20, xk - xr - 14, 5, H.rgb(H.mixc(c, [120, 90, 60], 0.6))); g.restore(); }
  else if (truk === 5) { rect(xr, yb - 6, xk - xr - 3, 6, cR); for (let i = 0; i < 3; i++) rect(xr + 4 + i * 12, yb - 15, 10, 9, H.rgb(H.mixc(c, H.pal[Math.floor(H.rnd(k, 60 + i) * 5)], 0.6))); }
  else if (truk === 6) { rect(xr, yb - 5, xk - xr - 3, 3, gelap); rect(xr, yb - 20, xk - xr - 3, 2, gelap); for (let i = 0; i < 3; i++) { const cc = H.rgb(H.mixc(c, H.pal[Math.floor(H.rnd(k, 70 + i) * 5)], 0.7)); poly([xr + 2 + i * 24, yb - 5, xr + 22 + i * 24, yb - 5, xr + 19 + i * 24, yb - 10, xr + 6 + i * 24, yb - 10], cc); poly([xr + 2 + i * 24, yb - 20, xr + 22 + i * 24, yb - 20, xr + 19 + i * 24, yb - 25, xr + 6 + i * 24, yb - 25], cc); } }
  else if (truk === 7) { rect(xr, yb - 4, xk - xr - 3, 4, gelap); const dx0 = (xr + xk - 3) / 2; g.save(); g.translate(dx0, yb - 13); g.rotate(-0.18); el(0, 0, (xk - xr) / 2 - 3, 10, 0, H.rgb(H.mixc(cat, [230, 230, 235], 0.5))); if (halus) { const a = t * 2 * laju; for (let i = 0; i < 4; i++) { const xx = (((i / 4 + a / H.TAU) % 1) - 0.5) * ((xk - xr) - 8); garis(xx - 4, -9, xx + 4, 9, 2, cR); } } g.restore(); }
  else if (truk === 9) { rect(xr, yb - tinggiBak, xk - xr - 2, tinggiBak, cR); const ang = -0.1 - Math.max(0, Math.sin(t * 0.5 + ph)) * 0.3; g.save(); g.translate(xr + 6, yb - tinggiBak - 2); g.rotate(ang); garis(0, 0, xk - xr + 6, 0, 2.2, H.rgb(H.mixc(lt, [230, 230, 230], 0.5))); garis(0, -4, xk - xr + 6, -4, 2.2, H.rgb(H.mixc(lt, [230, 230, 230], 0.5))); if (halus) for (let i = 0; i < 12; i++) garis(i * (xk - xr + 6) / 12, 0, i * (xk - xr + 6) / 12, -4, 1, H.rgb(dk)); g.restore(); }
  else if (truk === 10) { rect(xr, yb - tinggiBak, xk - xr - 2, tinggiBak, cR); const sa = Math.sin(t * 1.2 + ph) * 0.3; garis(xk - 6, yb - tinggiBak - 4, xk + 10 + Math.cos(sa) * 6, yb - tinggiBak - 10 + Math.sin(sa) * 6, 2.4, H.rgb(dk)); if (boost > 0 || Math.sin(t * 0.8 + ph) > 0.4) for (let i = 0; i < 5; i++) el(xk + 14 + i * 5, yb - tinggiBak - 12 + i * 2, 2 + i, 1.6 + i * 0.5, 0, H.rgb([200, 230, 255], 0.5 - i * 0.08)); }
  else { rect(xr, yb - tinggiBak, xk - xr - 3, tinggiBak, truk === 8 ? H.rgb(H.mixc(cat, [240, 240, 245], 0.5)) : H.rgb(H.mixc(cat, H.pal[Math.floor(H.rnd(k, 15) * 5)], 0.5))); if (halus && truk !== 8) { g.fillStyle = H.rgb(cat2); g.fillRect(xr + 3, yb - tinggiBak * 0.62, xk - xr - 10, 3); } }
  if (truk === 2 || truk === 6) { rect(xk - 8, yb - 6, 10, 3, gelap); }
  if (truk === 8) { poly([xk - 2, yb, xk - 2, yb - tinggiKab - 6, xf - 12, yb - tinggiKab - 6, xf, yb - 10, xf, yb], cR); poly([xk + 4, yb - tinggiKab, xf - 12, yb - tinggiKab, xf - 4, yb - 13, xk + 4, yb - 13], kaca); }
  else { rect(xk, yb - tinggiKab, kab, tinggiKab, cR); poly([xk + kab * 0.45, yb - tinggiKab + 3, xf - 1, yb - tinggiKab + 3, xf - 1, yb - tinggiKab * 0.5, xk + kab * 0.45, yb - tinggiKab * 0.5], kaca); rect(xf - 1, yb - 7, 2, 5, gelap); }
  lampuDepan(xf - 1, yb - 4); lampuBelakang(xr + 0.6, yb - 5);
  if (merah || DK === 'pemadam') { sirine(xk + kab / 2, yb - tinggiKab, 10); g.fillStyle = H.rgb([255, 240, 200]); g.fillRect(xr + 2, yb - 5, xk - xr - 6, 1.6); }
  if (led) { g.fillStyle = H.rgb([120, 230, 255], 0.6 + 0.4 * Math.sin(t * 4 + ph)); g.fillRect(xf - 2, yb - tinggiKab + 2, 2, tinggiKab - 6); }
  const nG = truk === 2 || truk === 6 || truk === 10 ? [xr + 8, xr + 20, xk - 10, xf - 8] : [xr + 12, xk - 4, xf - 9];
  gandar(nG);
} else if (kotak) {
  const H2 = hb;
  g.fillStyle = cR; g.beginPath(); g.moveTo(xr, yb); g.lineTo(xr, yb - H2 + 4); g.quadraticCurveTo(xr, yb - H2, xr + 4, yb - H2);
  if (moncong) { g.lineTo(xf - 16, yb - H2); g.lineTo(xf - 16, yb - H2 * 0.45); g.lineTo(xf - 2, yb - H2 * 0.4); g.quadraticCurveTo(xf, yb - H2 * 0.38, xf, yb - H2 * 0.2); }
  else { g.lineTo(xf - fw - 2, yb - H2); g.quadraticCurveTo(xf - 1, yb - H2, xf, yb - H2 + fw * 1.2); }
  g.lineTo(xf, yb); g.closePath(); g.fill();
  if (gandeng && halus) { rect(-2, yb - H2, 4, H2, H.rgb(dk)); for (let i = 0; i < 6; i++) garis(-2, yb - H2 + i * H2 / 6, 2, yb - H2 + i * H2 / 6, 0.6, H.rgb(lt)); }
  const xa = xr + 3, xb = (moncong ? xf - 18 : xf - fw - 3), baris = tingkat ? 2 : 1;
  for (let b = 0; b < baris; b++) {
    const yA = yb - H2 + 4 + b * H2 / 2, tg = kacaBesar ? H2 * 0.42 : (tingkat ? H2 * 0.26 : H2 * 0.34);
    if (jn2 <= 1) poly([xa, yA, xb, yA, xb, yA + tg, xa, yA + tg], kaca);
    else for (let i = 0; i < jn2; i++) { const w = (xb - xa) / jn2; rect(xa + i * w + 0.8, yA, w - 1.6, tg, kaca); }
  }
  if (!moncong) poly([xf - fw - 2, yb - H2 + 3, xf - 1, yb - H2 + fw * 1.2 + 2, xf - 1, yb - H2 * 0.5, xf - fw - 4, yb - H2 * 0.5], kaca);
  g.fillStyle = cR2; if (garisBalap || DK) g.fillRect(xr, yb - H2 * 0.3, L, 2.4);
  if (tiang) { garis(xr + 16, yb - H2, xr - 4, yb - H2 - 22, 1, H.rgb(dk)); garis(xr + 22, yb - H2, xr + 2, yb - H2 - 22, 1, H.rgb(dk)); garis(xr - 30, yb - H2 - 22, xf + 30, yb - H2 - 22, 0.8, H.rgb(dk)); }
  if (led) { g.fillStyle = H.rgb([120, 230, 255], 0.6 + 0.4 * Math.sin(t * 4 + ph)); g.fillRect(xr + 4, yb - 3, L - 8, 1.4); }
  lampuDepan(xf - 1, yb - 4); lampuBelakang(xr + 0.6, yb - 6);
  if (DK === 'ambulans') { rect(-3, yb - H2 * 0.75, 6, 14, H.rgb([225, 30, 30])); rect(-7, yb - H2 * 0.75 + 4, 14, 6, H.rgb([225, 30, 30])); sirine(xf - fw - 6, yb - H2, 12); }
  if (DK === 'polisi') sirine(0, yb - H2, 16);
  if (DK === 'taksi') rect(-6, yb - H2 - 4, 12, 4, H.rgb([255, 215, 60], 0.8 + 0.2 * Math.sin(t * 3 + ph)));
  gandar(L > 100 ? [xr + 14, gandeng ? -10 : xr + 28, xf - 16] : [xr + 12, xf - 14]);
} else if (pod) {
  el(0, yb - 10, L * 0.32, 12, 0, cR); el(L * 0.06, yb - 15, L * 0.2, 8, 0, kaca); el(-L * 0.1, yb - 14, 3, 3, 0, H.rgb(dk));
  if (halus) { g.fillStyle = H.rgb([120, 230, 255], 0.6 + 0.4 * Math.sin(t * 5 + ph)); g.fillRect(-L * 0.3, yb - 5, L * 0.6, 1.4); }
} else {
  if (f1 || drag || gokar) {
    const pj = drag ? 1.3 : 1;
    poly([xr, yb - 2, xf * pj, yb - 2, xf * pj - 6, yb - 6, xr + 20, yb - 8, xr + 10, yb - 10, xr, yb - 10], cR);
    el(xr + L * 0.45, yb - 9, 4, 4, 0, H.rgb(H.mixc(cat2, [255, 255, 255], 0.3))); el(xr + L * 0.45 + 1, yb - 9, 2.5, 1.2, 0, kaca);
    if (!gokar) { rect(xr - 2, yb - 16, 7, 2, cR2); garis(xr + 1, yb - 14, xr + 3, yb - 8, 1, H.rgb(dk)); rect(xf * pj - 4, yb - 4, 8, 1.6, cR2); }
    gandar(drag ? [xr + 10, xf * pj - 8] : [xr + 8, xf - 8]);
    if (drag) { el(xr + 10, yg - R * 2.2 + 2, R * 2.1, R * 2.1, 0, gelap); el(xr + 10, yg - R * 2.2 + 2, R * 1.2, R * 1.2, 0, H.rgb([200, 200, 205])); }
  } else {
    g.fillStyle = cR; g.beginPath();
    if (kubah) { g.moveTo(xr, yb); g.quadraticCurveTo(xr - 2, yr - 6, 2, yr - 6); g.quadraticCurveTo(xf + 2, yr - 6, xf, yb); g.closePath(); }
    else if (baji) { g.moveTo(xr, yb); g.lineTo(xr, yh + 1); g.lineTo(cx0, yr); g.lineTo(cx1, yr + 1); g.lineTo(xf, yh + hb * 0.55); g.lineTo(xf, yb); g.closePath(); }
    else {
      g.moveTo(xr, yb); g.lineTo(xr, yh + 3); g.quadraticCurveTo(xr, yh, xr + 3, yh);
      if (atap) { g.lineTo(cx0 - rw, yh); g.quadraticCurveTo(cx0 - rw * 0.3, yr, cx0 + 2, yr); g.lineTo(cx1 - 2, yr); g.quadraticCurveTo(cx1 + fw * 0.3, yr, cx1 + fw, yh); }
      g.lineTo(xf - nose, yh); g.quadraticCurveTo(xf, yh + 0.5, xf, yh + hb * 0.5); g.lineTo(xf, yb); g.closePath();
    }
    g.fill();
    if (duaWarna && atap && !baji && !kubah) poly([cx0 - rw * 0.5, yh - (yh - yr) * 0.5, cx0 + 1, yr, cx1 - 1, yr, cx1 + fw * 0.5, yh - (yh - yr) * 0.5], cR2);
    if (atap && !kubah) { const yy = yh - 1, tg = (yh - yr) * 0.78; const xa = baji ? cx0 + 2 : cx0 - rw * 0.7 + 1, xb = baji ? cx1 - 2 : cx1 + fw * 0.7 - 1; poly([xa, yy, xa + (baji ? 3 : rw * 0.6), yy - tg, xb - (baji ? 3 : fw * 0.6), yy - tg, xb, yy], kaca);
      if (jn2 > 1) for (let i = 1; i < jn2; i++) { const xp = xa + (xb - xa) * i / jn2; garis(xp, yy, xp, yy - tg, 1.6, cR); } }
    else if (kubah) { el(2, yr - 1, L * 0.24, 6, 0, kaca); garis(2, yr - 7, 2, yr + 5, 1.6, cR); }
    else { garis(cx1, yh, cx1 + fw * 0.6, yh - 7, 1.4, kaca); el(cx1 - 8, yh - 4, 3, 3, 0, H.rgb(dk)); el(cx1 - 18, yh - 3.5, 2.8, 2.8, 0, H.rgb(dk)); }
    if (bak) { garis(cx0 - 1, yh, cx0 - 1, yb - 3, 1, H.rgb(dk)); if (halus) rect(xr + 4, yh - 3, cx0 - xr - 8, 3, H.rgb(H.mixc(c, H.pal[Math.floor(H.rnd(k, 16) * 5)], 0.5))); }
    if (spatbor) { for (const x0 of [xr + L * 0.2, xf - L * 0.2]) { g.fillStyle = cR2; g.beginPath(); g.ellipse(x0, yg - R, R * 1.35, R * 1.1, 0, Math.PI, 0); g.fill(); } rect(xr + L * 0.3, yb - 1, L * 0.4, 2, cR2); }
    if (kayu) { g.fillStyle = H.rgb(H.mixc(c, [140, 90, 40], 0.6)); g.fillRect(xr + 2, yh + 2, cx1 - xr - 2, hb * 0.5); }
    if (garisBalap) { g.fillStyle = cR2; g.fillRect(xr + 2, yh + hb * 0.35, L - 4, 1.8); }
    if (spoiler) { poly([xr + 1, yh, xr + 3, yh - 4, xr + 11, yh - 4, xr + 9, yh], cR2); }
    if (rak && atap) { garis(cx0 + 2, yr - 2.5, cx1 - 2, yr - 2.5, 1, H.rgb(dk)); garis(cx0 + 4, yr, cx0 + 4, yr - 2.5, 0.8, H.rgb(dk)); garis(cx1 - 4, yr, cx1 - 4, yr - 2.5, 0.8, H.rgb(dk)); }
    if (skop) poly([xf - nose - 18, yh, xf - nose - 14, yh - 2.5, xf - nose - 6, yh - 2.5, xf - nose - 4, yh], cR2);
    if (panel) { g.fillStyle = H.rgb(H.mixc(dk, [40, 70, 170], 0.5)); g.fillRect(xr + 8, yh - 1.6, L - 16, 1.6); if (halus) for (let i = 0; i < 8; i++) garis(xr + 8 + i * (L - 16) / 8, yh - 1.6, xr + 8 + i * (L - 16) / 8, yh, 0.4, H.rgb(lt)); }
    if (cadangan) { el(xr - 2, yh + hb * 0.4, 3, R * 0.8, 0, gelap); }
    if (lumpur) { g.fillStyle = H.rgb(H.mixc(c, [110, 80, 50], 0.6), 0.6); g.fillRect(xr, yb - 4, L, 4); }
    if (nomorBulat) el(0, yh + hb * 0.45, 4, 4, 0, H.rgb([245, 245, 245]));
    if (sayap) { const ks = 0.7 + 0.3 * Math.sin(t * 2 + ph); poly([-6, yh + 2, 6, yh + 2, 18 * ks, yh + 9, -14 * ks, yh + 9], cR2); }
    if (led) { g.fillStyle = H.rgb([120, 230, 255], 0.6 + 0.4 * Math.sin(t * 4 + ph)); g.fillRect(xf - 6, yh + 1.5, 6, 1.4); g.fillRect(xr, yh + 1.5, 6, 1.4); }
    if (halus && !baji) { garis(cx0 + (cx1 - cx0) * 0.45, yh, cx0 + (cx1 - cx0) * 0.45, yb - 1, 0.6, H.rgb(dk, 0.6)); rect(cx0 + (cx1 - cx0) * 0.6, yh + 3, 3, 0.9, H.rgb(dk)); }
    lampuDepan(xf - 1, yh + hb * 0.35); lampuBelakang(xr + 0.6, yh + hb * 0.35);
    if (DK === 'taksi' && atap) { rect((cx0 + cx1) / 2 - 4, yr - 4, 8, 4, H.rgb([255, 215, 60], 0.75 + 0.25 * Math.sin(t * 3 + ph))); if (halus) for (let i = 0; i < 8; i++) rect(xr + 4 + i * (L - 8) / 8, yh + hb * 0.45, (L - 8) / 16, 1.6, H.rgb(i % 2 ? [20, 20, 20] : [250, 250, 250])); }
    if (DK === 'polisi') { if (atap) sirine((cx0 + cx1) / 2, yr, 12); g.fillStyle = H.rgb(H.mixc(cat2, [30, 60, 160], 0.5)); g.fillRect(xr + 3, yh + hb * 0.45, L - 6, 2.4); }
    if (DK === 'ambulans') { rect(-2, yh + 2, 4, 9, H.rgb([225, 30, 30])); rect(-5, yh + 4.5, 10, 4, H.rgb([225, 30, 30])); if (atap) sirine((cx0 + cx1) / 2, yr, 10); }
    if (monster && halus) { garis(xr + L * 0.2, yb, xr + L * 0.2, yg - R, 1.5, H.rgb(dk)); garis(xf - L * 0.2, yb, xf - L * 0.2, yg - R, 1.5, H.rgb(dk)); }
    gandar(L > 100 ? [xr + 14, xr + 30, xf - 16] : [xr + Math.max(R * 1.3, L * 0.2), xf - Math.max(R * 1.3, L * 0.19)]);
  }
}
if (!terbang && !pod && halus && (H.rnd(k, 36) < 0.4 || boost > 0)) for (let i = 0; i < 3; i++) { const ft = (t * 1.2 * laju + i / 3 + r2) % 1; el(xr - 3 - ft * 12, yb - 2 - ft * 4, 1.4 + ft * 4, 1.2 + ft * 3, 0, H.rgb(lt, 0.45 * (1 - ft))); }`;
}

/** Subjek kendaraan jalan raya → daftar jenis & dekor. */
export const SUBJEK_JALAN = {
  29: [['sedan', 'hatch', 'wagon', 'coupe', 'convertible', 'suv', 'pickup', 'minivan', 'limo', 'jip', 'sport', 'supercar', 'mini', 'klasik', 'kodok', 'muscle', 'listrik', 'cyber', 'terbang', 'pod', 'otonom', 'surya'], ''],
  30: [['f1', 'lemans', 'reli', 'stockcar', 'dragster', 'gokar', 'supercar', 'sport', 'balapmasa'], ''],
  31: [['klasik', 'roadster', 'modelt', 'woodie', 'kodok', 'muscle', 'mini', 'convertible'], ''],
  32: [['sedan', 'hatch', 'minivan', 'wagon', 'suv', 'listrik', 'otonom', 'pod', 'klasik'], 'taksi'],
  33: [['sedan', 'suv', 'pickup', 'minivan', 'sport', 'listrik', 'cyber', 'terbang', 'jip'], 'polisi'],
  34: [['minivan', 'suv', 'otonom', 'kota', 'minibus'], 'ambulans'],
  35: [['kota', 'tingkat', 'sekolah', 'gandeng', 'minibus', 'pariwisata', 'troli', 'busmasa'], ''],
  36: [['boks', 'trailer', 'tangki', 'jungkit', 'bakTerbuka', 'pengangkut', 'molen', 'trukmasa'], ''],
  37: [['pompa', 'tangga', 'bandara', 'pemadammasa', 'suv', 'pickup'], 'pemadam'],
  38: [['monsterpickup', 'monstersuv', 'monstersport', 'monsterbus', 'monstermasa'], ''],
};
