/** The On OpenSea list: only active listings, cheapest per token, AXTO collections only, drawn on this site where possible. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bacaListing, petaToken, cetakan, hargaTeks } from '../opensea.mjs';

const K1 = `0x${'a'.repeat(40)}`; // seed contract (a museum hall)
const K2 = `0x${'b'.repeat(40)}`; // generative collection found through the creator account
const KC = `0x${'c'.repeat(40)}`; // the coin: never listed here
const AKUN = `0x${'d'.repeat(40)}`;
const jawab = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
const listing = (a, t, wei, extra = {}) => ({ chain: 'base', status: 'ACTIVE', remaining_quantity: 1, asset: { contract: a, identifier: String(t) }, price: { current: { currency: 'ETH', decimals: 18, value: String(wei) } }, protocol_data: { parameters: { endTime: String(Math.floor(Date.now() / 1000) + 86400), offer: [{ token: a, identifierOrCriteria: String(t) }] } }, ...extra });

function pasarPalsu() {
  const jalur = [];
  const f = async (url, init) => {
    assert.equal(init.headers['x-api-key'], 'kunci');
    const p = url.replace('https://api.opensea.io', '');
    jalur.push(p);
    if (p === `/api/v2/chain/base/contract/${K1}`) return jawab({ collection: 'aula-satu', name: 'Hall One' });
    if (p === '/api/v2/collections/aula-satu') return jawab({ collection: 'aula-satu', name: 'Hall One', owner: AKUN, contracts: [{ address: K1, chain: 'base' }] });
    if (p === `/api/v2/accounts/${AKUN}`) return jawab({ address: AKUN, username: 'pembuat' });
    if (p.startsWith('/api/v2/collections?chain=base&creator_username=pembuat')) {
      return jawab({ collections: [{ collection: 'aula-satu', name: 'Hall One', contracts: [{ address: K1, chain: 'base' }] }, { collection: 'axto-time', name: 'AXTO Time', contracts: [{ address: K2, chain: 'base' }] }, { collection: 'axto-coin', name: 'AXTO Coin', contracts: [{ address: KC, chain: 'base' }] }], next: null });
    }
    if (p.startsWith('/api/v2/listings/collection/aula-satu/all')) return jawab({ listings: [listing(K1, 7, '5000000000000000000')], next: null });
    if (p === '/api/v2/listings/collection/axto-time/all?limit=200') {
      return jawab({ listings: [listing(K2, 10000123, '600000000000000000'), listing(K2, 10000123, '580000000000000000'), listing(K2, 9, '1', { status: 'CANCELLED' })], next: 'hal2' });
    }
    if (p === '/api/v2/listings/collection/axto-time/all?limit=200&next=hal2') {
      return jawab({ listings: [listing(K2, 77, '2100000000000000000', { remaining_quantity: 3, protocol_data: { parameters: { endTime: String(Math.floor(Date.now() / 1000) + 86400), offer: [{ token: K2, identifierOrCriteria: '77', startAmount: '3', endAmount: '3' }], consideration: [{ itemType: 0, startAmount: '2047500000000000000', endAmount: '2047500000000000000' }, { itemType: 0, startAmount: '52500000000000000', endAmount: '52500000000000000' }] } } }), listing(K2, 78, '1', { protocol_data: { parameters: { endTime: '1000', offer: [{ token: K2, identifierOrCriteria: '78' }] } } })], next: null });
    }
    if (p.includes('axto-coin')) throw new Error('the coin must not be read');
    return jawab({}, 404);
  };
  return { f, jalur };
}
// tokenURI of each contract: a museum hall keeps its own files, the generative collection points at axto.io
const kataAbi = (s) => { const b = Buffer.from(s); return '0x' + (32n).toString(16).padStart(64, '0') + BigInt(b.length).toString(16).padStart(64, '0') + b.toString('hex').padEnd(Math.ceil(b.length / 32) * 64, '0'); };
const rpc = async (to, data) => {
  const id = BigInt('0x' + data.slice(10));
  if (data.startsWith('0x0e89341c')) return '0x';
  return to === K2 ? kataAbi(`https://axto.io/api/token/time/${id}`) : kataAbi(`ipfs://bafyhall/${id}.json`);
};

test('only listed works, cheapest per token, the coin left out', async () => {
  const { f } = pasarPalsu();
  const r = await bacaListing({ kunci: 'kunci', kontrak: [K1], akun: [], rpc, f });
  assert.equal(r.lengkap, true);
  assert.deepEqual(r.koleksi.map((c) => [c.slug, c.jumlah]).sort(), [['aula-satu', 1], ['axto-time', 2]]);
  assert.equal(r.item.length, 3);
  const t = r.item.find((x) => x.t === '10000123');
  assert.equal(t.v, '580000000000000000');
  assert.deepEqual([t.k, t.i], ['time', 123]);
  assert.equal(r.item[0].t, '10000123'); // cheapest first
  assert.equal(r.item.find((x) => x.t === '77').v, '700000000000000000'); // a lot of 3 is priced per edition
  assert.equal(r.item.find((x) => x.a === K1).k, undefined); // drawn from the hall's own catalogue instead
  assert.ok(!r.koleksi.some((c) => /coin/.test(c.slug)));
  assert.ok(!JSON.stringify(r).includes(AKUN), 'no wallet in the result');
});

test('no key: an empty, incomplete list (the build keeps the previous one)', async () => {
  const r = await bacaListing({ kunci: '', kontrak: [K1], f: async () => { throw new Error('no call expected'); } });
  assert.deepEqual([r.item.length, r.lengkap], [0, false]);
});

test('token addresses and prices', () => {
  assert.deepEqual(petaToken('https://axto.io/api/token/heroes-3/77'), { k: 'heroes-3', id: 77 });
  assert.deepEqual(petaToken('https://axto.io/api/meta/quran/9'), { k: 'quran', id: 9 });
  assert.equal(petaToken('https://example.com/api/token/time/5'), null);
  assert.equal(cetakan('https://axto.io/api/token/time/10000123', '10000123'), 'https://axto.io/api/token/time/{t}');
  assert.equal(hargaTeks('582000000000000000', 18, 'ETH'), '0.582 ETH');
});
