/**
 * MAHAKARYA SERI II — 50 kendaraan (ditulis Claude Code; API Anthropic dimatikan pemilik 30 Nov 2026).
 * Tiap kanvas: 100.000 kendaraan dari satu jenis, setiap petak BERBEDA (bentuk, ukuran, warna, detail, arah, gerak dari
 * H.rnd(k, …)), semuanya bergerak, digambar VEKTOR pada ukuran layar (diperbesar tetap tajam). Dari jauh warna dasar
 * petak membentuk satu kendaraan raksasa di atas pemandangannya. Suara disintesis di pemutar (engine/src/mahakarya.js).
 */
import { mahakarya, SUBJEK2 } from '../engine/src/mahakarya.js';
import { kodeJalan, SUBJEK_JALAN } from './seri2-jalan.mjs';

/** Palet per subjek: rona dasar diputar sudut emas agar 50 kanvas tidak ada yang sama warnanya. */
function palet(n, coba) {
  const h = ((n * 137.508 + coba * 41) % 360) / 360;
  const hsl = (hh, s, l) => {
    hh = ((hh % 1) + 1) % 1;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const c = (t) => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return `#${[c(hh + 1 / 3), c(hh), c(hh - 1 / 3)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
  };
  return [hsl(h + 0.55, 0.55, 0.12), hsl(h + 0.5, 0.5, 0.32), hsl(h + 0.45, 0.6, 0.72), hsl(h, 0.75, 0.55), hsl(h + 0.08, 0.85, 0.82)];
}

/** Tata letak raksasa per subjek (posisi, skala, arah, cakrawala, matahari) — beda tiap nomor. */
function tata(n, coba) {
  const r = (i) => { const x = Math.sin((n * 12.9898 + i * 78.233 + coba * 3.7)) * 43758.5453; return x - Math.floor(x); };
  return { cx: Math.round((0.55 + r(1) * 0.5) * 1000) / 1000, cy: Math.round((0.42 + r(2) * 0.16) * 1000) / 1000, sk: Math.round((0.85 + r(3) * 0.35) * 1000) / 1000, fl: r(4) < 0.5 ? -1 : 1, hz: Math.round((0.58 + r(5) * 0.14) * 1000) / 1000, sx: Math.round((0.15 + r(6) * 1.3) * 1000) / 1000, sy: Math.round((0.1 + r(7) * 0.25) * 1000) / 1000, o: Math.round(r(8) * 100) / 10 };
}

const PRE = `const x = u * 1.6, y = v;
const pal = H.pal;
const inE = (px, py, cx, cy, rx, ry) => ((px - cx) / rx) * ((px - cx) / rx) + ((py - cy) / ry) * ((py - cy) / ry) < 1;
const inR = (px, py, x0, y0, x1, y1) => px > x0 && px < x1 && py > y0 && py < y1;
const sg = (ax, ay, bx, by, px, py) => (px - bx) * (ay - by) - (ax - bx) * (py - by);
const inT = (px, py, ax, ay, bx, by, cx, cy) => { const d1 = sg(px, py, ax, ay, bx, by), d2 = sg(px, py, bx, by, cx, cy), d3 = sg(px, py, cx, cy, ax, ay); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
`;

/** Pemandangan latar (langit / laut / jalan / antariksa) untuk lukisan besar. */
const LATAR = {
  langit: `let c = H.mixc(pal[2], pal[1], H.smooth(0, 1, y));
const sun = H.smooth(0.16, 0, Math.hypot(x - P.sx, (y - P.sy) * 1.2));
c = H.mixc(c, pal[4], sun * 0.85);
const awan = H.smooth(0.55, 0.75, H.fbm(x * 3 + P.o, y * 6, 5)) * H.smooth(0.95, 0.3, y);
c = H.mixc(c, [255, 255, 255], awan * 0.5);`,
  antariksa: `let c = H.mixc(pal[0], pal[1], H.fbm(x * 2 + P.o, y * 2, 5) * 0.7);
c = H.mixc(c, pal[2], Math.pow(H.fbm(x * 4, y * 4 + P.o, 4), 3) * 0.6);
c = H.mixc(c, [255, 255, 255], Math.pow(H.hash(Math.floor(u * 400), Math.floor(v * 250)), 40));
const pl = Math.hypot(x - P.sx, y - P.sy - 0.2);
if (pl < 0.22) c = H.mixc(pal[3], pal[0], H.smooth(0.05, 0.22, pl) * 0.7 + H.fbm(x * 9, y * 9, 3) * 0.3);`,
  laut: `let c = H.mixc(pal[2], pal[1], H.smooth(0, P.hz, y) * 0.6);
const sun = H.smooth(0.14, 0, Math.hypot(x - P.sx, (y - P.sy) * 1.2));
c = H.mixc(c, pal[4], sun * 0.8);
if (y > P.hz) { const w = H.fbm(x * 14, (y - P.hz) * 40 + P.o, 4); c = H.mixc(pal[1], pal[0], H.smooth(P.hz, 1, y) * 0.8); c = H.mixc(c, pal[2], Math.pow(Math.abs(Math.sin(x * 60 + w * 8 + y * 30)), 14) * 0.35); c = H.mixc(c, pal[4], H.smooth(0.25, 0, Math.abs(x - P.sx)) * 0.3 * Math.pow(w, 2)); }`,
  jalan: `let c = H.mixc(pal[2], pal[1], H.smooth(0, P.hz, y) * 0.7);
const sun = H.smooth(0.14, 0, Math.hypot(x - P.sx, (y - P.sy) * 1.2));
c = H.mixc(c, pal[4], sun * 0.8);
const col = Math.floor(x * 24 + P.o), hb = 0.12 + H.hash(col, 5) * 0.16;
if (y > P.hz - hb && y < P.hz) c = H.mixc(pal[1], pal[0], 0.35 + H.hash(col, 2) * 0.3);
if (y >= P.hz) { c = H.mixc(pal[0], pal[1], 0.35 + H.fbm(x * 30, y * 30, 2) * 0.2); if (Math.abs(y - (P.hz + 1) / 2) < 0.006 && Math.floor(x * 18) % 2 === 0) c = pal[4]; }`,
};

/** Siluet raksasa per keluarga — mengisi variabel `o` (0..1 tutupan) & `sh` (bayangan 0..1) di koordinat lokal (lx, ly). */
const SILUET = {
  pesawat: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy) / P.sk;
let o = 0;
if (inE(lx, ly, 0, 0, 0.52, 0.07)) o = 1;
if (inT(lx, ly, -0.05, 0.01, 0.22, 0.01, -0.2, 0.3) || inT(lx, ly, -0.05, -0.01, 0.12, -0.01, -0.16, -0.17)) o = 1;
if (inT(lx, ly, -0.36, -0.02, -0.5, -0.02, -0.52, -0.24)) o = 1;
if (inE(lx, ly, 0.0, 0.12, 0.08, 0.03)) o = 1;
const sh = H.smooth(-0.08, 0.1, ly);
const jendela = Math.abs(ly + 0.015) < 0.008 && Math.abs(lx) < 0.4 && Math.floor(lx * 90) % 2 === 0;`,
  rotor: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy) / P.sk;
let o = 0;
if (inE(lx, ly, 0.05, 0.02, 0.22, 0.13)) o = 1;
if (inR(lx, ly, -0.52, -0.02, 0, 0.03)) o = 1;
if (inT(lx, ly, -0.5, 0.0, -0.58, -0.14, -0.44, 0.0)) o = 1;
if (Math.abs(ly + 0.15) < 0.012 && Math.abs(lx - 0.05) < 0.62) o = 1;
if (inR(lx, ly, 0.03, -0.15, 0.07, -0.1)) o = 1;
if (Math.abs(ly - 0.2) < 0.012 && Math.abs(lx - 0.05) < 0.26) o = 1;
const sh = H.smooth(-0.1, 0.15, ly);
const jendela = inE(lx, ly, 0.17, -0.02, 0.08, 0.07);`,
  udara: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy) / P.sk;
let o = 0;
const amplop = inE(lx, ly, 0, -0.08, 0.28, 0.3) || inT(lx, ly, -0.22, 0.08, 0.22, 0.08, 0, 0.3);
if (amplop) o = 1;
if (inR(lx, ly, -0.05, 0.33, 0.05, 0.4)) o = 1;
const sh = H.smooth(-0.3, 0.3, lx);
const jendela = amplop && Math.floor((Math.atan2(ly + 0.08, lx) + 3.2) * 2.6) % 2 === 0;`,
  antariksa: `const lx = (x - P.cx) / P.sk, ly = (y - P.cy) / P.sk;
let o = 0;
if (inR(lx, ly, -0.07, -0.25, 0.07, 0.25)) o = 1;
if (inT(lx, ly, -0.07, -0.25, 0.07, -0.25, 0, -0.42)) o = 1;
if (inT(lx, ly, -0.07, 0.1, -0.07, 0.27, -0.17, 0.3) || inT(lx, ly, 0.07, 0.1, 0.07, 0.27, 0.17, 0.3)) o = 1;
const api = inT(lx, ly, -0.05, 0.27, 0.05, 0.27, 0, 0.48 + H.fbm(x * 30, y * 4, 2) * 0.08);
const sh = H.smooth(-0.07, 0.07, lx);
const jendela = Math.hypot(lx, ly + 0.1) < 0.035;`,
  kapal: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy - 0.12) / P.sk;
let o = 0;
if (ly > 0 && ly < 0.1 && Math.abs(lx) < 0.5 - ly * 1.2) o = 1;
if (P.layar > 0) { for (let i = 0; i < P.layar; i++) { const mx = -0.25 + i * 0.5 / Math.max(1, P.layar - 1); if (inT(lx, ly, mx, -0.5, mx, -0.02, mx + 0.16, -0.06)) o = 1; if (Math.abs(lx - mx) < 0.006 && ly > -0.52 && ly < 0) o = 1; } }
else { if (inR(lx, ly, -0.3, -0.1, 0.25, 0)) o = 1; if (inR(lx, ly, -0.18, -0.18, 0.12, -0.1)) o = 1; if (inR(lx, ly, -0.05, -0.28, 0.02, -0.18)) o = 1; }
const sh = H.smooth(-0.2, 0.1, ly);
const jendela = P.layar === 0 && ly > -0.09 && ly < -0.02 && Math.abs(lx) < 0.24 && Math.floor(lx * 70) % 2 === 0;`,
  mobil: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy - 0.1) / P.sk;
let o = 0;
if (inR(lx, ly, -0.5, -0.1, 0.5, 0.06)) o = 1;
if (inT(lx, ly, -0.28, -0.1, 0.2, -0.1, 0.1, -0.26) || inR(lx, ly, -0.22, -0.26, 0.1, -0.1)) o = 1;
const r1 = Math.hypot(lx + 0.3, ly - 0.07), r2 = Math.hypot(lx - 0.3, ly - 0.07);
const roda = r1 < 0.11 || r2 < 0.11;
if (roda) o = 1;
const sh = roda ? 1 : H.smooth(-0.2, 0.1, ly);
const jendela = inR(lx, ly, -0.18, -0.22, 0.06, -0.12) || (roda && (r1 < 0.05 || r2 < 0.05));`,
  roda2: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy - 0.05) / P.sk;
