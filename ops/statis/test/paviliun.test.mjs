// The Pavilion of Nine Worlds (owner, 23 Dec 2026): the works of the former th websites shown at axto.io, each world a
// gallery with its halls, every work with its picture, story, traits, its own contract and a buy button for that contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { aulaDunia, metadataKarya, muatDunia, rapikan, slugDunia } from '../dunia.mjs';
import { dataBeliDunia, SEL } from '../dunia-klien.mjs';
import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const KONTRAK = '0xd43CEa9A11003C35c1231658dC076395fC781991';
const contoh = () => ({ dibuat: '2026-12-23', situs: [{ domain: '1th.my.id', brand: 'AURELITH', tagline: 'The Eternal Museum of Digital Art', identitas: 'Museum seni digital.', mahakarya: 'AURELITH IMPERIAL COLLECTION', palet: { utama: '#c9a24a', aksen: '#5b2a86' },
  galeri: [{ nama: 'Orlunea Gallery', tema: 'Classical Digital Masterworks' }, ...Array.from({ length: 9 }, (_, x) => ({ nama: `Galeri${x} Gallery`, tema: 't' }))], kontrak: KONTRAK,
  karya: [
    { n: 5, galeri: 1, aula: 1, urut: 6, tempat: { galeri: 'Orlunea Gallery', tema: 'Classical Digital Masterworks', aula: 'Aula Orlunea 01' }, judul: 'Aula Orlunea 01 · No. 0000006', cerita: { judul_id: 'Senja di Istana Emas', judul_en: 'Dusk at the Golden Palace', narasi_id: 'Cahaya senja jatuh di pilar emas istana.', narasi_en: 'Dusk light falls on the golden pillars of the palace.', sifat: { gaya: 'oil on canvas', palet: 'gold, purple', suasana: 'calm', era: 'baroque', subjek: 'palace' }, dilukis: '2026-12-22T10:00:00Z' } },
    { n: 1000000001, mahakarya: 1, tempat: { galeri: 'AURELITH IMPERIAL COLLECTION', tema: null, aula: 'AURELITH IMPERIAL COLLECTION' }, judul: 'AURELITH IMPERIAL COLLECTION No. 001', cerita: { judul_id: 'Mahkota', judul_en: 'The Crown', narasi_id: '', narasi_en: '', sifat: null } },
  ] }] });

test('calldata of the world contracts: beli / beliEth for one number', () => {
  assert.equal(SEL.beli, '17a2403e');
  assert.equal(SEL.beliEth, 'ca74e1ce');
  const d = dataBeliDunia(5, false);
  assert.equal(d, `0x17a2403e${(32).toString(16).padStart(64, '0')}${'1'.padStart(64, '0')}${'5'.padStart(64, '0')}`);
  assert.ok(dataBeliDunia(1000000001, true).startsWith('0xca74e1ce'));
});

test('each world is one gallery; its th galleries become halls, the Masterpieces a hall of their own', () => {
  const [s] = rapikan(contoh());
  assert.equal(s.slug, 'aurelith');
  assert.equal(slugDunia('ASTRAVERA'), 'astravera');
  const aula = aulaDunia(s);
  assert.deepEqual(aula.map((a) => a.nama), ['AURELITH IMPERIAL COLLECTION', 'Aula Orlunea']);
  assert.equal(s.kontrak, KONTRAK);
  const m = metadataKarya(s, s.karya[0]);
  assert.equal(m.image, 'https://axto.io/media/dunia/aurelith/5.webp');
  assert.match(m.description, new RegExp(KONTRAK));
  assert.ok(m.attributes.some((a) => a.trait_type === 'Style' && a.value === 'oil on canvas'));
});

test('the pavilion, the world, the hall and the work pages; menu link; no class wording, no branch sites', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-paviliun-'));
  const SIMPAN = mkdtempSync(join(tmpdir(), 'axto-paviliun-simpan-'));
  const arsip = join(SIMPAN, 'src');
  try {
    mkdirSync(join(arsip, 'karya', '1th.my.id'), { recursive: true });
    writeFileSync(join(arsip, 'koleksi.json'), JSON.stringify(contoh()));
    for (const f of ['5.webp', '5-k.webp', '1000000001.webp']) writeFileSync(join(arsip, 'karya', '1th.my.id', f), 'RIFF');
    execFileSync('tar', ['-czf', join(SIMPAN, 'k.tar.gz'), '-C', arsip, '.']);
    process.env.DUNIA_ARSIP_UJI = join(SIMPAN, 'k.tar.gz');
    const { muatDunia: muat } = await import(`../dunia.mjs?uji=${Date.now()}`);
    const dunia = await muat({ KELUAR, SIMPAN, arsip: join(SIMPAN, 'k.tar.gz') });
    assert.equal(dunia.dunia.length, 1);
    assert.ok(existsSync(join(KELUAR, 'media', 'dunia', 'aurelith', '5.webp')));
    assert.ok(existsSync(join(KELUAR, 'media', 'dunia', 'aurelith', '1000000001-k.webp')), 'a missing thumbnail falls back to the picture');
    assert.ok(existsSync(join(KELUAR, 'media', 'dunia', 'aurelith', '5.json')));

    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    await bangun({ katalog: { koleksi: [] }, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {}, jaringan: {}, dunia });
    const baca = (p) => readFileSync(join(KELUAR, p, 'index.html'), 'utf8');
    const pav = baca('paviliun');
    assert.match(pav, /Paviliun Sembilan Dunia/);
    assert.match(pav, /href="\/paviliun\/aurelith\/"/);
    assert.match(baca('en/paviliun'), /The Pavilion of Nine Worlds/);
    const dun = baca('paviliun/aurelith');
    assert.match(dun, /Aula Orlunea/);
    assert.match(dun, /AURELITH IMPERIAL COLLECTION/);
    assert.match(baca('paviliun/aurelith/orlunea'), /Senja di Istana Emas/);
    const k = baca('paviliun/aurelith/5');
    assert.match(k, /<h1 class="foil">Senja di Istana Emas<\/h1>/);
    assert.match(k, new RegExp(`<div class="beli-dunia" data-kontrak="${KONTRAK}" data-nomor="5" data-lang="id">`));
    assert.match(k, /Cahaya senja jatuh/);
    assert.match(k, /<small>Gaya<\/small><b>oil on canvas<\/b>/);
    assert.match(k, new RegExp(`basescan\\.org/token/${KONTRAK}\\?a=5`));
    assert.match(baca('en/paviliun/aurelith/5'), /Dusk at the Golden Palace/);
    for (const p of ['paviliun', 'paviliun/aurelith', 'paviliun/aurelith/5']) {
      const h = baca(p);
      assert.doesNotMatch(h, /Kelas I|per kelas|1\.000\.000 karya/i, `${p}: no class wording`);
      assert.doesNotMatch(h, /th\.my\.id/, `${p}: the former websites are not named`);
      assert.doesNotMatch(h, /beli-kas|Buyback guarantee|Jaminan buyback/, `${p}: no buyback on these works`);
    }
    assert.match(baca(''), /href="\/paviliun\/"/, 'the menu leads to the pavilion');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
    rmSync(SIMPAN, { recursive: true, force: true });
  }
});
