import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alamat, periksaPeta } from '../peta-cek.mjs';

const xml = (urls) => `<?xml version="1.0"?><urlset>${urls.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`;

test('alamat reads every loc, also with &amp;', () => {
  assert.deepEqual(alamat(xml(['https://axto.io/', 'https://axto.io/a/?x=1&amp;y=2'])), ['https://axto.io/', 'https://axto.io/a/?x=1&y=2']);
  assert.deepEqual(alamat('<urlset></urlset>'), []);
});

test('a sitemap whose pages all answer 200 has no errors', async () => {
  const peta = xml(['https://axto.io/', 'https://axto.io/en/']);
  const ambil = async (url) => (url.endsWith('/sitemap.xml') ? { status: 200, text: async () => peta } : { status: 200, text: async () => '' });
  assert.deepEqual(await periksaPeta('https://axto.io/', { ambil, jeda: 0 }), { jumlah: 2, galat: [] });
});

test('403, 5xx, redirects, a missing page and a dropped connection are all reported; a page that recovers on the second ask is not', async () => {
  const urls = ['https://axto.io/a/', 'https://axto.io/b/', 'https://axto.io/c/', 'https://axto.io/d/', 'https://axto.io/e/', 'https://axto.io/f/'];
  const status = { 'https://axto.io/a/': 403, 'https://axto.io/b/': 503, 'https://axto.io/c/': 301, 'https://axto.io/d/': 404 };
  let kali = 0;
  const ambil = async (url) => {
    if (url.endsWith('/sitemap.xml')) return { status: 200, text: async () => xml(urls) };
    if (url === 'https://axto.io/e/') throw new Error('reset');
    if (url === 'https://axto.io/f/') { kali += 1; return { status: kali === 1 ? 502 : 200 }; }
    return { status: status[url] ?? 404 };
  };
  const { jumlah, galat } = await periksaPeta('https://axto.io', { ambil, jeda: 0, serentak: 3 });
  assert.equal(jumlah, 6);
  assert.deepEqual(galat.map((g) => [g.url.split('/')[3], g.status]).sort(), [['a', 403], ['b', 503], ['c', 301], ['d', 404], ['e', 0]]);
  assert.equal(kali, 2);
});

test('a sitemap that cannot be read is an error', async () => {
  const r = await periksaPeta('https://axto.io', { ambil: async () => ({ status: 500, text: async () => '' }), jeda: 0 });
  assert.equal(r.jumlah, 0);
  assert.equal(r.galat[0].status, 500);
});