let o = 0;
const r1 = Math.hypot(lx + 0.32, ly - 0.12), r2 = Math.hypot(lx - 0.32, ly - 0.12);
const roda = (r1 < 0.16 && r1 > 0.12) || (r2 < 0.16 && r2 > 0.12) || r1 < 0.02 || r2 < 0.02;
if (roda) o = 1;
if (inT(lx, ly, -0.32, 0.12, 0.05, -0.05, 0.12, 0.1) || inT(lx, ly, 0.05, -0.05, 0.32, 0.12, 0.12, 0.1)) o = 1;
if (inE(lx, ly, 0.02, -0.08, 0.16, 0.05)) o = 1;
if (inE(lx, ly, -0.02, -0.28, 0.06, 0.07) || inR(lx, ly, -0.06, -0.24, 0.05, -0.08)) o = 1;
const sh = H.smooth(-0.2, 0.1, ly);
const jendela = Math.hypot(lx + 0.02, ly + 0.3) < 0.025;`,
  rel: `const lx = (x - P.cx) * P.fl / P.sk, ly = (y - P.cy - 0.08) / P.sk;
let o = 0;
if (inR(lx, ly, -0.75, -0.16, 0.38, 0.06)) o = 1;
if (inT(lx, ly, 0.38, -0.16, 0.38, 0.06, 0.6, 0.06)) o = 1;
for (let i = -3; i <= 2; i++) if (Math.hypot(lx - i * 0.18 - 0.05, ly - 0.08) < 0.045) o = 1;
const sh = H.smooth(-0.16, 0.06, ly);
const jendela = ly > -0.12 && ly < -0.05 && Math.abs(lx + 0.18) < 0.5 && Math.floor(lx * 25) % 3 !== 0;`,
};
SILUET.gantung = `if (y > 0.5 + (H.fbm(x * 2.5 + P.o, 1, 4) - 0.5) * 0.5) c = H.mixc(pal[1], pal[0], H.smooth(0.4, 1, y) * 0.8 + H.fbm(x * 12, y * 12, 3) * 0.2);
const lx = (x - P.cx) / P.sk, ly = (y - P.cy) / P.sk;
let o = 0;
if (Math.abs(ly - (-0.34 + lx * 0.28)) < 0.008) o = 1;
if (inR(lx, ly, -0.2, -0.04, 0.2, 0.3)) o = 1;
if (Math.abs(lx) < 0.012 && ly > -0.36 && ly < -0.04) o = 1;
if (inE(lx, ly, 0, -0.34, 0.05, 0.03)) o = 1;
const sh = H.smooth(-0.2, 0.2, lx);
const jendela = inR(lx, ly, -0.16, 0.01, -0.02, 0.14) || inR(lx, ly, 0.02, 0.01, 0.16, 0.14);`;
const LATAR_KEL = { pesawat: 'langit', rotor: 'langit', udara: 'langit', antariksa: 'antariksa', kapal: 'laut', mobil: 'jalan', roda2: 'jalan', rel: 'jalan' };

const AKHIR = `if (o > 0) {
  let b = H.mixc(pal[3], pal[0], sh * 0.55);
  b = H.mixc(b, pal[4], H.fbm(x * 18, y * 18, 3) * 0.25 + (1 - sh) * 0.2);
  if (jendela) b = H.mixc(pal[4], [255, 255, 255], 0.3);
  c = b;
}
${'' /* api roket */}
const gi = Math.floor(u * 400), gk = Math.floor(v * 250), tint = H.fbm(x * 7 + 3, y * 7, 2) - 0.5;
return [c[0] + (H.hash(gi, gk) - 0.5) * 30 + tint * 36, c[1] + (H.hash(gi + 7, gk) - 0.5) * 30 + tint * 14, c[2] + (H.hash(gi, gk + 7) - 0.5) * 30 - tint * 28];`;

function makro(kel, P) {
  if (P.gantung) return `${PRE}const P = ${JSON.stringify(P)};\n${LATAR.langit}\n${SILUET.gantung}\n${AKHIR}`;
  const api = kel === 'antariksa' ? '\nif (api) c = H.mixc([255, 200, 80], [255, 90, 30], H.smooth(0.27, 0.48, ly));' : '';
  return `${PRE}const P = ${JSON.stringify(P)};\n${LATAR[LATAR_KEL[kel]]}\n${SILUET[kel]}\n${AKHIR.replace("${'' /* api roket */}", '')}`.replace('\nconst gi =', `${api}\nconst gi =`);
}

// ------------------------------------------------------------------------------------------------ karya mini (petak)
/** Pembuka setiap petak: latar pemandangan kecil dari warna dasar c + variabel acak per petak + sistem koordinat 100 satuan. */
const MULAI = (latar) => `const lt = H.mixc(c, [255, 255, 255], 0.35), dk = H.mixc(c, [0, 0, 0], 0.5), md = H.mixc(c, [0, 0, 0], 0.18);
const ac = H.mixc(c, H.pal[3 + Math.floor(H.rnd(k, 9) * 2)], 0.55), a2 = H.mixc(c, H.pal[Math.floor(H.rnd(k, 19) * 5)], 0.6);
const r1 = H.rnd(k, 1), r2 = H.rnd(k, 2), r3 = H.rnd(k, 3), r4 = H.rnd(k, 4), r5 = H.rnd(k, 5), r6 = H.rnd(k, 6), ph = r1 * H.TAU, sp = 0.7 + r2 * 1.1;
const halus = s >= 22, hz = 0.5 + H.rnd(k, 34) * 0.3;
${latar}
g.fillStyle = H.rgb(H.mixc(c, [255, 240, 205], 0.55), 0.85); g.beginPath(); g.arc(H.rnd(k, 31) * s, H.rnd(k, 32) * s * hz * 0.8, s * (0.04 + H.rnd(k, 33) * 0.08), 0, H.TAU); g.fill();
const sx1 = s * (0.5 + 0.42 * Math.cos(t * (0.8 + r3) + ph)), sy1 = s * (0.5 + 0.42 * Math.sin(t * (0.6 + r2) + ph * 1.3));
const sorot = g.createRadialGradient(sx1, sy1, 0, sx1, sy1, s * (0.45 + r1 * 0.25)); sorot.addColorStop(0, H.rgb(H.mixc(c, [255, 255, 255], 0.3), 0.85)); sorot.addColorStop(1, H.rgb(c, 0)); g.fillStyle = sorot; g.fillRect(0, 0, s, s);
g.save(); g.translate(s / 2 + (r5 - 0.5) * s * 0.3, s / 2 + (r6 - 0.5) * s * 0.22 + (hz - 0.65) * s * 0.5); g.scale((r4 < 0.5 ? -1 : 1) * s / 100 * (0.68 + r3 * 0.46), s / 100 * (0.68 + r3 * 0.46));
const el = (x0, y0, rx, ry, rot, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x0, y0, Math.abs(rx), Math.abs(ry), rot, 0, H.TAU); g.fill(); };
const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const rect = (x0, y0, w, h, col) => { g.fillStyle = col; g.fillRect(x0, y0, w, h); };
const garis = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const roda = (x0, y0, R, kec) => { el(x0, y0, R, R, 0, H.rgb(dk)); el(x0, y0, R * 0.55, R * 0.55, 0, H.rgb(H.mixc(lt, [200, 200, 200], 0.5))); if (halus) { const a = t * kec; for (let i = 0; i < 4; i++) garis(x0, y0, x0 + Math.cos(a + i * 1.571) * R * 0.5, y0 + Math.sin(a + i * 1.571) * R * 0.5, R * 0.12, H.rgb(dk)); } };
`;
const LATAR_PETAK = {
  langit: `const gl = g.createLinearGradient(0, 0, 0, s); gl.addColorStop(0, H.rgb(H.mixc(c, [255, 255, 255], 0.22))); gl.addColorStop(1, H.rgb(H.mixc(c, [0, 0, 0], 0.12))); g.fillStyle = gl; g.fillRect(0, 0, s, s);
