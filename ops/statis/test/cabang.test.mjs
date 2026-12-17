// The 15 branch websites (owner, 17 Dec 2026: „link domain cabang aktifin, biar sekali klik langsung ke link partner“):
// every one is built as plain static files with the same menu as axto.io and axto.my.id, links the whole network with
// itself marked, and carries no wallet address, no secret and no wording that promises something "soon".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { AULA, AULA_BUKA, KASIR, bangunSitus, kontrakTerbit, proyek } from '../../cabang/bangun.mjs';
import { CABANG, INDUK } from '../jaringan.mjs';

const KONTRAK_PUBLIK = new Set([
  '0xa9c94851F7eF17217326287DC7827966e4d14d55', // AXTO coin
  '0xEEE2D4616d6Ec9Ad03B29A6E4AefdDca7e71c8f1', // AxtoLelang
].map((a) => a.toLowerCase()));
const DILARANG = /segera dibuka|opens soon|pemesanan dibuka|ordering opens|beli-os|data-pesan|dipesan melalui Portal Member|reserved through the Member Portal/i;

test('every branch domain has its own Pages project and a kind of site', () => {
  assert.equal(CABANG.length, 15);
  assert.deepEqual(new Set(CABANG), new Set([...AULA, 'auctions.my.id', ...KASIR]));
  assert.equal(AULA.length, 10);
  assert.equal(AULA_BUKA, 'nfts.my.id');
  const p = CABANG.map(proyek);
  assert.equal(new Set(p).size, 15);
  for (const x of p) assert.match(x, /^axto-[a-z0-9]+$/);
  assert.equal(proyek('nfts.my.id'), 'axto-nfts');
  assert.equal(proyek('acquisition.my.id'), 'axto-acquisition');
});

test('only valid public contract addresses are read from the published files', () => {
  const k = kontrakTerbit();
  for (const a of [...Object.values(k.aula), k.lelang, k.kas].filter(Boolean)) assert.match(a, /^0x[0-9a-fA-F]{40}$/);
  for (const d of Object.keys(k.aula)) assert.ok(AULA.includes(d), d);
});

test('each branch website: both languages, icons, robots, sitemap, 404 — one-click links to the whole network', async () => {
  const akar = mkdtempSync(join(tmpdir(), 'cabang-'));
  const nfts = '0x168f8CbE11946786B5915Ed3401bfb7Ac81c0546';
  const kontrak = { aula: { [AULA_BUKA]: nfts }, lelang: '0xEEE2D4616d6Ec9Ad03B29A6E4AefdDca7e71c8f1', kas: null };
  try {
    for (const d of CABANG) {
      const keluar = join(akar, d);
      const nama = await bangunSitus(d, keluar, { kontrak });
      assert.match(nama, /^AXTO /, d);
      for (const f of ['index.html', 'en/index.html', '404.html', 'robots.txt', 'sitemap.xml', '_headers']) assert.ok(existsSync(join(keluar, f)), `${d}/${f}`);
      const id = readFileSync(join(keluar, 'index.html'), 'utf8');
      const en = readFileSync(join(keluar, 'en/index.html'), 'utf8');
      assert.match(id, /<html lang="id">/);
      assert.match(en, /<html lang="en">/);
      assert.match(id, new RegExp(`<link rel="canonical" href="https://${d.replace(/\./g, '\\.')}/">`));
      assert.match(en, new RegExp(`<link rel="canonical" href="https://${d.replace(/\./g, '\\.')}/en/">`));
      for (const h of [id, en]) {
        // the network: both homes and every other branch website are links; this one is marked as the current page
        for (const x of INDUK) assert.ok(h.includes(`href="https://${x}/"`), `${d} → ${x}`);
        for (const x of CABANG.filter((c) => c !== d)) assert.ok(h.includes(`<a href="https://${x}/" rel="noopener">`), `${d} → ${x}`);
        assert.ok(h.includes(`<a href="https://${d}/" aria-current="page">`), `${d} marks itself`);
        assert.ok(!h.includes('class="persiapan"'), `${d}: no card left in preparation`);
        // the same menu cards as axto.io and axto.my.id, and a working menu button
        assert.match(h, /<nav class="menu" id="menu">/);
        assert.match(h, /id="menu-buka"/);
        assert.match(h, /href="https:\/\/axto\.io\/(en\/)?collections\/"/);
        assert.doesNotMatch(h, DILARANG, d);
        const alamat = (h.match(/0x[0-9a-fA-F]{40}/g) ?? []).map((a) => a.toLowerCase());
        for (const a of alamat) assert.ok(KONTRAK_PUBLIK.has(a) || a === nfts.toLowerCase(), `${d}: only contract addresses, found ${a}`);
      }
      const peta = readFileSync(join(keluar, 'sitemap.xml'), 'utf8');
      assert.ok(peta.includes(`<loc>https://${d}/</loc>`) && peta.includes(`<loc>https://${d}/en/</loc>`), d);
      assert.match(readFileSync(join(keluar, 'robots.txt'), 'utf8'), new RegExp(`Sitemap: https://${d.replace(/\./g, '\\.')}/sitemap\\.xml`));
    }
    // nfts.my.id is the one NFT website that takes AXTO; the others send buyers there
    const buka = readFileSync(join(akar, AULA_BUKA, 'index.html'), 'utf8');
    assert.ok(buka.includes(nfts) && buka.includes('id="galeri"') && buka.includes('Cara Membeli'));
    const tutup = readFileSync(join(akar, '1th.my.id', 'index.html'), 'utf8');
    assert.ok(tutup.includes(`href="https://${AULA_BUKA}/"`) && !tutup.includes('id="galeri"') && !tutup.includes('Cara Membeli'));
    // the auction house shows its contract; the Cashier doors say they are ready to serve for 50 years
    assert.ok(readFileSync(join(akar, 'auctions.my.id', 'index.html'), 'utf8').includes('0xEEE2D4616d6Ec9Ad03B29A6E4AefdDca7e71c8f1'));
    for (const d of KASIR) {
      const h = readFileSync(join(akar, d, 'index.html'), 'utf8');
      assert.ok(h.includes('Siap melayani 50 tahun.') && h.includes('href="https://axto.io/kasir/"'), d);
    }
  } finally {
    rmSync(akar, { recursive: true, force: true });
  }
});
