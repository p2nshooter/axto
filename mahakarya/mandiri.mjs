/**
 * Mesin mandiri mahakarya — dipakai bila kredit API Anthropic habis (pemilik, 30 Nov 2026: „Pastikan irit token anthropic,
 * jika anthropic habis maka kembali ke anda opus 5.5“). Seni ditulis Claude Code sebagai 10 keluarga tema × 5 komposisi;
 * setiap mahakarya mendapat komposisi, palet & parameter sendiri, lalu tetap harus lolos pemeriksa mutu yang sama
 * (mutu.mjs: kecepatan, gerak, warna, keunikan petak, sidik berbeda dari 49 karya lain).
 */
import { mahakarya } from '../engine/src/mahakarya.js';

/** Palet per tema × komposisi (5 warna, gelap → terang/aksen). */
const PALET = {
  'living-art': [['#1b0f3b', '#5b2a86', '#e0479e', '#ffb347', '#fff4c2'], ['#062a2e', '#0f7173', '#7bdcb5', '#f6d365', '#fd6585'], ['#0b1026', '#2b59c3', '#66d9ef', '#c792ea', '#fef9ef'], ['#10002b', '#3c096c', '#9d4edd', '#ff9e00', '#fff3b0'], ['#2b0b1e', '#8c1c3a', '#f25f5c', '#ffe066', '#70c1b3']],
  sculpture: [['#0d0d12', '#2e2a3d', '#f2c14e', '#f78154', '#e8e9f3'], ['#04151f', '#183a37', '#5fb3c9', '#c4eee8', '#ffffff'], ['#151515', '#3b3b3b', '#d9d3c7', '#a9a29a', '#f7f4ef'], ['#120b05', '#3d2410', '#b87333', '#e6b17e', '#fff1d6'], ['#0a0f24', '#23395b', '#8ecae6', '#ffb4a2', '#f1faee']],
  planet: [['#011627', '#014f86', '#2a9d8f', '#ff6b6b', '#ffe8a3'], ['#0b1d13', '#1f4d2b', '#6a994e', '#f4a259', '#fdf0d5'], ['#020617', '#0b3d4f', '#2dd4bf', '#a78bfa', '#f0f9ff'], ['#0c0a09', '#14532d', '#22c55e', '#f97316', '#fde68a'], ['#03045e', '#0077b6', '#48cae4', '#e9c46a', '#f1faee']],
  timepiece: [['#0b0b0f', '#1f2937', '#c9a227', '#e5e7eb', '#60a5fa'], ['#100c08', '#4a3426', '#d4a373', '#faedcd', '#2a9d8f'], ['#05010f', '#1e1b4b', '#818cf8', '#f472b6', '#fef3c7'], ['#1a1205', '#7c4a03', '#f59e0b', '#fde68a', '#fffbeb'], ['#031926', '#2e5266', '#6e8898', '#d3d0cb', '#e2c044']],
  stamp: [['#2b1d16', '#7f5539', '#ddb892', '#ede0d4', '#b5179e'], ['#1d3557', '#457b9d', '#a8dadc', '#f1faee', '#e63946'], ['#22333b', '#5e503f', '#c6ac8f', '#eae0d5', '#0a9396'], ['#3d0814', '#8b1e3f', '#f4a261', '#fefae0', '#2a9d8f'], ['#14213d', '#3a506b', '#5bc0be', '#fca311', '#e5e5e5']],
  mythic: [['#1a0500', '#6a040f', '#e85d04', '#ffba08', '#fff3b0'], ['#04080f', '#0d3b66', '#3a86ff', '#c0fdff', '#f4f1de'], ['#120000', '#5c0000', '#ff4800', '#ffd000', '#fff8e1'], ['#000814', '#001d3d', '#003566', '#ffc300', '#ffd60a'], ['#0d1b1e', '#1b4332', '#95d5b2', '#d8f3dc', '#f4a261']],
  calligraphy: [['#04151f', '#0b3954', '#087e8b', '#bfd7ea', '#ffd166'], ['#0b090a', '#161a1d', '#c9a227', '#f5ebe0', '#2a9d8f'], ['#031d44', '#04395e', '#70a288', '#dab785', '#d5896f'], ['#10002b', '#240046', '#7b2cbf', '#e0aaff', '#ffd60a'], ['#1b1b1e', '#4a3f35', '#c08552', '#f3e9dc', '#5e9ea0']],
  cyberpunk: [['#05010f', '#1a0b3b', '#ff2a6d', '#05d9e8', '#d1f7ff'], ['#020208', '#0d0221', '#f706cf', '#fdf200', '#00f0ff'], ['#000000', '#0b132b', '#3a86ff', '#ff006e', '#fb5607'], ['#07070b', '#1c1c27', '#00ff9f', '#00b8ff', '#d600ff'], ['#03071e', '#370617', '#ff4d6d', '#80ffdb', '#f8f9fa']],
  surreal: [['#1d3557', '#457b9d', '#a8dadc', '#f1faee', '#e63946'], ['#2d1e2f', '#6c4b5e', '#d8a7b1', '#f9dcc4', '#8ecae6'], ['#0b0c10', '#1f2833', '#66fcf1', '#c5c6c7', '#f7b267'], ['#3c1518', '#69140e', '#d58936', '#fffbdb', '#a2d2ff'], ['#000814', '#0a2463', '#3e92cc', '#fffaff', '#d8315b']],
  historical: [['#1b1209', '#5c4033', '#b08968', '#e6ccb2', '#ffd166'], ['#0f1a20', '#264653', '#e9c46a', '#f4a261', '#e76f51'], ['#1a0f0a', '#5a3825', '#a47148', '#f2e8cf', '#6a994e'], ['#100b00', '#3b2c1a', '#d4a017', '#fff3d6', '#7f4f24'], ['#0d1321', '#1d2d44', '#c8553d', '#f28f3b', '#ffd5c2']],
};

const PRE = 'const x = u * 1.6, y = v;\nconst pal = H.pal, N = pal.length;\nconst ramp = (q) => { const t = H.clamp(q, 0, 0.9999) * (N - 1), j = Math.floor(t); return H.mixc(pal[j], pal[j + 1], t - j); };\n';