for (let i = 0; i < 2; i++) { const ax = ((H.rnd(k, 40 + i) + t * 0.04 * (1 + i)) % 1.4 - 0.2) * s, ay = H.rnd(k, 50 + i) * s; g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.45), 0.5); g.beginPath(); g.ellipse(ax, ay, s * 0.16, s * 0.05, 0, 0, H.TAU); g.fill(); }`,
  antariksa: `g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.25)); g.fillRect(0, 0, s, s);
for (let i = 0; i < 6; i++) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + H.rnd(k, 60 + i) * 3) + i)); g.fillStyle = H.rgb([255, 255, 255], 0.5 * tw); g.fillRect(H.rnd(k, 70 + i) * s, H.rnd(k, 80 + i) * s, Math.max(1, s * 0.015), Math.max(1, s * 0.015)); }`,
  laut: `g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.2)); g.fillRect(0, 0, s, s * hz);
g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.22)); g.fillRect(0, s * hz, s, s * (1 - hz));
if (halus) { g.strokeStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.35), 0.7); g.lineWidth = Math.max(1, s * 0.012); for (let j = 0; j < 3; j++) { g.beginPath(); const yy = s * (hz + 0.06 + j * (1 - hz) / 3.4); for (let i = 0; i <= 8; i++) { const xx = i * s / 8; const w = Math.sin(i * 1.3 + t * 2 + j + ph) * s * 0.012; if (i) g.lineTo(xx, yy + w); else g.moveTo(xx, yy + w); } g.stroke(); } }`,
  bawahair: `g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.15)); g.fillRect(0, 0, s, s);
for (let i = 0; i < 5; i++) { const by = s - ((t * 0.12 * (1 + H.rnd(k, 90 + i)) + H.rnd(k, 95 + i)) % 1) * s; g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.5), 0.5); g.beginPath(); g.arc(H.rnd(k, 100 + i) * s, by, s * 0.015, 0, H.TAU); g.fill(); }`,
  jalan: `g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.2)); g.fillRect(0, 0, s, s * hz);
g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.3)); g.fillRect(0, s * hz, s, s * (1 - hz));
if (halus) { g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.5)); const off = (t * 0.6 * sp) % 1; for (let i = -1; i < 4; i++) g.fillRect(((i + 1 - off) / 3.2) * s, s * (hz + (1 - hz) * 0.55), s * 0.12, s * 0.02); }`,
  rel: `g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.2)); g.fillRect(0, 0, s, s * hz);
g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.25)); g.fillRect(0, s * hz, s, s * (1 - hz));
if (halus) { g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.45)); const off = (t * 0.9 * sp) % 1; for (let i = -1; i < 7; i++) g.fillRect(((i + 1 - off) / 6) * s, s * (hz + 0.09), s * 0.04, s * 0.06); g.fillRect(0, s * (hz + 0.08), s, Math.max(1, s * 0.012)); }`,
};

/** Gambar kendaraan per keluarga × varian (koordinat −50..50, menghadap kanan; dibalik acak per petak). */
const GAMBAR = {
  pesawat: (v) => `const goy = Math.sin(t * 1.4 + ph) * 3, L = 34 + r1 * 10;
