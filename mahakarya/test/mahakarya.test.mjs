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

test('metadata ERC-721: gambar, animation_url, harga $1.000.000, 1/1', () => {
  const m = metadataMahakarya(7, { ...CONTOH, deskripsi_en: 'A', deskripsi_id: 'B', teknik: 'x' }, 'https://axto.io');
  assert.equal(m.name, 'Crystal Colossus');
  assert.equal(m.image, 'https://axto.io/mahakarya/img/7.png');
  assert.equal(m.animation_url, 'https://axto.io/mahakarya/play/7');
  assert.ok(m.attributes.some((a) => a.trait_type === 'Price (USD)' && a.value === 1_000_000));
  assert.ok(m.attributes.some((a) => a.trait_type === 'Edition' && a.value === '1 of 1'));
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
