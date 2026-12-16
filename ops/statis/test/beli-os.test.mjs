// Buying a listed work from axto.io: the function asks the marketplace and encodes the calldata; AXTO contracts only;
// a token not yet indexed or not listed gets a clear reason; the buyer signs and pays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siapkanBeli } from '../beli-os.mjs';

const K = '0xb44e00000000000000000000000000000000a79e';
const W = '0x1111111111111111111111111111111111111111';
const env = { OPENSEA_API_KEY: 'k' };
const izinkan = new Set([K]);
const SIG = 'fulfillBasicOrder_efficient_6GL6yc((address,uint256,uint256,address,address,address,uint256,uint256,uint8,uint256,uint256,bytes32,uint256,bytes32,bytes32,uint256,(uint256,address)[],bytes))';
const P = { considerationToken: `0x${'0'.repeat(40)}`, considerationIdentifier: '0', considerationAmount: '100', offerer: `0x${'3'.repeat(40)}`, zone: `0x${'0'.repeat(40)}`, offerToken: K, offerIdentifier: '5', offerAmount: '1', basicOrderType: 0, startTime: '1', endTime: '2000000000', zoneHash: `0x${'0'.repeat(64)}`, salt: '9', offererConduitKey: `0x${'1'.repeat(64)}`, fulfillerConduitKey: `0x${'1'.repeat(64)}`, totalOriginalAdditionalRecipients: '0', additionalRecipients: [], signature: `0x${'ab'.repeat(65)}` };
const jawab = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

const SIG_LANJUT = 'fulfillAdvancedOrder(((address,address,(uint8,address,uint256,uint256,uint256)[],(uint8,address,uint256,uint256,uint256,address)[],uint8,uint256,uint256,bytes32,uint256,bytes32,uint256),uint120,uint120,bytes,bytes),(uint256,uint8,uint256,uint256,bytes32[])[],bytes32,address)';
function osPalsu({ terbaca = true, listing = true, jumlah = '1', total = '100', bayar = '100', isi = null } = {}) {
  const panggil = [];
  const badan = [];
  const f = async (url, init = {}) => {
    panggil.push([init.method ?? 'GET', url.replace('https://api.opensea.io', '')]);
    assert.equal(init.headers['x-api-key'], 'k');
    if (url.includes('/nfts/5') && !url.includes('listings')) return terbaca ? jawab(200, { nft: { collection: 'axto-heroes-xxxiv' } }) : jawab(404, { errors: ['Item not found'] });
    if (url.includes('/best')) return listing ? jawab(200, { order_hash: '0xabc', protocol_address: '0x0000000000000068f116a894984e2db1123eb395', price: { current: { value: total, decimals: 18, currency: 'ETH' } }, protocol_data: { parameters: { endTime: '2000000000', offer: [{ itemType: 3, startAmount: jumlah, endAmount: jumlah }], consideration: [{ itemType: 0, startAmount: total, endAmount: total }] } } }) : jawab(404, {});
    if (url.endsWith('/fulfillment_data')) {
      const b = JSON.parse(init.body);
      badan.push(b);
      assert.deepEqual(b.fulfiller, { address: W });
      if (isi) return jawab(200, { protocol: 'seaport1.6', fulfillment_data: { transaction: { function: SIG_LANJUT, chain: 8453, to: '0x0000000000000068f116a894984e2db1123eb395', value: bayar, input_data: { advancedOrder: { parameters: PL, numerator: isi[0], denominator: isi[1], signature: '0x', extraData: '0x' }, criteriaResolvers: [], fulfillerConduitKey: `0x${'0'.repeat(64)}`, recipient: W }, calldata_suffix: '0x72db8c0b' } } });
      return jawab(200, { protocol: 'seaport1.6', fulfillment_data: { transaction: { function: SIG, chain: 8453, to: '0x0000000000000068f116a894984e2db1123eb395', value: bayar, input_data: { parameters: P }, calldata_suffix: '0x72db8c0b' } } });
    }
    return jawab(500, {});
  };
  return { f, panggil, badan };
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
  assert.equal(r.satuan, false);
  assert.equal('units_to_fill' in o.badan[0], false);
});

const nol = `0x${'0'.repeat(40)}`;
const PL = { offerer: `0x${'3'.repeat(40)}`, zone: nol, offer: [{ itemType: 3, token: K, identifierOrCriteria: '5', startAmount: '3', endAmount: '3' }], consideration: [{ itemType: 0, token: nol, identifierOrCriteria: '0', startAmount: '300', endAmount: '300', recipient: `0x${'3'.repeat(40)}` }], orderType: 1, startTime: '1', endTime: '2000000000', zoneHash: `0x${'0'.repeat(64)}`, salt: '9', conduitKey: `0x${'0'.repeat(64)}`, totalOriginalConsiderationItems: '1' };

test('listing bersuplai banyak → satu eksemplar, seharga satu; tagihan seluruh lot ditolak', async () => {
  const o = osPalsu({ jumlah: '3', total: '300', bayar: '100', isi: ['1', '3'] });
  const r = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: o.f });
  assert.equal(r.ok, true);
  assert.equal(o.badan[0].units_to_fill, 1);
  assert.equal(r.tx.value, '0x64');
  assert.equal(r.harga.value, '100');
  assert.equal(r.satuan, true);
  const lot = osPalsu({ jumlah: '3', total: '300', bayar: '300', isi: ['1', '3'] });
  { const h = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: lot.f }); assert.equal(h.ok, false); assert.equal(h.alasan, 'pesanan'); assert.ok(h.rinci); }
});

test('banyak eksemplar: calldata yang mengisi seluruh lot ditolak, juga bila dibayar WETH (nilai transaksi 0)', async () => {
  // the calldata fills all three units although one was asked for
  const semua = osPalsu({ jumlah: '3', total: '300', bayar: '100', isi: ['1', '1'] });
  { const h = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: semua.f }); assert.equal(h.ok, false); assert.equal(h.alasan, 'pesanan'); assert.ok(h.rinci); }
  // WETH listing: value 0, the price comes from the buyer's WETH — only a one-unit fill passes
  const weth = osPalsu({ jumlah: '3', total: '300', bayar: '0', isi: ['3', '3'] });
  { const h = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: weth.f }); assert.equal(h.ok, false); assert.equal(h.alasan, 'pesanan'); assert.ok(h.rinci); }
  const weth1 = osPalsu({ jumlah: '3', total: '300', bayar: '0', isi: ['1', '3'] });
  assert.equal((await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: weth1.f })).ok, true);
  // a basic order cannot fill part of a lot: refused when more than one unit is listed
  const dasar = osPalsu({ jumlah: '3', total: '300', bayar: '100' });
  { const h = await siapkanBeli(env, { kontrak: K, id: '5', wallet: W }, { izinkan, f: dasar.f }); assert.equal(h.ok, false); assert.equal(h.alasan, 'pesanan'); assert.ok(h.rinci); }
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
