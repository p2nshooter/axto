// The homepage's turning globe and the works that float beside it (bundled into /axto.js through klien.mjs).
//  - The globe: continents as dots (a land mask of Fibonacci points, from Natural Earth's public-domain map), a sapphire
//    sphere, gold city lights and arcs that travel between them. It turns on its own, can be spun by hand, is drawn only
//    while on screen, and holds still under prefers-reduced-motion.
//  - Beside it: works picked at random from the museum, one card changing at a time.

const KOTA = [[-6.2, 106.8], [3.1, 101.7], [21.4, 39.8], [24.5, 39.6], [25.2, 55.3], [41, 29], [30, 31.2], [52.5, 13.4], [48.9, 2.3], [51.5, -0.1], [41.9, 12.5], [40.7, -74], [34, -118.2], [-23.5, -46.6], [35.7, 139.7], [1.3, 103.8], [22.3, 114.2], [28.6, 77.2], [-33.9, 151.2], [6.5, 3.4], [-1.3, 36.8], [55.8, 37.6], [19.4, -99.1], [33.7, 73]];
const rad = (d) => (d * Math.PI) / 180;
const kePeta = ([lat, lon]) => [Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.sin(rad(lon))];

export function pasangBola(kanvas) {
  const N = Number(kanvas.dataset.n) || 9000;
  let bit;
  try { bit = Uint8Array.from(atob(kanvas.dataset.darat || ''), (c) => c.charCodeAt(0)); } catch { return; }
  const GA = Math.PI * (3 - Math.sqrt(5));
  const darat = [];
  for (let i = 0; i < N; i++) {
    if (!(bit[i >> 3] & (1 << (i & 7)))) continue;
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), t = i * GA;
    darat.push(r * Math.cos(t), y, r * Math.sin(t));
  }
  const kota = KOTA.map(kePeta);
  const ctx = kanvas.getContext('2d');
  const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MIRING = rad(-16);
  let lebar = 0, tinggi = 0, dpr = 1, sudut = rad(-110), laju = (Math.PI * 2) / 32, dorong = 0, jalan = false, terakhir = 0, tarik = null;
  const busur = [];

  function ukur() {
    dpr = Math.min(2, devicePixelRatio || 1);
    lebar = kanvas.clientWidth; tinggi = kanvas.clientHeight;
    kanvas.width = Math.round(lebar * dpr); kanvas.height = Math.round(tinggi * dpr);
  }
  // rotate about the axis, then tilt toward the viewer; z > 0 faces the viewer
  const putar = (x, y, z, ca, sa, ct, st) => { const x1 = x * ca - z * sa, z1 = x * sa + z * ca; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };

  function gambar(kini) {
    const R = Math.min(lebar, tinggi) * 0.355, cx = lebar / 2, cy = tinggi / 2;
    const ca = Math.cos(sudut), sa = Math.sin(sudut), ct = Math.cos(MIRING), st = Math.sin(MIRING);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, lebar, tinggi);
    // atmosphere and the sapphire body
    let g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.32);
    g.addColorStop(0, 'rgba(70,140,255,.32)'); g.addColorStop(0.45, 'rgba(70,140,255,.1)'); g.addColorStop(1, 'rgba(70,140,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2); ctx.fill();
    g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#2b5fd9'); g.addColorStop(0.55, '#0d1f4d'); g.addColorStop(1, '#050b1c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    // meridians and parallels, front halves only
    ctx.lineWidth = 0.7;
    for (let m = 0; m < 12; m++) {
      const lon = (m / 12) * Math.PI * 2;
      ctx.beginPath(); let pena = false;
      for (let k = 0; k <= 48; k++) {
        const lat = -Math.PI / 2 + (k / 48) * Math.PI;
        const [x, y, z] = putar(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), ca, sa, ct, st);
        if (z > 0) { pena ? ctx.lineTo(cx + R * x, cy - R * y) : ctx.moveTo(cx + R * x, cy - R * y); pena = true; } else pena = false;
      }
      ctx.strokeStyle = 'rgba(140,197,255,.16)'; ctx.stroke();
    }
    for (const latD of [-60, -30, 0, 30, 60]) {
      const lat = rad(latD); ctx.beginPath(); let pena = false;
      for (let k = 0; k <= 72; k++) {
        const lon = (k / 72) * Math.PI * 2;
        const [x, y, z] = putar(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), ca, sa, ct, st);
        if (z > 0) { pena ? ctx.lineTo(cx + R * x, cy - R * y) : ctx.moveTo(cx + R * x, cy - R * y); pena = true; } else pena = false;
      }
      ctx.strokeStyle = latD ? 'rgba(140,197,255,.12)' : 'rgba(243,217,139,.3)'; ctx.stroke();
    }
    // continents
    const s = R / 150;
    for (let i = 0; i < darat.length; i += 3) {
      const [x, y, z] = putar(darat[i], darat[i + 1], darat[i + 2], ca, sa, ct, st);
      if (z <= 0.02) continue;
      const u = (0.75 + 1.25 * z) * s;
      ctx.fillStyle = `rgba(${150 + 60 * z | 0},${205 + 30 * z | 0},255,${0.25 + 0.7 * z})`;
      ctx.fillRect(cx + R * x - u / 2, cy - R * y - u / 2, u, u);
    }
    // city lights
    const denyut = 0.5 + 0.5 * Math.sin(kini / 520);
    const layar = kota.map(([x, y, z]) => putar(x, y, z, ca, sa, ct, st));
    for (const [i, [x, y, z]] of layar.entries()) {
      if (z <= 0.05) continue;
      const px = cx + R * x, py = cy - R * y, d = (i * 0.37 + denyut) % 1;
      ctx.fillStyle = `rgba(243,217,139,${0.18 * z})`; ctx.beginPath(); ctx.arc(px, py, (4 + 5 * d) * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px, py, 1.7 * s, 0, Math.PI * 2); ctx.fill();
    }
    // travelling arcs between cities: a great circle lifted off the surface, with a gold head
    if (!diam && (!busur.length || kini - busur[busur.length - 1].mulai > 1400) && busur.length < 4) {
      const a = Math.floor(Math.random() * kota.length); let b = Math.floor(Math.random() * kota.length); if (b === a) b = (a + 5) % kota.length;
      busur.push({ a: kota[a], b: kota[b], mulai: kini, lama: 2600 + Math.random() * 1400 });
    }
    for (let j = busur.length - 1; j >= 0; j--) {
      const q = busur[j], k = (kini - q.mulai) / q.lama;
      if (k > 1.35) { busur.splice(j, 1); continue; }
      const titik = [];
      const dot = q.a[0] * q.b[0] + q.a[1] * q.b[1] + q.a[2] * q.b[2], om = Math.acos(Math.max(-1, Math.min(1, dot))), so = Math.sin(om) || 1;
      for (let n = 0; n <= 40; n++) {
        const t = n / 40, w1 = Math.sin((1 - t) * om) / so, w2 = Math.sin(t * om) / so, h = 1 + 0.18 * Math.sin(Math.PI * t) * Math.min(1, om);
        titik.push(putar((q.a[0] * w1 + q.b[0] * w2) * h, (q.a[1] * w1 + q.b[1] * w2) * h, (q.a[2] * w1 + q.b[2] * w2) * h, ca, sa, ct, st));
      }
      const ujung = Math.min(40, Math.floor(Math.min(1, k) * 40)), ekor = Math.max(0, Math.floor((k - 0.35) * 40));
      ctx.beginPath(); let pena = false;
      for (let n = ekor; n <= ujung; n++) { const [x, y, z] = titik[n]; if (z > -0.05) { pena ? ctx.lineTo(cx + R * x, cy - R * y) : ctx.moveTo(cx + R * x, cy - R * y); pena = true; } else pena = false; }
      ctx.strokeStyle = 'rgba(243,217,139,.75)'; ctx.lineWidth = 1.3 * s; ctx.stroke();
      const [hx, hy, hz] = titik[ujung];
      if (k <= 1 && hz > -0.05) { ctx.fillStyle = '#fff1c1'; ctx.beginPath(); ctx.arc(cx + R * hx, cy - R * hy, 2.2 * s, 0, Math.PI * 2); ctx.fill(); }
    }
    // rim light and a soft highlight
    g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, 'rgba(140,197,255,.65)'); g.addColorStop(0.5, 'rgba(140,197,255,.12)'); g.addColorStop(1, 'rgba(243,217,139,.45)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    g = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.55, 0, cx - R * 0.45, cy - R * 0.55, R * 0.7);
    g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  }

  function langkah(kini) {
    if (!jalan) return;
    const dt = Math.min(0.05, (kini - (terakhir || kini)) / 1000); terakhir = kini;
    if (!tarik) { sudut += (laju + dorong) * dt; dorong *= 0.95; }
    gambar(kini);
    requestAnimationFrame(langkah);
  }
  const mulai = () => { if (jalan || diam) return; jalan = true; terakhir = 0; requestAnimationFrame(langkah); };
  const henti = () => { jalan = false; };

  ukur(); gambar(performance.now());
  kanvas.closest('.dunia-bola')?.classList.add('bola-berputar');
  addEventListener('resize', () => { ukur(); if (!jalan) gambar(performance.now()); });
  new IntersectionObserver((x) => x.forEach((y) => (y.isIntersecting && !document.hidden ? mulai() : henti()))).observe(kanvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? henti() : kanvas.getBoundingClientRect().bottom > 0 && mulai()));
  // spin it by hand: drag sideways, let go and it keeps turning
  kanvas.addEventListener('pointerdown', (e) => { tarik = { x: e.clientX, t: performance.now(), v: 0 }; kanvas.setPointerCapture(e.pointerId); });
  kanvas.addEventListener('pointermove', (e) => {
    if (!tarik) return;
    const dx = e.clientX - tarik.x, kini = performance.now();
    sudut -= dx * 0.008; tarik.v = (-dx * 0.008) / Math.max(0.016, (kini - tarik.t) / 1000); tarik.x = e.clientX; tarik.t = kini;
    if (diam) gambar(kini);
  });
  const lepas = () => { if (tarik) { dorong = Math.max(-6, Math.min(6, tarik.v - laju)); tarik = null; } };
  kanvas.addEventListener('pointerup', lepas); kanvas.addEventListener('pointercancel', lepas);
}