g.translate(0, goy); g.rotate(Math.sin(t * 0.7 + ph) * 0.05);
${v === 0 || v === 2 ? 'if (halus) { const jg = g.createLinearGradient(-L - 30, 0, -L, 0); jg.addColorStop(0, H.rgb(lt, 0)); jg.addColorStop(1, H.rgb(lt, 0.7)); g.fillStyle = jg; g.fillRect(-L - 30, -2, 30, 3); }' : ''}
${v === 4 ? 'el(-4, 15, 22, 3, 0, H.rgb(dk)); garis(-10, 6, -10, 13, 1.5, H.rgb(dk)); garis(6, 6, 6, 13, 1.5, H.rgb(dk));' : ''}
${v === 3 ? 'poly([-6, 0, 4, 0, -2, 40 + r2 * 8, -10, 40 + r2 * 8], H.rgb(ac)); poly([-6, 0, 4, 0, -2, -40 - r2 * 8, -10, -40 - r2 * 8], H.rgb(H.mixc(ac, [0, 0, 0], 0.2)));' : v === 2 ? 'poly([10, 0, -18, 26, -24, 26, -12, 0], H.rgb(ac)); poly([10, 0, -18, -20, -24, -20, -12, 0], H.rgb(H.mixc(ac, [0, 0, 0], 0.25)));' : 'poly([4, 2, -12, 30 + r2 * 8, -20, 30 + r2 * 8, -10, 2], H.rgb(ac)); poly([4, -2, -10, -18 - r2 * 6, -16, -18 - r2 * 6, -8, -2], H.rgb(H.mixc(ac, [0, 0, 0], 0.25)));'}
el(0, 0, L, ${v === 3 ? '4.5' : v === 2 ? '6' : '7 + r3 * 3'}, 0, H.rgb(lt));
${v === 2 ? 'poly([L, -3, L + 14, 0, L, 3], H.rgb(lt)); poly([-L + 4, -4, -L - 4, -18, -L + 10, -4], H.rgb(ac)); poly([-L + 2, -2, -L - 6, -12, -L + 8, -2], H.rgb(a2)); el(-L - 4, 0, 6 + Math.sin(t * 30) * 2, 3, 0, H.rgb([255, 170, 60], 0.9));' : 'poly([-L + 6, -3, -L - 2, -(16 + 6 * r3), -L + 12, -3], H.rgb(ac));'}
g.fillStyle = H.rgb(a2); g.fillRect(-L * 0.8, -1, L * 1.5, 2);
${v === 0 ? 'if (halus) { g.fillStyle = H.rgb(dk); for (let i = 0; i < 9; i++) g.fillRect(-L * 0.6 + i * L * 0.15, -3.5, 1.8, 1.8); } el(-2, 7, 6, 2.5, 0, H.rgb(dk)); el(L * 0.84, -2, 3.5, 2, -0.3, H.rgb(dk));' : ''}
${v === 1 || v === 4 ? 'const pr = Math.cos(t * 42 + ph); el(L + 1, 0, 1.6, 13 * Math.abs(pr) + 1, 0, H.rgb(dk)); el(L - 6, -3, 4, 2.5, 0, H.rgb(dk));' : ''}
${v === 2 ? 'el(L * 0.4, -4, 7, 3, 0, H.rgb(H.mixc(dk, [120, 200, 255], 0.4)));' : ''}
if (halus) { const kd = Math.sin(t * 5 + ph) > 0.6 ? 1 : 0.15; el(-2, -20, 1.6, 1.6, 0, H.rgb([255, 60, 60], kd)); }`,
  rotor: (v) => v === 0 ? `const goy = Math.sin(t * 1.6 + ph) * 4; g.translate(0, goy); g.rotate(0.06 + Math.sin(t + ph) * 0.03);
garis(-34, 0, 4, 0, 5, H.rgb(md)); poly([-34, -2, -40, -12, -36, 2], H.rgb(ac));
const tr = Math.cos(t * 50); el(-37, -3, 1.2, 7 * Math.abs(tr) + 1, 0, H.rgb(dk));
el(10, 2, 18 + r1 * 4, 11 + r2 * 3, 0, H.rgb(lt)); el(18, -1, 8, 7, 0, H.rgb(H.mixc(dk, [140, 200, 255], 0.35)));
g.fillStyle = H.rgb(ac); g.fillRect(-4, 6, 26, 3);
garis(0, 14, 26, 14, 2, H.rgb(dk)); garis(4, 10, 2, 14, 1.5, H.rgb(dk)); garis(20, 10, 22, 14, 1.5, H.rgb(dk));
garis(10, -9, 10, -13, 2.5, H.rgb(dk));
const rb = Math.cos(t * 26 + ph); el(10, -14, 40 * Math.abs(rb) + 4, 1.6, 0, H.rgb(dk)); el(10, -14, 40, 2.5, 0, H.rgb(dk, 0.18));` : `g.rotate(Math.sin(t * 0.9 + ph) * 0.15); const hv = Math.sin(t * 2 + ph) * 3; g.translate(hv, -hv);
garis(-24, -24, 24, 24, 5, H.rgb(md)); garis(-24, 24, 24, -24, 5, H.rgb(md));
for (let i = 0; i < 4; i++) { const ax = i % 2 ? 24 : -24, ay = i < 2 ? -24 : 24; el(ax, ay, 14, 14, 0, H.rgb(lt, 0.25)); const a = t * (30 + i) + i; garis(ax - Math.cos(a) * 13, ay - Math.sin(a) * 13, ax + Math.cos(a) * 13, ay + Math.sin(a) * 13, 2.5, H.rgb(dk)); el(ax, ay, 3, 3, 0, H.rgb(ac)); }
el(0, 0, 12, 10, 0, H.rgb(ac)); el(4, 0, 4, 4, 0, H.rgb(dk));
el(-9, 0, 2, 2, 0, H.rgb(Math.sin(t * 6 + ph) > 0 ? [80, 255, 120] : [255, 70, 70]));`,
  udara: (v) => [
    `const nai = Math.sin(t * 0.9 + ph) * 5; g.translate(0, nai);
const gr = 6 + Math.floor(r2 * 5); for (let i = 0; i < gr; i++) { const a0 = -1.571 - 1.4 + i * 2.8 / gr; g.fillStyle = H.rgb(i % 2 ? lt : ac); g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(Math.cos(a0) * 70, -14 + Math.sin(a0) * 40, Math.cos(a0) * 30, -16 + Math.sin(a0) * 30); g.lineTo(Math.cos(a0 + 2.8 / gr) * 30, -16 + Math.sin(a0 + 2.8 / gr) * 30); g.quadraticCurveTo(Math.cos(a0 + 2.8 / gr) * 70, -14 + Math.sin(a0 + 2.8 / gr) * 40, 0, 18); g.fill(); }
el(0, -14, 30, 30, 0, H.rgb(lt, 0.35));
garis(-7, 18, -5, 30, 1, H.rgb(dk)); garis(7, 18, 5, 30, 1, H.rgb(dk)); rect(-7, 30, 14, 9, H.rgb(md));
const fl = 0.5 + 0.5 * Math.sin(t * 14 + ph); poly([-3, 22, 3, 22, 0, 12 - fl * 6], H.rgb([255, 180, 60], 0.9));`,
    `const ge = Math.sin(t * 0.5 + ph) * 3; g.translate(ge, 0);
el(0, 0, 42, 14 + r2 * 4, 0, H.rgb(lt)); g.fillStyle = H.rgb(ac); g.fillRect(-36, -2, 72, 4);
poly([-36, -4, -48, -16, -42, -4], H.rgb(ac)); poly([-36, 4, -48, 16, -42, 4], H.rgb(ac));
rect(-8, 15, 18, 6, H.rgb(md)); const pr = Math.cos(t * 35); el(-12, 18, 1, 5 * Math.abs(pr) + 1, 0, H.rgb(dk));`,
    `g.rotate(Math.sin(t * 1.1 + ph) * 0.25); const tr = Math.sin(t * 0.8 + ph) * 3; g.translate(0, tr);
g.fillStyle = H.rgb(ac); g.beginPath(); g.ellipse(0, -10, 36, 22, 0, Math.PI, 0); g.fill();
g.fillStyle = H.rgb(lt); for (let i = 0; i < 6; i += 2) { g.beginPath(); g.moveTo(0, -10); g.ellipse(0, -10, 36, 22, 0, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); g.fill(); }
for (let i = -3; i <= 3; i++) garis(i * 11, -10, 0, 24, 0.8, H.rgb(dk));
el(0, 26, 3, 3, 0, H.rgb(dk)); garis(0, 28, 0, 36, 3, H.rgb(md)); garis(0, 31, -5 + Math.sin(t * 3) * 2, 34, 2, H.rgb(md)); garis(0, 31, 5, 34, 2, H.rgb(md));`,
    `const ay = Math.sin(t * 1.3 + ph) * 4; g.translate(0, ay); g.rotate(-0.3 + Math.sin(t * 0.9 + ph) * 0.15);
poly([0, -26, 18, 0, 0, 30, -18, 0], H.rgb(ac)); poly([0, -26, 18, 0, 0, 0], H.rgb(lt)); poly([0, 30, -18, 0, 0, 0], H.rgb(a2));
garis(0, -26, 0, 30, 1, H.rgb(dk)); garis(-18, 0, 18, 0, 1, H.rgb(dk));
g.strokeStyle = H.rgb(a2); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 30); for (let i = 1; i <= 6; i++) g.lineTo(Math.sin(t * 4 + i + ph) * 6, 30 + i * 4); g.stroke();
for (let i = 1; i <= 3; i++) el(Math.sin(t * 4 + i * 2 + ph) * 6, 30 + i * 8, 2.5, 1.5, 0.7, H.rgb(lt));`,
  ][v],
  antariksa: (v) => [
    `const gt = Math.sin(t * 40) * 0.6; g.translate(gt, 0); g.rotate(-0.5 + r3 * 0.3);
