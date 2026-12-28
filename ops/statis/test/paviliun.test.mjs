// The Pavilion of Nine Worlds (owner, 23–24 Dec 2026): the works of the former th websites shown at axto.io, each world a
// gallery with ten wings of ten halls and its Masterpieces, every work with its picture, story, traits read from the
// painting, sold through the Kas on the Atelier contract at $50,000 with the buyback programme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { HARGA_DUNIA, batasi, metadataKarya, rapikan, sayapDunia, sifatKarya, slugDunia, warnaHue } from '../dunia.mjs';
import { nomorPaviliun, BLOK_ATELIER, PAVILIUN_BLOK_AWAL, PAVILIUN_BLOK_AKHIR, MAKS } from '../kas-nomor.mjs';
import { katalogKas } from '../kas-katalog.mjs';
import { KARYA_KAS } from '../kas-jual.mjs';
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

test('Pavilion tokens on the Atelier contract: fixed by place, inside the contract, never in an Atelier gallery block', () => {
  assert.equal(nomorPaviliun(0, 5), 50_006);
  assert.equal(nomorPaviliun(0, 30_000_000), 53_001);
  assert.equal(nomorPaviliun(0, 1_000_000_001), 150_001);
  assert.equal(nomorPaviliun(8, 990_000_998), 957_999);
  assert.equal(nomorPaviliun(8, 1_000_000_100), 958_100);
  assert.equal(nomorPaviliun(0, 999), 0, 'number 999 within a hall has no token');
  assert.equal(nomorPaviliun(9, 5), 0);
  assert.ok(nomorPaviliun(8, 1_000_000_100) <= MAKS);
  for (const blok of Object.values(BLOK_ATELIER)) assert.ok(blok < PAVILIUN_BLOK_AWAL || blok > PAVILIUN_BLOK_AKHIR, `Atelier block ${blok} is outside the Pavilion range`);
  const semua = new Set();
  for (let w = 0; w < 9; w++) for (const n of [0, 998, 10_000_000, 990_000_998, 1_000_000_001, 1_000_000_100]) { const t = nomorPaviliun(w, n); assert.ok(!semua.has(t)); semua.add(t); }
  assert.match('paviliun/aurelith/1000000001', KARYA_KAS);
});

test('colours are named by hue, as a painter would', () => {
  const n = (r, g, b) => warnaHue(r, g, b)[1];
  assert.equal(n(96, 50, 140), 'Purple');
  assert.equal(n(20, 30, 90), 'Navy');
  assert.equal(n(200, 160, 60), 'Gold');
  assert.equal(n(110, 60, 30), 'Brown');
  assert.equal(n(180, 30, 30), 'Red');
  assert.equal(n(40, 150, 60), 'Green');
});