/** Lukisan besar per tema — badan fungsi makro(u, v, H). `P` = parameter komposisi. */
const MAKRO = {
  'living-art': (P) => `${PRE}const P = ${JSON.stringify(P)};
const w1 = H.fbm(x * P.s + P.o, y * P.s, 4), w2 = H.fbm(x * P.s + 5.2, y * P.s + 1.3 + P.o, 4);
const qx = x + (w1 - 0.5) * P.w, qy = y + (w2 - 0.5) * P.w;
const f = H.fbm(qx * P.s * 1.7 + 2, qy * P.s * 1.7, 5);
const dx = qx - P.cx, dy = qy - P.cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
const petal = Math.cos(a * P.k + r * P.tw) * 0.5 + 0.5;
const bloom = H.smooth(P.R, 0, r) * (0.55 + 0.45 * petal);
const rings = Math.pow(Math.sin(r * P.rg - f * 4) * 0.5 + 0.5, 6) * H.smooth(P.R * 1.8, P.R * 0.6, r);
let c = ramp(f * 0.75 + bloom * 0.6 + rings * 0.2);
c = H.mixc(c, pal[4], H.smooth(0.7, 1, bloom) * 0.45 + rings * 0.25);
return [c[0], c[1], c[2]];`,

  sculpture: (P) => `${PRE}const P = ${JSON.stringify(P)};
let c = H.mixc(pal[0], pal[1], H.smooth(0, 1, y) * 0.8 + H.fbm(x * 3, y * 3, 3) * 0.2);
const floor = y > P.fl;
const yy = floor ? P.fl - (y - P.fl) * 1.4 : y;
for (let i = 0; i < P.o.length; i++) {
  const o = P.o[i], dx = (x - o[0]) / o[2], dy = (yy - o[1]) / (o[2] * o[3]), d = dx * dx + dy * dy;
  if (d < 1) {
    let nx = dx, ny = dy;
    if (P.q > 0) { nx = Math.round(nx * P.q + H.rnd(i, 1) * 0.5) / P.q; ny = Math.round(ny * P.q) / P.q; }
    const nz = Math.sqrt(Math.max(0.0001, 1 - Math.min(0.999, nx * nx + ny * ny)));
    const l = H.clamp(nx * P.lx + ny * P.ly + nz * 0.7, 0, 1), sp = Math.pow(l, P.sp);
    const vein = P.mb > 0 ? Math.pow(Math.abs(Math.sin((dx * 2.5 + H.fbm(dx * 3 + i, dy * 3, 4) * P.mb) * 5)), 0.3) : 1;
    let b = H.mixc(pal[2 + (i % 3)], [0, 0, 0], 0.6 * (1 - l));
    b = H.mixc(b, [255, 255, 255], sp * 0.85);
    b = H.mixc(b, pal[1], (1 - vein) * 0.45);
    c = P.gl > 0 ? H.mixc(c, b, P.gl + (1 - P.gl) * (1 - nz)) : b;
  }
}
if (floor) c = H.mixc(c, pal[0], 0.35 + (y - P.fl) * 0.8);
return [c[0], c[1], c[2]];`,

  planet: (P) => `${PRE}const P = ${JSON.stringify(P)};
const n = H.fbm(x * P.s + P.o, y * P.s, 5);
let c;
if (P.m === 0) {
  c = H.mixc(pal[0], pal[1], 1 - y * 0.9);
  const ray = Math.pow(Math.max(0, Math.sin((x + y * 0.4) * P.rf + H.noise(x * 3, y * 2) * 2)), 8) * (1 - y);
  c = H.mixc(c, pal[4], ray * 0.55);
  const reef = H.fbm(x * 5 + P.o, y * 4, 5);
  if (y > 0.55 - reef * 0.3) c = ramp(0.35 + H.fbm(x * 12, y * 12, 3) * 0.6);
  const fish = Math.pow(H.noise(x * 40, y * 25), 18) * H.smooth(0.7, 0.2, y);
  c = H.mixc(c, pal[3], fish);
} else if (P.m === 1) {
  c = H.mixc(pal[3], pal[4], H.smooth(0.55, 0, y));
  const sun = H.smooth(0.18, 0, Math.hypot(x - P.sx, (y - 0.32) * 1.2));
  c = H.mixc(c, [255, 250, 230], sun);
  for (let L = 0; L < 5; L++) {
    const h = 0.42 + L * 0.11 + (H.fbm(x * (2 + L) + L * 7 + P.o, L, 4) - 0.5) * 0.28;
    if (y > h) { c = H.mixc(pal[1], pal[2], 0.7 - L * 0.15 + H.fbm(x * 20, y * 20, 2) * 0.3); c = H.mixc(c, pal[4], (4 - L) * 0.09); }
  }
} else if (P.m === 2) {
  c = H.mixc(pal[0], pal[1], y);
  const band = Math.pow(Math.sin(x * 2.2 + H.fbm(x * 1.5, y * 3 + P.o, 4) * 5 - y * 3) * 0.5 + 0.5, 4) * H.smooth(0.85, 0.15, y);
  c = H.mixc(c, H.mixc(pal[2], pal[3], H.noise(x * 2, y * 2)), band * 0.9);
  const star = Math.pow(H.hash(Math.floor(u * 400), Math.floor(v * 250)), 60);
  c = H.mixc(c, pal[4], star);
  if (y > 0.86 - H.fbm(x * 4, 1, 3) * 0.1) c = H.mixc(pal[0], [0, 0, 0], 0.4);
} else if (P.m === 3) {
  c = H.mixc(pal[0], pal[1], H.smooth(0.9, 0.2, y));
  const cone = 0.3 + Math.abs(x - 0.8) * 0.9 + (H.fbm(x * 8, 3, 3) - 0.5) * 0.06;
  if (y > cone) c = H.mixc(pal[1], pal[2], H.fbm(x * 9, y * 9, 4));
  const lava = Math.pow(H.smooth(0.25, 0, Math.abs(x - 0.8 + Math.sin(y * 18) * 0.02)) * H.smooth(0.3, 0.9, y), 2);
  c = H.mixc(c, pal[3], lava * (y > cone ? 1 : 0.4));
  const glow = H.smooth(0.35, 0, Math.hypot(x - 0.8, (y - 0.3) * 1.5));
  c = H.mixc(c, pal[4], glow * 0.7);
} else {
  const e = n + (0.5 - Math.hypot(x - 0.8, y - 0.5)) * 0.35;
  c = e < P.sea ? H.mixc(pal[0], pal[2], H.smooth(P.sea - 0.25, P.sea, e)) : e < P.sea + 0.02 ? pal[3] : H.mixc(H.mixc(pal[1], [30, 90, 40], 0.5), pal[3], H.smooth(P.sea + 0.25, P.sea + 0.02, e));
  c = H.mixc(c, pal[4], Math.pow(Math.max(0, Math.sin(e * 60)), 30) * (e < P.sea ? 0.3 : 0));
}
return [c[0], c[1], c[2]];`,

  timepiece: (P) => `${PRE}const P = ${JSON.stringify(P)};
let c = H.mixc(pal[0], pal[1], H.fbm(x * 2 + P.o, y * 2, 4) * 0.7 + y * 0.3);
for (let i = 0; i < P.w.length; i++) {
  const o = P.w[i], dx = x - o[0], dy = y - o[1], r = Math.hypot(dx, dy) / o[2], a = Math.atan2(dy, dx);
  if (r < 1.12) {
    const teeth = o[3] > 0 ? 0.06 * Math.sign(Math.cos(a * o[3])) : 0;
    if (r < 1 + teeth) {
      const ring = Math.pow(Math.abs(Math.sin(r * Math.PI * o[4])), 14);
      const tick = Math.pow(Math.abs(Math.cos(a * 30)), 60) * H.smooth(0.8, 0.95, r);
      const hand = Math.pow(Math.max(0, Math.cos(a - o[5])), 400) * (r < 0.85 ? 1 : 0) + Math.pow(Math.max(0, Math.cos(a - o[5] * 3.1)), 900) * (r < 0.6 ? 1 : 0);
      let b = H.mixc(pal[1], pal[2], 0.4 + 0.4 * (1 - r) + H.fbm(dx * 20, dy * 20, 2) * 0.2);
      b = H.mixc(b, pal[3], ring * 0.7 + tick + hand);
      b = H.mixc(b, pal[4], H.smooth(0.12, 0, r) * 0.8);
      c = b;
    }
  }
}
const orbit = Math.pow(Math.abs(Math.sin(Math.hypot(x - 0.8, (y - 0.5) * 1.3) * P.of)), 40);
c = H.mixc(c, pal[4], orbit * 0.25);
return [c[0], c[1], c[2]];`,

  stamp: (P) => `${PRE}const P = ${JSON.stringify(P)};
const gx = x / 1.6 * P.cx, gy = y * P.cy, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
const seed = H.hash(ix + P.o, iy);
const ed = Math.min(fx, fy, 1 - fx, 1 - fy);
let c = H.mixc(pal[3], pal[2], H.fbm(x * 6, y * 6, 3) * 0.4);
if (ed > 0.06) {
  const lx = (fx - 0.5) / 0.44, ly = (fy - 0.5) / 0.44;
  const inner = Math.max(Math.abs(lx), Math.abs(ly)) < 0.82;
  if (inner) {
    const sky = H.mixc(pal[4], pal[2], H.smooth(-0.8, 0.8, ly));
    const sun = H.smooth(0.28, 0.2, Math.hypot(lx - (seed - 0.5) * 0.8, ly + 0.35));
    const hill = ly > 0.15 + Math.sin(lx * (3 + seed * 4) + seed * 9) * 0.15;
    c = hill ? H.mixc(pal[1], pal[0], H.fbm(lx * 6 + ix, ly * 6, 3) * 0.6) : H.mixc(sky, pal[3], sun);
    const eng = Math.pow(Math.abs(Math.sin((lx + ly * 0.3) * 60)), 6) * 0.18;
    c = H.mixc(c, pal[0], eng);
  } else c = H.mixc(pal[3], pal[4], 0.3 + seed * 0.3);
} else {
  const hole = Math.hypot((fx * 22) % 1 - 0.5, (fy * 22) % 1 - 0.5) < 0.32 && ed < 0.035;
  c = hole ? pal[0] : pal[3];
}
const pmx = x - P.px, pmy = y - P.py, pr = Math.hypot(pmx, pmy);
const mark = Math.pow(Math.abs(Math.sin(pr * 90)), 10) * H.smooth(0.2, 0.16, pr) + Math.pow(Math.abs(Math.sin((pmy + Math.sin(pmx * 20) * 0.01) * 120)), 12) * H.smooth(0.05, 0, Math.abs(pmy)) * (pmx > 0 && pmx < 0.5 ? 1 : 0);
c = H.mixc(c, pal[0], mark * 0.45);
return [c[0], c[1], c[2]];`,

  mythic: (P) => `${PRE}const P = ${JSON.stringify(P)};
let c = H.mixc(pal[0], pal[1], H.smooth(1, 0, y) * 0.6 + H.fbm(x * 3 + P.o, y * 3, 4) * 0.4);
const fl = H.fbm(x * 5, y * 4 + H.fbm(x * 3, y * 2, 3) * 2 + P.o, 5);
c = H.mixc(c, pal[2], H.smooth(0.55, 0.85, fl * (0.6 + y * 0.6)) * 0.8);
const bx = x - P.bx, by = y - P.by;
let body = 0;
for (let i = 0; i < P.f; i++) {
  const ang = P.a0 + (i / (P.f - 1)) * P.as, side = i % 2 ? 1 : -1;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const rx = bx * side * ca - by * sa, ry = bx * side * sa + by * ca;
  const e = (rx - P.fl * 0.5) * (rx - P.fl * 0.5) / (P.fl * P.fl * 0.25) + ry * ry / (P.fw * P.fw);
  body = Math.max(body, H.smooth(1, 0.7, e) * (rx > 0 ? 1 : 0));
}
const tx = bx, ty = by - Math.sin(bx * P.tk) * P.ta;
body = Math.max(body, H.smooth(P.tw, P.tw * 0.6, Math.abs(ty)) * H.smooth(P.tl, P.tl * 0.9, Math.abs(tx)) * P.tb);
body = Math.max(body, H.smooth(1, 0.8, (bx * bx) / (P.bs * P.bs * 0.4) + (by * by) / (P.bs * P.bs)));
const scale = Math.pow(Math.abs(Math.sin(bx * 90) * Math.sin(by * 90)), 0.5);
c = H.mixc(c, H.mixc(pal[3], pal[4], scale * 0.5 + H.fbm(bx * 10, by * 10, 2) * 0.3), body);
const ember = Math.pow(H.hash(Math.floor(u * 400), Math.floor(v * 250) + 7), 40) * H.smooth(0.2, 0.9, fl);
c = H.mixc(c, pal[4], ember);
return [c[0], c[1], c[2]];`,

  calligraphy: (P) => `${PRE}const P = ${JSON.stringify(P)};
const gx = x * P.sc, gy = y * P.sc, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix - 0.5, fy = gy - iy - 0.5;
const r = Math.hypot(fx, fy), a = Math.atan2(fy, fx), seg = H.TAU / P.k;
const fa = Math.abs(((a % seg) + seg) % seg - seg / 2);
const star = r * Math.cos(fa) / Math.cos(seg / 2 * P.sh);
const lineA = Math.pow(H.smooth(0.05, 0, Math.abs(star - 0.36)), 2);
const lineB = Math.pow(H.smooth(0.035, 0, Math.abs(r - 0.22)), 2);
const vine = Math.pow(Math.abs(Math.sin(fx * 14 + Math.sin(fy * 10 + P.o) * 2)), 12) * H.smooth(0.5, 0.36, star);
let c = H.mixc(pal[0], pal[1], H.fbm(x * 2 + P.o, y * 2, 4));
c = H.mixc(c, pal[2], H.smooth(0.36, 0.3, star) * 0.6);
c = H.mixc(c, pal[3], lineA * 0.9 + vine * 0.35);
c = H.mixc(c, pal[4], lineB * 0.8);
const cx = x - 0.8, cy = y - P.ay;
const arch = cx * cx / (P.aw * P.aw) + Math.max(0, -cy) * Math.max(0, -cy) / (P.ah * P.ah) < 1 && cy < 0.42 && Math.abs(cx) < P.aw;
if (P.ar > 0 && arch) c = H.mixc(c, pal[4], 0.25 + 0.35 * H.smooth(0.5, -0.3, cy));
if (P.dm > 0) { const dh = 0.62 - Math.sqrt(Math.max(0, 0.003 - Math.pow(((x * P.dm) % 1 - 0.5) * 0.11, 2))) * 6; if (y > dh) c = H.mixc(pal[1], pal[3], 0.3 + (y - dh) * 0.6); }
return [c[0], c[1], c[2]];`,

  cyberpunk: (P) => `${PRE}const P = ${JSON.stringify(P)};
let c = H.mixc(pal[0], pal[1], H.smooth(0, 0.9, y) * 0.9);
const glow = H.smooth(0.6, 0, Math.hypot(x - P.gx, (y - 0.3) * 1.5));
c = H.mixc(c, pal[2], glow * 0.45);
const col = Math.floor(x * P.bw), hb = 0.25 + H.hash(col, P.o) * 0.45, hor = P.hz;
const yy = y > hor ? hor - (y - hor) * 1.6 : y;
if (yy > 1 - hb - (1 - hor)) {
  const lit = H.hash(Math.floor(x * 400), Math.floor(yy * 250)) > 0.62 ? 1 : 0;
  const tone = H.hash(col, 3);
  c = H.mixc(pal[0], pal[1], 0.4 + tone * 0.3);
  c = H.mixc(c, tone > 0.5 ? pal[3] : pal[4], lit * 0.75);
  const edge = Math.abs((x * P.bw) % 1 - 0.5) > 0.46 ? 1 : 0;
  c = H.mixc(c, pal[2], edge * 0.6);
}
const rain = Math.pow(H.noise(x * 300 + y * 40, y * 6), 30);
c = H.mixc(c, pal[4], rain * 0.6);
if (y > hor) c = H.mixc(c, pal[2], 0.15 + Math.pow(Math.abs(Math.sin(y * 260 + H.noise(x * 40, y * 20) * 6)), 20) * 0.3);
const beam = Math.pow(H.smooth(0.02, 0, Math.abs(x - P.bx - y * 0.3)), 2) * H.smooth(hor, 0, y);
c = H.mixc(c, pal[3], beam * 0.6);
return [c[0], c[1], c[2]];`,

  surreal: (P) => `${PRE}const P = ${JSON.stringify(P)};
const inv = P.iv > 0 ? 1 - y : y;
let c = H.mixc(pal[3], pal[1], H.smooth(0, 1, inv));
const sea = inv > P.hz + Math.sin(x * 9 + H.fbm(x * 3, 1, 3) * 3) * 0.02;
if (sea) { const w = H.fbm(x * 10, inv * 24 + P.o, 4); c = H.mixc(pal[0], pal[2], w * 0.8 + Math.pow(Math.abs(Math.sin(x * 50 + w * 9)), 20) * 0.3); }
for (let i = 0; i < P.m.length; i++) {
  const o = P.m[i], d = Math.hypot(x - o[0], y - o[1]) / o[2];
  if (d < 1) { const shade = Math.sqrt(1 - d * d); c = H.mixc(H.mixc(pal[4], pal[2], d), [255, 255, 255], Math.pow(shade, 6) * 0.6); c = H.mixc(c, pal[0], Math.pow(Math.abs(Math.sin(d * 20 + i)), 30) * 0.4); }
}
if (P.st > 0) {
  const sx = (x - P.st) * 8, sy = y * 12, step = Math.floor(sx + sy);
  const onStair = sx > 0 && sx < 6 && Math.abs((sx + sy) - step - 0.5) < 0.4 && sy - Math.floor(sy) < 0.5;
  if (onStair) c = H.mixc(pal[3], pal[4], 0.3 + (step % 2) * 0.3);
}
if (P.wh > 0) {
  const wx = (x - 0.85) / 0.45, wy = (y - 0.45 - Math.sin(x * 4) * 0.04) / 0.13;
  const whale = wx * wx + wy * wy < 1 || (wx > 0.9 && wx < 1.35 && Math.abs(wy) < (wx - 0.9) * 2.4);
  if (whale) c = H.mixc(pal[1], pal[4], 0.15 + H.fbm(wx * 4, wy * 4, 3) * 0.3 + (wy > 0.3 ? 0.35 : 0));
  c = H.mixc(c, pal[4], Math.pow(H.hash(Math.floor(u * 400), Math.floor(v * 250)), 50));
}
return [c[0], c[1], c[2]];`,

  historical: (P) => `${PRE}const P = ${JSON.stringify(P)};
let c = H.mixc(pal[0], pal[1], H.fbm(x * 2 + P.o, y * 2, 4) * 0.6 + y * 0.4);
if (P.m === 0) {
  c = H.mixc(pal[4], pal[2], H.smooth(0, 0.7, y));
  const sun = H.smooth(0.22, 0, Math.hypot(x - 0.8, (y - 0.2) * 1.4));
  c = H.mixc(c, [255, 245, 220], sun * 0.8);
  for (let L = 0; L < 6; L++) {
    const w = 0.7 - L * 0.1, top0 = 0.82 - L * 0.07;
    if (y > top0 && Math.abs(x - 0.8) < w) { c = H.mixc(pal[1], pal[2], 0.25 + L * 0.08 + H.fbm(x * 30, y * 30, 2) * 0.2); const st = Math.abs(((x - 0.8) / 0.05) % 1); c = H.mixc(c, pal[3], (st < 0.12 ? 0.25 : 0) + (y - top0 < 0.012 ? 0.35 : 0)); }
  }
  const sp = Math.hypot(x - 0.8, (y - 0.3) * 1.2);
  if (sp < 0.06 || (Math.abs(x - 0.8) < 0.008 && y > 0.18 && y < 0.3)) c = H.mixc(pal[2], pal[3], 0.5);
} else if (P.m === 1) {
  const gx = x * 30, gy = y * 30, jx = H.noise(gx, gy) * 0.5, cell = H.hash(Math.floor(gx + jx), Math.floor(gy));
  const ed = Math.min((gx + jx) % 1, gy % 1);
  c = ramp(H.fbm(x * 2.5 + P.o, y * 2.5, 5) * 0.8 + cell * 0.2);
  c = H.mixc(c, pal[0], ed < 0.08 ? 0.6 : 0);
} else if (P.m === 2) {
  c = H.mixc(pal[0], pal[3], H.smooth(0.7, 0.1, Math.hypot(x - 0.75, (y - 0.42) * 1.3)) * 0.9 + H.fbm(x * 5, y * 5, 4) * 0.1);
  const crack = Math.pow(H.smooth(0.03, 0, Math.abs(H.fbm(x * 6 + P.o, y * 6, 5) - 0.5)), 3);
  c = H.mixc(c, pal[0], crack * 0.7);
  c = H.mixc(c, pal[4], H.smooth(0.2, 0, Math.hypot(x - 0.6, y - 0.35)) * 0.4);
} else if (P.m === 3) {
  const shelf = Math.floor(y * 9), sy = y * 9 - shelf;
  const book = Math.floor(x * 70 + H.hash(shelf, 1) * 3), bh = 0.55 + H.hash(book, shelf) * 0.4;
  c = sy < 0.1 ? pal[1] : sy > 1 - bh ? H.mixc(ramp(H.hash(book, shelf + 9)), pal[0], 0.2) : pal[0];
  c = H.mixc(c, pal[4], H.smooth(0.5, 0, Math.hypot(x - 0.8, (y - 0.5) * 1.2)) * 0.55);
} else {
  const land = H.fbm(x * 2.2 + P.o, y * 2.2, 6) > 0.52;
  c = land ? H.mixc(pal[2], pal[3], H.fbm(x * 9, y * 9, 3)) : H.mixc(pal[0], pal[1], H.fbm(x * 4, y * 4, 3));
  const coast = Math.abs(H.fbm(x * 2.2 + P.o, y * 2.2, 6) - 0.52) < 0.006;
  c = H.mixc(c, pal[4], coast ? 0.7 : 0);
  const route = Math.abs(y - 0.5 - Math.sin(x * 3 + P.o) * 0.2) < 0.004 && Math.floor(x * 80) % 2 === 0;
  c = H.mixc(c, pal[4], route ? 0.9 : 0);
  const cr = Math.hypot(x - 1.4, y - 0.2), ca = Math.atan2(y - 0.2, x - 1.4);
  c = H.mixc(c, pal[3], cr < 0.12 ? Math.pow(Math.abs(Math.cos(ca * 4)), 20) * H.smooth(0.12, 0, cr) : 0);
}
return [c[0], c[1], c[2]];`,
};

