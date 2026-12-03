/* Al-Qur'an — kanvas mushaf iluminasi yang hidup (IPFS, tanpa server).
   index.html = 30 juz dalam satu kanvas · juz-N.html (atau ?juz=N) = kanvas juz N · ?sampul=1 = gambar sampul NFT
   ?ayat=S:A = langsung ke ayat (filter per ayat) · ?p=N = halaman · ?tampil=ar|tr|dua (halaman Arab / terjemah / keduanya
   kanan-kiri) · ?baca=qari|tr|dua (yang dibacakan). Tanpa teks merek & tanpa tanda air (pemilik, 2 Des 2026).
   Teks & tata letak mushaf KFGQPC Hafs (15 baris); qari per ayat dari CDN publik (qari.json: EveryAyah, Quran.com, Islamic
   Network, mp3quran) — rekaman TIDAK disimpan di IPFS; terjemah/tafsir 17 edisi 14 bahasa. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  const JUZ = Math.min(30, Math.max(0, Number(q.get('juz') ?? document.documentElement.dataset.juz) || 0));
  const SAMPUL = q.get('sampul') === '1';
  const ID = /^(id|ms)/i.test(navigator.language || '');
  const T = ID
    ? { juz: 'Juz', hal: 'Halaman', ayat: 'Ayat', qari: 'Qari', terjemah: 'Terjemah', otomatis: 'Balik halaman mengikuti bacaan', akhir: 'Akhir', fihris: 'Daftar isi', g: ['Murattal · per ayat', 'Mujawwad', 'Muallim (belajar)', 'Qari dunia', 'Terjemah lisan'], blokir: 'Suara qari tidak diizinkan oleh gateway ini.', buka: 'Buka dengan suara qari ↗', khatam: 'Khatam Al-Qur\'an', lengkap: '30 Juz · 114 Surah · 6.236 Ayat · 604 Halaman', cari: 'Cari ayat', go: 'Buka', tidakAda: 'Ayat tidak ditemukan. Contoh: 2:255, Al-Kahf 10, Yasin, Juz 30.', diJuz: 'Ayat ini ada di Juz {j}, di luar kanvas juz ini.', dokSembunyi: 'Gulung pemutar', dokTampil: 'Buka pemutar', geser: 'Geser lembar ke kanan/kiri untuk membalik halaman', mode: 'Mode baca', tampil: 'Halaman', baca: 'Dibacakan', vAr: 'Arab', vTr: 'Terjemah', vDua: 'Keduanya', bQari: 'Qari', bTr: 'Terjemah', bDua: 'Qari + terjemah', strip: 'Panel terjemah ayat di bawah', suaraPerangkat: 'Terjemah dibacakan suara perangkat ini ({b}). Edisinya dipilih di menu Terjemah.', suaraRekaman: 'Terjemah dibacakan rekaman suara {n}.', tanpaSuara: 'Perangkat ini belum punya suara {b}, jadi terjemahnya belum bisa dibacakan. Terjemah tetap tampil di halaman; suara bahasa itu bisa dipasang di pengaturan Teks ke Ucapan perangkat.', berikut: 'Halaman berikutnya', sebelum: 'Halaman sebelumnya' }
    : { juz: 'Juz', hal: 'Page', ayat: 'Verse', qari: 'Reciter', terjemah: 'Translation', otomatis: 'Turn pages with the recitation', akhir: 'End of', fihris: 'Contents', g: ['Murattal · verse by verse', 'Mujawwad', 'Muallim (teaching)', 'Reciters of the world', 'Spoken translation'], blokir: 'This gateway does not allow the reciter audio.', buka: 'Open with recitation ↗', khatam: 'Completion of the Qur\'an', lengkap: '30 Juz · 114 Surahs · 6,236 Verses · 604 Pages', cari: 'Find a verse', go: 'Go', tidakAda: 'Verse not found. Try 2:255, Al-Kahf 10, Yasin or Juz 30.', diJuz: 'This verse is in Juz {j}, outside this juz canvas.', dokSembunyi: 'Roll up the player', dokTampil: 'Unroll the player', geser: 'Swipe the page right or left to turn it', mode: 'Reading mode', tampil: 'Pages', baca: 'Read aloud', vAr: 'Arabic', vTr: 'Translation', vDua: 'Both', bQari: 'Reciter', bTr: 'Translation', bDua: 'Reciter + translation', strip: 'Verse translation strip below', suaraPerangkat: 'The translation is read by this device\'s voice ({b}). Pick the edition in the Translation menu.', suaraRekaman: 'The translation is read by the recorded voice of {n}.', tanpaSuara: 'This device has no {b} voice yet, so the translation cannot be read aloud. It stays on the page; the voice can be added in the device\'s text-to-speech settings.', berikut: 'Next page', sebelum: 'Previous page' };
  const simpan = (k, v) => { try { localStorage.setItem(`axq:${k}`, v); } catch { /* tanpa penyimpanan (iframe) */ } };
  const muat = (k, d) => { try { return localStorage.getItem(`axq:${k}`) ?? d; } catch { return d; } };
  const angkaAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const pad = (n) => String(n).padStart(3, '0');
  const URUTAN = ['الأَوَّلُ', 'الثَّانِي', 'الثَّالِثُ', 'الرَّابِعُ', 'الخَامِسُ', 'السَّادِسُ', 'السَّابِعُ', 'الثَّامِنُ', 'التَّاسِعُ', 'العَاشِرُ', 'الحَادِي عَشَرَ', 'الثَّانِي عَشَرَ', 'الثَّالِثَ عَشَرَ', 'الرَّابِعَ عَشَرَ', 'الخَامِسَ عَشَرَ', 'السَّادِسَ عَشَرَ', 'السَّابِعَ عَشَرَ', 'الثَّامِنَ عَشَرَ', 'التَّاسِعَ عَشَرَ', 'العِشْرُونَ', 'الحَادِي وَالعِشْرُونَ', 'الثَّانِي وَالعِشْرُونَ', 'الثَّالِثُ وَالعِشْرُونَ', 'الرَّابِعُ وَالعِشْرُونَ', 'الخَامِسُ وَالعِشْرُونَ', 'السَّادِسُ وَالعِشْرُونَ', 'السَّابِعُ وَالعِشْرُونَ', 'الثَّامِنُ وَالعِشْرُونَ', 'التَّاسِعُ وَالعِشْرُونَ', 'الثَّلَاثُونَ'];

  // 10 palet permata × 3 varian = 30 suasana: langit, kertas, pita bingkai, motif bingkai, pola girih & adegan latar
  // [l1, l2, l3, kertas, kertas2, pita, pita2]
  const PALET = [
    ['#04241d', '#0b4a3a', '#0f3b2c', '#fbf6e6', '#efe4c4', '#0d5a46', '#8c1c2c'], // zamrud
    ['#081a3d', '#173d82', '#1c2b5c', '#f8f3e3', '#e8ddc0', '#1b3f8f', '#0f7d7a'], // lazuardi
    ['#34101f', '#7a2e4a', '#b5585c', '#fff5ec', '#f3e0d0', '#7d2440', '#1d5c63'], // fajar mawar
    ['#060a1d', '#1b2a5a', '#2d1b4e', '#f6f1e2', '#e6dbc0', '#22307a', '#5b2a86'], // nilam malam
    ['#043a3d', '#0e6b6a', '#2a8a7e', '#f9f7ea', '#e7e4cc', '#0b6f6b', '#a3402c'], // pirus
    ['#1c0a31', '#4a1d6b', '#6b2f7a', '#fbf4ec', '#eedfd2', '#4f2378', '#1f6f5c'], // kecubung
    ['#26200f', '#6b5a3a', '#a08454', '#fffdf6', '#f2e9d2', '#2c4f7c', '#7b2d2d'], // gading marmer
    ['#382410', '#7a5320', '#b88a3e', '#fdf6e3', '#f0e0bb', '#6e3d12', '#1d4f7a'], // pasir emas
    ['#27060e', '#5e1222', '#8c2b2b', '#fbf3e7', '#eedac5', '#7a1426', '#1c5a4e'], // delima
    ['#03121f', '#0b2c3d', '#123e48', '#f5f1e4', '#e3dac2', '#0f4b5c', '#6b2f63'], // malam pirus
  ];
  const POLA = ['khatam', 'duabelas', 'heksa'];
  const ADEGAN = ['kunang', 'bintang', 'kelopak', 'galaksi', 'samudra', 'aurora', 'mihrab', 'fajar', 'lentera', 'hujan'];

  const S = { meta: null, qari: [], qmap: new Map(), bahasa: [], kum: [], daun: [], i: 0, ganda: false, ayat: [], idx: -1, main: false, tr: {}, terakhir: null, cacheHal: new Map(), tema: -1, motif: 0, giliran: 0, target: null, gagal: 0, tampil: 'ar', baca: 'qari', fase: 'qari', ttsMati: null, rekGagal: false };
  const audio = $('#suara');
  let pratinjau = null;

  async function json(u) { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); }
  function hal(p) { if (!S.cacheHal.has(p)) S.cacheHal.set(p, json(`h/${p}.json`).catch((e) => { S.cacheHal.delete(p); throw e; })); return S.cacheHal.get(p); }
  const banding = (k1, k2) => { const [s1, a1] = k1.split(':').map(Number); const [s2, a2] = k2.split(':').map(Number); return s1 - s2 || a1 - a2; };
  const juzDari = (p) => { let j = 1; for (const x of S.meta.juz) if (x.hal <= p) j = x.n; return j; };
  const juzAyat = (key) => { let j = 1; for (const x of S.meta.juz) if (banding(key, x.mulai) >= 0) j = x.n; return j; };
  const halAyat = (key) => { let p = 1; for (let i = 0; i < S.meta.halaman.length; i += 1) { if (banding(S.meta.halaman[i], key) <= 0) p = i + 1; else break; } return p; };
  const suratDi = (p) => { let s = 1; for (const x of S.meta.surah) if (x.hal <= p) s = x.n; return s; };
  const rentangJuz = (j) => [S.meta.juz[j - 1].hal, j < 30 ? S.meta.juz[j].hal - 1 : 604];
  const ayatAkhirJuz = (j) => { if (j >= 30) return '114:6'; const [s, a] = S.meta.juz[j].mulai.split(':').map(Number); return a > 1 ? `${s}:${a - 1}` : `${s - 1}:${S.meta.surah[s - 2].ayat}`; };
  const namaAyat = (key) => { const [s, a] = key.split(':').map(Number); return `${S.meta.surah[s - 1].lt} ${a}`; };
  // daun: angka = halaman mushaf, 'T81' = halaman terjemah dari halaman mushaf 81 (ayatnya sama persis)
  const halDari = (d) => (typeof d === 'number' ? d : typeof d === 'string' && d[0] === 'T' ? Number(d.slice(1)) : null);
  const bahasaAktif = () => S.bahasa.find((x) => x.kode === $('#pilBahasa').value);
  // hanya halaman terjemah berbahasa kiri-ke-kanan yang dibaca dari kiri; mushaf & „keduanya“ tetap dari kanan
  const arahLtr = () => S.tampil === 'tr' && !bahasaAktif()?.rtl;
  const arah = () => (arahLtr() ? -1 : 1);

  // ── tema per juz: langit, kertas, pita bingkai, pola girih, foto & adegan bergerak ──
  function tema(j) {
    const k = Math.max(0, (j || 1) - 1);
    if (S.tema === k) return;
    S.tema = k;
    const p = k % 10;
    const v = Math.floor(k / 10);
    const [l1, l2, l3, kertas, kertas2, pita, pita2] = PALET[p];
    const r = document.documentElement.style;
    for (const [n, w] of Object.entries({ l1, l2, l3, kertas, kertas2, pita, pita2 })) r.setProperty(`--${n}`, w);
    r.setProperty('--putar', `${[240, 320, 280][v]}s`);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', l1);
    S.motif = (p + v) % 3;
    pola(POLA[(k + v) % 3], v);
    const a = $('.foto.a');
    const b = $('.foto.b');
    const img = new Image();
    img.onload = () => { const atas = a.classList.contains('tampil') ? b : a; const bawah = atas === a ? b : a; atas.style.backgroundImage = `url(${img.src})`; atas.classList.add('tampil'); bawah.classList.remove('tampil'); };
    img.src = `latar/${k + 1}.webp`;
    adegan(ADEGAN[(p + v * 3) % 10]);
  }
  function pola(jenis, v) {
    const g = document.querySelector('#pola g');
    const d = [];
    const bintang = (cx, cy, r1, r2, n, rot = 0) => { let s = ''; for (let i = 0; i < n * 2; i += 1) { const a = rot + (Math.PI * i) / n; const r = i % 2 ? r2 : r1; s += `${i ? 'L' : 'M'}${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`; } return `${s}Z`; };
    if (jenis === 'khatam') d.push(bintang(60, 60, 46, 19, 8), bintang(60, 60, 30, 14, 8, Math.PI / 8), 'M0 0l14 14M120 0l-14 14M0 120l14-14M120 120l-14-14M60 0v14M60 120v-14M0 60h14M120 60h-14');
    else if (jenis === 'duabelas') d.push(bintang(60, 60, 50, 26, 12), bintang(60, 60, 22, 11, 6, Math.PI / 6), 'M0 60h10M110 60h10M60 0v10M60 110v10');
    else d.push(bintang(60, 60, 44, 25, 6), bintang(60, 60, 44, 25, 6, Math.PI / 6), 'M60 48a12 12 0 1 0 .01 0');
    g.innerHTML = d.map((x) => `<path d="${x}"/>`).join('');
    document.getElementById('pola').setAttribute('patternTransform', `rotate(${[0, 22.5, 15][v]}) scale(${[1, 1.25, 0.85][v]})`);
  }

  // ── langit hidup: satu kanvas, 10 adegan (kunang-kunang, bintang & bintang jatuh, kelopak mawar, galaksi, cahaya laut,
  //    aurora, cahaya mihrab, fajar, lentera, hujan cahaya) + debu emas; berhenti saat tab tersembunyi ──
  const L = { c: null, x: null, w: 0, h: 0, d: 1, adegan: '', p: [], debu: [], t0: 0, ekstra: null, sprite: new Map(), diam: false, ganti: 0 };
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
    const mulai = () => {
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
    };
    if (!L.adegan || SAMPUL) { mulai(); return; }
    L.c.style.opacity = '0';
    clearTimeout(L.ganti);
    L.ganti = setTimeout(() => { mulai(); L.c.style.opacity = '1'; }, 850);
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
        const a = Math.max(0, Math.sin(t * 0.0016 * p.s + p.f)) ** 2;
        titik('214,255,150', p.x * w, p.y * h, p.r * d, a * 0.9);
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
        x.globalAlpha = 0.35; x.strokeStyle = '#fff'; x.lineWidth = 0.8 * d; x.beginPath(); x.moveTo(0, -s * 0.8); x.lineTo(0, s * 0.7); x.stroke();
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
        x.globalAlpha = 0.6; x.fillStyle = '#fff'; x.beginPath(); x.arc(X - r * 0.35, Y - r * 0.35, r * 0.22, 0, 6.283); x.fill();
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
      for (let i = 0; i < 18; i += 1) {
        const a = -Math.PI + (i + 0.5) * (Math.PI / 18) + Math.sin(t * 0.00008) * 0.08; const lb = 0.03;
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, Rr * 1.3); g.addColorStop(0, 'rgba(255,220,150,.12)'); g.addColorStop(1, 'rgba(255,220,150,0)');
        x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.0005 + i * 1.7); x.fillStyle = g;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a - lb) * Rr * 1.3, cy + Math.sin(a - lb) * Rr * 1.3); x.lineTo(cx + Math.cos(a + lb) * Rr * 1.3, cy + Math.sin(a + lb) * Rr * 1.3); x.closePath(); x.fill();
      }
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
        x.globalAlpha *= 0.8 * kedip; x.fillStyle = '#fff6d2'; x.beginPath(); x.ellipse(0, s * 0.05, s * 0.12, s * 0.22, 0, 0, 6.283); x.fill();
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

  // ── tata letak: lembar SEBESAR mungkin (pemilik, 3 Des 2026: „halamannya mushaf nya supaya bisa lebih besar, biar jelas, dan
  //    text manjang aja di atas, tp yg rapih“). Di atas hanya satu pita tipis memanjang (judul ✦ halaman · surah); di bawah dok
  //    yang diukur nyata, dan terjemah bila dibuka. Tidak ada yang menumpuk di atas lembar.
  function ukur() {
    const W = innerWidth;
    const H = innerHeight;
    const hp = W < 760;
    S.ganda = (SAMPUL || W >= 980) && W / H > 0.95;
    const kolom = S.ganda ? 2 : 1;
    const trBuka = !SAMPUL && S.tampil === 'ar' && !$('#terjemah').classList.contains('tutup');
    const tergulung = !SAMPUL && document.body.classList.contains('dok-tergulung');
    const r = document.documentElement.style;
    const kh = Math.round(Math.max(28, Math.min(44, H * 0.056, W * 0.1)));
    const kw = Math.round(Math.min(980, W - (hp ? 16 : 48)));
    r.setProperty('--kepala-w', `${kw}px`);
    r.setProperty('--kepala-h', `${kh}px`);
    if (S.kepala !== `${kw}x${kh}`) {
      S.kepala = `${kw}x${kh}`; S.kh = kh;
      const svg = $('#pitaKepala');
      svg.setAttribute('viewBox', `0 0 ${kw} ${kh}`);
      svg.innerHTML = pitaKepala(kw, kh);
    }
    pasKepala();
    const atas = Math.ceil($('#mahkota').getBoundingClientRect().bottom) + (hp ? 8 : 12);
    // jarak dari tepi bawah layar ke puncak dok (tinggi dok berbeda per layar) — terjemah duduk tepat di atasnya
    const dok = SAMPUL ? 0 : Math.ceil(H - $('#dok').getBoundingClientRect().top) + 6;
    // dok tergulung = tinggal gulungan kecil di pojok kanan bawah: yang tidak mengenainya boleh turun sampai dekat tepi bawah
    const sisaKanan = (lebarIsi) => (W - lebarIsi) / 2 >= 84;
    const tr = H < 560 ? 70 : hp ? 92 : 100;
    const dokTr = tergulung && sisaKanan(Math.min(760, W * 0.94)) ? 14 : dok;
    const lebarMaks = (W - (hp ? 12 : 140)) / kolom;
    const lebarUntuk = (b) => Math.floor(Math.max(120, Math.min(lebarMaks, (H - atas - b) * 0.66)));
    let bawah = SAMPUL ? 18 : trBuka ? dokTr + tr + 8 : dok;
    let lebar = lebarUntuk(bawah);
    if (tergulung && !trBuka) {
      const l2 = lebarUntuk(14);
      if (sisaKanan(l2 * kolom)) { bawah = 14; lebar = l2; }
    }
    r.setProperty('--lebar', `${lebar}px`);
    r.setProperty('--huruf', `${(lebar * 0.0505).toFixed(2)}px`);
    r.setProperty('--atas', `${atas}px`);
    r.setProperty('--bawah', `${bawah}px`);
    r.setProperty('--dok', `${dokTr}px`);
    r.setProperty('--tr', `${tr}px`);
    $('#bentang').classList.toggle('ganda', S.ganda);
    const sisi = Math.max(0, (W - lebar * kolom) / 2);
    r.setProperty('--sisi', `${sisi.toFixed(1)}px`);
    $('#kitab').classList.toggle('sempit', sisi < 66);
    $('#kitab').classList.toggle('tanpa-sisi', sisi < 40);
  }

  // pita judul: segi enam memanjang berujung lancip, garis emas ganda, dua permata — digambar seukuran piksel aslinya (tidak melar)
  function pitaKepala(w, h) {
    const e = Math.round(h * 0.52);
    const m = h / 2;
    const d = 4.5;
    const luar = `M${e} 1H${w - e}L${w - 1} ${m}L${w - e} ${h - 1}H${e}L1 ${m}Z`;
    const dalam = `M${e + 1.5} ${d}H${w - e - 1.5}L${w - d - 2.5} ${m}L${w - e - 1.5} ${h - d}H${e + 1.5}L${d + 2.5} ${m}Z`;
    const p = h * 0.22;
    const k = (n) => (n * p).toFixed(1);
    const permata = (x) => `<g transform="translate(${x.toFixed(1)} ${m})"><path d="M0 ${k(-1)}L${k(0.42)} ${k(-0.42)}L${k(1)} 0L${k(0.42)} ${k(0.42)}L0 ${k(1)}L${k(-0.42)} ${k(0.42)}L${k(-1)} 0L${k(-0.42)} ${k(-0.42)}Z" fill="url(#emasBulat)" stroke="#7a5414" stroke-width=".8"/><circle r="${k(0.36)}" style="fill:var(--pita2)" stroke="#fff3c4" stroke-width=".6"/></g>`;
    return `<path d="${luar}" style="fill:var(--pita)" stroke="url(#emas)" stroke-width="2"/><path d="${luar}" fill="url(#kilap)" opacity=".3"/>`
      + `<path d="${dalam}" fill="none" stroke="#e9c35d" stroke-width="1.1" stroke-dasharray="0 5.5" stroke-linecap="round"/>`
      + permata(e + p * 0.4) + permata(w - e - p * 0.4);
  }
  // satu baris judul ✦ halaman · surah selalu muat di dalam pita (dikecilkan seperlunya, tidak pernah keluar pita)
  function pasKepala() {
    const baris = $('#mahkotaBaris');
    const dasar = Math.max(10.5, (S.kh || 40) * 0.36);
    baris.style.setProperty('--kepala-f', `${dasar.toFixed(2)}px`);
    const g = getComputedStyle(baris);
    const ruang = baris.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight);
    const anak = [...baris.children].filter((x) => x.offsetWidth > 0);
    const isi = anak.reduce((n, x) => n + x.offsetWidth, 0) + (parseFloat(g.columnGap) || 0) * Math.max(0, anak.length - 1);
    if (ruang > 0 && isi > ruang) baris.style.setProperty('--kepala-f', `${Math.max(8, (dasar * ruang) / isi * 0.97).toFixed(2)}px`);
  }

  // ── bingkai: pita permata berwarna juz + motif emas (3 gaya) + medali sudut ──
  const BINGKAI = [];
  function bingkai(v) {
    if (BINGKAI[v]) return BINGKAI[v];
    const kotak = (i, attr) => `<rect x="${i}" y="${i}" width="${660 - 2 * i}" height="${1000 - 2 * i}" rx="3" fill="none" ${attr}/>`;
    const motif = [
      kotak(27, 'stroke="url(#emas)" stroke-width="5.5" stroke-dasharray="0 12.6" stroke-linecap="round"'),
      kotak(27, 'stroke="url(#emas)" stroke-width="3" stroke-dasharray="10 4 2 4"') + kotak(27, 'stroke="#fff3c4" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="0 16" stroke-linecap="round"'),
      kotak(22.5, 'stroke="url(#emas)" stroke-width="3.4" stroke-dasharray="0 9" stroke-linecap="round"') + kotak(31.5, 'stroke="url(#emas)" stroke-width="3.4" stroke-dasharray="0 9" stroke-linecap="round"'),
    ][v];
    const tengah = [[330, 27, 0], [330, 973, 0], [27, 500, 90], [633, 500, 90]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-36 0C-23-16 23-16 36 0C23 16-23 16-36 0Z" fill="url(#emas)" stroke="#7a5414" stroke-width="1"/><path d="M-23 0C-15-8 15-8 23 0C15 8-15 8-23 0Z" style="fill:var(--pita2)"/></g>`).join('');
    const sudut = [[27, 27], [633, 27], [27, 973], [633, 973]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="18" fill="url(#emasBulat)" stroke="#7a5414" stroke-width="1.2"/><circle r="11" style="fill:var(--pita2)" stroke="#fff3c4" stroke-width="1"/><path d="M0-8l2.2 5.8 5.8 2.2-5.8 2.2L0 8l-2.2-5.8L-8 0l5.8-2.2z" fill="#fff3c4"/></g>`).join('');
    BINGKAI[v] = `<svg class="bingkai" viewBox="0 0 660 1000" preserveAspectRatio="none" aria-hidden="true">${kotak(16, 'stroke="url(#emas)" stroke-width="3"')}${kotak(27, 'style="stroke:var(--pita)" stroke-width="20"')}${kotak(27, 'stroke="url(#kilap)" stroke-width="20" opacity=".35"')}${motif}${kotak(38, 'stroke="url(#emas)" stroke-width="2.4"')}${kotak(44, 'stroke="#b8862a" stroke-opacity=".7" stroke-width=".9"')}${tengah}${sudut}</svg>`;
    return BINGKAI[v];
  }

  // ── isi lembar ──
  function nomor(n, key) {
    const s = document.createElement('span'); s.className = 'nomor'; s.dataset.k = key;
    s.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#roset"/></svg><b></b>';
    s.lastChild.textContent = angkaAr(n);
    return s;
  }
  async function isiHalaman(el, p) {
    const d = await hal(p);
    el.classList.remove('iluminasi');
    el.innerHTML = bingkai(S.motif) + (p <= 2 ? '<div class="jendela"><svg viewBox="0 0 500 640" preserveAspectRatio="none" aria-hidden="true"><use href="#jendela"/></svg></div>' : '');
    const isi = document.createElement('div'); isi.className = p <= 2 ? 'isi awal' : 'isi';
    const ayat = [];
    for (const b of d.baris) {
      if (b.t === 'surat') {
        const m = S.meta.surah[b.n - 1];
        const s = document.createElement('div'); s.className = 'surat';
        s.innerHTML = `<svg viewBox="0 0 1000 90"${p <= 2 ? ' preserveAspectRatio="none"' : ''} aria-hidden="true"><use href="#kartusi"/></svg><span></span>`;
        s.lastChild.textContent = `سُورَةُ ${m.ar}`;
        isi.appendChild(s); continue;
      }
      if (b.t === 'basmalah') { const s = document.createElement('div'); s.className = 'basmalah'; s.textContent = S.meta.basmalah; isi.appendChild(s); continue; }
      const baris = document.createElement('div');
      baris.className = `baris${b.k.length < 5 ? ' pendek' : ''}`;
      for (const [t, key, akhir] of b.k) {
        if (!ayat.includes(key)) ayat.push(key);
        const w = document.createElement('span'); w.className = 'k'; w.dataset.k = key; w.textContent = t; baris.appendChild(w);
        if (akhir) baris.appendChild(nomor(akhir, key));
      }
      isi.appendChild(baris);
    }
    el.appendChild(isi);
    const kaki = document.createElement('div'); kaki.className = 'kaki';
    kaki.innerHTML = '<span></span><span class="roset-kecil"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#roset"/></svg><b></b></span><span></span>';
    kaki.children[0].textContent = `${T.juz} ${d.juz || juzDari(p)}`;
    kaki.children[1].lastChild.textContent = angkaAr(p);
    kaki.children[2].textContent = S.meta.surah[suratDi(p) - 1].lt;
    el.appendChild(kaki);
    return ayat;
  }
  async function isiIluminasi(el, jenis) {
    el.classList.add('iluminasi');
    el.innerHTML = `<div class="panel"><svg viewBox="0 0 400 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="640" fill="url(#pola-halus)"/></svg></div>${bingkai(S.motif)}`;
    const w = document.createElement('div'); w.className = 'pembuka';
    w.innerHTML = '<div class="kart"><svg viewBox="0 0 1000 90" aria-hidden="true"><use href="#kartusi"/></svg><span></span></div><div class="medali"><svg class="luar" viewBox="0 0 200 200" aria-hidden="true"><use href="#medali"/></svg><svg class="dalam" viewBox="0 0 200 200" aria-hidden="true"><use href="#medali-dalam"/></svg><b></b></div><div class="awal"></div><div class="lat"></div>';
    const [kart, med, awal, lat] = [w.querySelector('.kart span'), w.querySelector('.medali b'), w.querySelector('.awal'), w.querySelector('.lat')];
    if (jenis === 'pembuka') {
      if (JUZ) {
        kart.textContent = `الجُزْءُ ${URUTAN[JUZ - 1]}`;
        med.textContent = angkaAr(JUZ);
        const d = await hal(rentangJuz(JUZ)[0]);
        const mulai = S.meta.juz[JUZ - 1].mulai;
        awal.textContent = d.baris.filter((x) => x.t === 'b').flatMap((x) => x.k).filter(([, key]) => key === mulai).slice(0, 4).map(([t]) => t).join(' ');
        lat.textContent = `${T.juz} ${JUZ} · ${namaAyat(mulai)} – ${namaAyat(ayatAkhirJuz(JUZ))}`;
      } else {
        kart.textContent = 'القُرْآنُ الكَرِيمُ';
        med.textContent = 'القُرْآن'; med.className = 'panjang';
        awal.textContent = S.meta.basmalah;
        lat.textContent = T.lengkap;
      }
    } else {
      kart.textContent = 'صَدَقَ ٱللَّهُ ٱلۡعَظِيمُ';
      med.textContent = 'الحَمْدُ لِلَّه'; med.className = 'panjang';
      awal.textContent = 'رَبَّنَا تَقَبَّلۡ مِنَّآ إِنَّكَ أَنتَ ٱلسَّمِيعُ ٱلۡعَلِيمُ';
      lat.textContent = JUZ ? `${T.akhir} ${T.juz} ${JUZ}` : T.khatam;
    }
    el.appendChild(w);
    return [];
  }
  // daftar isi (halaman kiri pembuka bila juz dimulai di halaman ganjil): surah dalam juz, atau 30 juz untuk kanvas lengkap
  function isiFihris(el) {
    el.classList.remove('iluminasi');
    el.innerHTML = bingkai(S.motif);
    const w = document.createElement('div'); w.className = 'fihris';
    w.innerHTML = '<div class="kart"><svg viewBox="0 0 1000 90" aria-hidden="true"><use href="#kartusi"/></svg><span>الفِهْرِسُ</span></div><ol></ol>';
    const ol = w.querySelector('ol');
    const baris = [];
    if (JUZ) {
      const [a, b] = rentangJuz(JUZ);
      for (const m of S.meta.surah) {
        const akhir = m.n < 114 ? S.meta.surah[m.n].hal : 605;
        if (m.hal > b || akhir <= a) continue;
        baris.push([m.ar, `${m.n}. ${m.lt}`, Math.max(m.hal, a), `${m.n}:1`]);
      }
    } else for (const j of S.meta.juz) baris.push([`الجُزْءُ ${angkaAr(j.n)}`, `${T.juz} ${j.n} · ${namaAyat(j.mulai)}`, j.hal, j.mulai]);
    for (const [ar, lt, p, key] of baris) {
      const li = document.createElement('li');
      li.innerHTML = '<b></b><span></span><i></i>';
      li.children[0].textContent = ar; li.children[1].textContent = lt; li.children[2].textContent = angkaAr(p);
      li.dataset.p = String(p); li.dataset.ayat = key;
      ol.appendChild(li);
    }
    if (baris.length > 16) w.classList.add('rapat');
    el.appendChild(w);
    return [];
  }

  // halaman terjemah: ayat-ayat yang sama dengan halaman mushafnya (mushaf Madinah selalu dimulai & diakhiri di batas ayat),
  // satu paragraf per ayat dengan roset nomor, kepala surah & basmalah. Teksnya terjemah/tafsir manusia yang sudah ada di
  // kanvas — tidak pernah diterjemahkan mesin (pemilik: „alquran jgn d terjemahin sembarangan“).
  const keluargaId = (kode) => /^(id|ms)/.test(kode);
  const namaEdisi = (b) => String(b?.label ?? '').split(' — ').pop();
  const namaBahasa = (b) => String(b?.label ?? '').split(' — ')[0];
  function judulSurat(m, b) {
    if (b?.rtl) return `سُورَةُ ${m.ar}`;
    return keluargaId(b?.kode ?? '') ? `${m.lt} · ${m.id}` : `${m.n}. ${m.en}`;
  }
  function infoSurat(m, b) {
    const makki = m.tempat === 'makki';
    if (b?.rtl) return `${angkaAr(m.ayat)} آيَة · ${makki ? 'مَكِّيَّة' : 'مَدَنِيَّة'}`;
    if (keluargaId(b?.kode ?? '')) return `Surah ke-${m.n} · ${m.ayat} ayat · ${makki ? 'Makkiyah' : 'Madaniyah'}`;
    return `Surah ${m.n} · ${m.ayat} verses · ${makki ? 'Meccan' : 'Medinan'}`;
  }
  async function isiTerjemah(el, p) {
    const d = await hal(p);
    const b = bahasaAktif();
    const rtl = Boolean(b?.rtl);
    const kunci = [];
    for (const x of d.baris) if (x.t === 'b') for (const [, k] of x.k) if (!kunci.includes(k)) kunci.push(k);
    const juzPerlu = new Set(kunci.map(juzAyat));
    if (d.baris.some((x) => x.t === 'basmalah')) juzPerlu.add(1);
    const tr = Object.assign({}, ...(await Promise.all([...juzPerlu].map((j) => terjemah(j)))));
    el.classList.remove('iluminasi');
    el.classList.add('terjemahan');
    el.innerHTML = bingkai(S.motif);
    const isi = document.createElement('div');
    isi.className = p <= 2 ? 'isi-tr awal' : 'isi-tr';
    if (/tafsir|تفسير/i.test(b?.label ?? '')) isi.classList.add('tafsir');
    isi.dir = rtl ? 'rtl' : 'ltr';
    isi.lang = logat(b?.kode ?? 'en');
    const angka = rtl ? angkaAr : String;
    const sudah = new Set();
    for (const x of d.baris) {
      if (x.t === 'surat') {
        const m = S.meta.surah[x.n - 1];
        const h = document.createElement('div'); h.className = 'tr-surat';
        h.innerHTML = '<svg viewBox="0 0 1000 90" aria-hidden="true"><use href="#kartusi"/></svg><span></span>';
        h.lastChild.textContent = judulSurat(m, b);
        const info = document.createElement('div'); info.className = 'tr-info'; info.textContent = infoSurat(m, b);
        isi.append(h, info);
        continue;
      }
      if (x.t === 'basmalah') {
        const w = document.createElement('div'); w.className = 'tr-basmalah';
        const ar = document.createElement('b'); ar.lang = 'ar'; ar.dir = 'rtl'; ar.textContent = S.meta.basmalah; w.appendChild(ar);
        const t1 = tr['1:1'];
        if (!rtl && t1 && t1.length < 160) { const i = document.createElement('i'); i.textContent = t1; w.appendChild(i); }
        isi.appendChild(w);
        continue;
      }
      for (const [, k] of x.k) {
        if (sudah.has(k)) continue;
        sudah.add(k);
        const par = document.createElement('p'); par.className = 'tr-ayat'; par.dataset.k = k;
        const no = document.createElement('span'); no.className = 'tr-no';
        no.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#roset"/></svg><b></b>';
        no.lastChild.textContent = angka(Number(k.split(':')[1]));
        par.append(no, document.createTextNode(tr[k] || '…'));
        isi.appendChild(par);
      }
    }
    el.appendChild(isi);
    // tafsir yang digulir: tepi bawah memudar selama masih ada lanjutannya
    isi.addEventListener('scroll', () => isi.classList.toggle('ujung', isi.scrollTop + isi.clientHeight >= isi.scrollHeight - 2), { passive: true });
    const kaki = document.createElement('div'); kaki.className = 'kaki';
    kaki.innerHTML = '<span></span><span class="roset-kecil"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#roset"/></svg><b></b></span><span></span>';
    kaki.children[0].textContent = namaEdisi(b);
    kaki.children[1].lastChild.textContent = angka(p);
    kaki.children[2].textContent = S.meta.surah[suratDi(p) - 1].lt;
    el.appendChild(kaki);
    return kunci;
  }
  // huruf halaman terjemah sebesar mungkin selama satu halaman muat (dalam kelipatan --huruf, jadi ikut membesar halus saat
  // pemutar digulung); tafsir yang terlalu panjang tetap di ukuran baca terkecil dan bisa digulir di dalam lembarnya
  function pasTerjemah(el) {
    const isi = el.querySelector('.isi-tr');
    if (!isi) return;
    const h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--huruf')) || 20;
    const maks = isi.classList.contains('awal') ? 0.78 : 0.64;
    const min = Math.min(maks, Math.max(0.3, 11 / h));
    const muat = (k) => { isi.style.setProperty('--k', k.toFixed(4)); return isi.scrollHeight <= isi.clientHeight + 1; };
    const terbaik = () => {
      if (muat(maks)) return maks;
      if (!muat(min)) return 0;
      let lo = min;
      let hi = maks;
      for (let n = 0; n < 8; n += 1) { const m = (lo + hi) / 2; if (muat(m)) lo = m; else hi = m; }
      return lo;
    };
    isi.classList.remove('gulir', 'alir');
    let k = terbaik();
    if (k < 0.56 && !isi.classList.contains('tafsir')) {
      isi.classList.add('alir');
      const k2 = terbaik();
      if (k2 > k + 0.02 || !k) k = k2; else isi.classList.remove('alir');
    }
    if (k) muat(k); else { isi.classList.add('gulir'); muat(min); }
  }
  const pasLembar = (el) => { pasBaris(el); pasTerjemah(el); };
  const pasSemua = () => { pasLembar($('#lembarKanan')); if (S.ganda) pasLembar($('#lembarKiri')); };

  // baris mushaf tidak boleh meluap: baris yang lebih panjang dari lembarnya dikecilkan sedikit (huruf tetap utuh)
  function pasBaris(el) {
    for (const b of el.querySelectorAll('.baris, .surat span, .basmalah, .pembuka .awal, .kart span')) {
      b.style.fontSize = '';
      const lebar = b.clientWidth;
      const isi = b.scrollWidth;
      if (lebar && isi > lebar + 1) b.style.fontSize = `${Math.max(0.62, (lebar / isi) * 0.985).toFixed(3)}em`;
    }
    pasJendela(el);
  }
  // halaman 1–2 (teks di dalam medali lonjong): lebar tiap baris mengikuti lengkung bingkai lonjong pada ketinggiannya
  function pasJendela(el) {
    const j = el.querySelector('.jendela');
    const isi = el.querySelector('.isi.awal');
    if (!j || !isi) return;
    const cy = j.offsetTop + j.offsetHeight / 2;
    const rx = (j.offsetWidth * 212) / 500;
    const ry = (j.offsetHeight * 282) / 640;
    for (const b of isi.children) {
      const y = isi.offsetTop + b.offsetTop + b.offsetHeight / 2 - cy;
      const muat = Math.min(isi.clientWidth, 2 * rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)) * 0.88);
      if (b.classList.contains('surat')) { b.style.width = `${Math.floor(muat)}px`; continue; }
      b.style.fontSize = '';
      b.style.width = 'max-content';
      const alami = b.offsetWidth;
      b.style.width = '';
      if (alami > muat) b.style.fontSize = `${Math.max(0.6, muat / alami).toFixed(3)}em`;
    }
  }

  // daun kanvas menurut mode: Arab saja · terjemah saja · keduanya (Arab di kanan, terjemahnya di kiri — pemilik: „2 halaman
  // besar kanan kiri, satunya text Arab sebelahnya translate nya“). „Keduanya“ selalu memakai daftar isi supaya halaman
  // mushaf tetap di kanan.
  function bangunDaun() {
    const [a, b] = JUZ ? rentangJuz(JUZ) : [1, 604];
    const d = ['pembuka'];
    if (S.tampil === 'dua' || a % 2 === 1) d.push('fihris');
    for (let p = a; p <= b; p += 1) {
      if (S.tampil !== 'tr') d.push(p);
      if (S.tampil !== 'ar') d.push(`T${p}`);
    }
    d.push('penutup');
    S.daun = d;
  }
  // arah bentang & tombol: mushaf dibuka dari kanan; terjemah kiri-ke-kanan dibuka dari kiri (panah & geser ikut berbalik)
  function aturArah() {
    const ltr = arahLtr();
    $('#bentang').classList.toggle('ltr', ltr);
    $('#maju').setAttribute('aria-label', ltr ? T.sebelum : T.berikut);
    $('#mundur').setAttribute('aria-label', ltr ? T.berikut : T.sebelum);
  }
  const halSekarang = () => S.daun.slice(S.i, S.i + (S.ganda ? 2 : 1)).map(halDari).find(Boolean) ?? null;
  // halaman berikutnya untuk bacaan berlanjut: lompati halaman terjemah dari halaman yang baru selesai dibaca (layar sempit,
  // mode „keduanya“); bila yang dibacakan hanya terjemahnya, buka halaman terjemahnya
  function daunBerikut() {
    const w = S.ganda ? 2 : 1;
    const kini = Math.max(0, ...S.daun.slice(S.i, S.i + w).map(halDari).filter(Boolean));
    for (let j = S.i + w; j < S.daun.length; j += 1) {
      const p = halDari(S.daun[j]);
      if (p == null) return j;
      if (p <= kini) continue;
      if (!S.ganda && S.tampil === 'dua' && S.baca === 'tr') { const k = S.daun.indexOf(`T${p}`); if (k >= 0) return k; }
      return j;
    }
    return -1;
  }
  const bukaStrip = () => {
    if (S.tampil !== 'ar' || !$('#terjemah').classList.contains('tutup')) return;
    $('#terjemah').classList.remove('tutup'); ukur(); pasSemua();
  };

  // ── tampil (satu atau dua lembar) dengan pergantian lembut ──
  async function tampil(i, { lanjut = false } = {}) {
    const giliran = (S.giliran += 1);
    i = Math.max(0, Math.min(S.daun.length - 1, i));
    if (S.ganda) i -= i % 2;
    S.i = i;
    const kanan = $('#lembarKanan');
    const kiri = $('#lembarKiri');
    const daunKanan = S.daun[i];
    const daunKiri = S.ganda ? S.daun[i + 1] : null;
    const halTampil = [...new Set([daunKanan, daunKiri].map(halDari).filter(Boolean))];
    const hp = halTampil[0] ?? (daunKanan === 'penutup' ? (JUZ ? rentangJuz(JUZ)[1] : 604) : null);
    aturArah();
    tema(JUZ || (hp ? juzDari(hp) : 1));
    const siap = halTampil.map((p) => hal(p));
    for (const el of [kanan, kiri]) { el.classList.remove('masuk'); el.classList.add('keluar'); }
    await Promise.all([new Promise((r) => setTimeout(r, SAMPUL ? 0 : 320)), ...siap]).catch(() => {});
    if (giliran !== S.giliran) return;
    const ayat = [];
    const isi = async (el, daun) => {
      el.classList.remove('kosong', 'iluminasi', 'terjemahan');
      if (daun == null) { el.innerHTML = bingkai(S.motif); el.classList.add('kosong'); return; }
      const a = typeof daun === 'number' ? await isiHalaman(el, daun) : halDari(daun) ? await isiTerjemah(el, halDari(daun)) : daun === 'fihris' ? isiFihris(el) : await isiIluminasi(el, daun);
      for (const k of a) if (!ayat.includes(k)) ayat.push(k);
    };
    await isi(kanan, daunKanan);
    if (S.ganda) await isi(kiri, daunKiri);
    if (giliran !== S.giliran) return;
    pasLembar(kanan); if (S.ganda) pasLembar(kiri);
    for (const el of [kanan, kiri]) { el.classList.remove('keluar'); void el.offsetWidth; el.classList.add('masuk'); }
    for (const d of S.daun.slice(i + (S.ganda ? 2 : 1), i + (S.ganda ? 4 : 2))) {
      const p = halDari(d);
      if (!p) continue;
      hal(p).catch(() => {});
      if (typeof d === 'string') terjemah(juzDari(p));
    }
    S.ayat = ayat;
    S.idx = lanjut && S.terakhir && ayat[0] === S.terakhir ? 0 : -1;
    if (S.target && ayat.includes(S.target)) {
      S.idx = ayat.indexOf(S.target);
      const t = S.target;
      S.target = null;
      bukaStrip();
      setTimeout(() => tandaiDicari(t), 380);
    }
    if (hp) { simpan(`p${JUZ}`, String(hp)); $('#pilHal').value = String(hp); }
    $('#terjemah').classList.toggle('hampa', !ayat.length);
    $('#sub').textContent = halTampil.length ? `${T.hal} ${halTampil.join(' – ')} · ${S.meta.surah[suratDi(halTampil[0]) - 1].lt}` : (JUZ ? `${T.juz} ${JUZ}` : T.lengkap);
    pasKepala();
    tandai();
    if (lanjut) maju();
  }
  const keDaun = (p) => { const i = S.daun.findIndex((d) => halDari(d) === p); return i < 0 ? 0 : i; };
  // filter per ayat: buka halaman ayat itu lalu tandai ayatnya (denyut emas + penunjuk + terjemah)
  function keAyat(key, { putar = false } = {}) {
    const p = halAyat(key);
    if (!S.daun.some((d) => halDari(d) === p)) return false;
    jeda();
    const terbuka = [S.daun[S.i], S.ganda ? S.daun[S.i + 1] : null].map(halDari).includes(p) && S.ayat.includes(key);
    if (terbuka) {
      S.idx = S.ayat.indexOf(key); tandai(); tandaiDicari(key);
      bukaStrip();
      if (putar) main();
      return true;
    }
    S.target = key;
    tampil(keDaun(p)).then(() => { if (putar) main(); });
    return true;
  }
  function tandaiDicari(key) {
    document.querySelectorAll('.dicari').forEach((x) => x.classList.remove('dicari'));
    const el = [...document.querySelectorAll(`[data-k="${key}"]`)];
    for (const x of el) { void x.offsetWidth; x.classList.add('dicari'); }
    clearTimeout(S.dicariT);
    S.dicariT = setTimeout(() => el.forEach((x) => x.classList.remove('dicari')), 6500);
  }
  // filter bertingkat: Juz → Surah (yang ada di juz itu) → Ayat (yang ada di juz itu)
  const surahJuz = (j) => [Number(S.meta.juz[j - 1].mulai.split(':')[0]), Number(ayatAkhirJuz(j).split(':')[0])];
  function ayatJuz(j, s) {
    const [ms, ma] = S.meta.juz[j - 1].mulai.split(':').map(Number);
    const [es, ea] = ayatAkhirJuz(j).split(':').map(Number);
    return [s === ms ? ma : 1, s === es ? ea : S.meta.surah[s - 1].ayat];
  }
  function isiPilSurat(j) {
    const sel = $('#pilSurat');
    if (sel.dataset.j === String(j)) return;
    sel.dataset.j = String(j); sel.textContent = '';
    const [s1, s2] = surahJuz(j);
    for (let n = s1; n <= s2; n += 1) { const m = S.meta.surah[n - 1]; sel.appendChild(new Option(`${m.n}. ${m.lt} — ${m.ar}`, String(m.n))); }
  }
  function isiPilAyat(j, s) {
    const sel = $('#pilAyat');
    if (sel.dataset.s === `${j}:${s}`) return;
    sel.dataset.s = `${j}:${s}`; sel.textContent = '';
    const [a1, a2] = ayatJuz(j, s);
    for (let n = a1; n <= a2; n += 1) sel.appendChild(new Option(`${T.ayat} ${n}`, String(n)));
  }
  function sinkronFilter(key) {
    const j = juzAyat(key);
    const [s, a] = key.split(':').map(Number);
    $('#pilJuz').value = String(j); isiPilSurat(j); $('#pilSurat').value = String(s); isiPilAyat(j, s); $('#pilAyat').value = String(a);
  }
  // pencarian cepat: „2:255“, „2 255“, „Al-Kahf 10“, „kahfi“, „Yasin“, „36“, „Juz 30“, „hal 300“
  const normal = (x) => String(x).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').replace(/^(al|an|ar|as|at|ad|adh|ash|az|ath)[-\s']+/, '').replace(/[^a-z0-9\u0621-\u064a]/g, '');
  function cariCepat(teks) {
    const t = teks.trim().toLowerCase();
    if (!t) return null;
    let m = /^(\d{1,3})\s*[:.\-\s/]\s*(\d{1,3})$/.exec(t);
    if (m) return `${Number(m[1])}:${Number(m[2])}`;
    m = /^(?:juz|jus|para|part)\s*(\d{1,2})$/.exec(t);
    if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 30 ? S.meta.juz[Number(m[1]) - 1].mulai : null;
    m = /^(?:p|hal|halaman|page)\.?\s*(\d{1,3})$/.exec(t);
    if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 604 ? S.meta.halaman[Number(m[1]) - 1] : null;
    m = /^(\d{1,3})$/.exec(t);
    if (m) return `${Number(m[1])}:1`;
    m = /^(.*?)[\s:]*(\d{1,3})?$/.exec(t);
    const nama = normal(m[1]);
    if (!nama) return null;
    const nm = (x) => [x.lt, x.en, x.id, x.ar].map(normal);
    const cocok = S.meta.surah.find((x) => nm(x).includes(nama)) ?? S.meta.surah.find((x) => nm(x).some((n) => n.startsWith(nama) || (nama.startsWith(n) && n.length >= 3)));
    return cocok ? `${cocok.n}:${m[2] ? Number(m[2]) : 1}` : null;
  }
  const sah = (key) => { const [s, a] = (key ?? '').split(':').map(Number); return s >= 1 && s <= 114 && a >= 1 && a <= S.meta.surah[s - 1].ayat; };
  const tutupCari = () => { $('#navLembar').hidden = true; };
  function kabar(teks, ms = 4800) {
    const k = $('#kabar');
    k.textContent = teks;
    k.hidden = false;
    clearTimeout(S.kabarTutup); S.kabarTutup = setTimeout(() => { k.hidden = true; }, ms);
  }
  // dok digulung ke kanan seperti karpet (pelan) lalu lembar membesar; dibuka: lembar mengecil dulu, lalu karpet terbentang
  function gulungDok(ya, beranimasi = false) {
    const b = $('#gulung');
    document.body.classList.toggle('dok-tergulung', ya);
    b.setAttribute('aria-expanded', String(!ya));
    b.setAttribute('aria-label', ya ? T.dokTampil : T.dokSembunyi);
    b.title = ya ? T.dokTampil : T.dokSembunyi;
    for (const el of $('#dok').children) if (el !== b) el.inert = ya;
    if (!beranimasi) return;
    simpan('dok', ya ? '0' : '1');
    const html = document.documentElement;
    const tata = () => {
      html.classList.add('anim-tata');
      ukur();
      clearTimeout(S.animT);
      S.animT = setTimeout(() => { html.classList.remove('anim-tata'); pasSemua(); }, 1200);
    };
    clearTimeout(S.tataT);
    if (ya && !matchMedia('(prefers-reduced-motion: reduce)').matches) S.tataT = setTimeout(tata, 1700); else tata();
  }

  // ── penunjuk ayat & terjemah ──
  function tandai() {
    const key = S.ayat[S.idx];
    document.querySelectorAll('.aktif').forEach((x) => x.classList.remove('aktif'));
    if (key) document.querySelectorAll(`[data-k="${key}"]`).forEach((x) => x.classList.add('aktif'));
    // halaman tafsir yang digulir: ayat yang sedang dibaca dibawa ke dalam pandangan (hanya wadahnya yang bergulir)
    if (key) for (const x of document.querySelectorAll(`.isi-tr.gulir [data-k="${key}"]`)) {
      const w = x.closest('.isi-tr');
      w.scrollTo({ top: Math.max(0, x.offsetTop - w.clientHeight * 0.22), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    if (key || S.ayat[0]) sinkronFilter(key ?? S.ayat[0]);
    tulisTerjemah(key ?? S.ayat[0]);
  }
  async function terjemah(j) {
    const kode = $('#pilBahasa').value;
    const k = `${kode}:${j}`;
    if (!S.tr[k]) S.tr[k] = json(`tr/${kode}/${j}.json`).catch(() => ({}));
    return S.tr[k];
  }
  async function tulisTerjemah(key) {
    if (!key) { $('#trRef').textContent = ''; $('#trTeks').textContent = ''; $('#trSumber').textContent = ''; return; }
    const [s, a] = key.split(':').map(Number);
    const tr = await terjemah(juzAyat(key));
    if ((S.ayat[S.idx] ?? S.ayat[0]) !== key) return;
    const b = S.bahasa.find((x) => x.kode === $('#pilBahasa').value);
    $('#terjemah').classList.toggle('rtl', Boolean(b?.rtl));
    $('#trRef').textContent = `${S.meta.surah[s - 1].lt} ${s}:${a}`;
    $('#trTeks').textContent = tr[key] || '';
    $('#trSumber').textContent = `${b?.label ?? ''} · ${T.qari}: ${qariAktif()?.nama ?? ''}`;
  }

  // ── qari dari CDN: berkas per ayat (beberapa cermin CDN, dicoba berurutan) atau rekaman surah + waktu per ayat ──
  const qariAktif = () => S.qmap.get($('#pilQari').value) ?? S.qmap.get(S.bawaanQari);
  const isiPola = (pola, s, a) => pola.replace('{sss}', pad(s)).replace('{aaa}', pad(a)).replace('{s}', String(s)).replace('{n}', String(S.kum[s - 1] + a));
  const waktu = new Map();
  let batas = null;
  let pantau = 0;
  function alamatBersuara() {
    const m = /\/ipfs\/(baf[a-z0-9]{50,})(\/[^?#]*)?/i.exec(location.pathname);
    const h = /^(baf[a-z0-9]{50,})\.ipfs\./i.exec(location.hostname);
    const cid = m?.[1] ?? h?.[1];
    if (!cid || /4everland/.test(location.hostname)) return null;
    const p = new URLSearchParams(location.search);
    const hp = S.daun.slice(S.i, S.i + 2).map(halDari).find(Boolean);
    if (hp) p.set('p', String(hp));
    p.set('tampil', S.tampil); p.set('baca', S.baca);
    return `https://${cid}.ipfs.4everland.io${m ? m[2] || '/' : location.pathname}?${p}`;
  }
  function suaraTerblokir() {
    jeda();
    const k = $('#kabar');
    k.textContent = '';
    const t = document.createElement('span'); t.textContent = T.blokir; k.appendChild(t);
    const alt = alamatBersuara();
    if (alt) { const a = document.createElement('a'); a.href = alt; a.target = '_blank'; a.rel = 'noopener'; a.textContent = T.buka; k.appendChild(a); }
    k.hidden = false;
    clearTimeout(S.kabarTutup); S.kabarTutup = setTimeout(() => { k.hidden = true; }, 15000);
  }
  function gagal() {
    S.gagal += 1;
    if (S.gagal >= 2) { S.gagal = 0; suaraTerblokir(); return; }
    setTimeout(() => { if (S.main) maju(); }, 500);
  }
  function pasang(daftar) {
    S.calon = daftar; S.calonI = 0;
    audio.dataset.src = daftar[0];
    audio.src = daftar[0];
    audio.play().catch((e) => { if (e?.name === 'NotAllowedError') jeda(); });
  }
  function putarAyat() {
    const key = S.ayat[S.idx];
    if (!key) return;
    S.terakhir = key;
    tandai();
    hentikanUcap();
    if (S.baca === 'tr') { bacaTerjemah(key); return; }
    S.fase = 'qari';
    const qr = qariAktif();
    if (qr.jenis === 'waktu') putarWaktu(qr, key); else putarBerkas(qr, key, true);
  }
  function putarBerkas(qr, key, basmalah) {
    const [s, a] = key.split(':').map(Number);
    S.mode = 'berkas'; batas = null;
    if (basmalah && a === 1 && s !== 1 && s !== 9 && qr.gaya !== 'terjemah') { S.sesudah = () => putarBerkas(qr, key, false); pasang(qr.url.map((u) => isiPola(u, 1, 1))); return; }
    S.sesudah = null;
    pasang(qr.url.map((u) => isiPola(u, s, a)));
    const nk = S.ayat[S.idx + 1];
    if (nk) { const [ns, na] = nk.split(':').map(Number); pratinjau = new Audio(); pratinjau.preload = 'auto'; pratinjau.src = isiPola(qr.url[0], ns, na); }
  }
  function waktuSurah(qr, s) {
    const k = `${qr.id}:${s}`;
    if (!waktu.has(k)) {
      waktu.set(k, fetch(isiPola(qr.waktu, s, 1)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((list) => { const m = {}; for (const x of list) m[x.ayah] = [x.start_time / 1000, x.end_time / 1000]; return m; }));
      waktu.get(k).catch(() => waktu.delete(k));
    }
    return waktu.get(k);
  }
  async function putarWaktu(qr, key) {
    const [s, a] = key.split(':').map(Number);
    S.mode = 'waktu'; S.sesudah = null;
    let t;
    try { t = await waktuSurah(qr, s); } catch { gagal(); return; }
    if (S.ayat[S.idx] !== key || !S.main) return;
    const [mulai, akhir] = t[a] ?? [];
    if (mulai == null) { gagal(); return; }
    batas = { key, akhir, s, a };
    const src = isiPola(qr.surah, s, a);
    const sasaran = a === 1 ? 0 : mulai;
    if (audio.dataset.src !== src) {
      audio.dataset.src = src; S.calon = [src]; S.calonI = 0; audio.src = src;
      const ok = await new Promise((r) => { audio.addEventListener('loadedmetadata', () => r(true), { once: true }); audio.addEventListener('error', () => r(false), { once: true }); });
      if (!ok || S.ayat[S.idx] !== key) return;
    }
    if (audio.currentTime < sasaran - 0.3 || audio.currentTime >= akhir - 0.05) audio.currentTime = sasaran;
    audio.play().catch((e) => { if (e?.name === 'NotAllowedError') jeda(); });
    cancelAnimationFrame(pantau);
    const awasi = () => {
      if (!S.main || S.mode !== 'waktu' || !batas) return;
      if (audio.currentTime >= batas.akhir - 0.04) { lanjutWaktu(); return; }
      pantau = requestAnimationFrame(awasi);
    };
    pantau = requestAnimationFrame(awasi);
  }
  // ayat selesai di rekaman surah: bila ayat berikutnya bersambung di lembar yang sama, penunjuk pindah tanpa memotong suara
  function lanjutWaktu() {
    const kini = batas;
    batas = null;
    // mode „keduanya“: rekaman surah berhenti di akhir ayat, terjemahnya dibacakan, lalu rekaman berlanjut dari ayat berikutnya
    if (S.baca === 'dua') { cancelAnimationFrame(pantau); audio.pause(); bacaTerjemah(kini?.key ?? S.ayat[S.idx]); return; }
    const nk = S.ayat[S.idx + 1];
    const [ns, na] = nk ? nk.split(':').map(Number) : [];
    if (kini && nk && ns === kini.s && na === kini.a + 1) {
      S.idx += 1; S.terakhir = nk; tandai();
      waktuSurah(qariAktif(), ns).then((t) => {
        if (S.ayat[S.idx] !== nk || !t[na]) return;
        batas = { key: nk, akhir: t[na][1], s: ns, a: na };
        const awasi = () => { if (!S.main || S.mode !== 'waktu' || !batas) return; if (audio.currentTime >= batas.akhir - 0.04) { lanjutWaktu(); return; } pantau = requestAnimationFrame(awasi); };
        cancelAnimationFrame(pantau); pantau = requestAnimationFrame(awasi);
      }).catch(() => maju());
      return;
    }
    maju();
  }
  function maju() {
    S.idx += 1;
    if (S.idx < S.ayat.length) { putarAyat(); return; }
    const j = daunBerikut();
    if ($('#otomatis').checked && j >= 0) { tampil(j, { lanjut: true }); return; }
    jeda();
  }
  audio.addEventListener('ended', () => {
    if (!S.main) return;
    if (S.fase === 'tr') { selesaiTr(); return; }
    if (S.mode === 'waktu') { if (batas) lanjutWaktu(); else maju(); return; }
    if (S.sesudah) { const f = S.sesudah; S.sesudah = null; f(); return; }
    if (S.baca === 'dua') { bacaTerjemah(S.ayat[S.idx]); return; }
    maju();
  });
  audio.addEventListener('playing', () => { S.gagal = 0; $('#kabar').hidden = true; });
  audio.addEventListener('error', () => {
    if (!S.main || !audio.getAttribute('src')) return;
    if (S.calon && S.calonI < S.calon.length - 1) { S.calonI += 1; audio.dataset.src = S.calon[S.calonI]; audio.src = S.calon[S.calonI]; audio.play().catch(() => {}); return; }
    // rekaman terjemah tidak terjangkau: suara perangkat menggantikannya
    if (S.fase === 'tr') { S.rekGagal = true; bacaTerjemah(S.ayat[S.idx]); return; }
    gagal();
  });

  // ── terjemah yang dibacakan: rekaman suara manusia bila ada untuk edisi yang sama persis (en: Ibrahim Walk membaca Saheeh
  //    International, ru: Kuliev, fa: Makarem), selain itu suara perangkat (Web Speech API, gratis, tanpa server). Teksnya
  //    dipotong per kalimat pendek supaya tidak terputus di Chrome; tiap potongan dijaga bila „selesai“ tidak pernah datang.
  const REKAMAN_TR = { en: 'ea:English/Sahih_Intnl_Ibrahim_Walk_192kbps', ru: 'in:ru.kuliev-audio', fa: 'ea:translations/Makarem_Kabiri_16Kbps' };
  const LOGAT = { id: 'id-ID', ms: 'ms-MY', en: 'en-US', ar: 'ar-SA', ur: 'ur-PK', tr: 'tr-TR', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', ru: 'ru-RU', bn: 'bn-BD', zh: 'zh-CN', hi: 'hi-IN', fa: 'fa-IR' };
  const logat = (kode) => LOGAT[String(kode).split('-')[0]] ?? 'en-US';
  const U = { giliran: 0, jaga: 0, u: null };
  const adaTts = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance === 'function';
  const rekamanTr = (b) => (S.rekGagal ? null : S.qmap.get(REKAMAN_TR[b?.kode]) ?? null);
  function suaraUntuk(lang) {
    const semua = adaTts() ? speechSynthesis.getVoices() : [];
    const norm = (v) => String(v.lang || '').replace('_', '-').toLowerCase();
    const awal = lang.slice(0, 2).toLowerCase();
    let calon = semua.filter((v) => norm(v).startsWith(awal));
    if (!calon.length && awal === 'ms') calon = semua.filter((v) => norm(v).startsWith('id'));
    const nilai = (v) => (norm(v) === lang.toLowerCase() ? 4 : 0) + (/natural|neural|premium|enhanced|online|google/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
    return { daftar: semua.length > 0, suara: calon.sort((a, b) => nilai(b) - nilai(a))[0] ?? null };
  }
  function tungguSuara() {
    return new Promise((r) => {
      if (!adaTts() || speechSynthesis.getVoices().length) { r(); return; }
      const t = setTimeout(r, 1500);
      speechSynthesis.addEventListener?.('voiceschanged', () => { clearTimeout(t); r(); }, { once: true });
    });
  }
  // potong per kalimat, lalu per koma, lalu per kata (tanpa lookbehind supaya Safari lama tetap bisa membaca kode ini)
  function potong(teks, maks = 170) {
    const pecah = (x, pola) => x.replace(pola, '$1\u0001').split('\u0001').map((y) => y.trim()).filter(Boolean);
    const atom = [];
    for (const kal of pecah(teks, /([.!?。！？؟۔])\s*/g)) {
      if (kal.length <= maks) { atom.push(kal); continue; }
      for (const bag of pecah(kal, /([,;:،؛，、；：])\s*/g)) {
        if (bag.length <= maks) { atom.push(bag); continue; }
        let buf = '';
        for (const w of bag.split(/\s+/)) { if (buf && `${buf} ${w}`.length > maks) { atom.push(buf); buf = w; } else buf = buf ? `${buf} ${w}` : w; }
        if (buf) atom.push(buf);
      }
    }
    const hasil = [];
    for (const a of atom) { const n = hasil.length; if (n && `${hasil[n - 1]} ${a}`.length <= maks) hasil[n - 1] = `${hasil[n - 1]} ${a}`; else hasil.push(a); }
    return hasil;
  }
  const bersih = (t) => String(t).replace(/[[\]{}~]+/g, '').replace(/\s+/g, ' ').trim();
  function hentikanUcap() {
    U.giliran += 1; U.u = null; clearTimeout(U.jaga);
    if (adaTts()) try { speechSynthesis.cancel(); } catch { /* tidak apa-apa */ }
  }
  function ucapkan(teks, lang, selesai, tanpa) {
    const g = (U.giliran += 1);
    const { daftar, suara } = suaraUntuk(lang);
    if (!adaTts() || (daftar && !suara)) { tanpa(); return; }
    const bagian = potong(bersih(teks));
    let i = 0;
    let bersuara = false;
    const lanjut = () => {
      if (g !== U.giliran) return;
      clearTimeout(U.jaga);
      if (i >= bagian.length) { U.u = null; selesai(); return; }
      const t = bagian[i]; i += 1;
      const u = new SpeechSynthesisUtterance(t);
      u.lang = suara?.lang?.replace('_', '-') ?? lang;
      if (suara) u.voice = suara;
      u.rate = 0.95;
      let mulai = false;
      const habis = () => { if (U.u !== u) return; U.u = null; try { speechSynthesis.cancel(); } catch { /* — */ } if (bersuara) lanjut(); else tanpa(); };
      const jaga = (ms) => { clearTimeout(U.jaga); U.jaga = setTimeout(habis, ms); };
      u.onstart = () => { if (U.u !== u) return; mulai = true; bersuara = true; jaga(t.length * 150 + 5000); };
      u.onend = () => { if (U.u === u) lanjut(); };
      u.onerror = (e) => { if (U.u !== u || e.error === 'interrupted' || e.error === 'canceled') return; U.u = null; clearTimeout(U.jaga); if (bersuara) lanjut(); else tanpa(); };
      U.u = u; // rujukan disimpan: Chrome bisa membuang ucapan tanpa rujukan sebelum „selesai“ datang
      speechSynthesis.speak(u);
      // penjaga: belum mulai bicara dalam 7 detik = perangkat tanpa suara itu; sudah bicara = beri waktu sepanjang potongannya
      if (U.u === u && !mulai) jaga(bersuara ? t.length * 150 + 5000 : 7000);
    };
    if (!bagian.length) { selesai(); return; }
    lanjut();
  }
  async function bacaTerjemah(key) {
    if (!key) { maju(); return; }
    S.fase = 'tr';
    const b = bahasaAktif();
    const rek = rekamanTr(b);
    const [s, a] = key.split(':').map(Number);
    if (rek) { S.mode = 'berkas'; batas = null; S.sesudah = null; pasang(rek.url.map((u) => isiPola(u, s, a))); return; }
    const lang = logat(b?.kode ?? 'en');
    if (S.ttsMati === lang) { if (S.baca === 'tr') tanpaSuara(b, lang); else selesaiTr(); return; }
    const [tr] = await Promise.all([terjemah(juzAyat(key)), tungguSuara()]);
    if (!S.main || S.fase !== 'tr' || S.ayat[S.idx] !== key) return;
    ucapkan(tr[key] || '', lang, selesaiTr, () => tanpaSuara(b, lang));
  }
  function selesaiTr() { if (!S.main || S.fase !== 'tr') return; S.fase = 'qari'; maju(); }
  function tanpaSuara(b, lang) {
    S.ttsMati = lang;
    kabar(T.tanpaSuara.replaceAll('{b}', namaBahasa(b)), 9000);
    if (S.baca === 'tr') { jeda(); return; }
    selesaiTr();
  }
  // iOS/Safari hanya mengizinkan suara perangkat bila ucapan pertama lahir dari ketukan: dibuka dengan ucapan kosong
  function bukaTts() {
    if (S.baca === 'qari' || !adaTts() || rekamanTr(bahasaAktif())) return;
    try { const u = new SpeechSynthesisUtterance(''); u.volume = 0; speechSynthesis.speak(u); } catch { /* — */ }
  }

  function main() { S.main = true; document.body.classList.add('main'); if (S.idx < 0) S.idx = 0; if (!S.ayat.length) { maju(); return; } putarAyat(); }
  function jeda() { S.main = false; S.fase = 'qari'; document.body.classList.remove('main'); audio.pause(); cancelAnimationFrame(pantau); hentikanUcap(); }

  // ── mode baca: halaman (Arab · Terjemah · Keduanya) & yang dibacakan (Qari · Terjemah · Keduanya) ──
  function segarkanMode() {
    document.body.classList.toggle('mode-tr', S.tampil === 'tr');
    document.body.classList.toggle('mode-dua', S.tampil === 'dua');
    for (const b of document.querySelectorAll('#segTampil button')) b.setAttribute('aria-pressed', String(b.dataset.v === S.tampil));
    for (const b of document.querySelectorAll('#segBaca button')) b.setAttribute('aria-pressed', String(b.dataset.v === S.baca));
    $('#barisStrip').hidden = S.tampil !== 'ar';
    $('#pilStrip').checked = !$('#terjemah').classList.contains('tutup');
    const b = bahasaAktif();
    const rek = rekamanTr(b);
    $('#catatanSuara').textContent = S.baca === 'qari' ? '' : rek ? T.suaraRekaman.replace('{n}', rek.nama.split(' — ').pop()) : T.suaraPerangkat.replace('{b}', namaBahasa(b));
  }
  function gantiTampil(v) {
    if (!['ar', 'tr', 'dua'].includes(v) || v === S.tampil) return;
    const p = halSekarang();
    const akhir = S.daun[S.i] === 'penutup';
    jeda();
    S.tampil = v;
    simpan('tampil', v);
    bangunDaun();
    segarkanMode();
    ukur();
    S.idx = -1;
    tampil(p ? keDaun(p) : akhir ? S.daun.length - 1 : 0);
  }
  function gantiBaca(v) {
    if (!['qari', 'tr', 'dua'].includes(v)) return;
    const sedang = S.main;
    if (sedang) jeda();
    S.baca = v; S.ttsMati = null;
    simpan('baca', v);
    segarkanMode();
    if (sedang) { bukaTts(); main(); }
  }

  // ── kontrol ──
  function pasangKontrol() {
    const ganti = (i) => { jeda(); S.idx = -1; tampil(i); };
    const langkah = () => (S.ganda ? 2 : 1);
    $('#putar').onclick = () => { if (S.main) { jeda(); return; } S.ttsMati = null; bukaTts(); main(); };
    // tombol kiri = halaman berikutnya pada mushaf (dibuka dari kanan), halaman sebelumnya pada terjemah kiri-ke-kanan
    $('#maju').onclick = () => ganti(S.i + arah() * langkah());
    $('#mundur').onclick = () => ganti(S.i - arah() * langkah());
    $('#ayatMaju').onclick = () => { if (S.idx < S.ayat.length - 1) { S.idx += 1; if (S.main) putarAyat(); else tandai(); } else { const j = daunBerikut(); if (j >= 0) ganti(j); } };
    $('#ayatMundur').onclick = () => { if (S.idx > 0) { S.idx -= 1; if (S.main) putarAyat(); else tandai(); } };
    $('#pilHal').onchange = (e) => { ganti(keDaun(Number(e.target.value))); tutupCari(); };
    $('#pilJuz').onchange = (e) => { const j = Number(e.target.value); isiPilSurat(j); keAyat(S.meta.juz[j - 1].mulai); };
    $('#pilSurat').onchange = (e) => { const j = Number($('#pilJuz').value); const n = Number(e.target.value); isiPilAyat(j, n); keAyat(`${n}:${ayatJuz(j, n)[0]}`); };
    $('#pilAyat').onchange = (e) => { if (keAyat(`${$('#pilSurat').value}:${e.target.value}`)) tutupCari(); };
    // cari: tombol „Buka“ & Enter ditangani langsung, bukan lewat kirim form — pemutar OpenSea memuat kanvas dalam iframe
    // ber-sandbox tanpa allow-forms, jadi form tidak pernah terkirim dan panel diam seperti galat. Panel SELALU langsung
    // tertutup; ayat dibuka & ditandai, pesan (tidak ditemukan / di juz lain) muncul sebentar di atas.
    const jalankanCari = () => {
      const teks = $('#cariTeks').value.trim();
      $('#cariTeks').blur();
      tutupCari();
      if (!teks) return;
      const key = cariCepat(teks);
      if (!sah(key)) { kabar(T.tidakAda); return; }
      if (!keAyat(key)) kabar(T.diJuz.replaceAll('{j}', String(juzAyat(key))));
    };
    $('#formCari').onsubmit = (e) => { e.preventDefault(); jalankanCari(); };
    $('#cariGo').onclick = jalankanCari;
    $('#cariTeks').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); jalankanCari(); } });
    $('#gulung').onclick = () => gulungDok(!document.body.classList.contains('dok-tergulung'), true);
    $('#pilQari').onchange = (e) => { simpan('qari2', e.target.value); if (S.main) putarAyat(); else tandai(); };
    $('#pilBahasa').onchange = (e) => {
      simpan('bahasa', e.target.value);
      S.ttsMati = null;
      segarkanMode();
      if (S.tampil === 'ar') { tandai(); return; }
      // halaman terjemah ditulis ulang dengan edisi baru; ayat yang sedang ditunjuk tetap ditunjuk
      const k = S.ayat[S.idx];
      jeda();
      tampil(S.i).then(() => { if (k && S.ayat.includes(k)) { S.idx = S.ayat.indexOf(k); tandai(); } });
    };
    $('#otomatis').onchange = (e) => simpan('otomatis', e.target.checked ? '1' : '0');
    const ukurUlang = () => { ukur(); pasSemua(); };
    $('#tutupTr').onclick = () => { $('#terjemah').classList.add('tutup'); simpan('tr', '0'); ukurUlang(); };
    const tutupMode = () => { $('#panelMode').hidden = true; };
    $('#bukaMode').onclick = () => { segarkanMode(); $('#panelMode').hidden = false; };
    $('#tutupMode').onclick = tutupMode;
    $('#panelMode').onclick = (e) => { if (e.target.id === 'panelMode') tutupMode(); };
    for (const b of document.querySelectorAll('#segTampil button')) b.onclick = () => { gantiTampil(b.dataset.v); tutupMode(); };
    for (const b of document.querySelectorAll('#segBaca button')) b.onclick = () => gantiBaca(b.dataset.v);
    $('#pilStrip').onchange = (e) => { $('#terjemah').classList.toggle('tutup', !e.target.checked); simpan('tr', e.target.checked ? '1' : '0'); ukurUlang(); };
    $('#bukaNav').onclick = () => { $('#navLembar').hidden = false; if (matchMedia('(pointer:fine)').matches) $('#cariTeks').focus(); };
    $('#tutupNav').onclick = tutupCari;
    $('#navLembar').onclick = (e) => { if (e.target.id === 'navLembar') tutupCari(); };
    $('#layar').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
    // ketuk kata/nomor ayat: penunjuk pindah ke ayat itu + terjemahnya; bila sedang dibacakan, qari melompat ke sana.
    // ketuk baris daftar isi: langsung ke surah/juz itu
    $('#bentang').addEventListener('click', (e) => {
      const li = e.target.closest('.fihris li');
      if (li) { keAyat(li.dataset.ayat); return; }
      const el = e.target.closest('[data-k]');
      const n = el ? S.ayat.indexOf(el.dataset.k) : -1;
      if (n < 0) return;
      S.idx = n;
      if (S.main) putarAyat(); else tandai();
      bukaStrip();
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#navLembar').hidden) { tutupCari(); return; }
      if (e.key === 'Escape' && !$('#panelMode').hidden) { tutupMode(); return; }
      if (/INPUT|SELECT/.test(e.target.tagName)) return;
      if (e.key === '/' || (e.key === 'f' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); $('#bukaNav').click(); $('#cariTeks').focus(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (S.main) jeda(); else main(); }
      if (e.key === 'ArrowLeft') ganti(S.i + arah() * langkah());
      if (e.key === 'ArrowRight') ganti(S.i - arah() * langkah());
      if (e.key === 'ArrowDown') $('#ayatMaju').click();
      if (e.key === 'ArrowUp') $('#ayatMundur').click();
    });
    // geser jari: ke kanan = halaman berikutnya (mushaf dibuka dari kanan ke kiri; terjemah kiri-ke-kanan sebaliknya).
    // gerak yang lebih banyak tegak (menggulir tafsir panjang) tidak membalik halaman
    let x0 = null;
    let y0 = 0;
    $('#kitab').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    $('#kitab').addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) ganti(S.i + (dx > 0 ? 1 : -1) * arah() * langkah());
    }, { passive: true });
    let tunda;
    addEventListener('resize', () => { clearTimeout(tunda); tunda = setTimeout(() => { const g = S.ganda; ukur(); if (g !== S.ganda) tampil(S.i); else ukurUlang(); }, 180); });
  }

  function isiPilQari() {
    const sel = $('#pilQari');
    const grup = [
      [T.g[0], (x) => x.gaya === 'murattal' && x.jenis === 'ayat'],
      [T.g[1], (x) => x.gaya === 'mujawwad'],
      [T.g[2], (x) => x.gaya === 'muallim'],
      [T.g[3], (x) => x.jenis === 'waktu' && x.gaya === 'murattal'],
      [T.g[4], (x) => x.gaya === 'terjemah'],
    ];
    for (const [label, cocok] of grup) {
      const og = document.createElement('optgroup');
      const isi = S.qari.filter(cocok);
      og.label = `${label} (${isi.length})`;
      for (const x of isi) { const o = document.createElement('option'); o.value = x.id; o.textContent = x.nama; og.appendChild(o); }
      if (isi.length) sel.appendChild(og);
    }
  }

  async function mulai() {
    if (SAMPUL) document.body.classList.add('sampul');
    $('#lblOtomatis').textContent = T.otomatis;
    $('#lblBahasa').textContent = T.terjemah;
    $('#lblQari').textContent = T.qari;
    $('#lblHal').textContent = T.hal;
    $('#lblAyat').textContent = T.ayat;
    $('#judulCari').textContent = T.cari;
    $('#cariGo').textContent = T.go;
    $('#bukaNav').setAttribute('aria-label', T.cari);
    $('#bukaMode').setAttribute('aria-label', T.mode); $('#bukaMode').title = T.mode;
    $('#judulMode').textContent = T.mode;
    $('#lblTampil').textContent = T.tampil;
    $('#lblBaca').textContent = T.baca;
    $('#lblStrip').textContent = T.strip;
    const label = { ar: T.vAr, tr: T.vTr, dua: T.vDua };
    for (const b of document.querySelectorAll('#segTampil button')) b.lastChild.textContent = label[b.dataset.v];
    const labelBaca = { qari: T.bQari, tr: T.bTr, dua: T.bDua };
    for (const b of document.querySelectorAll('#segBaca button')) b.lastChild.textContent = labelBaca[b.dataset.v];
    const [meta, qari, bahasa] = await Promise.all([json('meta.json'), json('qari.json'), json('bahasa.json')]);
    S.meta = meta; S.bahasa = bahasa; S.qari = qari.qari; S.bawaanQari = qari.bawaan;
    for (const x of S.qari) S.qmap.set(x.id, x);
    let n = 0;
    for (const m of S.meta.surah) { S.kum.push(n); n += m.ayat; }
    const [a, b] = JUZ ? rentangJuz(JUZ) : [1, 604];
    // mode tampilan & bacaan (alamat ?tampil= & ?baca= lebih dulu, lalu pilihan yang diingat); sampul NFT selalu mushaf Arab
    const pilih = (nama, sah2, d) => { const v = q.get(nama) || muat(nama, d); return sah2.includes(v) ? v : d; };
    S.tampil = SAMPUL ? 'ar' : pilih('tampil', ['ar', 'tr', 'dua'], 'ar');
    S.baca = SAMPUL ? 'qari' : pilih('baca', ['qari', 'tr', 'dua'], 'qari');
    // halaman ganjil selalu di kanan seperti mushaf Madinah: juz yang dimulai di halaman ganjil mendapat daftar isi di kiri pembuka
    bangunDaun();
    $('#judul').textContent = JUZ ? `الجُزْءُ ${URUTAN[JUZ - 1]} · Juz ${JUZ}` : 'القُرْآنُ الكَرِيمُ · Al-Qur\'an';
    document.title = JUZ ? `Al-Qur'an · Juz ${JUZ}` : "Al-Qur'an · 30 Juz";
    const opsi = (sel, list) => { for (const [v, t] of list) { const o = document.createElement('option'); o.value = String(v); o.textContent = t; sel.appendChild(o); } };
    isiPilQari();
    opsi($('#pilBahasa'), S.bahasa.map((x) => [x.kode, x.label]));
    opsi($('#pilJuz'), S.meta.juz.filter((x) => !JUZ || x.n === JUZ).map((x) => [x.n, `${T.juz} ${x.n}`]));
    isiPilSurat(JUZ || 1);
    opsi($('#pilHal'), Array.from({ length: b - a + 1 }, (_, i) => [a + i, `${T.hal} ${a + i}`]));
    const qr = q.get('qari') || muat('qari2', S.bawaanQari);
    $('#pilQari').value = S.qmap.has(qr) ? qr : S.bawaanQari;
    const kodeAsal = { ar: 'ar-muyassar', tr: 'tr', fr: 'fr', de: 'de', es: 'es', ru: 'ru', bn: 'bn', zh: 'zh', hi: 'hi', fa: 'fa', ur: 'ur', ms: 'ms' }[(navigator.language || 'en').slice(0, 2)];
    const pilihBahasa = q.get('bahasa') || muat('bahasa', ID ? 'id' : kodeAsal ?? 'en');
    $('#pilBahasa').value = S.bahasa.some((x) => x.kode === pilihBahasa) ? pilihBahasa : 'en';
    $('#otomatis').checked = muat('otomatis', '1') === '1';
    // layar pendek (mis. pemutar OpenSea): lembar didahulukan — terjemah tertutup sampai dibuka (pilihan diingat)
    if (SAMPUL || muat('tr', innerHeight < 760 ? '0' : '1') === '0') $('#terjemah').classList.add('tutup');
    segarkanMode();
    if (adaTts()) speechSynthesis.getVoices();
    document.body.classList.add('diam');
    $('#gulung').setAttribute('aria-label', T.dokSembunyi); $('#gulung').title = T.dokSembunyi;
    if (!SAMPUL && muat('dok', '1') === '0') gulungDok(true);
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('diam')));
    ukur();
    hidupkanLangit();
    pasangKontrol();
    const kunciAyat = /^\d{1,3}:\d{1,3}$/.test(q.get('ayat') ?? '') ? q.get('ayat') : /^\d{1,3}$/.test(q.get('surat') ?? '') ? `${q.get('surat')}:1` : null;
    if (sah(kunciAyat) && S.daun.some((d) => halDari(d) === halAyat(kunciAyat))) S.target = kunciAyat;
    const awal = S.target ? halAyat(S.target) : Number(q.get('p')) || (SAMPUL ? 0 : Number(muat(`p${JUZ}`, 0)));
    await tampil(awal ? keDaun(awal) : 0);
    if (document.fonts?.ready) await document.fonts.ready;
    pasSemua();
    document.body.classList.remove('memuat');
    if (!SAMPUL && $('#kitab').classList.contains('tanpa-sisi') && muat('geser', '0') !== '1') { simpan('geser', '1'); setTimeout(() => kabar(T.geser, 3800), 900); }
    document.body.dataset.siap = '1';
  }
  mulai().catch((e) => { document.body.classList.remove('memuat'); const p = document.createElement('p'); p.className = 'galat'; p.textContent = `Gagal memuat: ${e.message}`; document.body.appendChild(p); });
})();
