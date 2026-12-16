import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KETERSEDIAAN, MATA_UANG, blokLd, lengkapiLd, periksaHtml, periksaLd } from '../skema.mjs';

const SKEMA = new URL('../skema.mjs', import.meta.url).pathname;
const karya = (offers) => ({ '@context': 'https://schema.org', '@graph': [{ '@type': 'VisualArtwork', name: 'Nº 1', image: 'https://axto.io/a.webp', offers }] });
const tawar = (o = {}) => ({ '@type': 'Offer', price: 25000, priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: 'https://opensea.io/assets/base/0x1/1', ...o });

test('an offer gets priceSpecification with the same price and currency', () => {
  const o = lengkapiLd(karya(tawar()))['@graph'][0].offers;
  assert.deepEqual(o.priceSpecification, { '@type': 'UnitPriceSpecification', price: 25000, priceCurrency: 'USD' });
  assert.equal(o.url, 'https://opensea.io/assets/base/0x1/1');
});

test('a missing availability becomes InStock, a bare keyword becomes the schema.org address', () => {
  const sedia = (o) => lengkapiLd(karya(o))['@graph'][0].offers.availability;
  assert.equal(sedia(tawar({ availability: undefined })), 'https://schema.org/InStock');
  assert.equal(sedia(tawar({ availability: 'PreOrder' })), 'https://schema.org/PreOrder');
  assert.equal(sedia(tawar({ availability: 'https://schema.org/SoldOut' })), 'https://schema.org/SoldOut');
});

test('a price in ETH is left out, a price in USDC is a price in USD', () => {
  assert.equal(lengkapiLd(karya(tawar({ price: 0.4, priceCurrency: 'ETH' })))['@graph'][0].offers, undefined);
  assert.equal(lengkapiLd(karya(tawar({ price: 0.4, priceCurrency: 'WETH' })))['@graph'][0].offers, undefined);
  const o = lengkapiLd(karya(tawar({ price: '120.5', priceCurrency: 'usdc' })))['@graph'][0].offers;
  assert.equal(o.price, 120.5);
  assert.equal(o.priceCurrency, 'USD');
});

test('an offer without a usable price is left out; a list of offers keeps the good ones', () => {
  assert.equal(lengkapiLd(karya(tawar({ price: undefined })))['@graph'][0].offers, undefined);
  assert.equal(lengkapiLd(karya(tawar({ price: 'n/a' })))['@graph'][0].offers, undefined);
  assert.equal(lengkapiLd(karya(tawar({ price: -1 })))['@graph'][0].offers, undefined);
  const l = lengkapiLd(karya([tawar(), tawar({ priceCurrency: 'ETH' })]))['@graph'][0].offers;
  assert.equal(l.length, 1);
});

test('completing is pure and does nothing the second time; nodes without offers stay as they are', () => {
  const asli = karya(tawar({ availability: undefined }));
  const salinan = structuredClone(asli);
  const sekali = lengkapiLd(asli);
  assert.deepEqual(asli, salinan);
  assert.deepEqual(lengkapiLd(sekali), sekali);
  const tanpa = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'AXTO', potentialAction: { '@type': 'SearchAction' } };
  assert.deepEqual(lengkapiLd(tanpa), tanpa);
});

test('everything lengkapiLd writes passes periksaLd', () => {
  for (const o of [tawar(), tawar({ availability: undefined }), tawar({ availability: 'PreOrder', price: '50000' }), tawar({ priceCurrency: 'usdc' })]) {
    assert.deepEqual(periksaLd(lengkapiLd(karya(o))), [], JSON.stringify(o));
  }
});

test('periksaLd names each thing an offer lacks', () => {
  const g = periksaLd(karya({ '@type': 'Offer', priceCurrency: 'ETH', url: 'http://x' }));
  assert.ok(g.some((x) => /price missing/.test(x)));
  assert.ok(g.some((x) => /ISO 4217/.test(x)));
  assert.ok(g.some((x) => /availability/.test(x)));
  assert.ok(g.some((x) => /priceSpecification/.test(x)));
  assert.ok(g.some((x) => /absolute https/.test(x)));
  assert.deepEqual(periksaLd(karya(tawar({ priceSpecification: { price: 25000, priceCurrency: 'USD' } }))), []);
  assert.ok(periksaLd({ '@context': 'https://schema.org', '@type': 'Product', name: 'x' }).some((x) => /Product without offers/.test(x)));
  assert.ok(periksaLd([]).length > 0);
});

test('the lists are the standards: USD in, ETH out; the ten availabilities of schema.org', () => {
  assert.ok(MATA_UANG.has('USD') && MATA_UANG.has('IDR') && MATA_UANG.has('EUR'));
  assert.ok(!MATA_UANG.has('ETH') && !MATA_UANG.has('USDC'));
  assert.equal(KETERSEDIAAN.size, 10);
});

const halaman = (ld) => `<!doctype html><html><head><title>x</title><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body></body></html>`;

test('blokLd and periksaHtml read the blocks of a page, also an invalid one', () => {
  assert.equal(blokLd(halaman({ a: 1 })).length, 1);
  assert.deepEqual(periksaHtml(halaman(lengkapiLd(karya(tawar())))), []);
  assert.ok(periksaHtml(halaman(karya(tawar()))).some((x) => /priceSpecification/.test(x)));
  assert.ok(periksaHtml('<script type="application/ld+json">{oops</script>').some((x) => /not valid JSON/.test(x)));
  assert.ok(periksaHtml(halaman({ '@type': 'WebSite' })).some((x) => /@context/.test(x)));
  assert.deepEqual(periksaHtml('<html><body>no data</body></html>'), []);
});

test('the command exits 0 for a clean site and 1 for a site with an error or without pages', () => {
  const akar = mkdtempSync(join(tmpdir(), 'skema-'));
  try {
    mkdirSync(join(akar, 'bagus', 'sub'), { recursive: true });
    writeFileSync(join(akar, 'bagus', 'index.html'), halaman(lengkapiLd(karya(tawar()))));
    writeFileSync(join(akar, 'bagus', 'sub', 'index.html'), halaman({ '@context': 'https://schema.org', '@type': 'WebSite' }));
    const baik = spawnSync(process.execPath, [SKEMA, join(akar, 'bagus')], { encoding: 'utf8' });
    assert.equal(baik.status, 0, baik.stdout);
    assert.match(baik.stdout, /2 pages, 0 with errors/);
    mkdirSync(join(akar, 'cacat'));
    writeFileSync(join(akar, 'cacat', 'index.html'), halaman(karya(tawar({ price: undefined }))));
    const buruk = spawnSync(process.execPath, [SKEMA, join(akar, 'cacat')], { encoding: 'utf8' });
    assert.equal(buruk.status, 1);
    assert.match(buruk.stdout, /price missing/);
    mkdirSync(join(akar, 'kosong'));
    assert.equal(spawnSync(process.execPath, [SKEMA, join(akar, 'kosong')], { encoding: 'utf8' }).status, 1);
  } finally { rmSync(akar, { recursive: true, force: true }); }
});