const MPRE = `const bg = H.mixc(c, [0, 0, 0], 0.2), lt = H.mixc(c, [255, 255, 255], 0.34), dk = H.mixc(c, [0, 0, 0], 0.45);
const ac = H.mixc(c, H.pal[Math.floor(H.rnd(k, 9) * H.pal.length)], 0.5);
const r1 = H.rnd(k, 1), r2 = H.rnd(k, 2), r3 = H.rnd(k, 3), ph = r1 * H.TAU, sp = 0.7 + r2 * 1.3, m = s / 2;
g.fillStyle = H.rgb(bg); g.fillRect(0, 0, s, s);
const lx = m + Math.cos(t * (0.9 + r3) + ph) * s * 0.34, ly = m + Math.sin(t * (0.7 + r2) + ph * 1.7) * s * 0.34;
const gr = g.createRadialGradient(lx, ly, 0, lx, ly, s * (0.55 + r1 * 0.3));
gr.addColorStop(0, H.rgb(H.mixc(c, [255, 255, 255], 0.3))); gr.addColorStop(1, H.rgb(bg, 0));
g.fillStyle = gr; g.fillRect(0, 0, s, s);
g.fillStyle = H.rgb(ac, 0.8); g.beginPath(); g.arc(H.rnd(k, 6) * s, H.rnd(k, 7) * s, s * (0.04 + H.rnd(k, 8) * 0.07), 0, H.TAU); g.fill();
g.save(); g.translate((H.rnd(k, 4) - 0.5) * s * 0.4, (H.rnd(k, 5) - 0.5) * s * 0.4);
g.translate(m, m); g.rotate((H.rnd(k, 10) - 0.5) * 1.4); g.scale(0.75 + H.rnd(k, 11) * 0.5, 0.75 + H.rnd(k, 11) * 0.5); g.translate(-m, -m);
`;

