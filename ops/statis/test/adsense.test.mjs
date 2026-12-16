// AdSense axto.io (owner, 16 Dec 2026): one ads.txt line AdSense verifies the site from, the meta tag on every page, the loader
// only on pages that are indexed, and no app-ads.txt on the site (the app lines belong to the apps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';
import { ADSENSE, ADS_BARIS } from '../adsense.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });
const hitung = (teks, re) => (teks.match(re) || []).length;

test('the AdSense line, the meta tag on every page, the loader on indexed pages only', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-adsense-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1', nama: 'Flagship', simbol: 'AXF', total: 50, karya: [1, 2].map((i) => karya('flagship-odyssey', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    // the line the owner gave, character for character; nothing else in the file; no app-ads.txt
    assert.equal(ADSENSE, 'ca-pub-5928074389292014');
    assert.equal(ADS_BARIS, 'google.com, pub-5928074389292014, DIRECT, f08c47fec0942fa0');
    assert.equal(baca('ads.txt'), 'google.com, pub-5928074389292014, DIRECT, f08c47fec0942fa0\n');
    assert.equal(existsSync(join(KELUAR, 'app-ads.txt')), false, 'the app lines are not served from the website');

    // indexed pages: exactly one meta tag and one loader, both inside <head>
    for (const p of ['index.html', 'en/index.html', 'collections/index.html', 'works/flagship-odyssey/1/index.html']) {
      const h = baca(p);
      assert.match(h, /<meta name="robots" content="index,follow/, `${p} is indexed`);
      assert.equal(hitung(h, /name="google-adsense-account" content="ca-pub-5928074389292014"/g), 1, `${p}: one meta tag`);
      assert.equal(hitung(h, /adsbygoogle\.js\?client=ca-pub-5928074389292014/g), 1, `${p}: one loader`);
      assert.ok(h.indexOf('adsbygoogle.js') < h.indexOf('</head>'), `${p}: the loader is in <head>`);
      assert.deepEqual([...new Set(h.match(/pub-\d{16}/g))], ['pub-5928074389292014'], `${p}: no other account`);
    }

    // pages kept out of the index carry the meta tag but never the loader (ads never sit on error or placeholder pages)
    for (const p of ['404.html', 'works/flagship-odyssey/21/index.html', 'en/works/flagship-odyssey/21/index.html']) {
      const h = baca(p);
      assert.match(h, /noindex,follow/, `${p} is not indexed`);
      assert.equal(hitung(h, /name="google-adsense-account"/g), 1, `${p}: the meta tag`);
      assert.equal(hitung(h, /adsbygoogle/g), 0, `${p}: no loader`);
    }
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