/** works at random beside the globe: one card at a time takes a new work, from the masterpieces or a living gallery */
export function pasangSayap(akar, data, penampil, { blob, usd, angka, awal }) {
  const slot = [...akar.querySelectorAll('.dunia-karya')];
  if (!slot.length || !data) return;
  const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let urut = 0, waktu = null;
  async function karya() {
    if (data.k.length && Math.random() < 0.55) {
      try {
        const P = await penampil();
        const g = data.k[Math.floor(Math.random() * data.k.length)], id = 1 + Math.floor(Math.random() * g.m);
        const m = P.meta(g.k, id), s = await P.svg(g.k, id);
        if (s) return { src: blob(s), n: m?.name || `${g.n} Nº ${angka(id)}`, c: g.n, h: P.harga(m) ? usd(P.harga(m)) : '', u: `${awal}/galleries/${g.k}/token/?id=${id}`, gen: true };
      } catch { /* a masterpiece instead */ }
    }
    const w = data.m[Math.floor(Math.random() * data.m.length)];
    return w ? { src: w.b, n: w.n, c: w.c, h: w.h, u: w.u } : null;
  }
  async function ganti() {
    const el = slot[urut++ % slot.length];
    const k = await karya();
    if (!k) return;
    const img = new Image(); img.decoding = 'async'; img.alt = k.n;
    await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = k.src; setTimeout(ok, 4000); });
    const bingkai = el.querySelector('.bingkai');
    const lama = [...bingkai.children];
    img.className = 'baru'; bingkai.append(img);
    requestAnimationFrame(() => img.classList.add('tampil'));
    setTimeout(() => { lama.forEach((x) => { if (x.tagName === 'IMG' && x.src.startsWith('blob:')) URL.revokeObjectURL(x.src); x.remove(); }); }, 1200);
    el.href = k.u; el.querySelector('small').textContent = k.c; el.querySelector('b').textContent = k.n; el.querySelector('em').textContent = k.h;
  }
  const putaran = () => { clearTimeout(waktu); waktu = setTimeout(async () => { await ganti().catch(() => {}); putaran(); }, 3200); };
  if (diam) return;
  new IntersectionObserver((x) => x.forEach((y) => (y.isIntersecting && !document.hidden ? putaran() : clearTimeout(waktu)))).observe(akar);
}
