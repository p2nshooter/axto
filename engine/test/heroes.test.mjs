/** AXTO Heroes: 10 jt karya dalam 34 koleksi (per 300 rb), unik, harga $1.000–$100.000 menurut kelangkaan, SVG beranimasi. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HERO_COLS, HEROES_TOTAL, heroDna, heroSvg, heroMetadata, heroContractMetadata, heroTokenInfo, heroPlayerHtml, ruangTema } from '../src/heroes.js';
import { tokenInfo, osCol, nextToken } from '../src/opensea.js';
import { BANDS } from '../src/editions.js';

test('34 koleksi: 33 × 300.000 + 1 × 100.000 = 10.000.000 karya; kunci & simbol unik', () => {
  assert.equal(HERO_COLS.length, 34);
  assert.equal(HERO_COLS.reduce((a, c) => a + c.works, 0), HEROES_TOTAL);
  assert.ok(HERO_COLS.slice(0, 33).every((c) => c.works === 300_000));
  assert.equal(HERO_COLS[33].works, 100_000);
  assert.equal(new Set(HERO_COLS.map((c) => c.key)).size, 34);
  assert.equal(new Set(HERO_COLS.map((c) => c.symbol)).size, 34);
  assert.equal(new Set(HERO_COLS.map((c) => c.name)).size, 34);
  for (const c of HERO_COLS) assert.ok(ruangTema(c.theme) >= 10 * c.works, `${c.key}: ruang sifat cukup besar`);
});

test('unik: 20.000 karya pertama koleksi I berbeda semua kombinasi sifatnya', () => {
  const seen = new Set();
  for (let k = 1; k <= 20_000; k += 1) seen.add(heroDna('heroes-1', k).idx.join('.'));
  assert.equal(seen.size, 20_000);
});

test('kelangkaan & harga: tier sesuai persentil, harga di BANDS $1.000–$100.000', () => {
  const n = {};
  for (let k = 1; k <= 20_000; k += 1) {
    const d = heroDna('heroes-7', k);
    n[d.tier] = (n[d.tier] ?? 0) + 1;
    assert.ok(BANDS[d.rank].price.includes(d.priceUsd));
    assert.ok(d.priceUsd >= 1000 && d.priceUsd <= 100_000);
  }
  assert.ok(n.Classic > 9000 && n.Classic < 11_000, JSON.stringify(n));
  assert.ok(n.Masterpiece > 200 && n.Masterpiece < 700, JSON.stringify(n));
  assert.equal(heroDna('heroes-1', 0), null);
  assert.equal(heroDna('heroes-1', 300_001), null);
  assert.equal(heroDna('heroes-34', 100_001), null);
  assert.ok(heroDna('heroes-34', 100_000));
});

test('SVG beranimasi: ciri pemilik (kopiah/syal/janggut), tanpa NaN/undefined, ringan', () => {
  for (const c of HERO_COLS) {
    for (const k of [1, 2, Math.ceil(c.works / 2), c.works]) {
      const s = heroSvg(c.key, k);
      assert.match(s, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.ok(s.endsWith('</svg>'));
      assert.doesNotMatch(s, /NaN|undefined|null/);
      assert.match(s, /<animate/);
      assert.match(s, /id="scf"/, 'syal tenun bergaris');
      assert.ok(s.length < 60_000, `${c.key} #${k}: ${s.length} B`);
    }
  }
});

test('metadata OpenSea, contractURI 2,5%, info listing', () => {
  const m = heroMetadata('heroes-2', 42, 'https://axto.io');
  assert.equal(m.image, 'https://axto.io/heroes/heroes-2/42.svg');
  assert.equal(m.animation_url, 'https://axto.io/heroes/heroes-2/42'); // pemutar mandiri (disalin OpenSea ke CDN-nya)
  const pemutar = heroPlayerHtml('heroes-2', 42);
  assert.deepEqual((pemutar.match(/https?:\/\/[a-z0-9.-]+/gi) || []).filter((u) => !/w3\.org/.test(u)), [], 'pemutar Heroes tanpa alamat luar');
  assert.ok(pemutar.includes('<svg'), 'SVG tersemat');
  assert.ok(m.attributes.some((a) => a.trait_type === 'Price (USD)' && a.value === heroDna('heroes-2', 42).priceUsd));
  assert.ok(m.attributes.some((a) => a.trait_type === 'Series' && a.value === 'Space Voyagers'));
  const cm = heroContractMetadata('heroes-2');
  assert.equal(cm.seller_fee_basis_points, 250);
  const i = tokenInfo('heroes-2', 42);
  assert.deepEqual(i, heroTokenInfo('heroes-2', 42));
  assert.equal(i.supply, 1);
  assert.equal(nextToken('heroes-2', 42), null);
  assert.equal(osCol('heroes-34').works, 100_000);
  assert.equal(tokenInfo('heroes-2', 300_001), null);
});
