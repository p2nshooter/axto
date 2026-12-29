// AdSense axto.io (owner, 16 Dec 2026): one ads.txt line AdSense verifies the site from, the meta tag on every page, the loader
// only on pages that are indexed, and no app-ads.txt on the site (the app lines belong to the apps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

    // the store's Google verification tag (owner, 29 Dec 2026), exactly as given: in the <head> of both home pages, nowhere else
    const TAG = '<meta name="google-site-verification" content="7lSU5ANu8WVa4ciYnQccqnYqQX634Qqi-6PasrXMQ-A" />';
    for (const p of ['index.html', 'en/index.html']) {
      const h = baca(p);
      assert.equal(h.split(TAG).length - 1, 1, `${p}: one verification tag`);
      assert.ok(h.indexOf(TAG) > h.indexOf('<head>') && h.indexOf(TAG) < h.indexOf('</head>'), `${p}: the tag is in <head>`);
    }
    for (const p of ['404.html', 'collections/index.html']) assert.ok(!baca(p).includes('google-site-verification'), `${p}: no verification tag`);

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

// The pages AdSense asks for (owner, 23 Dec 2026: „menu2 persyaratan buat AdSense … tambahin yg lain biar di Terima AdSense“):
// about, contact, terms, privacy, cookies and disclaimer, in both languages, indexed, linked from every page's footer, in the
// sitemap; the privacy and cookie pages disclose Google's advertising cookies and where to opt out of personalised ads.
test('the policy pages AdSense asks for, linked from every footer, with the Google ad-cookie disclosure', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-kebijakan-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1', nama: 'Flagship', simbol: 'AXF', total: 50, karya: [1, 2].map((i) => karya('flagship-odyssey', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');
    const HALAMAN = ['about/', 'contact/', 'terms/', 'privacy/', 'cookies/', 'disclaimer/'];

    for (const pre of ['', 'en/']) {
      for (const j of HALAMAN) {
        const h = baca(`${pre}${j}index.html`);
        assert.match(h, /<meta name="robots" content="index,follow/, `${pre}${j} is indexed`);
        assert.match(h, /<h1[^>]*>/, `${pre}${j} has its heading`);
      }
      // every page's footer links all six
      for (const p of ['index.html', 'collections/index.html', 'privacy/index.html']) {
        const kaki = baca(`${pre}${p}`).split('<footer')[1] ?? '';
        for (const j of HALAMAN) assert.ok(kaki.includes(`href="/${pre}${j}"`), `${pre}${p}: footer links ${j}`);
      }
      // the advertising disclosure the AdSense program policies ask for, and the opt-out links
      for (const j of ['privacy/', 'cookies/']) {
        const h = baca(`${pre}${j}index.html`);
        assert.match(h, /href="https:\/\/adssettings\.google\.com\/"/, `${pre}${j}: Google Ads Settings`);
        assert.match(h, /href="https:\/\/www\.aboutads\.info\/choices\/"/, `${pre}${j}: aboutads.info`);
        assert.match(h, pre ? /Third-party vendors, including Google, use cookies to serve ads/ : /Penyedia pihak ketiga, termasuk Google, memakai cookie untuk menayangkan iklan/);
        assert.doesNotMatch(h, /show no third-party ads|tidak menampilkan iklan pihak ketiga/);
      }
      assert.match(baca(`${pre}contact/index.html`), /mailto:salam@axto\.dev/);
      assert.match(baca(`${pre}terms/index.html`), new RegExp(`href="/${pre}buyback/"`));
      // the AXTO commitment (owner, 23 Dec 2026): smart contracts, buyback funds, the 24-hour cashier, 2036 and 100 years
      for (const p of ['index.html', 'about/index.html']) {
        const h = baca(`${pre}${p}`);
        assert.match(h, pre ? /The AXTO Commitment/ : /Komitmen AXTO/, `${pre}${p}: commitment`);
        assert.match(h, pre ? /executed entirely by smart contracts on the Base network/ : /dijalankan sepenuhnya oleh smart contract di jaringan Base/);
        assert.match(h, pre ? /in real time/ : /secara real time/);
        assert.match(h, pre ? /24 hours a day/ : /24 jam sehari/);
        assert.match(h, /2036/);
        assert.match(h, pre ? /100 years/ : /100 tahun/);
      }
    }
    const peta = readdirSync(KELUAR).filter((f) => /^sitemap.*\.xml$/.test(f)).map((f) => baca(f)).join('\n');
    for (const j of ['contact/', 'terms/', 'cookies/', 'disclaimer/']) assert.ok(peta.includes(`https://axto.io/${j}`), `sitemap: ${j}`);
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