/** Karya mini per tema — badan fungsi mikro(g, s, t, c, k, H). */
const MIKRO = {
  'living-art': `${MPRE}const n = s < 24 ? 3 : 6;
for (let i = 0; i < n; i++) {
  const a = t * sp * (i % 2 ? 1 : -1) * 0.8 + ph + i * H.TAU / n, rr = s * (0.18 + 0.12 * Math.sin(t * 1.7 + i + ph));
  g.fillStyle = H.rgb(i % 2 ? lt : ac, 0.7);
  g.beginPath(); g.ellipse(m + Math.cos(a) * rr, m + Math.sin(a) * rr, s * (0.1 + r3 * 0.08), s * 0.05 + s * 0.04 * r1, a, 0, H.TAU); g.fill();
}
g.fillStyle = H.rgb(H.mixc(lt, [255, 255, 255], 0.3)); g.beginPath(); g.arc(m, m, s * (0.07 + 0.03 * Math.sin(t * 3 + ph)), 0, H.TAU); g.fill();`,

  sculpture: `${MPRE}const sides = 3 + Math.floor(r1 * 5), R = s * (0.26 + r2 * 0.12), a0 = t * sp * 0.7 + ph;
for (let i = 0; i < sides; i++) {
  const a = a0 + i * H.TAU / sides, b = a + H.TAU / sides, l = 0.5 + 0.5 * Math.cos(a + 0.8);
  g.fillStyle = H.rgb(H.mixc(dk, lt, l));
  g.beginPath(); g.moveTo(m, m - R * 0.1); g.lineTo(m + Math.cos(a) * R, m + Math.sin(a) * R * 0.8); g.lineTo(m + Math.cos(b) * R, m + Math.sin(b) * R * 0.8); g.closePath(); g.fill();
}
if (s >= 24) { g.fillStyle = H.rgb([255, 255, 255], 0.5 + 0.4 * Math.sin(t * 2 + ph)); g.beginPath(); g.arc(m + Math.cos(a0) * R * 0.4, m - R * 0.35, s * 0.04, 0, H.TAU); g.fill(); }`,

  planet: `${MPRE}const kind = Math.floor(r1 * 3);
const fx = ((t * 0.08 * sp + r2) % 1.4 - 0.2) * s, fy = m + Math.sin(t * 2 + ph) * s * 0.15;
g.fillStyle = H.rgb(lt);
if (kind === 0) { g.beginPath(); g.ellipse(fx, fy, s * 0.16, s * 0.08, 0, 0, H.TAU); g.fill(); g.beginPath(); g.moveTo(fx - s * 0.14, fy); g.lineTo(fx - s * 0.28, fy - s * 0.08); g.lineTo(fx - s * 0.28, fy + s * 0.08); g.fill(); }
else if (kind === 1) { g.save(); g.translate(m, m); g.rotate(Math.sin(t * sp + ph) * 0.6); g.fillStyle = H.rgb(ac); g.beginPath(); g.ellipse(0, 0, s * 0.32, s * 0.12, 0.6, 0, H.TAU); g.fill(); g.strokeStyle = H.rgb(dk); g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(-s * 0.25, s * 0.15); g.lineTo(s * 0.25, -s * 0.15); g.stroke(); g.restore(); }
else { const f = Math.sin(t * 6 * sp + ph) * s * 0.12; g.strokeStyle = H.rgb(lt); g.lineWidth = Math.max(1, s * 0.05); g.beginPath(); g.moveTo(fx - s * 0.2, fy - f); g.lineTo(fx, fy); g.lineTo(fx + s * 0.2, fy - f); g.stroke(); }
g.fillStyle = H.rgb(dk, 0.5); g.fillRect(0, s * (0.8 + r3 * 0.1), s, s);`,

  timepiece: `${MPRE}const R = s * 0.38;
g.strokeStyle = H.rgb(lt); g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.arc(m, m, R, 0, H.TAU); g.stroke();
if (s >= 24) { for (let i = 0; i < 12; i++) { const a = i * H.TAU / 12; g.beginPath(); g.moveTo(m + Math.cos(a) * R * 0.8, m + Math.sin(a) * R * 0.8); g.lineTo(m + Math.cos(a) * R * 0.95, m + Math.sin(a) * R * 0.95); g.stroke(); } }
const ah = t * sp * 0.5 + ph, am = t * sp * 3 + ph * 2;
g.strokeStyle = H.rgb(ac); g.lineWidth = Math.max(1, s * 0.06); g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.cos(ah) * R * 0.5, m + Math.sin(ah) * R * 0.5); g.stroke();
g.strokeStyle = H.rgb(H.mixc(lt, [255, 255, 255], 0.3)); g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.cos(am) * R * 0.85, m + Math.sin(am) * R * 0.85); g.stroke();
g.fillStyle = H.rgb(lt); g.beginPath(); g.arc(m, m, s * 0.05, 0, H.TAU); g.fill();`,

  stamp: `${MPRE}const pad = s * 0.12, dots = s < 24 ? 4 : 8;
g.fillStyle = H.rgb(lt); g.fillRect(pad, pad, s - pad * 2, s - pad * 2);
g.fillStyle = H.rgb(bg);
for (let i = 0; i <= dots; i++) { const p = pad + (s - pad * 2) * i / dots, rr = s * 0.035; g.beginPath(); g.arc(p, pad, rr, 0, H.TAU); g.arc(p, s - pad, rr, 0, H.TAU); g.fill(); g.beginPath(); g.arc(pad, p, rr, 0, H.TAU); g.arc(s - pad, p, rr, 0, H.TAU); g.fill(); }
const q = s * 0.2; g.fillStyle = H.rgb(H.mixc(c, ac, 0.3)); g.fillRect(q, q, s - q * 2, s - q * 2);
g.fillStyle = H.rgb(dk); g.beginPath(); g.moveTo(q, s - q); g.lineTo(m + Math.sin(t * sp + ph) * s * 0.15, m + s * 0.02); g.lineTo(s - q, s - q); g.fill();
g.strokeStyle = H.rgb(dk, 0.55); g.lineWidth = Math.max(1, s * 0.025);
g.beginPath(); g.arc(m + s * 0.18, m - s * 0.12, s * 0.18, t * sp + ph, t * sp + ph + 4.4); g.stroke();`,

  mythic: `${MPRE}const flap = Math.sin(t * 3 * sp + ph);
g.save(); g.translate(m, m); g.rotate((r3 - 0.5) * 1.2);
g.fillStyle = H.rgb(lt);
for (let sd = -1; sd <= 1; sd += 2) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(sd * s * 0.25, -s * (0.25 + flap * 0.15), sd * s * 0.42, -s * 0.05 - flap * s * 0.12); g.quadraticCurveTo(sd * s * 0.2, s * 0.05, 0, s * 0.06); g.fill(); }
g.fillStyle = H.rgb(ac); g.beginPath(); g.ellipse(0, s * 0.05, s * 0.07, s * 0.16, 0, 0, H.TAU); g.fill();
g.restore();
if (s >= 20) { for (let i = 0; i < 3; i++) { const fy2 = s - ((t * 0.3 * sp + H.rnd(k, 20 + i)) % 1) * s; g.fillStyle = H.rgb(H.pal[3], 0.6); g.beginPath(); g.arc(H.rnd(k, 30 + i) * s, fy2, s * 0.03, 0, H.TAU); g.fill(); } }`,

  calligraphy: `${MPRE}const pts = 6 + Math.floor(r1 * 3) * 2, R = s * 0.4, r0 = R * (0.42 + r2 * 0.12), a0 = t * sp * 0.4 + ph;
g.fillStyle = H.rgb(lt); g.beginPath();
for (let i = 0; i < pts * 2; i++) { const a = a0 + i * Math.PI / pts, rr = i % 2 ? r0 : R; if (i) g.lineTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr); else g.moveTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr); }
g.closePath(); g.fill();
g.strokeStyle = H.rgb(ac); g.lineWidth = Math.max(1, s * 0.035); g.beginPath(); g.arc(m, m, r0 * 0.8, 0, H.TAU); g.stroke();
if (s >= 24) { g.strokeStyle = H.rgb(dk, 0.6); g.beginPath(); for (let i = 0; i < 4; i++) { const a = -a0 * 1.3 + i * H.TAU / 4; g.moveTo(m, m); g.quadraticCurveTo(m + Math.cos(a + 0.6) * R * 0.7, m + Math.sin(a + 0.6) * R * 0.7, m + Math.cos(a) * R * 0.9, m + Math.sin(a) * R * 0.9); } g.stroke(); }`,

  cyberpunk: `${MPRE}const cols = s < 24 ? 3 : 5, rows = cols, cw = s / cols;
for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) {
  const on = Math.sin(t * (1 + H.rnd(k, yy * 7 + xx) * 3) + H.rnd(k, 50 + yy * 7 + xx) * 9) > 0.1;
  g.fillStyle = H.rgb(on ? (H.rnd(k, 90 + xx) > 0.5 ? ac : lt) : dk, on ? 0.95 : 0.6);
  g.fillRect(xx * cw + cw * 0.18, yy * cw + cw * 0.18, cw * 0.64, cw * 0.64);
}
const sy = ((t * 0.5 * sp + r3) % 1) * s; g.fillStyle = H.rgb(H.pal[2], 0.5); g.fillRect(0, sy, s, Math.max(1, s * 0.05));`,

  surreal: `${MPRE}const by = m + Math.sin(t * sp + ph) * s * 0.18, R = s * (0.16 + r1 * 0.1);
g.fillStyle = H.rgb(dk, 0.5); g.beginPath(); g.ellipse(m, s * 0.86, R * (1.1 - (by - m) / s), R * 0.25, 0, 0, H.TAU); g.fill();
const gr2 = g.createRadialGradient(m - R * 0.4, by - R * 0.4, R * 0.1, m, by, R);
gr2.addColorStop(0, H.rgb([255, 255, 255])); gr2.addColorStop(0.5, H.rgb(lt)); gr2.addColorStop(1, H.rgb(ac));
g.fillStyle = gr2; g.beginPath(); g.arc(m, by, R, 0, H.TAU); g.fill();
if (s >= 24) { g.strokeStyle = H.rgb(lt, 0.7); g.lineWidth = Math.max(1, s * 0.02); g.beginPath(); g.ellipse(m, by, R * 1.5, R * 0.35, Math.sin(t * 0.7 + ph) * 0.5, 0, H.TAU); g.stroke(); }`,

  historical: `${MPRE}const n = s < 24 ? 2 : 3, cw = s / n;
for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
  const cx2 = xx * cw + cw / 2, cy2 = yy * cw + cw / 2, rot = t * sp * 0.6 * ((xx + yy) % 2 ? 1 : -1) + ph;
  g.save(); g.translate(cx2, cy2); g.rotate(rot);
  g.fillStyle = H.rgb((xx + yy) % 2 ? lt : ac);
  g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * H.PI / 2; g.ellipse(Math.cos(a) * cw * 0.18, Math.sin(a) * cw * 0.18, cw * 0.17, cw * 0.09, a, 0, H.TAU); } g.fill();
  g.fillStyle = H.rgb(dk); g.beginPath(); g.arc(0, 0, cw * 0.06, 0, H.TAU); g.fill();
  g.restore();
}`,
};

