/* The Hadith Masterpieces — one living illuminated book per volume of the great hadith collections.
   ?j=N volume (1–52) · ?h=NUMBER opens at that hadith · ?tampil=ar|tr|dua (Arabic / translation / both, side by side)
   ?bahasa=id|en (translation) · ?baca=ar|tr|dua (what is read aloud). No brand and no watermark inside the work.
   Text: /hadith/<collection>/<block>.json, 100 hadith per block — Arabic with Indonesian and English human translations.
   Read aloud by the device's own voice (free, no audio files), with a pointer that follows the words. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  const ID = /^(id|ms)/i.test(q.get('ui') || navigator.language || '');
  const T = ID
    ? { tampil: ['Arab', 'Terjemah', 'Keduanya'], bahasa: 'Terjemah', baca: 'Dibacakan', bacaPil: ['Teks Arab', 'Terjemah', 'Keduanya'], namaBahasa: { id: 'Indonesia', en: 'Inggris' }, cari: 'Cari hadits', cariBab: 'Cari judul kitab…', pilihBab: 'Pilih…', ketuk: 'Ketuk tombol putar untuk melanjutkan.', pergi: 'Pergi', bab: 'Kitab', babAr: 'كتاب', rentang: (a, b) => `Nomor ${a}–${b} ada di jilid ini.`, luar: (n) => `Hadits nomor ${n} tidak ada di jilid ini.`, diJilid: (n, j) => `Hadits nomor ${n} ada di jilid ${j} — membuka…`, akhir: 'Akhir jilid', tanpaAr: 'Perangkat ini belum memiliki suara bahasa Arab — terjemahnya tetap dibacakan.', bantuJudul: 'Pasang suara Arab di perangkat ini', bantuAndroid: ['Buka Setelan → Bahasa → Text-to-speech (nama menu berbeda di tiap merek).', 'Pilih mesin “Layanan Ucapan oleh Google”; bila belum ada, pasang dulu dari Play Store.', 'Ketuk ikon roda gigi → Instal data suara → Arab.', 'Muat ulang halaman ini, lalu ketuk Bacakan.'], bantuIos: ['Buka Setelan → Aksesibilitas → Konten Terucap → Suara → Arab.', 'Pilih satu suara lalu unduh.', 'Muat ulang halaman ini, lalu ketuk Bacakan.'], bantuLain: ['Peramban ini belum punya suara Arab. Pasang suara Arab di sistem (Windows: Setelan → Waktu & Bahasa → Ucapan → Tambah suara; macOS: Setelan → Aksesibilitas → Konten Terucap) atau buka halaman ini di Chrome.', 'Muat ulang halaman ini, lalu ketuk Bacakan.'], bantuToko: 'Buka Layanan Ucapan Google di Play Store', tanpaSuara: (b) => `Perangkat ini belum memiliki suara bahasa ${b}.`, tanpaTts: 'Peramban ini tidak dapat membacakan teks.', trKosong: 'Terjemah bahasa ini belum tersedia untuk hadits ini.', gagal: 'Teks belum dapat dimuat — periksa sambungan, lalu coba lagi.', no: 'No.', jilid: 'Jilid', maju: 'Halaman berikutnya', mundur: 'Halaman sebelumnya', hMaju: 'Hadits berikutnya', hMundur: 'Hadits sebelumnya', putar: 'Bacakan', layar: 'Layar penuh', tutup: 'Tutup' }
    : { tampil: ['Arabic', 'Translation', 'Both'], bahasa: 'Translation', baca: 'Read aloud', bacaPil: ['Arabic text', 'Translation', 'Both'], namaBahasa: { id: 'Indonesian', en: 'English' }, cari: 'Find a hadith', cariBab: 'Search book titles…', pilihBab: 'Choose…', ketuk: 'Tap play to continue.', pergi: 'Go', bab: 'Book', babAr: 'كتاب', rentang: (a, b) => `Numbers ${a}–${b} are in this volume.`, luar: (n) => `Hadith number ${n} is not in this volume.`, diJilid: (n, j) => `Hadith number ${n} is in volume ${j} — opening…`, akhir: 'End of the volume', tanpaAr: 'This device has no Arabic voice — the translation is still read aloud.', bantuJudul: 'Install an Arabic voice on this device', bantuAndroid: ['Open Settings → Language → Text-to-speech output (the menu name differs by brand).', 'Choose “Speech Services by Google”; install it from Play Store if it is missing.', 'Tap the gear icon → Install voice data → Arabic.', 'Reload this page, then tap Read aloud.'], bantuIos: ['Open Settings → Accessibility → Spoken Content → Voices → Arabic.', 'Pick a voice and download it.', 'Reload this page, then tap Read aloud.'], bantuLain: ['This browser has no Arabic voice. Install one in your system (Windows: Settings → Time & language → Speech → Add voices; macOS: Settings → Accessibility → Spoken Content) or open this page in Chrome.', 'Reload this page, then tap Read aloud.'], bantuToko: 'Open Speech Services by Google in Play Store', tanpaSuara: (b) => `This device has no ${b} voice.`, tanpaTts: 'This browser cannot read text aloud.', trKosong: 'No translation in this language for this hadith yet.', gagal: 'The text could not be loaded — check the connection and try again.', no: 'No.', jilid: 'Volume', maju: 'Next page', mundur: 'Previous page', hMaju: 'Next hadith', hMundur: 'Previous hadith', putar: 'Read aloud', layar: 'Full screen', tutup: 'Close' };
  const simpan = (k, v) => { try { localStorage.setItem(`axh:${k}`, v); } catch { /* inside a frame without storage */ } };
  const muat = (k, d) => { try { return localStorage.getItem(`axh:${k}`) ?? d; } catch { return d; } };
  const angkaAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const nom = (n) => String(n ?? ''); // hadith numbers are written without separators
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // 10 jewel palettes × 3 variants = 30 atmospheres — the same jewels as the Qur'an canvases
  // [l1, l2, l3, paper, paper 2, ribbon, ribbon 2]
  const PALET = [
    ['#04241d', '#0b4a3a', '#0f3b2c', '#fbf6e6', '#efe4c4', '#0d5a46', '#8c1c2c'],
    ['#081a3d', '#173d82', '#1c2b5c', '#f8f3e3', '#e8ddc0', '#1b3f8f', '#0f7d7a'],
    ['#34101f', '#7a2e4a', '#b5585c', '#fff5ec', '#f3e0d0', '#7d2440', '#1d5c63'],
    ['#060a1d', '#1b2a5a', '#2d1b4e', '#f6f1e2', '#e6dbc0', '#22307a', '#5b2a86'],
    ['#043a3d', '#0e6b6a', '#2a8a7e', '#f9f7ea', '#e7e4cc', '#0b6f6b', '#a3402c'],
    ['#1c0a31', '#4a1d6b', '#6b2f7a', '#fbf4ec', '#eedfd2', '#4f2378', '#1f6f5c'],
    ['#26200f', '#6b5a3a', '#a08454', '#fffdf6', '#f2e9d2', '#2c4f7c', '#7b2d2d'],
    ['#382410', '#7a5320', '#b88a3e', '#fdf6e3', '#f0e0bb', '#6e3d12', '#1d4f7a'],
    ['#27060e', '#5e1222', '#8c2b2b', '#fbf3e7', '#eedac5', '#7a1426', '#1c5a4e'],
    ['#03121f', '#0b2c3d', '#123e48', '#f5f1e4', '#e3dac2', '#0f4b5c', '#6b2f63'],
  ];
  const POLA = ['khatam', 'duabelas', 'heksa'];
  const ADEGAN = ['kunang', 'bintang', 'kelopak', 'galaksi', 'samudra', 'aurora', 'mihrab', 'fajar', 'lentera', 'hujan'];

  const S = { j: null, semua: [], H: new Map(), blok: new Map(), babMulai: new Map(), nums: null, awal: 0, akhir: -1, riwayat: [], ganda: false, tampil: 'dua', bahasa: 'id', baca: 'dua', main: false, i: -1, fase: 0, ttsMati: new Set() };

  async function json(u) { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); }

  // ── theme: sky, paper, ribbons, girih and the living scene ──
  function tema(k) {
    const p = k % 10, v = Math.floor(k / 10);
    const [l1, l2, l3, kertas, kertas2, pita, pita2] = PALET[p];
    const r = document.documentElement.style;
    for (const [n, w] of Object.entries({ l1, l2, l3, kertas, kertas2, pita, pita2 })) r.setProperty(`--${n}`, w);
    r.setProperty('--putar', `${[240, 320, 280][v]}s`);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', l1);
    pola(POLA[(k + v) % 3], v);
    const img = new Image();
    img.onload = () => { const a = $('.foto.a'); a.style.backgroundImage = `url(${img.src})`; a.classList.add('tampil'); };
    img.src = `/al-quran/kanvas/latar/${k + 1}.webp`;
    adegan(ADEGAN[(p + v * 3) % 10]);
  }
  function pola(jenis, v) {
    const bintang = (cx, cy, r1, r2, n, rot = 0) => { let s = ''; for (let i = 0; i < n * 2; i += 1) { const a = rot + (Math.PI * i) / n; const r = i % 2 ? r2 : r1; s += `${i ? 'L' : 'M'}${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`; } return `${s}Z`; };
    const d = [];
    if (jenis === 'khatam') d.push(bintang(60, 60, 46, 19, 8), bintang(60, 60, 30, 14, 8, Math.PI / 8), 'M0 0l14 14M120 0l-14 14M0 120l14-14M120 120l-14-14M60 0v14M60 120v-14M0 60h14M120 60h-14');
    else if (jenis === 'duabelas') d.push(bintang(60, 60, 50, 26, 12), bintang(60, 60, 22, 11, 6, Math.PI / 6), 'M0 60h10M110 60h10M60 0v10M60 110v10');
    else d.push(bintang(60, 60, 44, 25, 6), bintang(60, 60, 44, 25, 6, Math.PI / 6), 'M60 48a12 12 0 1 0 .01 0');
    document.querySelector('#pola g').innerHTML = d.map((x) => `<path d="${x}"/>`).join('');
    document.getElementById('pola').setAttribute('patternTransform', `rotate(${[0, 22.5, 15][v]}) scale(${[1, 1.25, 0.85][v]})`);
  }

  // ── the living sky: one canvas, ten scenes and drifting gold dust; rests while the tab is hidden ──
  const L = { c: null, x: null, w: 0, h: 0, d: 1, adegan: '', p: [], debu: [], t0: 0, ekstra: null, sprite: new Map(), diam: false };
  const R = Math.random;
  const ac = (a, b) => a + R() * (b - a);
  function cahaya(rgb) {
    let s = L.sprite.get(rgb);
    if (s) return s;
    s = document.createElement('canvas'); s.width = 64; s.height = 64;
    const g = s.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.22, `rgba(${rgb},.6)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    L.sprite.set(rgb, s);
    return s;
  }
  function titik(rgb, x, y, r, a) { if (a <= 0.01) return; L.x.globalAlpha = Math.min(1, a); L.x.drawImage(cahaya(rgb), x - r, y - r, r * 2, r * 2); }
  function adegan(nama) {
    if (!L.x) return;
    const n = (k) => Math.round(k * (innerWidth < 760 ? 0.6 : 1));
    const P = [];
    if (nama === 'kunang') for (let i = 0; i < n(50); i += 1) P.push({ x: R(), y: ac(0.1, 1), f: R() * 6.28, s: ac(0.5, 1.5), r: ac(7, 18) });
    if (nama === 'bintang') for (let i = 0; i < n(240); i += 1) P.push({ x: R(), y: R() * 0.9, r: ac(0.4, 1.6), f: R() * 6.28, s: ac(0.4, 1.6) });
    if (nama === 'kelopak') for (let i = 0; i < n(28); i += 1) P.push({ x: R(), y: ac(-1, 1), v: ac(0.000018, 0.00004), amp: ac(0.015, 0.05), f: R() * 6.28, f2: R() * 6.28, rot: R() * 6.28, vr: ac(-0.0009, 0.0009), s: ac(6, 13), putih: R() < 0.3 });
    if (nama === 'galaksi') for (let i = 0; i < n(280); i += 1) { const r = R() ** 0.65; P.push({ r, a0: (i % 3) * 2.094 + r * 5.4 + ac(-0.4, 0.4) * (1 - r * 0.4), s: ac(0.5, 1.7), f: R() * 6.28, c: ['255,238,210', '200,220,255', '255,205,235'][i % 3] }); }
    if (nama === 'samudra') for (let i = 0; i < n(38); i += 1) P.push({ x: R(), y: R(), v: ac(0.00002, 0.00006), r: ac(1.5, 6), f: R() * 6.28 });
    if (nama === 'mihrab') for (let i = 0; i < n(70); i += 1) P.push({ x: R(), y: R(), v: ac(0.000004, 0.000012), f: R() * 6.28, r: ac(0.6, 1.8) });
    if (nama === 'fajar') for (let i = 0; i < n(70); i += 1) P.push({ x: R(), y: R(), v: ac(0.000008, 0.00002), f: R() * 6.28, r: ac(0.8, 2.2) });
    if (nama === 'lentera') { for (let i = 0; i < n(16); i += 1) P.push({ x: R(), y: ac(0, 1.2), v: ac(0.000008, 0.00002), s: ac(9, 24), f: R() * 6.28 }); P.sort((a, b) => a.s - b.s); }
    if (nama === 'hujan') for (let i = 0; i < n(64); i += 1) P.push({ x: R(), y: R(), v: ac(0.00016, 0.00034), len: ac(0.04, 0.1), a: ac(0.1, 0.28) });
    L.p = P; L.adegan = nama; L.ekstra = null;
    L.debu = Array.from({ length: n(36) }, () => ({ x: R(), y: R(), v: ac(0.000005, 0.000016), f: R() * 6.28, r: ac(0.6, 1.6) }));
    if (L.diam) gambarLangit(1500, 0);
  }
  function gambarLangit(t, dt) {
    const { x, w, h, d } = L;
    const P = L.p;
    const turun = (p, v) => { p.y += v * dt; if (p.y > 1.08) { p.y = -0.08; p.x = R(); } };
    const naik = (p, v) => { p.y -= v * dt; if (p.y < -0.08) { p.y = 1.08; p.x = R(); } };
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    if (L.adegan === 'kunang') {
      for (const p of P) {
        p.x += Math.cos(t * 0.00031 * p.s + p.f) * 0.000018 * dt;
        p.y += Math.sin(t * 0.00023 * p.s + p.f * 1.7) * 0.000014 * dt;
        if (p.x < -0.05) p.x = 1.05; if (p.x > 1.05) p.x = -0.05; if (p.y < -0.05) p.y = 1.05; if (p.y > 1.05) p.y = -0.05;
        titik('214,255,150', p.x * w, p.y * h, p.r * d, Math.max(0, Math.sin(t * 0.0016 * p.s + p.f)) ** 2 * 0.9);
      }
    } else if (L.adegan === 'bintang') {
      x.fillStyle = '#fff';
      for (const p of P) {
        const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 0.0008 * p.s + p.f));
        const r = p.r * d;
        x.globalAlpha = a; x.fillRect(p.x * w - r / 2, p.y * h - r / 2, r, r);
        if (p.r > 1.3) titik('200,220,255', p.x * w, p.y * h, r * 4, a * 0.35);
      }
      if (!L.ekstra && R() < dt / 6500) L.ekstra = { x: ac(0.1, 0.75), y: ac(0.05, 0.35), t: 0, a: ac(0.35, 0.65) };
      const j = L.ekstra;
      if (j) {
        j.t += dt;
        const k = j.t / 1100;
        if (k >= 1) L.ekstra = null;
        else {
          const hx = (j.x + Math.cos(j.a) * k * 0.32) * w; const hy = (j.y + Math.sin(j.a) * k * 0.32) * h;
          const tx = hx - Math.cos(j.a) * 0.12 * w; const ty = hy - Math.sin(j.a) * 0.12 * h;
          const g = x.createLinearGradient(hx, hy, tx, ty); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.globalAlpha = Math.sin(k * Math.PI); x.strokeStyle = g; x.lineWidth = 1.6 * d;
          x.beginPath(); x.moveTo(hx, hy); x.lineTo(tx, ty); x.stroke();
          titik('255,255,255', hx, hy, 6 * d, Math.sin(k * Math.PI));
        }
      }
    } else if (L.adegan === 'kelopak') {
      x.globalCompositeOperation = 'source-over';
      for (const p of P) {
        turun(p, p.v);
        const s = p.s * d;
        x.save();
        x.translate((p.x + Math.sin(t * 0.0006 + p.f) * p.amp) * w, p.y * h);
        x.rotate(p.rot + t * p.vr);
        x.scale(1, 0.3 + 0.7 * Math.abs(Math.sin(t * 0.001 + p.f2)));
        x.globalAlpha = 0.72; x.fillStyle = p.putih ? '#fff6ec' : '#ffbac8';
        x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 0.95, -s * 0.55, s * 0.7, s * 0.85, 0, s); x.bezierCurveTo(-s * 0.7, s * 0.85, -s * 0.95, -s * 0.55, 0, -s); x.fill();
        x.restore();
      }
    } else if (L.adegan === 'galaksi') {
      const cx = w * 0.5; const cy = h * 0.4; const Rr = Math.max(w, h) * 0.6; const rot = t * 0.00003;
      titik('255,214,170', cx, cy, Rr * 0.22, 0.32);
      for (const p of P) {
        const ang = p.a0 + rot * (1.7 - p.r);
        const px = cx + Math.cos(ang) * p.r * Rr; const py = cy + Math.sin(ang) * p.r * Rr * 0.48;
        const a = (1 - p.r * 0.65) * (0.45 + 0.55 * Math.abs(Math.sin(t * 0.0007 + p.f)));
        if (p.s > 1.3) titik(p.c, px, py, p.s * 3 * d, a * 0.55);
        else { x.globalAlpha = a; x.fillStyle = `rgb(${p.c})`; x.fillRect(px, py, p.s * d, p.s * d); }
      }
    } else if (L.adegan === 'samudra') {
      for (let i = 0; i < 5; i += 1) {
        const ang = Math.sin(t * 0.00018 + i * 1.3) * 0.12 + (i - 2) * 0.16; const x0 = w * (0.2 + i * 0.15);
        const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(190,245,255,.1)'); g.addColorStop(1, 'rgba(190,245,255,0)');
        x.globalAlpha = 0.7 + 0.3 * Math.sin(t * 0.0005 + i); x.fillStyle = g;
        x.beginPath(); x.moveTo(x0 - 18 * d, 0); x.lineTo(x0 + 18 * d, 0); x.lineTo(x0 + Math.sin(ang) * h + 90 * d, h); x.lineTo(x0 + Math.sin(ang) * h - 90 * d, h); x.fill();
      }
      x.lineWidth = d;
      for (const p of P) {
        naik(p, p.v);
        const X = (p.x + Math.sin(t * 0.001 + p.f) * 0.006) * w; const Y = p.y * h; const r = p.r * d;
        x.globalAlpha = 0.5; x.strokeStyle = '#dcfaff'; x.beginPath(); x.arc(X, Y, r, 0, 6.283); x.stroke();
      }
    } else if (L.adegan === 'aurora') {
      const warna = ['120,255,200', '160,140,255', '90,210,255'];
      for (let i = 0; i < 3; i += 1) {
        const atas = [];
        for (let k = 0; k <= 40; k += 1) atas.push([(k / 40) * w, h * (0.16 + i * 0.1) + Math.sin((k / 40) * 7.5 + t * 0.00021 * (i + 1) + i * 2) * h * 0.05 + Math.sin((k / 40) * 3.1 - t * 0.00013 + i) * h * 0.04]);
        const tinggi = h * (0.22 + 0.04 * Math.sin(t * 0.0003 + i));
        const g = x.createLinearGradient(0, h * (0.1 + i * 0.1), 0, h * (0.1 + i * 0.1) + tinggi * 1.4);
        g.addColorStop(0, `rgba(${warna[i]},0)`); g.addColorStop(0.35, `rgba(${warna[i]},.2)`); g.addColorStop(1, `rgba(${warna[i]},0)`);
        x.globalAlpha = 0.8; x.fillStyle = g; x.beginPath(); x.moveTo(atas[0][0], atas[0][1]);
        for (const [X, Y] of atas) x.lineTo(X, Y);
        for (let k = atas.length - 1; k >= 0; k -= 1) x.lineTo(atas[k][0], atas[k][1] + tinggi * (0.75 + 0.25 * Math.sin(k * 0.4 + t * 0.0004)));
        x.closePath(); x.fill();
      }
    } else if (L.adegan === 'mihrab') {
      const cx = w * 0.5; const top = -h * 0.12; const Lp = h * 1.5;
      for (let i = 0; i < 7; i += 1) {
        const a = (i - 3) * 0.17 + Math.sin(t * 0.00014 + i) * 0.045; const lb = 0.035 + 0.02 * Math.sin(t * 0.0003 + i * 2);
        const g = x.createRadialGradient(cx, top, 0, cx, top, Lp); g.addColorStop(0, 'rgba(255,240,205,.16)'); g.addColorStop(1, 'rgba(255,240,205,0)');
        x.globalAlpha = 0.55 + 0.45 * Math.sin(t * 0.0004 + i); x.fillStyle = g;
        x.beginPath(); x.moveTo(cx, top); x.lineTo(cx + Math.sin(a - lb) * Lp, top + Math.cos(a - lb) * Lp); x.lineTo(cx + Math.sin(a + lb) * Lp, top + Math.cos(a + lb) * Lp); x.closePath(); x.fill();
      }
      for (const p of P) { turun(p, p.v); titik('255,236,190', (p.x + Math.sin(t * 0.0004 + p.f) * 0.01) * w, p.y * h, p.r * 2.2 * d, 0.3 + 0.5 * Math.abs(Math.sin(t * 0.001 + p.f))); }
    } else if (L.adegan === 'fajar') {
      const cx = w * 0.5; const cy = h * 1.05; const Rr = Math.max(w, h) * 0.7;
      titik('255,206,130', cx, cy, Rr, 0.42);
      for (const p of P) { naik(p, p.v); titik('255,214,140', (p.x + Math.sin(t * 0.0005 + p.f) * 0.012) * w, p.y * h, p.r * 2.4 * d, 0.35 + 0.45 * Math.abs(Math.sin(t * 0.0012 + p.f))); }
    } else if (L.adegan === 'lentera') {
      for (const p of P) {
        naik(p, p.v);
        const X = (p.x + Math.sin(t * 0.0004 + p.f) * 0.012) * w; const Y = p.y * h; const s = p.s * d;
        const kedip = 0.8 + 0.2 * Math.sin(t * 0.009 + p.f * 3); const dekat = (p.s - 9) / 15;
        titik('255,160,70', X, Y, s * 3.2, (0.25 + 0.35 * dekat) * kedip);
        x.save(); x.globalCompositeOperation = 'source-over'; x.translate(X, Y); x.rotate(Math.sin(t * 0.0007 + p.f) * 0.07);
        x.globalAlpha = 0.55 + 0.4 * dekat;
        const g = x.createLinearGradient(0, -s * 0.6, 0, s * 0.6); g.addColorStop(0, '#ffd88a'); g.addColorStop(0.55, '#f29a3e'); g.addColorStop(1, '#c4471f');
        x.fillStyle = g; x.beginPath(); x.moveTo(-s * 0.32, -s * 0.5); x.lineTo(s * 0.32, -s * 0.5); x.quadraticCurveTo(s * 0.48, 0, s * 0.3, s * 0.5); x.lineTo(-s * 0.3, s * 0.5); x.quadraticCurveTo(-s * 0.48, 0, -s * 0.32, -s * 0.5); x.fill();
        x.fillStyle = '#5a2a10'; x.fillRect(-s * 0.24, -s * 0.62, s * 0.48, s * 0.13); x.fillRect(-s * 0.2, s * 0.5, s * 0.4, s * 0.1);
        x.restore();
      }
    } else if (L.adegan === 'hujan') {
      x.lineWidth = 1.1 * d; x.globalAlpha = 1;
      for (const p of P) {
        turun(p, p.v);
        const X = p.x * w; const Y = p.y * h; const pj = p.len * h;
        const g = x.createLinearGradient(X, Y, X - pj * 0.18, Y - pj); g.addColorStop(0, `rgba(210,240,255,${p.a})`); g.addColorStop(1, 'rgba(210,240,255,0)');
        x.strokeStyle = g; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - pj * 0.18, Y - pj); x.stroke();
      }
    }
    x.globalCompositeOperation = 'lighter';
    for (const p of L.debu) { naik(p, p.v); titik('255,222,140', (p.x + Math.sin(t / 3000 + p.f) * 0.01) * w, p.y * h, p.r * 2.6 * d, 0.2 + 0.2 * Math.sin(t / 900 + p.f)); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  function hidupkanLangit() {
    L.c = $('.hidup');
    L.x = L.c.getContext('2d');
    L.diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ukurK = () => { L.d = Math.min(1.5, devicePixelRatio || 1); L.w = L.c.width = Math.round(innerWidth * L.d); L.h = L.c.height = Math.round(innerHeight * L.d); if (L.diam && L.adegan) gambarLangit(1500, 0); };
    ukurK(); addEventListener('resize', ukurK);
    if (L.diam) return;
    const jalan = (t) => {
      if (!document.hidden) { const dt = L.t0 ? Math.min(50, t - L.t0) : 16; L.t0 = t; gambarLangit(t, dt); } else L.t0 = 0;
      requestAnimationFrame(jalan);
    };
    requestAnimationFrame(jalan);
  }

  // ── text: blocks of 100 hadith, loaded around the open page ──
  function blok(b) {
    if (!S.blok.has(b)) S.blok.set(b, json(`/hadith/${S.j.key}/${b}.json`).then((a) => { a.forEach((h, x) => S.H.set(b * 100 + x, h)); return a; }).catch((e) => { S.blok.delete(b); throw e; }));
    return S.blok.get(b);
  }
  const dalam = (i) => i >= S.j.i0 && i <= S.j.i1;
  async function siapkan(i, arah = 1) {
    const b = Math.floor(i / 100);
    const perlu = [b];
    if (arah >= 0 && (b + 1) * 100 <= S.j.i1) perlu.push(b + 1);
    if (arah <= 0 && b > 0 && dalam((b - 1) * 100 + 99)) perlu.push(b - 1);
    await Promise.all(perlu.map(blok));
  }

  // narrators in [brackets] (Indonesian editions) and „Narrated …:“ (English) are set apart; words are wrapped so the
  // pointer can follow the voice
  function potongTeks(t, lang) {
    const bagian = [];
    let s = String(t || '').replace(/\s+/g, ' ').trim();
    if (lang === 'en') { s = s.replace(/\s*\(ﷺ\)/g, ' ﷺ'); const m = s.match(/^(Narrated [^:]{1,160}:)\s*/); if (m) { bagian.push([m[1], true]); s = s.slice(m[0].length); } }
    const re = /\[([^\]]*)\]/g;
    let k = 0, m;
    while ((m = re.exec(s))) { if (m.index > k) bagian.push([s.slice(k, m.index), false]); if (m[1].trim()) bagian.push([m[1], true]); k = re.lastIndex; }
    if (k < s.length) bagian.push([s.slice(k), false]);
    return bagian;
  }
  // Arabic editions put a space around their punctuation („الزبير ، قال :“): marks are joined to their word, so a line
  // never starts with a comma or a colon, and an opening quote or bracket is joined to the word after it
  function rapiAr(t) {
    const out = [];
    let kutip = 0, tunda = '';
    for (const w of String(t || '').replace(/\s+/g, ' ').trim().split(' ')) {
      if (!w) continue;
      const ganda = /^["“”«»]$/.test(w);
      if (/^[(\[«“]$/.test(w) || (w === '"' && kutip % 2 === 0)) { if (ganda) kutip += 1; tunda += w; continue; }
      if (out.length && (/^[،؛:.؟!,)\]»”]+$/.test(w) || ganda)) { if (ganda) kutip += 1; out[out.length - 1] += w; continue; }
      out.push(tunda + w);
      tunda = '';
    }
    if (tunda) out.push(tunda);
    return out.join(' ');
  }
  const kata = (t) => t.split(/(\s+)/).map((w) => (/^\s+$/.test(w) || !w ? w : `<span class="kata">${esc(w)}</span>`)).join('');
  const kataHtml = (bagian) => bagian.map(([t, perawi]) => (perawi ? `<span class="perawi">${kata(t)}</span>` : kata(t))).join(' ');

  function judulBab(i, ar) {
    const b = S.babMulai.get(i);
    if (!b) return '';
    return ar ? `<div class="bab ar-bab" lang="ar" dir="rtl"><b>${T.babAr} ${angkaAr(b[0])}</b></div>` : `<div class="bab"><b>${T.bab} ${b[0]}</b><span>${esc(b[1])}</span></div>`;
  }
  function htmlAr(i) {
    const h = S.H.get(i);
    return `${judulBab(i, true)}<article class="hd" data-i="${i}"><div class="ar" lang="ar" dir="rtl"><span class="no">${angkaAr(h.n)}</span><span class="teks" data-lang="ar">${kata(rapiAr(h.ar))}</span></div></article>`;
  }
  function htmlTr(i, dengan = '') {
    const h = S.H.get(i);
    const t = h[S.bahasa];
    const isi = t ? `<span class="teks" data-lang="${S.bahasa}">${kataHtml(potongTeks(t, S.bahasa))}</span>` : `<span class="kosong">${T.trKosong}</span>`;
    const derajat = h.g ? `<small class="derajat">${esc(h.g)}</small>` : '';
    return `${dengan ? '' : judulBab(i, false)}<article class="hd" data-i="${i}">${dengan}<div class="tr" lang="${S.bahasa}"><span class="no">${nom(h.n)}</span>${isi}${derajat}</div></article>`;
  }
  function htmlDua(i) {
    const h = S.H.get(i);
    return judulBab(i, false) + htmlTr(i, `<div class="ar" lang="ar" dir="rtl"><span class="no">${angkaAr(h.n)}</span><span class="teks" data-lang="ar">${kata(rapiAr(h.ar))}</span></div>`);
  }

  // ── pages: as many hadith as fit, measured on the real page; a hadith longer than a page has the page to itself and
  //    scrolls inside it ──
  const isiKanan = $('#isiKanan'), isiKiri = $('#isiKiri');
  const lebih = (el) => el.scrollHeight > el.clientHeight + 1;
  function tambah(el, html) { const t = document.createElement('template'); t.innerHTML = html; const n = [...t.content.childNodes]; el.append(...n); return n; }
  // the pages in reading order: Arabic and both read from the right; translation alone from the left
  function urutan() {
    if (!S.ganda) return [[isiKanan, S.tampil === 'ar' ? htmlAr : S.tampil === 'tr' ? htmlTr : htmlDua]];
    if (S.tampil === 'ar') return [[isiKanan, htmlAr], [isiKiri, htmlAr]];
    if (S.tampil === 'tr') return [[isiKiri, htmlTr], [isiKanan, htmlTr]];
    return null; // side by side
  }
  function isiDari(s) {
    isiKanan.innerHTML = ''; isiKiri.innerHTML = '';
    isiKanan.scrollTop = 0; isiKiri.scrollTop = 0;
    let i = s;
    const ur = urutan();
    if (!ur) {
      while (i <= S.j.i1 && S.H.has(i)) {
        const a = tambah(isiKanan, htmlAr(i)), b = tambah(isiKiri, htmlTr(i));
        if (lebih(isiKanan) || lebih(isiKiri)) { if (i > s) { a.forEach((x) => x.remove()); b.forEach((x) => x.remove()); } else i += 1; break; }
        i += 1;
      }
    } else {
      for (const [el, html] of ur) {
        let pertama = true;
        while (i <= S.j.i1 && S.H.has(i)) {
          const n = tambah(el, html(i));
          if (lebih(el)) { if (pertama) i += 1; else n.forEach((x) => x.remove()); break; }
          pertama = false;
          i += 1;
        }
        if (lebih(el)) break; // a hadith longer than a page has that page to itself and ends the spread
      }
    }
    return Math.max(s, i - 1);
  }
  function sesudahIsi() {
    if (S.akhir >= S.j.i1) for (const el of S.ganda && S.tampil !== 'tr' ? [isiKiri] : [isiKanan]) if (el.childElementCount && !lebih(el)) { const u = document.createElement('p'); u.className = 'ujung'; u.textContent = `✦ ${T.akhir} ✦`; el.append(u); if (lebih(el)) u.remove(); }
    const b = babDi(S.awal);
    const no = (i) => nom(S.H.get(i)?.n);
    $('#sub').textContent = `${b ? `${T.bab} ${b[0]} · ${b[1]} · ` : ''}${T.no} ${no(S.awal)}${S.akhir > S.awal ? `–${no(S.akhir)}` : ''}`;
    // the page foot: the numbers on that page, in Arabic digits on an Arabic page
    const kaki = (el, ar) => { const hd = el.querySelectorAll('.hd'); if (!hd.length) return ''; const a = S.H.get(Number(hd[0].dataset.i))?.n, b = S.H.get(Number(hd[hd.length - 1].dataset.i))?.n; const f = ar ? angkaAr : nom; return a === b ? f(a) : `${f(a)} – ${f(b)}`; };
    $('#halKanan').textContent = kaki(isiKanan, S.tampil === 'ar' || (S.ganda && S.tampil === 'dua'));
    $('#halKiri').textContent = S.ganda ? kaki(isiKiri, S.tampil === 'ar') : '';
    const ltr = document.body.classList.contains('ltr');
    $('#maju').disabled = ltr ? S.awal <= S.j.i0 : S.akhir >= S.j.i1;
    $('#mundur').disabled = ltr ? S.akhir >= S.j.i1 : S.awal <= S.j.i0;
    $('#maju').setAttribute('aria-label', ltr ? T.mundur : T.maju);
    $('#mundur').setAttribute('aria-label', ltr ? T.maju : T.mundur);
    simpan(`pos:${S.j.id}`, String(S.awal));
    if (S.main) tandaiKini();
  }
  async function tampilDari(s, { arah = 0 } = {}) {
    s = Math.max(S.j.i0, Math.min(S.j.i1, s));
    try { await siapkan(s, 1); } catch { kabar(T.gagal); return; }
    S.awal = s;
    S.akhir = isiDari(s);
    if (S.akhir + 1 <= S.j.i1 && !S.H.has(S.akhir + 1)) { await siapkan(S.akhir + 1, 1).catch(() => {}); S.akhir = isiDari(s); }
    sesudahIsi();
    if (arah) for (const el of [$('#lembarKanan'), $('#lembarKiri')]) { el.style.setProperty('--arah', String(arah)); el.classList.remove('balik'); void el.offsetWidth; el.classList.add('balik'); }
    document.body.classList.remove('memuat');
  }
  async function maju() { if (S.akhir >= S.j.i1) return; S.riwayat.push(S.awal); await tampilDari(S.akhir + 1, { arah: 1 }); }
  async function mundur() {
    if (S.awal <= S.j.i0) return;
    if (S.riwayat.length) { await tampilDari(S.riwayat.pop(), { arah: -1 }); return; }
    // without history (opened in the middle): the largest page that still reaches the hadith before this one
    const e = S.awal - 1;
    try { await siapkan(e, -1); } catch { kabar(T.gagal); return; }
    let s = e;
    while (s - 1 >= S.j.i0 && S.H.has(s - 1) && isiDari(s - 1) >= e) s -= 1;
    await tampilDari(s, { arah: -1 });
  }
  async function keIndeks(i) {
    if (i >= S.awal && i <= S.akhir) { kilau(i); return; }
    S.riwayat = [];
    await tampilDari(i);
    kilau(i);
  }
  function kilau(i) { const el = document.querySelector(`.hd[data-i="${i}"]`); el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  function babDi(i) { let b = null; for (const x of S.j.bab) if (x[2] <= i) b = x; return b; }

  // hadith number → index in the collection
  function indeksNomor(n) {
    const j = S.j;
    if (!S.nums) return n >= j.n0 && n <= j.n1 ? j.i0 + (n - j.n0) : -1;
    const x = S.nums.indexOf(n);
    return x < 0 ? -1 : j.i0 + x;
  }

  // ── read aloud: the device's own voices (free, no audio files); Arabic, then the translation, hadith by hadith ──
  const LOGAT = { ar: 'ar-SA', id: 'id-ID', en: 'en-US' };
  const U = { giliran: 0, jaga: 0, u: null };
  const adaTts = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance === 'function';
  // <suara-arab>
  // some Android engines (Samsung, eSpeak …) write three-letter codes (ara, ind, eng); Malay stays out on purpose (Indonesian only)
  const ISO3 = { ara: 'ar', ind: 'id', eng: 'en' };
  const normLang = (v) => String(v.lang || '').replace('_', '-').toLowerCase();
  const dasarLang = (v) => { const c = normLang(v).split('-')[0]; return ISO3[c] ?? c; };
  function pilihSuara(semua, lang) {
    const awal = lang.slice(0, 2).toLowerCase();
    const kode = awal === 'id' ? ['id', 'in'] : [awal];
    const nilai = (v) => (normLang(v) === lang.toLowerCase() ? 4 : 0) + (/natural|neural|premium|enhanced|online|google/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
    return semua.filter((v) => kode.includes(dasarLang(v))).sort((a, b) => nilai(b) - nilai(a))[0] ?? null;
  }
  const jenisPerangkat = (ua) => (/android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) ? 'ios' : 'lain');
  // </suara-arab>
  function suaraUntuk(lang) {
    const semua = adaTts() ? speechSynthesis.getVoices() : [];
    return { daftar: semua.length > 0, suara: pilihSuara(semua, lang) };
  }
  function tungguSuara() {
    return new Promise((r) => {
      if (!adaTts() || speechSynthesis.getVoices().length) { r(); return; }
      const t = setTimeout(r, 1500);
      speechSynthesis.addEventListener?.('voiceschanged', () => { clearTimeout(t); r(); }, { once: true });
    });
  }
  function hentikanUcap() {
    U.giliran += 1; U.u = null; clearTimeout(U.jaga);
    if (adaTts()) try { speechSynthesis.cancel(); } catch { /* — */ }
    for (const k of document.querySelectorAll('.kata.dibaca,.kata.aktif')) k.classList.remove('dibaca', 'aktif');
  }
  // pieces of about a sentence (long utterances stop early on some devices); each piece knows its words
  function potongan(kataEl, teks) {
    const pk = [];
    let mulai = 0, panjang = 0;
    teks.forEach((w, x) => {
      panjang += w.length + 1;
      const akhirKal = /[.!?؟۔:;،؛,]$/.test(w);
      if ((panjang >= 120 && akhirKal) || panjang >= 210 || x === teks.length - 1) { pk.push([mulai, x]); mulai = x + 1; panjang = 0; }
    });
    return pk.map(([a, b]) => ({ el: kataEl.slice(a, b + 1), kata: teks.slice(a, b + 1) }));
  }
  function ucapkan(sumber, lang, selesai, tanpa) {
    const g = (U.giliran += 1);
    const { daftar, suara } = suaraUntuk(lang);
    if (!adaTts() || (daftar && !suara)) { tanpa(); return; }
    const kataEl = sumber.el ? [...sumber.el.querySelectorAll('.kata')] : [];
    const teks = kataEl.length ? kataEl.map((k) => k.textContent) : String(sumber.teks || '').split(/\s+/).filter(Boolean);
    const bagian = potongan(kataEl, teks);
    let i = 0, bersuara = false;
    const gulir = (el) => { const wadah = el.closest('.isi'); if (!wadah || !lebih(wadah)) return; const r = el.getBoundingClientRect(), w = wadah.getBoundingClientRect(); if (r.top < w.top + 20 || r.bottom > w.bottom - 20) wadah.scrollTo({ top: wadah.scrollTop + r.top - w.top - w.height / 3, behavior: 'smooth' }); };
    const lanjut = () => {
      if (g !== U.giliran) return;
      clearTimeout(U.jaga);
      for (const k of document.querySelectorAll('.kata.dibaca,.kata.aktif')) k.classList.remove('dibaca', 'aktif');
      if (i >= bagian.length) { U.u = null; selesai(); return; }
      const p = bagian[i]; i += 1;
      const t = p.kata.join(' ');
      p.el.forEach((k) => k.classList.add('dibaca'));
      if (p.el[0]) gulir(p.el[0]);
      const awalKata = []; let o = 0; for (const w of p.kata) { awalKata.push(o); o += w.length + 1; }
      const u = new SpeechSynthesisUtterance(t);
      u.lang = suara?.lang?.replace('_', '-').replace(/^in\b/i, 'id') ?? lang;
      if (suara) u.voice = suara;
      u.rate = lang.startsWith('ar') ? 0.9 : 0.95;
      let mulai = false, aktif = null;
      const habis = () => { if (U.u !== u) return; U.u = null; try { speechSynthesis.cancel(); } catch { /* — */ } if (bersuara) lanjut(); else tanpa(); };
      const jaga = (ms) => { clearTimeout(U.jaga); U.jaga = setTimeout(habis, ms); };
      u.onstart = () => { if (U.u !== u) return; mulai = true; bersuara = true; jaga(t.length * 160 + 5000); };
      u.onboundary = (e) => {
        if (U.u !== u || e.name === 'sentence' || !p.el.length) return;
        let x = 0; while (x + 1 < awalKata.length && awalKata[x + 1] <= e.charIndex) x += 1;
        aktif?.classList.remove('aktif'); aktif = p.el[x]; aktif?.classList.add('aktif'); if (aktif) gulir(aktif);
      };
      u.onend = () => { if (U.u === u) lanjut(); };
      u.onerror = (e) => { if (U.u !== u || e.error === 'interrupted' || e.error === 'canceled') return; U.u = null; clearTimeout(U.jaga); if (e.error === 'not-allowed') { jeda(); kabar(T.ketuk, 8000); return; } if (bersuara) lanjut(); else tanpa(); };
      U.u = u; // keep a reference: Chrome may drop an utterance nobody holds before it ends
      speechSynthesis.speak(u);
      // guard: no sound within 7 s = the device has no such voice; once speaking, allow as long as the piece needs
      if (U.u === u && !mulai) jaga(bersuara ? t.length * 160 + 5000 : 7000);
    };
    if (!bagian.length) { selesai(); return; }
    lanjut();
  }
  // iOS/Safari allows the device's voice only when the first utterance comes from a tap
  function bukaTts() { if (!adaTts()) return; try { const u = new SpeechSynthesisUtterance(''); u.volume = 0; speechSynthesis.speak(u); } catch { /* — */ } }

  const fasePil = () => (S.baca === 'ar' ? ['ar'] : S.baca === 'tr' ? ['tr'] : ['ar', 'tr']);
  function tandaiKini() {
    for (const el of document.querySelectorAll('.hd.kini')) el.classList.remove('kini');
    for (const el of document.querySelectorAll(`.hd[data-i="${S.i}"]`)) el.classList.add('kini');
  }
  async function bacaHadits() {
    if (!S.main) return;
    if (S.i < S.awal || S.i > S.akhir) { if (S.i === S.akhir + 1) await maju(); else await keIndeks(S.i); }
    if (!S.main) return;
    tandaiKini();
    const fase = fasePil();
    if (!adaTts() || fase.every((x) => S.ttsMati.has(LOGAT[x === 'ar' ? 'ar' : S.bahasa]))) { diam(); return; }
    if (S.fase >= fase.length) { lanjutHadits(); return; }
    const f = fase[S.fase];
    const h = S.H.get(S.i);
    const lang = f === 'ar' ? 'ar' : S.bahasa;
    const teks = f === 'ar' ? h.ar : h[S.bahasa] && potongTeks(h[S.bahasa], S.bahasa).map((x) => x[0]).join(' ');
    const kunci = LOGAT[lang];
    if (!teks || S.ttsMati.has(kunci)) { S.fase += 1; bacaHadits(); return; }
    const el = document.querySelector(`.hd[data-i="${S.i}"] .teks[data-lang="${lang}"]`);
    await tungguSuara();
    if (!S.main) return;
    const g = U.giliran;
    ucapkan({ el, teks }, kunci, () => { if (!S.main || g + 1 !== U.giliran) return; S.fase += 1; bacaHadits(); }, () => tanpaSuara(kunci, lang));
  }
  function tanpaSuara(kunci, lang) {
    S.ttsMati.add(kunci);
    kabar(!adaTts() ? T.tanpaTts : lang === 'ar' ? T.tanpaAr : T.tanpaSuara(T.namaBahasa[lang] ?? lang), 8000);
    if (lang === 'ar' && adaTts()) bantuanSuaraArab();
    S.fase += 1; bacaHadits();
  }
  // the Arabic voice lives on the device: when it is missing, say how to get one (once per page, easy to close)
  function bantuanSuaraArab() {
    if ($('#bantu')) return;
    const jenis = jenisPerangkat(navigator.userAgent);
    const langkah = jenis === 'android' ? T.bantuAndroid : jenis === 'ios' ? T.bantuIos : T.bantuLain;
    const el = document.createElement('aside');
    el.id = 'bantu'; el.className = 'bantu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.bantuJudul);
    el.innerHTML = `<b>${esc(T.bantuJudul)}</b><ol>${langkah.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`
      + (jenis === 'android' ? `<a href="https://play.google.com/store/apps/details?id=com.google.android.tts" target="_blank" rel="noopener">${esc(T.bantuToko)}</a>` : '')
      + `<button type="button">${esc(T.tutup)}</button>`;
    el.querySelector('button').addEventListener('click', () => el.remove());
    document.body.appendChild(el);
  }
  // no voice for anything chosen: stay on each hadith about as long as reading it takes, then move on
  function diam() {
    const h = S.H.get(S.i);
    const panjang = fasePil().reduce((n, x) => n + String((x === 'ar' ? h.ar : h[S.bahasa]) || '').length, 0);
    clearTimeout(U.jaga);
    U.jaga = setTimeout(() => { if (S.main) lanjutHadits(); }, Math.max(4000, panjang * 60));
  }
  // the end of a volume: on to the next volume of the same collection
  function akhirJilid() {
    jeda();
    const lain = S.semua.find((x) => x.key === S.j.key && x.jilid === S.j.jilid + 1);
    if (!lain) { kabar(`✦ ${T.akhir} ✦`, 5000); return; }
    const u = new URL(location.href);
    u.searchParams.set('j', String(lain.id)); u.searchParams.set('h', String(lain.n0)); u.searchParams.set('putar', '1');
    location.href = u.href;
  }
  function lanjutHadits() {
    if (S.i >= S.j.i1) { akhirJilid(); return; }
    S.i += 1; S.fase = 0;
    if (!S.H.has(S.i)) { siapkan(S.i, 1).then(bacaHadits, () => { kabar(T.gagal); jeda(); }); return; }
    bacaHadits();
  }
  function main(dari) {
    bukaTts();
    if (!adaTts()) kabar(T.tanpaTts, 7000);
    S.main = true; document.body.classList.add('main');
    if (dari != null) { S.i = dari; S.fase = 0; } else if (S.i < S.awal || S.i > S.akhir) { S.i = S.awal; S.fase = 0; }
    hentikanUcap();
    bacaHadits();
  }
  function jeda() { S.main = false; document.body.classList.remove('main'); hentikanUcap(); }

  // ── layout ──
  function ukur() {
    const ganda = innerWidth >= 900 && innerWidth / innerHeight >= 1.05;
    const beda = ganda !== S.ganda;
    S.ganda = ganda;
    document.body.classList.toggle('tunggal', !ganda);
    return beda;
  }
  let tundaUkur = 0;
  addEventListener('resize', () => { clearTimeout(tundaUkur); tundaUkur = setTimeout(() => { ukur(); if (S.j) { const bacaan = S.main; S.riwayat = []; tampilDari(S.awal).then(() => { if (bacaan) tandaiKini(); }); } }, 180); });

  function kabar(teks, ms = 4800) {
    const el = $('#kabar');
    el.textContent = teks; el.classList.add('tampil');
    clearTimeout(kabar.t); kabar.t = setTimeout(() => el.classList.remove('tampil'), ms);
  }

  // ── controls ──
  function segarkanTampil() { for (const b of document.querySelectorAll('#segTampil button')) b.classList.toggle('aktif', b.dataset.v === S.tampil); }
  async function gantiTampil(v) {
    if (v === S.tampil) return;
    S.tampil = v; simpan('tampil', v); segarkanTampil();
    // translation alone reads from the left: the page-turn buttons follow
    document.body.classList.toggle('ltr', v === 'tr');
    S.riwayat = [];
    await tampilDari(S.main ? Math.min(S.i, S.awal) : S.awal);
    if (S.main) { const bacaan = S.i; jeda(); main(bacaan); }
  }
  function pasangKontrol() {
    const tTampil = document.querySelectorAll('#segTampil button');
    tTampil.forEach((b, x) => { b.querySelector('span').textContent = T.tampil[x]; b.title = T.tampil[x]; b.addEventListener('click', () => gantiTampil(b.dataset.v)); });
    $('#segTampil').setAttribute('aria-label', T.tampil.join(' / '));
    $('#lblBahasa').textContent = T.bahasa;
    $('#lblBaca').textContent = T.baca;
    const pb = $('#pilBahasa');
    pb.innerHTML = ['id', 'en'].map((k) => `<option value="${k}"${S.j.bahasa[k] ? '' : ' disabled'}>${T.namaBahasa[k]}</option>`).join('');
    pb.value = S.bahasa;
    pb.addEventListener('change', async () => { S.bahasa = pb.value; simpan('bahasa', S.bahasa); const bacaan = S.main ? S.i : null; jeda(); S.riwayat = []; await tampilDari(S.awal); if (bacaan != null) main(bacaan); });
    const pc = $('#pilBaca');
    pc.innerHTML = ['ar', 'tr', 'dua'].map((k, x) => `<option value="${k}">${T.bacaPil[x]}</option>`).join('');
    pc.value = S.baca;
    pc.addEventListener('change', () => { S.baca = pc.value; simpan('baca', S.baca); if (S.main) { const bacaan = S.i; jeda(); main(bacaan); } });
    const arahTombol = (sisi) => (document.body.classList.contains('ltr') ? (sisi === 'kiri' ? mundur : maju) : (sisi === 'kiri' ? maju : mundur));
    $('#maju').addEventListener('click', () => { jedaBila(); arahTombol('kiri')(); });
    $('#mundur').addEventListener('click', () => { jedaBila(); arahTombol('kanan')(); });
    $('#hMaju').setAttribute('aria-label', T.hMaju); $('#hMundur').setAttribute('aria-label', T.hMundur);
    $('#putar').setAttribute('aria-label', T.putar); $('#layar').setAttribute('aria-label', T.layar);
    $('#bukaCari').setAttribute('aria-label', T.cari);
    const keHadits = (i) => { if (S.main) main(i); else keIndeks(i).then(() => { S.i = i; S.fase = 0; tandaiKini(); }); };
    $('#hMaju').addEventListener('click', () => keHadits(Math.min(S.j.i1, (S.i >= S.j.i0 ? S.i : S.awal - 1) + 1)));
    $('#hMundur').addEventListener('click', () => keHadits(Math.max(S.j.i0, (S.i >= S.j.i0 ? S.i : S.awal) - 1)));
    $('#putar').addEventListener('click', () => (S.main ? jeda() : main()));
    $('#layar').addEventListener('click', () => { const d = document; if (d.fullscreenElement) d.exitFullscreen?.(); else d.documentElement.requestFullscreen?.().catch(() => {}); });
    // tap a hadith: read from there while reading, otherwise mark it as the place to start
    $('#bentang').addEventListener('click', (e) => { const hd = e.target.closest('.hd'); if (!hd) return; const i = Number(hd.dataset.i); if (S.main) main(i); else { S.i = i; S.fase = 0; tandaiKini(); } });
    // find
    const panel = $('#panelCari');
    $('#judulCari').textContent = T.cari; $('#cariGo').textContent = T.pergi; $('#lblBab').textContent = T.bab;
    $('#tutupCari').setAttribute('aria-label', T.tutup);
    $('#cariNomor').min = String(S.j.n0); $('#cariNomor').max = String(S.j.n1); $('#cariNomor').placeholder = `${S.j.n0}–${S.j.n1}`;
    $('#cariCatatan').textContent = T.rentang(nom(S.j.n0), nom(S.j.n1));
    const pilBab = $('#pilBab');
    if (S.j.bab.length > 1) { const isiBab = (cari) => { const k = cari.trim().toLowerCase(); pilBab.innerHTML = `<option value="" disabled selected>${T.pilihBab}</option>` + S.j.bab.filter(([no, nm]) => `${no} ${nm}`.toLowerCase().includes(k)).map(([no, nm, i]) => `<option value="${i}">${T.bab} ${no} · ${esc(nm)}</option>`).join(''); };
      isiBab('');
      const cb = $('#cariBab'); cb.placeholder = T.cariBab; cb.setAttribute('aria-label', T.cariBab);
      cb.addEventListener('input', () => isiBab(cb.value));
      cb.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
      pilBab.addEventListener('change', () => { panel.hidden = true; keIndeks(Number(pilBab.value)); }); } else $('#barisBab').hidden = true;
    $('#bukaCari').addEventListener('click', () => { panel.hidden = false; setTimeout(() => $('#cariNomor').focus(), 30); });
    $('#tutupCari').addEventListener('click', () => { panel.hidden = true; });
    panel.addEventListener('click', (e) => { if (e.target === panel) panel.hidden = true; });
    $('#formCari').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = Math.round(Number($('#cariNomor').value));
      if (!n) return;
      const i = indeksNomor(n);
      if (i >= 0) { panel.hidden = true; keIndeks(i).then(() => { S.i = i; S.fase = 0; tandaiKini(); }); return; }
      const lain = S.semua.find((x) => x.key === S.j.key && n >= x.n0 && n <= x.n1);
      if (lain && lain.id !== S.j.id) { kabar(T.diJilid(nom(n), lain.romawi)); const u = new URL(location.href); u.searchParams.set('j', String(lain.id)); u.searchParams.set('h', String(n)); location.href = u.href; return; }
      kabar(T.luar(nom(n)));
    });
    addEventListener('keydown', (e) => {
      if (e.target.closest('input,select,textarea') || !panel.hidden) { if (e.key === 'Escape') panel.hidden = true; return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); $('#maju').click(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); $('#mundur').click(); }
      else if (e.key === ' ') { e.preventDefault(); $('#putar').click(); }
    });
    // swipe
    let x0 = null, y0 = 0;
    $('#kitab').addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    $('#kitab').addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) (dx > 0 ? $('#maju') : $('#mundur')).click();
    }, { passive: true });
  }
  // turning the page by hand while reading: reading pauses (it would otherwise pull the page back)
  function jedaBila() { if (S.main) jeda(); }

  async function mulai() {
    hidupkanLangit();
    try { S.semua = await json('jilid.json'); } catch { kabar(T.gagal, 15000); return; }
    const id = Math.min(S.semua.length, Math.max(1, Number(q.get('j')) || 1));
    S.j = S.semua.find((x) => x.id === id) ?? S.semua[0];
    if (S.j.nums) { let p = 0; S.nums = S.j.nums.split(',').map((x, k) => { const v = parseInt(x, 36); p = k ? p + v : v; return p; }); }
    for (const b of S.j.bab) S.babMulai.set(b[2], b);
    const pilihTampil = q.get('tampil') ?? muat('tampil', 'dua');
    S.tampil = ['ar', 'tr', 'dua'].includes(pilihTampil) ? pilihTampil : 'dua';
    const kunci = q.get('bahasa') ?? muat('bahasa', ID ? 'id' : 'en');
    S.bahasa = S.j.bahasa[kunci] ? kunci : S.j.bahasa.id ? 'id' : 'en';
    const pilihBaca = q.get('baca') ?? muat('baca', 'dua');
    S.baca = ['ar', 'tr', 'dua'].includes(pilihBaca) ? pilihBaca : 'dua';
    document.documentElement.lang = ID ? 'id' : 'en';
    document.body.classList.toggle('ltr', S.tampil === 'tr');
    const judul = S.j.dari > 1 ? `${S.j.kitab[ID ? 0 : 1]} · ${T.jilid} ${S.j.romawi}` : S.j.kitab[ID ? 0 : 1];
    document.title = judul;
    $('#judulAr').textContent = S.j.jilidAr ? `${S.j.ar} · ${S.j.jilidAr}` : S.j.ar;
    $('#judul').textContent = judul;
    tema(S.j.k);
    segarkanTampil();
    pasangKontrol();
    ukur();
    let awal = S.j.i0;
    const h = Number(q.get('h'));
    if (h) { const i = indeksNomor(h); if (i >= 0) awal = i; }
    else { const p = Number(muat(`pos:${S.j.id}`, '')); if (p >= S.j.i0 && p <= S.j.i1) awal = p; }
    await document.fonts?.ready?.catch?.(() => {});
    await tampilDari(awal);
    if (h) { const i = indeksNomor(h); if (i >= 0) { S.i = i; tandaiKini(); } }
    // arriving from the end of the volume before: carry on reading
    if (q.get('putar') === '1') main(S.i >= S.j.i0 ? S.i : S.awal);
  }
  mulai();
})();