const fl = 0.6 + 0.4 * Math.sin(t * 22 + ph); poly([-6, 22, 6, 22, 0, 22 + 18 * fl], H.rgb([255, 170, 50], 0.9)); poly([-3, 22, 3, 22, 0, 22 + 10 * fl], H.rgb([255, 245, 200]));
rect(-7, -18, 14, 40, H.rgb(lt)); poly([-7, -18, 7, -18, 0, -36], H.rgb(ac));
poly([-7, 10, -16, 24, -7, 20], H.rgb(ac)); poly([7, 10, 16, 24, 7, 20], H.rgb(ac));
el(0, -6, 4, 4, 0, H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); g.fillStyle = H.rgb(a2); g.fillRect(-7, 4, 14, 3);`,
    `const mz = Math.sin(t * 1.2 + ph) * 4; g.translate(0, mz); g.rotate(Math.sin(t * 0.7 + ph) * 0.12);
g.fillStyle = H.rgb([255, 255, 200], 0.18 + 0.1 * Math.sin(t * 3)); g.beginPath(); g.moveTo(-10, 6); g.lineTo(10, 6); g.lineTo(22, 44); g.lineTo(-22, 44); g.fill();
el(0, 0, 36, 8, 0, H.rgb(lt)); el(0, -5, 14, 10, 0, H.rgb(H.mixc(ac, [180, 230, 255], 0.4))); el(0, 2, 30, 3, 0, H.rgb(md));
for (let i = 0; i < 6; i++) { const a = t * 2 + i * 1.047 + ph; if (Math.sin(a) > -0.2) el(Math.cos(a) * 30, 2, 2.2, 1.6, 0, H.rgb(i % 2 ? [255, 220, 90] : a2)); }`,
    `g.rotate(t * 0.25 * (r4 < 0.5 ? 1 : -1) + ph);
rect(-8, -8, 16, 16, H.rgb(ac)); rect(-6, -6, 12, 12, H.rgb(lt));
for (const sd of [-1, 1]) { rect(sd > 0 ? 12 : -44, -9, 32, 18, H.rgb(H.mixc(dk, [60, 90, 200], 0.5))); if (halus) for (let i = 1; i < 4; i++) garis(sd > 0 ? 12 + i * 8 : -44 + i * 8, -9, sd > 0 ? 12 + i * 8 : -44 + i * 8, 9, 0.8, H.rgb(lt)); garis(sd * 8, 0, sd * 12, 0, 2, H.rgb(dk)); }
garis(0, -8, 0, -18, 1.5, H.rgb(dk)); el(0, -20, 6, 2.5, 0, H.rgb(lt)); el(0, 0, 2, 2, 0, H.rgb(Math.sin(t * 5 + ph) > 0 ? [255, 80, 80] : dk));`,
    `const gt = Math.sin(t * 35) * 0.5; g.translate(gt, 0); g.rotate(-1.2 + r3 * 0.3);
const fl = 0.6 + 0.4 * Math.sin(t * 20 + ph); poly([-26, -4, -26, 4, -26 - 20 * fl, 0], H.rgb([255, 180, 60], 0.9));
poly([28, 0, 16, -7, -26, -7, -26, 7, 16, 7], H.rgb(lt)); poly([-6, 6, -22, 22, -26, 7], H.rgb(ac)); poly([-14, -6, -26, -20, -26, -6], H.rgb(ac));
el(18, -3, 5, 2.5, 0, H.rgb(dk)); g.fillStyle = H.rgb(a2); g.fillRect(-20, -1, 34, 2);`,
  ][v],
  kapal: (v) => {
    const goy = `const ay = Math.sin(t * 1.6 + ph) * 1.8; g.translate(0, 10 + ay); g.rotate(Math.sin(t * 1.1 + ph) * 0.04);`;
    const lambung = (pj, tg, warna = 'H.rgb(md)') => `poly([-${pj}, 0, ${pj}, 0, ${pj - 6}, ${tg}, -${pj - 8}, ${tg}], ${warna}); g.fillStyle = H.rgb(ac); g.fillRect(-${pj - 2}, ${tg / 2}, ${2 * pj - 6}, 2);`;
    const asap = (x0, y0) => `if (halus) for (let i = 0; i < 3; i++) { const ft = (t * 0.5 + i / 3 + r2) % 1; el(${x0} - ft * 14, ${y0} - ft * 18, 2 + ft * 6, 2 + ft * 5, 0, H.rgb(lt, 0.5 * (1 - ft))); }`;
    const B = [
      `${goy}${lambung(44, 12)} rect(-32, -10, 60, 10, H.rgb(lt)); rect(-24, -18, 44, 8, H.rgb(H.mixc(lt, [255, 255, 255], 0.3))); rect(-14, -24, 24, 6, H.rgb(lt));
for (let i = 0; i < 2 + Math.floor(r3 * 2); i++) { rect(-10 + i * 10, -34, 6, 10, H.rgb(ac)); ${asap('-7 + i * 10', '-36')} }
if (halus) { g.fillStyle = H.rgb(dk); for (let i = 0; i < 12; i++) g.fillRect(-30 + i * 5, -7, 2, 2); for (let i = 0; i < 9; i++) g.fillRect(-22 + i * 5, -15, 2, 2); }`,
      `${goy}${lambung(46, 12)} for (let i = 0; i < 7; i++) for (let j = 0; j < 2 + Math.floor(H.rnd(k, 200 + i) * 2); j++) rect(-34 + i * 9, -7 - j * 6, 8, 5, H.rgb(H.mixc(c, H.pal[Math.floor(H.rnd(k, 210 + i * 3 + j) * 5)], 0.6)));
rect(32, -22, 10, 22, H.rgb(lt)); rect(34, -26, 6, 4, H.rgb(ac)); ${asap('37', '-28')}`,
      `${goy}poly([-40, -2, 42, -2, 34, 10, -30, 10], H.rgb(H.mixc(c, [110, 60, 20], 0.5))); g.fillStyle = H.rgb(ac); g.fillRect(-36, 2, 72, 2); poly([42, -2, 52, -10, 44, -2], H.rgb(H.mixc(c, [110, 60, 20], 0.5)));
for (const mx of [-14, 14]) { garis(mx, -2, mx, -46, 1.6, H.rgb(dk)); for (let i = 0; i < 3; i++) { const kib = 1 + Math.sin(t * 2 + i + mx + ph) * 0.08; poly([mx, -44 + i * 13, mx + 16 * kib, -40 + i * 13, mx, -32 + i * 13], H.rgb(H.mixc(lt, [255, 250, 235], 0.5))); } }
poly([28, -4, 50, -8, 28, -30], H.rgb(H.mixc(lt, [255, 250, 235], 0.4)));`,
      `const lj = (t * 0.7 + r2) % 1; g.translate(0, 10); g.rotate(-0.08 + Math.sin(t * 3 + ph) * 0.03);
for (let i = 0; i < 5; i++) el(-34 - i * 7, 6 + Math.sin(t * 8 + i) * 1.5, 6 + i, 2.5, 0, H.rgb([255, 255, 255], 0.55 - i * 0.1));
poly([-30, 0, 30, -2, 40, -6, 22, 8, -28, 8], H.rgb(lt)); g.fillStyle = H.rgb(ac); g.fillRect(-26, 1, 50, 2.5);
poly([0, -2, 10, -12, 14, -2], H.rgb(H.mixc(dk, [140, 200, 255], 0.4)));`,
      `${goy}${lambung(32, 10)} rect(-8, -14, 18, 14, H.rgb(lt)); rect(-4, -10, 4, 4, H.rgb(dk)); garis(18, -2, 18, -34, 1.6, H.rgb(dk)); garis(18, -34, -26, -2, 0.8, H.rgb(dk));
