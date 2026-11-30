import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JUDUL, TEMA, JUMLAH, PETAK, mahakarya, periksaKode, pemainHtml, metadataMahakarya, MAKS_MIKRO } from '../../engine/src/mahakarya.js';
import { susunPesan, SKEMA, kreditHabis, tulisKarya } from '../mesin.mjs';
import { hamming } from '../mutu.mjs';
import { CONTOH } from '../contoh.mjs';

test('50 judul unik, 10 tema × 5, 100.000 petak', () => {
  assert.equal(JUDUL.length, JUMLAH);
  assert.equal(new Set(JUDUL.map((j) => j[0])).size, 50);
  assert.equal(new Set(JUDUL.map((j) => j[1])).size, 50);
  assert.equal(TEMA.length, 10);
  assert.equal(PETAK, 100_000);
  assert.equal(mahakarya(1).tema.key, 'living-art');
  assert.equal(mahakarya(50).tema.key, 'historical');
  assert.equal(mahakarya(0), null);
  assert.equal(mahakarya(51), null);
});

test('pemeriksa kode menolak jalan pintas berbahaya & teks', () => {
  assert.equal(periksaKode(CONTOH.makro, 4500), null);
  assert.equal(periksaKode(CONTOH.mikro, MAKS_MIKRO), null);
  for (const buruk of ['fetch("x")', 'const top = 1;', 'g.fillText("A",0,0)', 'while(true){}', 'for(;;){}', 'Math.random()', 'g.canvas.width=1', 'eval("1")', 'const a = `x`;', 'return </script>', 'new Array(3)', 'document.cookie', 'g.drawImage(x,0,0)', 'g.setTransform(1,0,0,1,0,0)', 'const é = 1;']) {
    assert.ok(periksaKode(buruk, 4500), `harus ditolak: ${buruk}`);
  }
});

test('pemutar: HTML lengkap, kode seni tersisip, tanpa teks di karya', () => {
  const h = pemainHtml(CONTOH);
  assert.match(h, /^<!doctype html>/);
  assert.ok(h.includes(CONTOH.mikro));
  assert.ok(!/fillText|strokeText/.test(h));
  assert.throws(() => pemainHtml({ ...CONTOH, mikro: 'fetch(1)' }));
});

test('metadata ERC-721: gambar, animation_url, harga per seri, 1/1, bahasa Inggris saja', () => {
  const m = metadataMahakarya(7, { ...CONTOH, deskripsi_en: 'A', deskripsi_id: 'B', teknik: 'x' }, 'https://axto.io');
  assert.equal(m.name, 'Crystal Colossus');
  assert.equal(m.image, 'https://axto.io/mahakarya/img/7.png');
  assert.equal(m.animation_url, 'https://axto.io/mahakarya/play/7');
  assert.ok(m.attributes.some((a) => a.trait_type === 'Price (USD)' && a.value === 25_000)); // seri I: $25k (pemilik, 1 Des 2026)
  assert.ok(m.attributes.some((a) => a.trait_type === 'Edition' && a.value === '1 of 1'));
  assert.ok(!m.description.includes('B') && !m.attributes.some((a) => /Indonesian/.test(a.trait_type)), 'tanpa teks Indonesia');
  // foto nyata versi 2: URL gambar & pemutar membawa ?v=2 agar OpenSea memuat ulang
  const v2 = metadataMahakarya(7, { ...CONTOH, deskripsi_en: 'A', versi: 2, foto: { utama: '07-utama0.jpg' } }, 'https://axto.io', 5);
  assert.equal(v2.image, 'https://axto.io/mahakarya5/img/7.png?v=2');
  assert.equal(v2.name, 'Eye of the Helix');
  assert.ok(v2.attributes.some((a) => a.trait_type === 'Price (USD)' && a.value === 1_000_000));
  for (const [s, h] of [[2, 50_000], [3, 100_000], [4, 500_000]]) assert.ok(metadataMahakarya(1, null, 'https://axto.io', s).attributes.some((a) => a.trait_type === 'Price (USD)' && a.value === h));
});

test('foto nyata: 2.750 prompt unik untuk 5 seri, tanpa teks/logo, deskripsi bahasa Inggris', async () => {
  const F = await import('../foto.mjs');
  const semua = new Set();
  for (const s of [1, 2, 3, 4, 5]) for (let n = 1; n <= 50; n += 1) { semua.add(F.promptFoto(s, n, 'utama')); for (let i = 0; i < F.LEMBAR; i += 1) semua.add(F.promptFoto(s, n, 'lembar', i)); }
  assert.equal(semua.size, 5 * 50 * (1 + F.LEMBAR));
  for (const p of semua) assert.match(p, /no text, no letters, no logo, no watermark/);
  assert.match(F.deskripsiFoto(4, 1), /^Blue Whale Ascending — Series IV — Ocean Worlds/);
  assert.equal(F.jenisGambar(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))[1], 'jpg');
  assert.equal(F.jenisGambar(Buffer.from('nope')), null);
});

