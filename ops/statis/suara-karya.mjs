/**
 * The voice of every masterpiece (owner, 8 Dec 2026: "setiap mahakarya semuanya punya voice yg berbeda di setiap NFT nya").
 *
 * Every living masterpiece on axto.io gets its own sound, drawn live in the browser with Web Audio (no audio files, no
 * network): a soundscape of its hall (garden, engines, forest, ocean, deep space, odyssey), a melody in its own key, mode
 * and tempo, a singing voice with its own vowels, and a note of its own for every tile touched. Nothing is shared between
 * two works: within a hall the key and mode come straight from the work's number, so no two works can sound alike.
 *
 *   rancang(aula, nomor, preset)   the work's sound as plain numbers (used by the page and by the tests)
 *   sisipkan(html, aula, nomor, v) the build step: removes a player's old sound button and adds this voice
 *   (in the browser)               reads <script data-k data-n data-p> and adds a sound button to the player's toolbar
 */

const KELUARGA_AULA = { 'art-nature': 'taman', vehicles: 'kendaraan', 'wild-earth': 'hutan', 'ocean-worlds': 'samudra', cosmos: 'kosmos', 'flagship-odyssey': 'odise' };
const KENDARAAN = {
  motor: 'mesin', mesin: 'mesin', diesel: 'mesin', balap: 'mesin', konstruksi: 'mesin',
  jet: 'turbin', roket: 'turbin', baling: 'baling', rotor: 'baling', drone: 'baling',
  kereta: 'rel', uap: 'rel', angin: 'angin', layar: 'angin', balon: 'angin', sepeda: 'angin', kayuh: 'angin',
  ombak: 'air', sonar: 'air', sirene: 'sirene',
};
// twelve modes: pentatonic major/minor, dorian, hijaz, lydian, mixolydian, aeolian, phrygian, hirajoshi, ionian,
// minor blues and hungarian minor
const TANGGA = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 5, 7, 9, 10], [0, 1, 4, 5, 7, 8, 10], [0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10],
  [0, 2, 3, 5, 7, 8, 10], [0, 1, 3, 5, 7, 8, 10], [0, 2, 3, 7, 8], [0, 2, 4, 5, 7, 9, 11], [0, 3, 5, 6, 7, 10], [0, 2, 3, 6, 7, 8, 11]];
const VOKAL = { a: [730, 1090, 2440], e: [530, 1840, 2480], i: [390, 1990, 2550], o: [570, 840, 2410], u: [440, 1020, 2240] };
const AKAR_AULA = { taman: 55, kendaraan: 50, hutan: 52, samudra: 48, kosmos: 45, odise: 47 };