el(18, -30, 2.2, 2.2, 0, H.rgb([255, 230, 120], 0.6 + 0.4 * Math.sin(t * 4 + ph)));`,
      `${goy}${lambung(46, 14)} rect(-38, -12, 74, 12, H.rgb(lt)); rect(-28, -20, 54, 8, H.rgb(lt)); rect(-6, -28, 12, 8, H.rgb(ac)); ${asap('0', '-30')}
if (halus) { g.fillStyle = H.rgb(dk); for (let i = 0; i < 14; i++) g.fillRect(-36 + i * 5, -9, 2.4, 2.4); }`,
      `${goy}${lambung(48, 10)} rect(-44, -4, 70, 4, H.rgb(ac)); for (let i = 0; i < 6; i++) el(-36 + i * 11, -6, 4, 2, 0, H.rgb(lt)); rect(28, -22, 14, 22, H.rgb(lt)); rect(30, -26, 4, 4, H.rgb(dk)); ${asap('32', '-28')}`,
      `${goy}g.fillStyle = H.rgb(H.mixc(c, [120, 70, 30], 0.5)); g.beginPath(); g.moveTo(-40, -2); g.quadraticCurveTo(0, 14, 40, -2); g.quadraticCurveTo(0, 6, -40, -2); g.fill();
el(0, -10, 4, 4, 0, H.rgb(dk)); garis(0, -6, 0, 2, 3, H.rgb(ac)); const pa = Math.sin(t * 2.4 + ph) * 0.9; garis(-Math.cos(pa) * 18, -12 + Math.sin(pa) * 12, Math.cos(pa) * 18, 4 - Math.sin(pa) * 12, 1.6, H.rgb(dk));`,
      `${goy}g.fillStyle = H.rgb(H.mixc(dk, [0, 0, 0], 0.4)); g.beginPath(); g.moveTo(-46, -12); g.quadraticCurveTo(-30, 8, 0, 6); g.quadraticCurveTo(30, 8, 46, -14); g.quadraticCurveTo(30, 2, 0, 0); g.quadraticCurveTo(-30, 2, -46, -12); g.fill();
rect(-6, -6, 14, 6, H.rgb(ac)); el(-28, -18, 3, 3, 0, H.rgb(dk)); garis(-28, -15, -28, -4, 3, H.rgb(lt)); const po = Math.sin(t * 1.5 + ph) * 0.4; garis(-36 + po * 10, -24, -20 - po * 10, 8, 1.4, H.rgb(dk));`,
      `const lj = Math.sin(t * 2 + ph); g.translate(0, 12 + lj); g.rotate(-0.12);
for (let i = 0; i < 4; i++) el(-24 - i * 6, 4 - i, 5 + i, 3, 0, H.rgb([255, 255, 255], 0.6 - i * 0.12));
poly([-20, 0, 22, -2, 28, -6, 18, 6, -20, 6], H.rgb(ac)); el(2, -12, 4, 4, 0, H.rgb(dk)); garis(2, -8, 4, 0, 4, H.rgb(lt)); garis(4, -6, 14, -6, 2, H.rgb(dk));`,
      `const lj = Math.sin(t * 1.5 + ph) * 1.5; g.translate(0, 8 + lj);
el(0, 6, 40, 9, 0, H.rgb(dk)); poly([-32, 2, 32, 2, 26, -10, -26, -10], H.rgb(lt)); rect(-10, -16, 22, 6, H.rgb(H.mixc(dk, [140, 200, 255], 0.4)));
for (const fx of [-22, -8]) { el(fx, -20, 6, 6, 0, H.rgb(ac)); const a = t * 30 + fx; garis(fx - Math.cos(a) * 5, -20 - Math.sin(a) * 5, fx + Math.cos(a) * 5, -20 + Math.sin(a) * 5, 1.4, H.rgb(dk)); }
for (let i = 0; i < 4; i++) el(-40 - i * 5, 14 + Math.sin(t * 7 + i) * 2, 4, 2, 0, H.rgb([255, 255, 255], 0.5));`,
      `g.translate(Math.sin(t * 0.5 + ph) * 3, Math.sin(t * 0.9 + ph) * 2);
el(0, 0, 44, 11, 0, H.rgb(lt)); rect(-6, -18, 16, 10, H.rgb(lt)); garis(6, -18, 6, -26, 1.6, H.rgb(dk)); garis(6, -26, 10, -26, 1.6, H.rgb(dk));
poly([-42, -2, -52, -12, -52, 10], H.rgb(ac)); const pr = Math.cos(t * 25); el(-54, 0, 1.2, 9 * Math.abs(pr) + 1, 0, H.rgb(dk));
if (halus) { g.fillStyle = H.rgb(H.mixc(dk, [255, 230, 120], 0.6)); for (let i = 0; i < 6; i++) g.fillRect(-24 + i * 9, -2, 3, 3); }`,
      `${goy}${lambung(36, 10, 'H.rgb(lt)')} garis(2, 0, 2, -54, 1.6, H.rgb(dk)); const kb = 1 + Math.sin(t * 1.8 + ph) * 0.06; poly([2, -52, 2, -4, -28 * kb, -4], H.rgb(H.mixc(lt, [255, 255, 255], 0.5))); poly([4, -48, 4, -6, 28 * kb, -6], H.rgb(H.mixc(ac, [255, 255, 255], 0.35)));`,
    ];
    return B[v];
  },
  mobil: (v) => {
    const goy = (amp = 0.6) => `g.translate(0, 12 + Math.sin(t * 9 + ph) * ${amp});`;
    const sedan = (pj = 40, tg = 14, kab = 'poly([-20, -14, -12, -26, 12, -26, 22, -14], H.rgb(lt)); poly([-16, -15, -10, -23, 0, -23, 0, -15], H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); poly([3, -15, 3, -23, 11, -23, 18, -15], H.rgb(H.mixc(dk, [140, 200, 255], 0.4)));') => `rect(-${pj}, -${tg}, ${2 * pj}, ${tg}, H.rgb(lt)); ${kab} g.fillStyle = H.rgb(ac); g.fillRect(-${pj}, -${tg / 2}, ${2 * pj}, 3); el(${pj - 1}, -${tg - 4}, 2.4, 2, 0, H.rgb([255, 240, 170])); rect(-${pj}, -${tg - 3}, 2.5, 3, H.rgb([255, 60, 60]));`;
    const rd = (x0, R = 8) => `roda(${x0}, 0, ${R}, 9 * sp);`;
    const lampu = (x0, y0) => `const kd = Math.sin(t * 10 + ph) > 0; el(${x0} - 3, ${y0}, 3, 2.2, 0, H.rgb(kd ? [255, 50, 50] : [60, 120, 255])); el(${x0} + 3, ${y0}, 3, 2.2, 0, H.rgb(kd ? [60, 120, 255] : [255, 50, 50]));`;
    const B = [
      `${goy()}${sedan(38 + Math.round(0), 14)}${rd(-24)}${rd(24)}`,
      `${goy(0.3)}poly([-42, 0, 46, 0, 40, -8, 6, -12, -8, -18, -30, -12, -42, -12], H.rgb(lt)); el(-6, -13, 8, 5, 0, H.rgb(dk)); rect(-46, -20, 8, 3, H.rgb(ac)); garis(-42, -17, -40, -10, 1.6, H.rgb(dk)); g.fillStyle = H.rgb(ac); g.fillRect(-36, -7, 74, 3);
for (let i = 0; i < 3; i++) el(-48 - i * 6, -4, 3 + i, 2, 0, H.rgb(lt, 0.4 - i * 0.1)); ${rd(-26, 9)}${rd(28, 8)}`,
      `${goy()}g.fillStyle = H.rgb(lt); g.beginPath(); g.moveTo(-40, 0); g.quadraticCurveTo(-40, -14, -26, -14); g.lineTo(-14, -14); g.quadraticCurveTo(-10, -30, 8, -28); g.lineTo(16, -14); g.lineTo(30, -14); g.quadraticCurveTo(42, -12, 42, 0); g.fill();