test('prompt: judul, tema, daftar karya lain, umpan balik penolakan', () => {
  const s = susunPesan(31, [{ n: 1, en: 'X', teknik: 'fbm sun', palet: ['#000000'] }], { alasan: 'mikro lambat', makro: 'a', mikro: 'b' });
  assert.match(s, /Arabesque of Endless Light/);
  assert.match(s, /Islamic Calligraphy/);
  assert.match(s, /#1 "X": fbm sun/);
  assert.match(s, /mikro lambat/);
  assert.deepEqual(SKEMA.required.sort(), ['deskripsi_en', 'deskripsi_id', 'makro', 'mikro', 'palet', 'teknik']);
});

test('kredit habis dikenali; panggilan API memakai streaming + fallback + JSON schema', async () => {
  assert.ok(kreditHabis({ status: 402 }));
  assert.ok(kreditHabis({ status: 400, message: 'Your credit balance is too low' }));
  assert.ok(!kreditHabis({ status: 500 }));
  let params;
  const client = { beta: { messages: { stream: (p) => { params = p; return { finalMessage: async () => ({ stop_reason: 'end_turn', model: p.model, usage: { input_tokens: 1, output_tokens: 2 }, content: [{ type: 'text', text: JSON.stringify({ makro: 'return [0,0,0];', mikro: 'g.fillRect(0,0,s,s);', palet: ['#000000'], teknik: 't', deskripsi_en: 'e', deskripsi_id: 'i' }) }] }) }; } } } };
  const r = await tulisKarya(client, 3);
  assert.equal(r.hasil.teknik, 't');
  assert.equal(params.model, 'claude-fable-5-2');
  assert.deepEqual(params.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(params.output_config.format.type, 'json_schema');
  assert.equal(params.system[0].cache_control.type, 'ephemeral');
});

test('jarak Hamming sidik', () => {
  assert.equal(hamming('0000000000000000', '000000000000000f'), 4);
  assert.equal(hamming('ffffffffffffffff', 'ffffffffffffffff'), 0);
});

// Uji Chromium (dilewati bila Playwright tidak terpasang di mesin ini)
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { try { ({ chromium } = await import('playwright')); } catch { chromium = null; } }
test('pemeriksa mutu meloloskan karya contoh & pratinjau PNG 1600×1000', { skip: !chromium }, async () => {
  const { periksaMutu, pratinjau } = await import('../mutu.mjs');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    const r = await periksaMutu(p, CONTOH, []);
    assert.ok(r.stat.gerak > 0.9 && r.stat.warnaDekat > 0.9, JSON.stringify(r.stat));
    assert.match(r.dhash, /^[0-9a-f]{16}$/);
    const mirip = await periksaMutu(p, CONTOH, [{ n: 9, dhash: r.dhash }]);
    assert.equal(mirip.ok, false);
    assert.match(mirip.alasan, /terlalu mirip mahakarya #9/);
    const png = await pratinjau(p, CONTOH);
    assert.equal(png.readUInt32BE(16), 1600);
    assert.equal(png.readUInt32BE(20), 1000);
  } finally { await b.close(); }
});

test('mesin mandiri: 50 karya, kode aman, palet & deskripsi dua bahasa, parameter bergeser per percobaan', async () => {
  const { karyaMandiri } = await import('../mandiri.mjs');
  const kode = new Set();
  for (let n = 1; n <= 50; n += 1) {
    const k = karyaMandiri(n, 0);
    assert.equal(periksaKode(k.makro, 4500), null, `makro #${n}`);
    assert.equal(periksaKode(k.mikro, MAKS_MIKRO), null, `mikro #${n}`);
    assert.equal(k.palet.length, 5);
    assert.ok(k.deskripsi_id.length > 40 && k.deskripsi_en.length > 40);
    kode.add(k.makro);
    assert.notEqual(karyaMandiri(n, 1).makro, k.makro);
  }
  assert.equal(kode.size, 50, 'tidak ada dua lukisan besar dengan kode sama');
});

test('pemeriksa mutu meloloskan karya mandiri contoh dari 3 tema', { skip: !chromium }, async () => {
  const { periksaMutu } = await import('../mutu.mjs');
  const { karyaMandiri } = await import('../mandiri.mjs');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    const lain = [];
    for (const n of [7, 22, 38]) {
      const r = await periksaMutu(p, { n, ...karyaMandiri(n, 0) }, lain);
      assert.ok(r.ok, `#${n}: ${r.alasan}`);
      lain.push({ n, dhash: r.dhash });
    }
  } finally { await b.close(); }
});

test('lukis: detail klein-9b → dev → klein-4b → schnell TANPA seed/ukuran; utama dimulai FLUX.2 dev (uji nyata 30 Nov 2026)', async () => {
  const F = await import('../foto.mjs');
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50_000, 7)]);
  const panggil = [];
  const ai = async (model, f, multipart) => {
    panggil.push([model, Object.keys(f).sort().join(',')]);
    if (model !== F.MODEL_CADANGAN) throw new Error('500 sementara');
    assert.equal(multipart, false);
    assert.ok(!('seed' in f) && !('width' in f), 'schnell menolak seed/width');
    return jpg;
  };
  const r = await F.lukis('x', { w: 832, h: 832, seed: 5, ai, jeda: 1 });
  assert.equal(r.model, F.MODEL_CADANGAN);
  assert.deepEqual(panggil.map((p) => p[0]), [F.MODEL_CADANGAN_9B, F.MODEL_CADANGAN_9B, F.MODEL_DEV, F.MODEL_UTAMA, F.MODEL_CADANGAN]);
  const r2 = await F.lukis('x', { w: 832, h: 832, seed: 5, ai: async () => jpg, jeda: 1 });
  assert.equal(r2.model, F.MODEL_CADANGAN_9B);
  const r3 = await F.lukis('x', { w: 1344, h: 832, seed: 5, ai: async () => jpg, jeda: 1, utama: true });
  assert.equal(r3.model, F.MODEL_DEV, 'foto utama: FLUX.2 dev (mutu tertinggi)');
});
