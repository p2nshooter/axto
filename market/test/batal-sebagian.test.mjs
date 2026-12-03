/** Batal sebagian: hanya listing token tanpa gambar milik wallet toko yang dipilih; biaya dicek sebelum transaksi. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { komponen, pilihPesanan, batalkan } from '../batal-sebagian.mjs';

const TOKO = '0x00000000000000000000000000000000000c0619';
const KONTRAK = '0xaaf8d0de288486bab44aff64f7758070bbab616d';
const pesanan = (hash, token, offerer = TOKO) => ({
  order_hash: hash,
  protocol_data: { parameters: {
    offerer, zone: ethers.ZeroAddress, zoneHash: ethers.ZeroHash, conduitKey: ethers.ZeroHash, salt: '7', orderType: 0, startTime: '1', endTime: '9999999999', counter: '0', totalOriginalConsiderationItems: 1,
    offer: [{ itemType: 2, token: KONTRAK, identifierOrCriteria: token, startAmount: '1', endAmount: '1' }],
    consideration: [{ itemType: 0, token: ethers.ZeroAddress, identifierOrCriteria: '0', startAmount: '1000', endAmount: '1000', recipient: offerer }],
  } },
});

test('komponen: pesanan API → OrderComponents (counter ikut, totalOriginalConsiderationItems dibuang)', () => {
  const k = komponen(pesanan('0x01', '9600001'));
  assert.equal(k.counter, '0');
  assert.equal(k.offer[0].identifierOrCriteria, '9600001');
  assert.equal('totalOriginalConsiderationItems' in k, false);
  assert.equal(komponen({}), null);
});

test('pilihPesanan: hanya token TANPA gambar, milik wallet toko, dari kontrak itu, berhenti di n', async () => {
  const dicek = [];
  const get = async (p) => {
    if (p.includes('/nfts?')) return { nfts: [{ identifier: '9600001', contract: KONTRAK }, { identifier: '9600002', display_image_url: 'https://i2c.seadn.io/x.webp' }, { identifier: '9600003', image_url: null }, { identifier: '9600004' }, { identifier: '9600005' }, { identifier: '9600006', contract: '0x0000000000000000000000000000000000000abc' }], next: null };
    const m = /^\/listings\/collection\/axto-quran\/nfts\/(\d+)\/best$/.exec(p);
    if (m) {
      dicek.push(m[1]);
      if (m[1] === '9600001') return pesanan('0xa1', '9600001');
      if (m[1] === '9600003') return pesanan('0xb2', '9600003');
      if (m[1] === '9600004') return pesanan('0xc3', '9600004', '0x0000000000000000000000000000000000000bad'); // bukan wallet toko
      throw new Error('OpenSea 404: tidak terlisting');
    }
    throw new Error(`jalur tak terduga ${p}`);
  };
  const p = await pilihPesanan({ get, pemilik: TOKO, kontrak: KONTRAK, slug: 'axto-quran', n: 5 });
  assert.deepEqual(p.map((x) => x.hash), ['0xa1', '0xb2']);
  assert.ok(!dicek.includes('9600002'), 'token bergambar tidak boleh dicek');
  assert.ok(!dicek.includes('9600006'), 'token kontrak lain tidak boleh dicek');
  const p1 = await pilihPesanan({ get, pemilik: TOKO, kontrak: KONTRAK, slug: 'axto-quran', n: 1 });
  assert.equal(p1.length, 1);
});

let server;
let provider;
before(async () => {
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { totalAccounts: 1, defaultBalance: 100 } });
  await server.listen(18583);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18583', undefined, { cacheTimeout: -1 });
});
after(async () => { await server.close(); });

test('batalkan: biaya di atas batas atau menyentuh cadangan → tidak ada transaksi', async () => {
  const w = ethers.Wallet.createRandom().connect(provider);
  const [akun] = await provider.listAccounts();
  await (await akun.sendTransaction({ to: w.address, value: ethers.parseEther('0.001') })).wait();
  const p = [{ hash: '0xa1', token: '9600001', komponen: komponen(pesanan('0xa1', '9600001', w.address)) }];
  const aktif = async () => null;
  const r0 = await batalkan({ wallet: w, pesanan: p, log: () => {}, cek: async () => 'hash tidak cocok (counter/medan beda)' });
  assert.equal(r0.dikirim, false);
  assert.match(r0.alasan, /tidak ada pesanan aktif/);
  const r1 = await batalkan({ wallet: w, pesanan: p, batasBiayaWei: 1n, log: () => {}, cek: aktif });
  assert.equal(r1.dikirim, false);
  assert.match(r1.alasan, /melebihi batas/);
  const r2 = await batalkan({ wallet: w, pesanan: p, batasBiayaWei: ethers.parseEther('1'), cadanganWei: ethers.parseEther('1'), log: () => {}, cek: aktif });
  assert.equal(r2.dikirim, false);
  assert.match(r2.alasan, /tidak cukup/);
  assert.equal(await provider.getTransactionCount(w.address), 0);
  assert.deepEqual(await batalkan({ wallet: w, pesanan: [], log: () => {} }), { dikirim: false, alasan: 'tidak ada pesanan terpilih' });
});