/** Butir per petak seperti tessera mozaik: tiap petak sedikit berbeda warnanya (lukisan tetap terbaca dari jauh). */
const BUTIR = `const gi = Math.floor(u * 400), gk = Math.floor(v * 250), tint = H.fbm(x * 7 + 3, y * 7, 2) - 0.5;
return [c[0] + (H.hash(gi, gk) - 0.5) * 34 + tint * 44, c[1] + (H.hash(gi + 7, gk) - 0.5) * 34 + tint * 18, c[2] + (H.hash(gi, gk + 7) - 0.5) * 34 - tint * 34];`;

/** Parameter komposisi untuk tema × varian (0–4) × percobaan. */
function params(tema, v, coba) {
  const j = (a) => a + coba * 0.37;
  switch (tema) {
    case 'living-art': return [
      { s: 2.2, o: j(1.1), w: 0.9, cx: 0.55, cy: 0.5, k: 5, tw: 9, R: 0.42, rg: 30 },
      { s: 3.1, o: j(7.3), w: 1.4, cx: 1.1, cy: 0.4, k: 8, tw: 4, R: 0.38, rg: 22 },
      { s: 1.6, o: j(3.9), w: 0.6, cx: 0.8, cy: 0.62, k: 3, tw: 14, R: 0.5, rg: 40 },
      { s: 2.7, o: j(11.2), w: 1.1, cx: 0.4, cy: 0.35, k: 12, tw: 6, R: 0.33, rg: 55 },
      { s: 1.9, o: j(5.5), w: 1.8, cx: 0.8, cy: 0.5, k: 7, tw: 2, R: 0.55, rg: 18 },
    ][v];
    case 'sculpture': return [
      { o: [[0.8, 0.62, 0.36, 1], [0.8, 0.32, 0.24, 1], [0.8, 0.12, 0.13, 1], [0.42, 0.68, 0.18, 1], [1.18, 0.68, 0.18, 1]], q: 3, lx: -0.5, ly: -0.5, sp: 18, mb: 0, gl: 0, fl: 0.86 },
      { o: [[0.8, 0.55, 0.22, 2.4], [0.55, 0.62, 0.14, 2.1], [1.05, 0.6, 0.15, 2.3], [0.38, 0.7, 0.09, 2], [1.22, 0.7, 0.1, 2]], q: 4, lx: 0.4, ly: -0.6, sp: 30, mb: 0, gl: 0, fl: 0.88 },
      { o: [[0.3, 0.6, 0.24, 0.8], [0.7, 0.52, 0.3, 0.8], [1.15, 0.58, 0.26, 0.8], [1.45, 0.66, 0.16, 0.8]], q: 0, lx: -0.3, ly: -0.7, sp: 10, mb: 2.5, gl: 0, fl: 0.84 },
      { o: [[0.25, 0.3, 0.07, 1], [0.5, 0.5, 0.1, 1], [0.7, 0.25, 0.06, 1], [0.95, 0.55, 0.13, 1], [1.2, 0.3, 0.08, 1], [1.4, 0.6, 0.1, 1], [0.35, 0.7, 0.06, 1], [1.05, 0.15, 0.05, 1], [0.8, 0.75, 0.07, 1]], q: 0, lx: -0.6, ly: -0.6, sp: 40, mb: 0, gl: 0, fl: 0.92 },
      { o: [[0.8, 0.5, 0.42, 1.6], [0.35, 0.6, 0.22, 1.9], [1.25, 0.6, 0.22, 1.9]], q: 6, lx: 0.2, ly: -0.8, sp: 22, mb: 0, gl: 0.45, fl: 0.9 },
    ][v];
    case 'planet': return [{ m: 0, s: 3, o: j(2), rf: 22 }, { m: 1, s: 3, o: j(4), sx: 1.1 }, { m: 2, s: 2, o: j(1) }, { m: 3, s: 2, o: j(6) }, { m: 4, s: 3.2, o: j(9), sea: 0.5 }][v];
    case 'timepiece': return [
      { o: j(1), of: 30, w: [[0.8, 0.5, 0.42, 0, 4, 0.7]] },
      { o: j(2), of: 18, w: [[0.55, 0.5, 0.3, 24, 3, 1.4], [1.05, 0.42, 0.22, 16, 2, 2.6], [1.3, 0.75, 0.16, 12, 2, 0.4], [0.3, 0.8, 0.14, 10, 2, 5]] },
      { o: j(3), of: 45, w: [[0.8, 0.5, 0.18, 32, 2, 3.3], [0.8, 0.5, 0.08, 0, 3, 1], [0.35, 0.3, 0.1, 18, 2, 0.2], [1.25, 0.7, 0.12, 20, 2, 4]] },
      { o: j(4), of: 12, w: [[0.8, 0.95, 0.75, 0, 6, 4.4]] },
      { o: j(5), of: 24, w: [[0.4, 0.5, 0.26, 0, 3, 2], [1.2, 0.5, 0.26, 0, 3, 5.2]] },
    ][v];
    case 'stamp': return [{ cx: 5, cy: 3, o: j(1), px: 0.5, py: 0.4 }, { cx: 8, cy: 5, o: j(2), px: 1.2, py: 0.6 }, { cx: 4, cy: 2, o: j(3), px: 0.9, py: 0.3 }, { cx: 6, cy: 4, o: j(4), px: 0.3, py: 0.7 }, { cx: 10, cy: 6, o: j(5), px: 1.0, py: 0.5 }][v];
    case 'mythic': return [
      { o: j(1), bx: 0.8, by: 0.5, f: 14, a0: -1.2, as: 1.6, fl: 0.6, fw: 0.05, tk: 9, ta: 0.04, tw: 0.04, tl: 0.5, tb: 0.6, bs: 0.09 },
      { o: j(2), bx: 0.8, by: 0.5, f: 2, a0: -0.3, as: 0.2, fl: 0.25, fw: 0.04, tk: 7, ta: 0.14, tw: 0.06, tl: 0.75, tb: 1, bs: 0.07 },
      { o: j(3), bx: 0.8, by: 0.45, f: 18, a0: -1.5, as: 2.2, fl: 0.55, fw: 0.06, tk: 12, ta: 0.06, tw: 0.05, tl: 0.45, tb: 0.8, bs: 0.1 },
      { o: j(4), bx: 0.8, by: 0.62, f: 4, a0: 0.1, as: 0.5, fl: 0.3, fw: 0.08, tk: 3, ta: 0.05, tw: 0.12, tl: 0.6, tb: 1, bs: 0.16 },
      { o: j(5), bx: 0.85, by: 0.55, f: 6, a0: -0.6, as: 0.6, fl: 0.3, fw: 0.05, tk: 5, ta: 0.08, tw: 0.05, tl: 0.4, tb: 0.8, bs: 0.11 },
    ][v];
    case 'calligraphy': return [
      { sc: 6, k: 8, sh: 0.6, o: j(1), ar: 0, ay: 0.5, aw: 0.3, ah: 0.3, dm: 0 },
      { sc: 9, k: 12, sh: 0.4, o: j(2), ar: 0, ay: 0.5, aw: 0.3, ah: 0.3, dm: 0 },
      { sc: 5, k: 10, sh: 0.7, o: j(3), ar: 1, ay: 0.55, aw: 0.32, ah: 0.36, dm: 0 },
      { sc: 4, k: 6, sh: 0.5, o: j(4), ar: 0, ay: 0.5, aw: 0.3, ah: 0.3, dm: 0 },
      { sc: 7, k: 16, sh: 0.3, o: j(5), ar: 0, ay: 0.5, aw: 0.3, ah: 0.3, dm: 9 },
    ][v];
    case 'cyberpunk': return [{ o: j(1), gx: 0.5, bw: 26, hz: 0.78, bx: 0.4 }, { o: j(2), gx: 1.2, bw: 60, hz: 0.82, bx: 1.0 }, { o: j(3), gx: 0.8, bw: 18, hz: 0.7, bx: 0.2 }, { o: j(4), gx: 0.3, bw: 40, hz: 0.75, bx: 1.3 }, { o: j(5), gx: 1.0, bw: 32, hz: 0.66, bx: 0.7 }][v];
    case 'surreal': return [
      { iv: 1, hz: 0.55, o: j(1), m: [[1.2, 0.3, 0.12]], st: 0.15, wh: 0 },
      { iv: 0, hz: 0.7, o: j(2), m: [[0.5, 0.35, 0.16], [1.25, 0.2, 0.08]], st: 0, wh: 0 },
      { iv: 0, hz: 0.75, o: j(3), m: [[0.3, 0.3, 0.1], [0.7, 0.18, 0.07], [1.05, 0.35, 0.13], [1.4, 0.15, 0.06]], st: 0, wh: 0 },
      { iv: 0, hz: 0.6, o: j(4), m: [[1.3, 0.25, 0.14]], st: 0, wh: 0 },
      { iv: 0, hz: 1.2, o: j(5), m: [[0.25, 0.2, 0.07]], st: 0, wh: 1 },
    ][v];
    case 'historical': return [{ m: 0, o: j(1) }, { m: 1, o: j(2) }, { m: 2, o: j(3) }, { m: 3, o: j(4) }, { m: 4, o: j(5) }][v];
    default: return {};
  }
}

