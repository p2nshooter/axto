// Beli dari axto.io (pemilik, 2 Des 2026: „di jual di axto.io“): worker meneruskan ke API OpenSea dan menyusun calldata;
// hanya kontrak AXTO; token belum terbaca / belum dilisting dijawab jelas; pembeli yang membayar & menandatangani.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siapkanBeli } from '../src/beli-os.js';

const K = '0xb44e00000000000000000000000000000000a79e';
const W = '0x1111111111111111111111111111111111111111';
const env = { OPENSEA_API_KEY: 'k' };
const izinkan = new Set([K]);
const SIG = 'fulfillBasicOrder_efficient_6GL6yc((address,uint256,uint256,address,address,address,uint256,uint256,uint8,uint256,uint256,bytes32,uint256,bytes32,bytes32,uint256,(uint256,address)[],bytes))';
const P = { considerationToken: `0x${'0'.repeat(40)}`, considerationIdentifier: '0', considerationAmount: '100', offerer: '0xc619ed31ee18543431479895ff0c137b1934a94b', zone: `0x${'0'.repeat(40)}`, offerToken: K, offerIdentifier: '5', offerAmount: '1', basicOrderType: 0, startTime: '1', endTime: '2000000000', zoneHash: `0x${'0'.repeat(64)}`, salt: '9', offererConduitKey: `0x${'1'.repeat(64)}`, fulfillerConduitKey: `0x${'1'.repeat(64)}`, totalOriginalAdditionalRecipients: '0', additionalRecipients: [], signature: `0x${'ab'.repeat(65)}` };
const jawab = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

function osPalsu({ terbaca = true, listing = true } = {}) {
  const panggil = [];
  const f = async (url, init = {}) => {
    panggil.push([init.method ?? 'GET', url.replace('https://api.opensea.io', '')]);
    assert.equal(init.headers['x-api-key'], 'k');
    if (url.includes('/nfts/5') && !url.includes('listings')) return terbaca ? jawab(200, { nft: { collection: 'axto-heroes-xxxiv' } }) : jawab(404, { errors: ['Item not found'] });
    if (url.includes('/best')) return listing ? jawab(200, { order_hash: '0xabc', protocol_address: '0x0000000000000068f116a894984e2db1123eb395', price: { current: { value: '100', decimals: 18, currency: 'ETH' } }, protocol_data: { parameters: { endTime: '2000000000' } } }) : jawab(404, {});
    if (url.endsWith('/fulfillment_data')) {
      const b = JSON.parse(init.body);
      assert.deepEqual(b.fulfiller, { address: W });
      return jawab(200, { protocol: 'seaport1.6', fulfillment_data: { transaction: { function: SIG, chain: 8453, to: '0x0000000000000068f116a894984e2db1123eb395', value: '100', input_data: { parameters: P }, calldata_suffix: '0x72db8c0b' } } });
    }
    return jawab(500, {});
  };
  return { f, panggil };
}

test('listing ada → transaksi siap ditandatangani pembeli (calldata + akhiran atribusi)', async () => {
  const o = osPalsu();
  const r = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: o.f });
  assert.equal(r.ok, true);
  assert.equal(r.tx.to, '0x0000000000000068f116a894984e2db1123eb395');
  assert.equal(r.tx.value, '0x64');
  assert.ok(r.tx.data.startsWith('0x00000000'));
  assert.ok(r.tx.data.endsWith('72db8c0b'));
  assert.equal(r.harga.currency, 'ETH');
});

test('token belum terbaca / belum dilisting → alasan jelas, tidak ada transaksi', async () => {
  assert.deepEqual(await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: osPalsu({ terbaca: false }).f }), { ok: false, alasan: 'belum-terbaca' });
  assert.deepEqual(await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: osPalsu({ listing: false }).f }), { ok: false, alasan: 'belum-dilisting' });
});

test('hanya kontrak koleksi AXTO & masukan sah', async () => {
  const f = async () => { throw new Error('tidak boleh memanggil OpenSea'); };
  assert.equal((await siapkanBeli(env, { kontrak: `0x${'2'.repeat(40)}`, id: '5', wallet: W }, { izinkan, f })).alasan, 'bukan-koleksi-axto');
  assert.equal((await siapkanBeli(env, { kontrak: K, id: '5x', wallet: W }, { izinkan, f })).alasan, 'masukan');
  assert.equal((await siapkanBeli(env, { kontrak: K, id: '5', wallet: '0x12' }, { izinkan, f })).alasan, 'masukan');
});