el(-24, -2, 12, 9, 0, H.rgb(ac)); el(24, -2, 12, 9, 0, H.rgb(ac)); rect(-12, -24, 12, 9, H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); el(40, -8, 3, 3, 0, H.rgb([255, 240, 170])); ${rd(-24, 7.5)}${rd(24, 7.5)}`,
      `${goy()}${sedan(38, 14)} rect(-6, -31, 12, 5, H.rgb([255, 220, 80], 0.75 + 0.25 * Math.sin(t * 3 + ph))); if (halus) { g.fillStyle = H.rgb(dk); for (let i = 0; i < 10; i++) g.fillRect(-38 + i * 8, -6 + (i % 2) * 3, 4, 3); } ${rd(-24)}${rd(24)}`,
      `${goy()}${sedan(38, 14)} rect(-8, -29, 16, 3, H.rgb(dk)); ${lampu(0, -30)} ${rd(-24)}${rd(24)}`,
      `${goy()}rect(-42, -30, 60, 30, H.rgb(lt)); poly([18, 0, 18, -24, 32, -24, 42, -10, 42, 0], H.rgb(lt)); poly([22, -12, 22, -22, 30, -22, 38, -12], H.rgb(H.mixc(dk, [140, 200, 255], 0.4)));
rect(-20, -22, 4, 14, H.rgb([230, 40, 40])); rect(-25, -17, 14, 4, H.rgb([230, 40, 40])); g.fillStyle = H.rgb(ac); g.fillRect(-42, -6, 84, 3); ${lampu(-10, -33)} ${rd(-28)}${rd(28)}`,
      `${goy(0.4)}rect(-46, -32, 92, 30, H.rgb(lt)); g.fillStyle = H.rgb(ac); g.fillRect(-46, -12, 92, 4);
if (halus) { g.fillStyle = H.rgb(H.mixc(dk, [140, 200, 255], 0.4)); for (let i = 0; i < 7; i++) g.fillRect(-42 + i * 12, -28, 9, 10); } rect(38, -28, 6, 22, H.rgb(dk)); ${rd(-30)}${rd(30)}`,
      `${goy(0.4)}rect(-48, -34, 66, 30, H.rgb(H.mixc(lt, a2, 0.3))); poly([20, -4, 20, -28, 36, -28, 46, -14, 46, -4], H.rgb(ac)); poly([24, -16, 24, -25, 34, -25, 41, -16], H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); rect(-48, -6, 94, 3, H.rgb(dk)); ${rd(-36)}${rd(-18)}${rd(32)}`,
      `${goy(0.4)}rect(-46, -26, 92, 22, H.rgb(H.mixc(c, [220, 40, 30], 0.55))); poly([22, -4, 22, -30, 34, -30, 46, -16, 46, -4], H.rgb(H.mixc(c, [220, 40, 30], 0.65)));
garis(-40, -32, 16, -40, 3, H.rgb(lt)); if (halus) for (let i = 0; i < 6; i++) garis(-40 + i * 10, -32 - i * 1.4, -38 + i * 10, -36 - i * 1.4, 1.2, H.rgb(lt)); ${lampu(28, -33)} ${rd(-30)}${rd(30)}`,
      `const lompat = Math.abs(Math.sin(t * 3 + ph)) * 6; g.translate(0, 2 - lompat); poly([-34, -16, 34, -16, 30, -32, -26, -32], H.rgb(lt)); rect(-12, -40, 26, 8, H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); g.fillStyle = H.rgb(ac); g.fillRect(-34, -22, 68, 3);
garis(-24, -16, -24, -6, 2, H.rgb(dk)); garis(24, -16, 24, -6, 2, H.rgb(dk)); roda(-26, 2, 16, 7 * sp); roda(26, 2, 16, 7 * sp);`,
      `${goy(1)}roda(-20, -4, 17, 4 * sp); roda(26, 4, 9, 7 * sp); rect(-10, -22, 34, 14, H.rgb(ac)); poly([-8, -22, -6, -42, 12, -42, 14, -22], H.rgb(H.mixc(dk, [140, 200, 255], 0.25))); garis(-8, -42, 14, -42, 2.5, H.rgb(ac));
garis(20, -22, 20, -34, 2.5, H.rgb(dk)); for (let i = 0; i < 3; i++) { const ft = (t * 0.6 + i / 3 + r2) % 1; el(20 - ft * 6, -36 - ft * 16, 2 + ft * 5, 2 + ft * 4, 0, H.rgb(dk, 0.45 * (1 - ft))); }`,
      `g.translate(0, 12); rect(-30, -8, 46, 10, H.rgb(dk)); if (halus) for (let i = 0; i < 6; i++) rect(-28 + ((i * 8 + t * 20) % 44), -8, 3, 10, H.rgb(md)); rect(-26, -26, 30, 18, H.rgb(ac)); rect(-12, -36, 14, 10, H.rgb(H.mixc(dk, [140, 200, 255], 0.35)));
const a = -0.6 + Math.sin(t * 1.1 + ph) * 0.35, b = 1.3 + Math.sin(t * 1.1 + ph + 1) * 0.35; const x1 = 4 + Math.cos(a) * 28, y1 = -22 + Math.sin(a) * 28, x2 = x1 + Math.cos(b) * 24, y2 = y1 + Math.sin(b) * 24;
garis(4, -22, x1, y1, 5, H.rgb(ac)); garis(x1, y1, x2, y2, 4, H.rgb(ac)); poly([x2 - 6, y2, x2 + 6, y2, x2 + 2, y2 + 8], H.rgb(dk));`,
      `g.translate(0, 12); rect(-30, -8, 50, 10, H.rgb(dk)); if (halus) for (let i = 0; i < 6; i++) rect(-28 + ((i * 8 + t * 18) % 48), -8, 3, 10, H.rgb(md)); rect(-24, -26, 36, 18, H.rgb(ac)); rect(-16, -38, 16, 12, H.rgb(H.mixc(dk, [140, 200, 255], 0.35)));
const bl = Math.sin(t * 1.4 + ph) * 3; garis(12, -14, 30, -6 + bl, 3, H.rgb(dk)); poly([28, -22 + bl, 36, -18 + bl, 36, 2 + bl, 28, 4 + bl], H.rgb(lt)); garis(-20, -26, -20, -34, 2, H.rgb(dk));`,
    ];
    return B[v];
  },
  roda2: (v) => {
    const goy = `g.translate(0, 14 + Math.sin(t * 8 + ph) * 0.5);`;
    const pengendara = (x0, y0) => `el(${x0}, ${y0} - 22, 5.5, 5.5, 0, H.rgb(ac)); poly([${x0} - 3, ${y0} - 17, ${x0} + 4, ${y0} - 17, ${x0} + 2, ${y0} - 2, ${x0} - 4, ${y0} - 2], H.rgb(a2));`;
    const B = [
      `${goy}roda(-24, 0, 11, 10 * sp); roda(24, 0, 11, 10 * sp); poly([-24, 0, -4, -14, 16, -14, 24, 0, 8, -4, -10, -4], H.rgb(lt)); el(2, -15, 12, 5, 0, H.rgb(ac)); garis(16, -14, 22, -24, 2, H.rgb(dk)); ${pengendara('-4', '-12')}
for (let i = 0; i < 3; i++) { const ft = (t * 1.5 + i / 3) % 1; el(-30 - ft * 14, -4, 1.5 + ft * 4, 1.5 + ft * 3, 0, H.rgb(lt, 0.4 * (1 - ft))); }`,
      `${goy}roda(-22, 0, 8, 12 * sp); roda(22, 0, 8, 12 * sp); g.fillStyle = H.rgb(lt); g.beginPath(); g.moveTo(-26, -4); g.quadraticCurveTo(-26, -18, -10, -16); g.lineTo(4, -4); g.lineTo(14, -4); g.lineTo(20, -26); g.lineTo(26, -26); g.lineTo(24, -4); g.lineTo(-26, -4); g.fill(); el(-12, -19, 9, 3, 0, H.rgb(ac)); ${pengendara('-10', '-16')}`,
      `${goy}roda(-24, 0, 13, 8 * sp); roda(24, 0, 13, 8 * sp); const pa = t * 8 * sp; g.strokeStyle = H.rgb(ac); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-24, 0); g.lineTo(-4, 0); g.lineTo(16, -18); g.lineTo(-8, -18); g.closePath(); g.moveTo(-4, 0); g.lineTo(-10, -22); g.moveTo(16, -18); g.lineTo(24, 0); g.moveTo(16, -18); g.lineTo(18, -24); g.stroke();