test('each world is one gallery of ten wings; its Masterpieces a room of their own; traits from the painting', () => {
  const [s] = rapikan(contoh());
  assert.equal(s.slug, 'aurelith');
  assert.equal(s.indeks, 0);
  assert.equal(slugDunia('ASTRAVERA'), 'astravera');
  const sy = sayapDunia(s);
  assert.deepEqual(sy.map((w) => w.nama), ['AURELITH IMPERIAL COLLECTION', 'Orlunea']);
  assert.deepEqual(sy[1].aula.map((a) => a.nama), ['Aula 01']);
  assert.equal(s.karya[0].token, 50_006);
  s.karya[0].ciri = { latar: ['Hitam', 'Black'], warna: [{ nama: ['Emas', 'Gold'] }, { nama: ['Ungu', 'Purple'] }], suhu: ['Hangat', 'Warm'], terang: ['Redup', 'Dim'], kontras: ['Seimbang', 'Balanced'], pekat: ['Kaya', 'Rich'], rasa: ['Akrab', 'Intimate'], getar: ['Teduh', 'Calm'] };
  const sf = Object.fromEntries(sifatKarya(s, s.karya[0], 0));
  assert.equal(sf.Rasa, 'Akrab');
  assert.equal(sf['Warna utama'], 'Emas');
  assert.equal(sf.Aula, 'Aula 01');
  assert.equal(sf['Tema sayap'], 'Classical Digital Masterworks');
  assert.equal(sf.Gaya, 'oil on canvas');
  assert.ok(sifatKarya(s, s.karya[0], 0).length >= 20, 'many traits');
  const m = metadataKarya(s, s.karya[0]);
  assert.equal(m.image, 'https://axto.io/media/dunia/aurelith/5.webp');
  assert.ok(m.attributes.some((a) => a.trait_type === 'Feel' && a.value === 'Intimate'));
  assert.ok(m.attributes.some((a) => a.trait_type === 'Style' && a.value === 'oil on canvas'));
  const kk = katalogKas({ dunia: [s], kas: '0x28EF28D982acA563a1939d02ed66e3226B8a548C' });
  const [kontrak, token, usd] = kk.jual.karya['paviliun/aurelith/5'];
  assert.match(kontrak, /^0x[0-9a-fA-F]{40}$/);
  assert.equal(token, 50_006);
  assert.equal(usd, HARGA_DUNIA);
  assert.equal(HARGA_DUNIA, 50_000);
  assert.ok(kk.berkas.some(([p]) => p === 'api/atelier/50006.json'));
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
    assert.match(dun, /Sayap Orlunea/);
    assert.match(dun, /AURELITH IMPERIAL COLLECTION/);
    assert.match(baca('paviliun/aurelith/orlunea'), /Senja di Istana Emas/);
    assert.match(baca('paviliun/aurelith/orlunea'), /Aula 01/);
    assert.match(dun, /<section class="denah-blok"><div class="grup-kepala muncul"><div><h2 class="foil">Denah galeri/, 'the floor plan stays visible under the filter');
    assert.match(dun, /Sayap Orlunea/);
    assert.match(dun, /\$50,000|\$50\.000/);
    const k = baca('paviliun/aurelith/5');
    assert.match(k, /<h1 class="foil">Senja di Istana Emas<\/h1>/);
    assert.match(k, /<div class="beli-kas" data-karya="paviliun\/aurelith\/5" data-kas="0x[0-9a-fA-F]{40}" data-galeri="0x[0-9a-fA-F]{40}" data-nomor="50006" data-lang="id">/);
    assert.doesNotMatch(k, /beli-dunia/, 'the old $10 box is gone');
    assert.match(k, /Buyback 46,5% bersih|Buyback 46\.5% bersih/);
    assert.match(k, /Cahaya senja jatuh/);
    assert.match(k, /<small>Gaya<\/small><b>oil on canvas<\/b>/);
    assert.match(k, /basescan\.org\/token\/0x[0-9a-fA-F]{40}\?a=50006/);
    assert.match(baca('en/paviliun/aurelith/5'), /Dusk at the Golden Palace/);
    for (const p of ['paviliun', 'paviliun/aurelith', 'paviliun/aurelith/5']) {
      const h = baca(p);
      assert.doesNotMatch(h, /Kelas I|per kelas|1\.000\.000 karya/i, `${p}: no class wording`);
      assert.doesNotMatch(h, /th\.my\.id/, `${p}: the former websites are not named`);
    }
    assert.match(baca(''), /href="\/paviliun\/"/, 'the menu leads to the pavilion');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
    rmSync(SIMPAN, { recursive: true, force: true });
  }
});

test('Pavilion cap: the oldest works stay on view, later ones wait', () => {
  const data = { situs: [{ domain: '1th.my.id', karya: [{ n: 1, cerita: { dilukis: '2026-12-27T10:00:00Z' } }, { n: 2, cerita: { dilukis: null } }] }, { domain: '2th.my.id', karya: [{ n: 1, cerita: { dilukis: '2026-12-26T10:00:00Z' } }, { n: 3, cerita: {} }] }] };
  const ada = batasi(data, () => true, 3);
  assert.deepEqual([ada('1th.my.id', 2), ada('2th.my.id', 3), ada('2th.my.id', 1), ada('1th.my.id', 1)], [true, true, true, false]);
  assert.equal(batasi(data, (d, n) => n !== 2, 3)('1th.my.id', 1), true, 'a work without its picture takes no place');
});