const KATA = {
  'living-art': ['flowing light that blooms and folds into itself', 'cahaya mengalir yang mekar dan melipat dirinya sendiri'],
  sculpture: ['carved forms catching a single raking light', 'bentuk-bentuk pahatan yang menangkap satu sorot cahaya miring'],
  planet: ['a living landscape breathing in slow cycles', 'bentang alam hidup yang bernapas dalam siklus lambat'],
  timepiece: ['dials, orbits and gears keeping a time of their own', 'piringan, orbit dan roda gigi yang menjaga waktunya sendiri'],
  stamp: ['a sheet of engraved miniatures, perforated and postmarked', 'selembar miniatur berukir, berperforasi dan berstempel pos'],
  mythic: ['a legendary creature rising through ember and flame', 'makhluk legenda yang membumbung menembus bara dan api'],
  calligraphy: ['interlacing stars and arabesque in endless symmetry', 'bintang bertaut dan arabes dalam simetri tanpa akhir'],
  cyberpunk: ['a neon city humming under rain and holograms', 'kota neon yang berdengung di bawah hujan dan hologram'],
  surreal: ['an impossible horizon where seas float and moons multiply', 'cakrawala mustahil tempat laut melayang dan bulan berlipat'],
  historical: ['heritage ornament rebuilt from a hundred thousand fragments', 'ornamen warisan yang dirakit ulang dari seratus ribu kepingan'],
};