const px = Math.cos(pa) * 6, py = Math.sin(pa) * 6; garis(-4 - px, -py, -4 + px, py, 2, H.rgb(dk)); ${pengendara('-8', '-20')} garis(-6, -24, 16, -24, 2, H.rgb(a2));`,
      `${goy}roda(-30, 0, 10, 8 * sp); roda(6, 0, 10, 8 * sp); roda(32, 0, 10, 8 * sp); rect(-42, -26, 26, 18, H.rgb(ac)); g.fillStyle = H.rgb(lt); g.beginPath(); g.ellipse(-29, -28, 16, 12, 0, Math.PI, 0); g.fill();
garis(-16, -10, 30, -10, 2.4, H.rgb(dk)); garis(30, -10, 32, 0, 2.4, H.rgb(dk)); ${pengendara('22', '-10')} const pa = t * 8 * sp; garis(22 - Math.cos(pa) * 5, -4 - Math.sin(pa) * 5, 22 + Math.cos(pa) * 5, -4 + Math.sin(pa) * 5, 1.8, H.rgb(dk));`,
      `${goy}roda(-24, 0, 9, 10 * sp); roda(28, 0, 9, 10 * sp); poly([-34, -2, 36, -2, 36, -14, 24, -34, -26, -34, -34, -22], H.rgb(ac)); rect(-34, -36, 66, 4, H.rgb(dk));
poly([20, -16, 22, -30, 32, -16], H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); rect(-20, -28, 22, 14, H.rgb(H.mixc(dk, [140, 200, 255], 0.3))); g.fillStyle = H.rgb(lt); g.fillRect(-34, -10, 70, 3);`,
    ];
    return B[v];
  },
  rel: (v) => {
    const B = [
      `g.translate(0, 14 + Math.sin(t * 10 + ph) * 0.4); rect(-62, -30, 50, 26, H.rgb(H.mixc(lt, a2, 0.3))); rect(-8, -32, 50, 28, H.rgb(lt)); poly([42, -4, 42, -32, 50, -32, 56, -14, 56, -4], H.rgb(ac));
g.fillStyle = H.rgb(ac); g.fillRect(-62, -12, 118, 3); if (halus) { g.fillStyle = H.rgb(H.mixc(dk, [140, 200, 255], 0.4)); for (let i = 0; i < 5; i++) g.fillRect(-58 + i * 9, -26, 6, 8); for (let i = 0; i < 4; i++) g.fillRect(-2 + i * 10, -27, 7, 8); }
for (const wx of [-52, -22, 2, 32, 48]) roda(wx, -2, 4.5, 14 * sp);`,
      `g.translate(0, 14 + Math.sin(t * 9 + ph) * 0.4); rect(-40, -26, 56, 18, H.rgb(dk)); el(16, -17, 4, 9, 0, H.rgb(md)); rect(-50, -36, 18, 28, H.rgb(ac)); rect(-46, -32, 10, 8, H.rgb([255, 220, 140], 0.8));
rect(-6, -36, 6, 10, H.rgb(dk)); rect(8, -32, 6, 6, H.rgb(ac)); poly([18, -10, 30, -2, 18, -2], H.rgb(dk));
for (let i = 0; i < 4; i++) { const ft = (t * 0.7 + i / 4 + r2) % 1; el(-3 - ft * 20, -40 - ft * 18, 3 + ft * 8, 3 + ft * 6, 0, H.rgb(H.mixc(lt, [255, 255, 255], 0.4), 0.6 * (1 - ft))); }
const a = t * 9 * sp; for (const wx of [-30, -14, 2]) roda(wx, -2, 7, 9 * sp); garis(-30 + Math.cos(a) * 4, -2 + Math.sin(a) * 4, 2 + Math.cos(a) * 4, -2 + Math.sin(a) * 4, 2, H.rgb(lt)); roda(-46, -2, 5, 12 * sp);`,
      `g.translate(0, 14 + Math.sin(t * 12 + ph) * 0.3); g.fillStyle = H.rgb(lt); g.beginPath(); g.moveTo(-60, -4); g.lineTo(-60, -28); g.lineTo(20, -28); g.quadraticCurveTo(54, -26, 60, -4); g.closePath(); g.fill();
g.fillStyle = H.rgb(ac); g.fillRect(-60, -12, 112, 3); poly([30, -26, 46, -20, 30, -18], H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); if (halus) { g.fillStyle = H.rgb(H.mixc(dk, [140, 200, 255], 0.4)); for (let i = 0; i < 8; i++) g.fillRect(-56 + i * 10, -24, 7, 6); }
for (let i = 0; i < 4; i++) el(-64 - i * 8, -14, 6, 1.4, 0, H.rgb(lt, 0.35 - i * 0.08)); for (const wx of [-48, -30, 10, 28]) roda(wx, -2, 3.5, 16 * sp);`,
      `const ay = Math.sin(t * 1.2 + ph) * 0.12; garis(-60, -44, 60, -30, 1.4, H.rgb(dk)); g.translate(0, -36); g.rotate(ay); garis(0, 0, 0, 14, 2, H.rgb(dk)); el(0, 0, 4, 3, 0, H.rgb(ac));
rect(-18, 14, 36, 28, H.rgb(ac)); rect(-14, 18, 12, 10, H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); rect(2, 18, 12, 10, H.rgb(H.mixc(dk, [140, 200, 255], 0.4))); g.fillStyle = H.rgb(lt); g.fillRect(-18, 32, 36, 3);`,
    ];
    return B[v];
  },
};
const LATAR_PETAK_KEL = { pesawat: 'langit', rotor: 'langit', udara: 'langit', antariksa: 'antariksa', kapal: 'laut', mobil: 'jalan', roda2: 'jalan', rel: 'rel' };

function mikro(kel, v, n) {
  if (SUBJEK_JALAN[n]) return `${MULAI(LATAR_PETAK.jalan)}${kodeJalan(...SUBJEK_JALAN[n])}\ng.restore();`;
  const latar = kel === 'kapal' && v === 11 ? LATAR_PETAK.bawahair : kel === 'rel' && v === 3 ? LATAR_PETAK.langit : LATAR_PETAK[LATAR_PETAK_KEL[kel]];
  return `${MULAI(latar)}${GAMBAR[kel](v)}\ng.restore();`;
}

/** Parameter tambahan per keluarga (mis. jumlah layar kapal). */
function ekstra(kel, v) {
  if (kel === 'rel' && v === 3) return { gantung: 1 };
  if (kel === 'kapal') return { layar: [0, 0, 3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2][v] };
  return {};
}

export function karyaSeri2(n, coba = 0) {
  const m = mahakarya(n, 2);
  const kel = m.tema.key;
  const P = { ...tata(n, coba), ...ekstra(kel, m.varian) };
  const jamakEn = m.en.replace('A Hundred Thousand ', '').toLowerCase();
  const jamakId = m.id.replace('Seratus Ribu ', '').toLowerCase();
  return {
    seri: 2,
    makro: makro(kel, P),
    mikro: mikro(kel, m.varian, n),
    palet: palet(n, coba),
    suara: m.suara,
    teknik: `100,000 unique vector ${jamakEn} forming one giant silhouette`,
    deskripsi_en: `One hundred thousand ${jamakEn}, every one of them different and every one in motion, gather into a single giant silhouette. Dive into any of them in crisp vector detail — nothing blurs, however close you go — and switch on their sound.`,
    deskripsi_id: `Seratus ribu ${jamakId}, tidak ada satu pun yang sama dan semuanya bergerak, berkumpul membentuk satu siluet raksasa. Selami yang mana saja dalam detail vektor yang tetap tajam seberapa pun dekatnya — dan nyalakan suaranya.`,
  };
}

export { SUBJEK2 };