function benih(s) { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function acakDari(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The work's sound as plain numbers. Within one hall, work n has key (n−1) mod 12 and a mode that differs for every
 *  work sharing that key, so the first 144 works of a hall can never share key and mode. */
export function rancang(aula, nomor, preset = '') {
  const keluarga = KELUARGA_AULA[aula] || 'kosmos';
  const n = Math.max(1, Math.floor(Number(nomor) || 1));
  const r = acakDari(benih(`${aula}#${n}`));
  const i = n - 1, kunci = i % 12, mode = (Math.floor(i / 12) + 7 * kunci) % 12;
  const tangga = TANGGA[mode];
  const akar = AKAR_AULA[keluarga] + kunci;
  const tempo = Math.round(52 + r() * 48);
  const panjang = 8 + Math.floor(r() * 7);
  const vokal = Object.keys(VOKAL);
  let d = Math.floor(r() * tangga.length);
  const motif = Array.from({ length: panjang }, (_, k) => {
    d = Math.max(0, Math.min(tangga.length * 2, d + Math.round((r() - 0.5) * 4)));
    return { d, ketuk: r() < 0.3 ? 2 : 1, diam: k > 0 && r() < 0.18, suara: r() < 0.55 ? 'vokal' : 'alat', v: vokal[Math.floor(r() * vokal.length)] };
  });
  const jenis = keluarga === 'kendaraan' ? (KENDARAAN[preset] || ['mesin', 'turbin', 'baling', 'rel', 'angin', 'air', 'sirene'][i % 7]) : keluarga;
  return {
    aula, nomor: n, keluarga, jenis, preset: String(preset || ''), kunci, mode, akar, tangga, tempo, motif,
    warna: { gelombang: ['sine', 'triangle', 'sawtooth', 'square'][Math.floor(r() * 4)], fm: 1 + Math.floor(r() * 4) + (r() < 0.5 ? 0.5 : 0), indeks: 20 + r() * 180, saring: 900 + r() * 2600, gema: 0.22 + r() * 0.4, umpan: 0.25 + r() * 0.3, vibrato: 4 + r() * 2.5 },
    latar: { laju: 0.4 + r() * 1.6, nada: r(), periode: 5 + r() * 8, rapat: 0.3 + r() * 0.7, putaran: 30 + r() * 80 },
  };
}

/** The build step for one living page: the old sound button goes (its engine is never started) and this voice comes in. */
export function sisipkan(html, aula, nomor, versi = '') {
  const preset = (/PRESETNAMA="([a-z]*)"/.exec(html) || [])[1] || '';
  const tanpaTombol = html.replace(/<button id="bs"[^>]*>[\s\S]*?<\/button>/, '');
  const tag = `<script src="/suara-karya.js${versi ? `?v=${versi}` : ''}" data-k="${String(aula).replace(/[^a-z0-9-]/g, '')}" data-n="${Number(nomor) | 0}" data-p="${preset}" defer></script>`;
  return tanpaTombol.includes('</body>') ? tanpaTombol.replace('</body>', `${tag}</body>`) : tanpaTombol + tag;
}

// ── in the browser ───────────────────────────────────────────────────────────────────────────────────────────────
function jalankan(el) {
  const R = rancang(el.dataset.k, el.dataset.n, el.dataset.p);
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const nadaKe = (d, okt = 0) => hz(R.akar + 12 * okt + R.tangga[d % R.tangga.length] + 12 * Math.floor(d / R.tangga.length));
  const acak = acakDari(benih(`${R.aula}#${R.nomor}#hidup`));
  let AC = null, M = null, GEMA = null, NB = null, nyala = false, waktuBerikut = 0, langkah = 0;
  const jadwal = [];

  const gn = (v) => { const g = AC.createGain(); g.gain.value = v; return g; };
  const osc = (tipe, f) => { const o = AC.createOscillator(); o.type = tipe; o.frequency.value = f; o.start(); return o; };
  const saring = (tipe, f, q = 0.8) => { const b = AC.createBiquadFilter(); b.type = tipe; b.frequency.value = f; b.Q.value = q; return b; };
  const derau = () => { const s = AC.createBufferSource(); s.buffer = NB; s.loop = true; s.start(); return s; };
  const lfo = (param, laju, dalam, tipe = 'sine') => { const o = osc(tipe, laju), g = gn(dalam); o.connect(g); g.connect(param); };
  const ke = (...n) => { for (let k = 0; k < n.length - 1; k += 1) n[k].connect(n[k + 1]); };
  const sesekali = (fn, ms, peluang = 1) => jadwal.push(setInterval(() => { if (nyala && AC.state === 'running' && acak() < peluang) fn(AC.currentTime); }, ms));
  const kirim = (node, basah = 0.35) => { node.connect(M); const s = gn(basah); node.connect(s); s.connect(GEMA); };

  // short sounds
  function letup(t0, f, { tipe = 'sine', dur = 0.4, vol = 0.12, glide = 1, basah = 0.4 } = {}) {
    const o = AC.createOscillator(), g = gn(0);
    o.type = tipe; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f * glide), t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); kirim(g, basah); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function lonceng(t0, f, vol = 0.09) { [1, 2.76, 5.4].forEach((p, k) => letup(t0, f * p, { dur: 1.6 / (k + 1), vol: vol / (k + 1.4), basah: 0.55 })); }
  function hembus(t0, f, dur, vol, q = 1.4) {
    const s = AC.createBufferSource(), b = saring('bandpass', f, q), g = gn(0);
    s.buffer = NB; ke(s, b, g); kirim(g, 0.25);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  /** the singing voice: a buzzing source through three vowel resonances, with vibrato */
  function nyanyi(t0, f, v, dur) {
    const o = AC.createOscillator(), vib = AC.createOscillator(), vg = gn(f * 0.012), g = gn(0);
    o.type = 'sawtooth'; o.frequency.value = f; vib.frequency.value = R.warna.vibrato; vib.connect(vg); vg.connect(o.frequency);
    const [f1, f2, f3] = VOKAL[v] || VOKAL.a;
    [[f1, 9, 1], [f2, 11, 0.6], [f3, 13, 0.35]].forEach(([fr, q, a]) => { const b = saring('bandpass', fr, q), ga = gn(a); o.connect(b); b.connect(ga); ga.connect(g); });
    kirim(g, 0.45);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.16, t0 + 0.12); g.gain.setValueAtTime(0.16, t0 + Math.max(0.15, dur - 0.2)); g.gain.linearRampToValueAtTime(0, t0 + dur + 0.25);
    o.start(t0); vib.start(t0); o.stop(t0 + dur + 0.3); vib.stop(t0 + dur + 0.3);
  }
  /** the work's instrument: FM pluck in its own colour */
  function petik(t0, f, dur = 0.9, vol = 0.11) {
    const c = AC.createOscillator(), m = AC.createOscillator(), mi = gn(R.warna.indeks), g = gn(0), b = saring('lowpass', R.warna.saring, 0.7);
    c.type = R.warna.gelombang === 'square' ? 'triangle' : R.warna.gelombang; c.frequency.value = f; m.frequency.value = f * R.warna.fm;
    m.connect(mi); mi.connect(c.frequency); ke(c, b, g); kirim(g, 0.4);
    mi.gain.setValueAtTime(R.warna.indeks, t0); mi.gain.exponentialRampToValueAtTime(1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    c.start(t0); m.start(t0); c.stop(t0 + dur + 0.05); m.stop(t0 + dur + 0.05);
  }

  // the hall's soundscape, shaped by the work's own numbers
  const L = R.latar;
  const LATAR = {
    taman() { // garden: breeze, birds, distant bells
      const w = derau(), b = saring('bandpass', 700 + 500 * L.nada, 0.6), g = gn(0.035); ke(w, b, g, M); lfo(b.frequency, 0.07 * L.laju, 350); lfo(g.gain, 0.05, 0.015);
      const burung = 1800 + 2200 * L.nada;
      sesekali((t) => { const k = 2 + Math.floor(acak() * 4); for (let j = 0; j < k; j += 1) letup(t + j * 0.13, burung * (0.85 + acak() * 0.4), { dur: 0.09 + acak() * 0.1, vol: 0.035, glide: acak() < 0.5 ? 1.35 : 0.7, basah: 0.3 }); }, 1400 / L.laju, 0.55);
      sesekali((t) => lonceng(t, nadaKe(R.tangga.length + Math.floor(acak() * R.tangga.length), 1), 0.05), 5200, 0.4);
    },
    hutan() { // forest: crickets, frogs, wind in the canopy
      const w = derau(), b = saring('bandpass', 5200 + 1500 * L.nada, 6), g = gn(0); ke(w, b, g, M); lfo(g.gain, 14 + 22 * L.nada, 0.025, 'square');
      const daun = derau(), bd = saring('lowpass', 420, 0.5), gd = gn(0.03); ke(daun, bd, gd, M); lfo(gd.gain, 0.06, 0.02);
      const katak = 110 + 120 * L.nada;
      sesekali((t) => { letup(t, katak, { dur: 0.11, vol: 0.09, glide: 1.5, basah: 0.2 }); letup(t + 0.16, katak * 1.06, { dur: 0.1, vol: 0.07, glide: 1.4, basah: 0.2 }); }, 2600 / L.laju, 0.5);
    },
    samudra() { // ocean: swell, whale song, bubbles
      const w = derau(), b = saring('lowpass', 500, 0.7), g = gn(0.06); ke(w, b, g, M); lfo(b.frequency, 1 / L.periode, 380); lfo(g.gain, 1 / L.periode, 0.045);
      sesekali((t) => { const f = nadaKe(Math.floor(acak() * R.tangga.length), -1); letup(t, f, { dur: 2.6 + acak() * 2, vol: 0.06, glide: acak() < 0.5 ? 1.5 : 0.62, basah: 0.7 }); }, 7000, 0.6);
      sesekali((t) => { for (let j = 0; j < 4; j += 1) letup(t + j * 0.07, 500 + acak() * 900, { dur: 0.05, vol: 0.02, glide: 2.2, basah: 0.2 }); }, 1900 / L.laju, 0.45);
    },
    kosmos() { // deep space: drones in the work's key, twinkles, a pulsar
      [[-24, 'sine', 0.05], [-12 + R.tangga[2 % R.tangga.length], 'triangle', 0.025], [-12, 'sine', 0.03]].forEach(([s, tipe, v], k) => { const o = osc(tipe, hz(R.akar + s)), b = saring('lowpass', 900, 0.5), g = gn(v); ke(o, b, g); kirim(g, 0.5); lfo(o.detune, 0.03 + k * 0.02, 9); });
      sesekali((t) => letup(t, nadaKe(R.tangga.length * 2 + Math.floor(acak() * R.tangga.length), 1), { dur: 1.4, vol: 0.03, basah: 0.85 }), 1600 / L.laju, 0.6);
      const nadi = 60000 / (40 + L.putaran);
      sesekali((t) => hembus(t, 2500 + 1500 * L.nada, 0.04, 0.03, 4), nadi);
    },
    odise() { // odyssey: a slow orchestral swell and distant drums
      [0, 2, 4].forEach((d, k) => { const o = osc('sawtooth', nadaKe(d, -1)), b = saring('lowpass', 700 + 400 * L.nada, 0.6), g = gn(0.018); ke(o, b, g); kirim(g, 0.5); lfo(g.gain, 0.05 + k * 0.013, 0.012); lfo(o.detune, 0.1, 6); });
      sesekali((t) => { letup(t, 90, { dur: 1.2, vol: 0.18, glide: 0.45, basah: 0.3 }); hembus(t, 160, 0.25, 0.05, 0.8); }, (60000 / R.tempo) * 8, 0.85);
    },
    kendaraan() { // the vehicle's own machine, then a horn in the work's key now and then
      const J = {
        mesin() { const f = 30 + L.putaran * 0.7, o = osc('sawtooth', f), b = saring('lowpass', 380 + 500 * L.nada, 1.2), g = gn(0.06); ke(o, b, g, M); lfo(g.gain, f / 2, 0.035, 'square'); lfo(o.frequency, 0.06 * L.laju, f * 0.18); const s = osc('sine', f / 2), gs = gn(0.05); ke(s, gs, M); },
        turbin() { const w = derau(), b = saring('bandpass', 500 + 700 * L.nada, 0.9), g = gn(0.05); ke(w, b, g, M); const o = osc('sine', 1200 + 1800 * L.nada), go = gn(0.012); ke(o, go, M); lfo(o.frequency, 0.04 * L.laju, 300); lfo(b.frequency, 0.05, 200); },
        baling() { const w = derau(), b = saring('lowpass', 260 + 300 * L.nada, 0.8), g = gn(0.02); ke(w, b, g, M); lfo(g.gain, 8 + 18 * L.nada, 0.03, 'square'); const o = osc('triangle', 55 + 40 * L.nada), go = gn(0.03); ke(o, go, M); },
        rel() { const ketukan = 60000 / R.tempo; sesekali((t) => { hembus(t, 1800, 0.06, 0.07, 2); hembus(t + 0.11, 1500, 0.06, 0.05, 2); }, ketukan); sesekali((t) => hembus(t, 300 + 200 * L.nada, 0.5, 0.05, 0.7), ketukan * 2, 0.7); const o = osc('sine', 48), g = gn(0.03); ke(o, g, M); },
        angin() { const w = derau(), b = saring('bandpass', 600 + 600 * L.nada, 0.5), g = gn(0.05); ke(w, b, g, M); lfo(b.frequency, 0.08 * L.laju, 400); lfo(g.gain, 0.1, 0.03); sesekali((t) => { for (let j = 0; j < 6; j += 1) hembus(t + j * 0.09, 4200, 0.02, 0.02, 6); }, 1500 / L.laju, 0.5); },
        air() { LATAR.samudra(); sesekali((t) => letup(t, 1150 + 300 * L.nada, { dur: 1.4, vol: 0.05, basah: 0.8 }), 4300, 0.8); },
        sirene() { const o = osc('sine', 650 + 250 * L.nada), g = gn(0.025); ke(o, g); kirim(g, 0.4); lfo(o.frequency, 0.25 * L.laju, 180, 'triangle'); },
      };
      (J[R.jenis] || J.mesin)();
      sesekali((t) => { const f = nadaKe(Math.floor(acak() * 3)); [1, 1.5].forEach((p) => letup(t, f * p, { tipe: 'square', dur: 0.5, vol: 0.025, basah: 0.3 })); }, 9000, 0.5);
    },
  };

  // the melody: the work's motif at its own tempo, sung or played
  function pengatur() {
    if (!nyala || AC.state !== 'running') return;
    const ketuk = 60 / R.tempo;
    while (waktuBerikut < AC.currentTime + 0.25) {
      const m = R.motif[langkah % R.motif.length];
      const dur = m.ketuk * ketuk;
      if (!m.diam) { const f = nadaKe(m.d, R.keluarga === 'kosmos' || R.keluarga === 'samudra' ? 0 : 1); if (m.suara === 'vokal') nyanyi(waktuBerikut, f / 2, m.v, dur * 1.4); else petik(waktuBerikut, f, dur * 1.2); }
      waktuBerikut += dur;
      langkah += 1;
      if (langkah % R.motif.length === 0) waktuBerikut += ketuk * (2 + Math.floor(acak() * 4)); // a breath between phrases
    }
  }

  function mulai() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      AC = new C();
      NB = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const data = NB.getChannelData(0);
      for (let k = 0; k < data.length; k += 1) data[k] = Math.random() * 2 - 1;
      const kompres = AC.createDynamicsCompressor();
      M = gn(0); ke(M, kompres, AC.destination);
      GEMA = AC.createDelay(2); GEMA.delayTime.value = R.warna.gema;
      const umpan = gn(R.warna.umpan), redam = saring('lowpass', 2200, 0.5);
      ke(GEMA, redam, umpan, GEMA); redam.connect(M);
      (LATAR[R.keluarga] || LATAR.kosmos)();
      waktuBerikut = AC.currentTime + 0.3;
      jadwal.push(setInterval(pengatur, 60));
    }
    AC.resume();
    nyala = true;
    M.gain.setTargetAtTime(0.55, AC.currentTime, 0.6);
  }
  function henti() { nyala = false; if (AC) { M.gain.setTargetAtTime(0, AC.currentTime, 0.15); setTimeout(() => { if (!nyala) AC.suspend(); }, 500); } }

  // the button in the player's toolbar
  const IKON_MATI = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>';
  const IKON_NYALA = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>';
  const ui = document.getElementById('ui');
  const tb = document.createElement('button');
  tb.id = 'bsx'; tb.type = 'button'; tb.setAttribute('aria-label', 'sound on / off');
  const gambar = () => { tb.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${nyala ? IKON_NYALA : IKON_MATI}</svg>`; tb.setAttribute('aria-pressed', String(nyala)); };
  gambar();
  if (ui) ui.append(tb);
  let ingat = '';
  try { ingat = localStorage.getItem('axto-suara') || ''; } catch {}
  tb.addEventListener('click', (e) => { e.stopPropagation(); if (nyala) { henti(); ingat = 'mati'; } else { mulai(); ingat = 'nyala'; } try { localStorage.setItem('axto-suara', ingat); } catch {} gambar(); });
  // the sound wakes with the visitor's first touch (browsers allow sound only after one), unless they switched it off
  const sentuhPertama = (e) => { if (e.target === tb) return; removeEventListener('pointerdown', sentuhPertama, true); removeEventListener('keydown', sentuhPertama, true); if (ingat !== 'mati' && !nyala) { mulai(); gambar(); } };
  addEventListener('pointerdown', sentuhPertama, true);
  addEventListener('keydown', sentuhPertama, true);
  // every tile answers a touch with a note of its own: where it sits in the canvas picks the note
  const kanvas = document.querySelector('canvas');
  let awal = null;
  kanvas?.addEventListener('pointerdown', (e) => { awal = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  kanvas?.addEventListener('pointerup', (e) => {
    if (!nyala || !awal || Math.hypot(e.clientX - awal.x, e.clientY - awal.y) > 8 || performance.now() - awal.t > 350) return;
    const lebar = kanvas.clientWidth || 1, tinggi = kanvas.clientHeight || 1;
    const d = Math.floor((e.clientX / lebar) * R.tangga.length) + R.tangga.length * Math.floor((1 - e.clientY / tinggi) * 2.99);
    const t = AC.currentTime, f = nadaKe(Math.max(0, d), 1);
    ({ taman: () => lonceng(t, f), hutan: () => letup(t, f, { tipe: 'triangle', dur: 0.35, vol: 0.12, basah: 0.2 }), samudra: () => letup(t, f, { dur: 0.6, vol: 0.1, glide: 0.6 }), kosmos: () => lonceng(t, f * 2, 0.06), odise: () => petik(t, f / 2, 1.2, 0.13), kendaraan: () => letup(t, f, { tipe: 'square', dur: 0.25, vol: 0.05 }) }[R.keluarga] || (() => petik(t, f)))();
  });
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend(); else if (nyala) AC.resume(); });
}

if (typeof document !== 'undefined') {
  const el = document.currentScript || document.querySelector('script[data-k][data-n]');
  if (el?.dataset?.k) jalankan(el);
}