/** Karya mandiri untuk nomor n. `coba` menggeser parameter bila pemeriksa mutu menolak. */
const GESER = ['cx', 'cy', 's', 'w', 'R', 'sx', 'px', 'py', 'gx', 'bx', 'by', 'sc', 'aw', 'ah', 'ay', 'rf', 'of'];
function geser(P, coba) {
  if (!coba) return P;
  const q = { ...P, cb: coba };
  for (const k of GESER) if (typeof q[k] === 'number') q[k] = Math.round(q[k] * (1 + 0.05 * coba) * 1000) / 1000;
  for (const k of ['o', 'w', 'm']) if (Array.isArray(q[k])) q[k] = q[k].map((a) => (Array.isArray(a) ? [Math.round((a[0] + 0.04 * coba) * 1000) / 1000, ...a.slice(1)] : a));
  return q;
}

export function karyaMandiri(n, coba = 0) {
  const m = mahakarya(n);
  const v = (n - 1) % 5;
  const P = geser(params(m.tema.key, v, coba), coba);
  const [en, id] = KATA[m.tema.key];
  return {
    makro: MAKRO[m.tema.key](P).replace(/return \[c\[0\], c\[1\], c\[2\]\];$/, BUTIR),
    mikro: `${MIKRO[m.tema.key]}\ng.restore();`,
    palet: PALET[m.tema.key][v],
    teknik: `${m.tema.en.toLowerCase()} composition ${v + 1} with animated miniatures`,
    deskripsi_en: `${m.en}: ${en}. From afar, one hundred thousand tiles become a single painting; up close, every tile moves with a life of its own. The camera wanders from tile to tile — pause it, zoom in and explore.`,
    deskripsi_id: `${m.id}: ${id}. Dari jauh, seratus ribu petak menjadi satu lukisan; dari dekat, setiap petak bergerak dengan hidupnya sendiri. Kamera mengembara dari petak ke petak — hentikan, perbesar, dan jelajahi.`,
  };
}
