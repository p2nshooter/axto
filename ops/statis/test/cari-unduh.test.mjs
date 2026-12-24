// NFT search across the museum and the high-resolution download button (owner, 24 Dec 2026: "tombol download gambar ...
// resolusi tinggi, dan ada pencarian NFT nya").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';
import { cocokkan, rata } from '../cari-klien.mjs';
import { hargaHalaman, namaBerkas, ukuranUnduh } from '../unduh-klien.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const KONTRAK = '0xd43CEa9A11003C35c1231658dC076395fC781991';
const contoh = () => ({ dibuat: '2026-12-23', situs: [{ domain: '1th.my.id', brand: 'AURELITH', tagline: 'The Eternal Museum of Digital Art', identitas: 'Museum seni digital.', mahakarya: 'AURELITH IMPERIAL COLLECTION', palet: { utama: '#c9a24a', aksen: '#5b2a86' },
  galeri: [{ nama: 'Orlunea Gallery', tema: 'Classical Digital Masterworks' }, ...Array.from({ length: 9 }, (_, x) => ({ nama: `Galeri${x} Gallery`, tema: 't' }))], kontrak: KONTRAK,
  karya: [
    { n: 5, galeri: 1, aula: 1, urut: 6, tempat: { galeri: 'Orlunea Gallery', tema: 'Classical Digital Masterworks', aula: 'Aula Orlunea 01' }, judul: 'Aula Orlunea 01 · No. 0000006', cerita: { judul_id: 'Senja di Istana Emas', judul_en: 'Dusk at the Golden Palace', narasi_id: 'Cahaya senja jatuh di pilar emas istana.', narasi_en: 'Dusk light falls on the golden pillars of the palace.', sifat: { gaya: 'oil on canvas', palet: 'gold, purple', suasana: 'calm', era: 'baroque', subjek: 'palace' }, dilukis: '2026-12-22T10:00:00Z' } },
    { n: 1000000001, mahakarya: 1, tempat: { galeri: 'AURELITH IMPERIAL COLLECTION', tema: null, aula: 'AURELITH IMPERIAL COLLECTION' }, judul: 'AURELITH IMPERIAL COLLECTION No. 001', cerita: { judul_id: 'Mahkota', judul_en: 'The Crown', narasi_id: '', narasi_en: '', sifat: null } },
  ] }] });


test('search matches every word in title or description, ignoring case and accents, title first', () => {
  const d = [{ j: 'Senja di Istana Emas', d: 'Cahaya senja', u: '/a/' }, { j: 'Mahkota', d: 'Istana senja yang sunyi', u: '/b/' }, { j: 'Laut', d: 'ombak', u: '/c/' }];
  assert.equal(rata('Café ÉLAN'), 'cafe elan');
  assert.deepEqual(cocokkan(d, 'senja istana').map((w) => w.u), ['/a/', '/b/']);
  assert.deepEqual(cocokkan(d, 'LAUT').map((w) => w.u), ['/c/']);
  assert.deepEqual(cocokkan(d, 'senja gunung'), []);
  assert.deepEqual(cocokkan(d, '   '), []);
});

test('download size: small pictures are enlarged to 2,400 px, large ones kept; a clean file name', () => {
  assert.deepEqual(ukuranUnduh(1200, 800), { w: 2400, h: 1600, besar: true });
  assert.deepEqual(ukuranUnduh(4000, 3000), { w: 4000, h: 3000, besar: false });
  assert.equal(namaBerkas('Senja di Istana Émas', 'jpg'), 'Senja-di-Istana-Emas-AXTO.jpg');
  assert.equal(namaBerkas('', 'webp'), 'axto-AXTO.webp');
});

test('the price of a work is read from its structured data, so a $10M work gets no download button', () => {
  const doc = (ld) => ({ querySelectorAll: () => [{ textContent: JSON.stringify(ld) }] });
  assert.equal(hargaHalaman(doc({ '@graph': [{ '@type': 'VisualArtwork', offers: { '@type': 'Offer', price: 25000000 } }] })), 25000000);
  assert.equal(hargaHalaman(doc({ '@type': 'WebPage' })), null);
});

test('the search page, its menu link and the index of every work page in both languages', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-cari-'));
  const SIMPAN = mkdtempSync(join(tmpdir(), 'axto-cari-simpan-'));
  const arsip = join(SIMPAN, 'src');
  try {
    mkdirSync(join(arsip, 'karya', '1th.my.id'), { recursive: true });
    writeFileSync(join(arsip, 'koleksi.json'), JSON.stringify(contoh()));
    for (const f of ['5.webp', '5-k.webp', '1000000001.webp']) writeFileSync(join(arsip, 'karya', '1th.my.id', f), 'RIFF');
    execFileSync('tar', ['-czf', join(SIMPAN, 'k.tar.gz'), '-C', arsip, '.']);
    process.env.DUNIA_ARSIP_UJI = join(SIMPAN, 'k.tar.gz');
    const { muatDunia: muat } = await import(`../dunia.mjs?uji=${Date.now()}`);
    const dunia = await muat({ KELUAR, SIMPAN, arsip: join(SIMPAN, 'k.tar.gz') });
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    await bangun({ katalog: { koleksi: [] }, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {}, jaringan: {}, dunia });
    const baca = (p) => readFileSync(join(KELUAR, p, 'index.html'), 'utf8');
    const cari = baca('cari');
    assert.match(cari, /data-cari="\/cari-id\.json"/);
    assert.match(cari, /<input type="search"/);
    assert.match(baca('en/cari'), /data-cari="\/cari-en\.json"/);
    assert.match(baca(''), /href="\/cari\/"/, 'the menu leads to the search');
    const id = JSON.parse(readFileSync(join(KELUAR, 'cari-id.json'), 'utf8'));
    const en = JSON.parse(readFileSync(join(KELUAR, 'cari-en.json'), 'utf8'));
    const k = id.find((w) => w.u === '/paviliun/aurelith/5/');
    assert.ok(k, 'the pavilion work is in the index');
    assert.match(k.j, /Senja di Istana Emas/);
    assert.ok(en.some((w) => w.u === '/en/paviliun/aurelith/5/' && /Dusk at the Golden Palace/.test(w.j)));
    assert.ok(id.every((w) => w.u && w.j), 'every entry has a title and an address');
    assert.ok(!id.some((w) => w.u === '/cari/' || w.u === '/paviliun/'), 'only work pages are indexed');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
    rmSync(SIMPAN, { recursive: true, force: true });
  }
});
