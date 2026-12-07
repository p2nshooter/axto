/** The static site's only code path: token metadata, images and players for the on-chain collections. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { jawab, RUTE, beliOs } from '../fungsi.mjs';

const PUBLIK = fileURLToPath(new URL('../../../worker/public', import.meta.url));
const env = {
  ASSETS: {
    async fetch(req) {
      const p = new URL(req.url).pathname;
      try { return new Response(await readFile(PUBLIK + p), { status: 200 }); } catch { return new Response('not found', { status: 404 }); }
    },
  },
};
const minta = (p, h = {}) => jawab(new Request(`https://axto.io${p}`, { headers: h }), env);
const json = async (p) => { const r = await minta(p); assert.equal(r?.status, 200, p); return r.json(); };

test('metadata on-chain: token, edition, staking, heroes, kontrak', async () => {
  const t = await json('/api/token/time/10000123');
  assert.equal(t.image, 'https://axto.io/img/time/123.svg');
  assert.match(t.description, /Creator fee 2\.5% on every resale/);
  assert.ok((await json('/api/meta/quran/9')).name);
  assert.ok((await json('/api/edition/hadith/3')).properties.edition_size >= 1);
  assert.ok((await json('/api/token/stake/3')).name);
  assert.ok((await json('/api/token/heroes-1/42')).name);
  for (const k of ['time', 'one-quran', 'stake', 'heroes-1', 'g-time']) assert.ok((await json(`/api/contract/${k}`)).name, k);
});

test('gambar dan pemutar', async () => {
  for (const [p, jenis] of [['/img/time/123.svg', 'image/svg+xml'], ['/img/hadith/77.svg', 'image/svg+xml'], ['/play/quran/9', 'text/html'], ['/heroes/heroes-1/42.svg', 'image/svg+xml'], ['/img/one-quran/5.svg', 'image/svg+xml']]) {
    const r = await minta(p);
    assert.equal(r.status, 200, p);
    assert.match(r.headers.get('content-type'), new RegExp(jenis.replace('+', '\\+')), p);
    assert.doesNotMatch(await r.text(), /ipfs|filebase|pinata|storacha|cloudflare|github/i, p);
  }
});

test('tautan lama menuju halaman karya; yang lain kembali ke berkas statis', async () => {
  assert.equal((await minta('/en/nft/time/123')).headers.get('location'), 'https://axto.io/en/galleries/time/token/?id=123');
  assert.equal((await minta('/en/heroes/1/42')).headers.get('location'), 'https://axto.io/en/galleries/heroes-1/token/?id=42');
  assert.equal((await minta('/en/verify/quran/5')).headers.get('location'), 'https://axto.io/en/galleries/quran/token/?id=5');
  assert.equal((await minta('/api/token/time/0')).status, 404);
  assert.equal(await minta('/api/tidak-ada'), null);
  assert.ok(RUTE.every((r) => r.startsWith('/') && r.endsWith('/*')));
});

test('beli dari listing: hanya kontrak yang terlisting saat build, masukan dibatasi', async () => {
  const kirim = (b) => beliOs(new Request('https://axto.io/api/beli/os', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }), env);
  const r = await kirim({ kontrak: `0x${'a'.repeat(40)}`, id: '1', wallet: `0x${'1'.repeat(40)}` });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).alasan, 'bukan-koleksi-axto');
  assert.equal((await (await kirim('x'.repeat(2000))).json()).alasan, 'masukan');
  assert.equal((await kirim({ kontrak: 'x' })).headers.get('cache-control'), 'private, no-store');
});
