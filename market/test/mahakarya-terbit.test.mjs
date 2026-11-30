/** Penerbit mahakarya di ganache: hanya wallet penerbit, deploy sekali, cetak yang lahir, listing $1.000.000 × 180 hari. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { terbit } from '../mahakarya-terbit.mjs';
import { usdToWei } from '../opensea-list.mjs';

const art = (n) => JSON.parse(readFileSync(new URL(`../../contracts/out/${n}.json`, import.meta.url), 'utf8'));
const seal = (pk) => {
  const key = createHmac('sha256', 'local').update('axto:DEPLOYER_ENC').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(pk, 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
};
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
let server, provider, w, feed;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 3, defaultBalance: 100 } });
  await server.listen(18571);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18571', undefined, { cacheTimeout: -1 });
  w = [0, 1, 2].map((i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  feed = await (await new ethers.ContractFactory(art('MockFeed').abi, art('MockFeed').bytecode, w[0]).deploy(3000n * 10n ** 8n)).waitForDeployment();
});
after(async () => { await server.close(); });

function fakeIO(R2) {
  return {
    r2get: (k) => R2[k] ?? null,
    r2put: (k, v) => { R2[k] = v; },
    indexed: async () => true,
    refresh: async () => true,
    feed: null,
  };
}

test('berhenti tanpa transaksi bila wallet vault bukan penerbit resmi', async () => {
  const R2 = { 'axto-vault-data/store.enc': seal(w[2].privateKey), 'axto-nft-data/mahakarya/indeks.json': JSON.stringify({ karya: { 1: {} } }) };
  process.env.MAHAKARYA_PENERBIT = w[1].address;
  const { terbit: t2 } = await import(`../mahakarya-terbit.mjs?x=${Date.now()}`);
  const r = await t2({ io: fakeIO(R2), provider, log: () => {} });
  assert.equal(r.waiting, 'penerbit');
  assert.equal(JSON.parse(R2['axto-nft-data/cfg/mahakarya-8453.json']).step, 'wallet penerbit tidak cocok');
  assert.equal(await provider.getTransactionCount(w[2].address), 0);
});

test('deploy sekali, cetak karya yang lahir, setujui konduit, listing $25.000 (seri I) selama 180 hari', async () => {
  process.env.MAHAKARYA_PENERBIT = w[1].address;
  const { terbit: t3 } = await import(`../mahakarya-terbit.mjs?y=${Date.now()}`);
  const R2 = { 'axto-vault-data/store.enc': seal(w[1].privateKey), 'axto-nft-data/mahakarya/indeks.json': JSON.stringify({ karya: { 1: {}, 2: {}, 5: {} } }) };
  const io = { ...fakeIO(R2), feed: await feed.getAddress() };
  const listings = [];
  const sdk = { createListing: async (o) => { listings.push(o); return {}; } };
  const now = () => Math.floor(Date.now() / 1000);
  const r = await t3({ io, provider, sdk, now, log: () => {} });
  assert.equal(r.minted, 3);
  assert.equal(r.listed, 3);
  const cfg = JSON.parse(R2['axto-nft-data/cfg/mahakarya-8453.json']);
  const c = new ethers.Contract(cfg.address, art('AxtoMahakarya').abi, provider);
  assert.equal(await c.owner(), w[1].address);
  assert.equal(await c.ownerOf(5), w[1].address);
  assert.equal(await c.isApprovedForAll(w[1].address, CONDUIT), true);
  assert.equal(listings[0].amount, ethers.formatEther(usdToWei(25_000, 3000n * 10n ** 8n))); // seri I: $25k (pemilik, 1 Des 2026)
  assert.equal(listings[0].amount, '8.334');
  assert.ok(Math.abs(listings[0].expirationTime - now() - 180 * 86_400) < 60);
  // putaran kedua: tidak deploy ulang, tidak listing ulang, karya baru #9 ikut dicetak & dilisting
  R2['axto-nft-data/mahakarya/indeks.json'] = JSON.stringify({ karya: { 1: {}, 2: {}, 5: {}, 9: {} } });
  const nonce0 = await provider.getTransactionCount(w[1].address);
  const r2 = await t3({ io, provider, sdk, now, log: () => {} });
  assert.equal(JSON.parse(R2['axto-nft-data/cfg/mahakarya-8453.json']).address, cfg.address);
  assert.equal(r2.dibuat, 1);
  assert.equal(listings.at(-1).asset.tokenId, '9');
  assert.equal(await provider.getTransactionCount(w[1].address), nonce0 + 1); // hanya mintBatch
  // karya #2 terjual (pindah ke pembeli) → keluar dari daftar listing
  await (await c.connect(w[1]).transferFrom(w[1].address, w[2].address, 2)).wait();
  await t3({ io, provider, sdk, now, log: () => {} });
  const cfg3 = JSON.parse(R2['axto-nft-data/cfg/mahakarya-8453.json']);
  assert.equal(cfg3.terjual[2], w[2].address.toLowerCase());
  assert.equal(cfg3.listing[2], undefined);
});

test('wallet penerbit kosong → gas diambil dari wallet deployer, lalu deploy & cetak berhasil', async () => {
  const kosong = ethers.Wallet.createRandom().connect(provider);
  process.env.MAHAKARYA_PENERBIT = kosong.address;
  const { terbit: t4 } = await import(`../mahakarya-terbit.mjs?z=${Date.now()}`);
  const R2 = { 'axto-vault-data/store.enc': seal(kosong.privateKey), 'axto-vault-data/deployer.enc': seal(w[0].privateKey), 'axto-nft-data/mahakarya/indeks.json': JSON.stringify({ karya: { 3: {}, 4: {} } }) };
  const io = { ...fakeIO(R2), feed: await feed.getAddress() };
  const sdk = { createListing: async () => ({}) };
  assert.equal(await provider.getBalance(kosong.address), 0n);
  const r = await t4({ io, provider, sdk, log: () => {} });
  assert.equal(r.minted, 2, JSON.stringify(r));
  const cfg = JSON.parse(R2['axto-nft-data/cfg/mahakarya-8453.json']);
  assert.ok(cfg.isiGas?.length >= 1, 'pengisian dari deployer tercatat');
  const c = new ethers.Contract(cfg.address, art('AxtoMahakarya').abi, provider);
  assert.equal(await c.ownerOf(4), kosong.address);
});

test('harga seri berubah ($1M → $25k): dilisting ulang dengan harga baru dan listing lama dibatalkan off-chain', async () => {
  const { batalkanLama } = await import('../mahakarya-terbit.mjs');
  const batal = [];
  const sdk = { offchainCancelOrder: async (pa, h, chain, sig, derive) => { batal.push([pa, h, chain, derive]); return {}; } };
  const ambil = async (q) => { assert.equal(q.n, '7'); return [{ orderHash: '0xlama', protocolAddress: '0xp' }, { orderHash: '0xbaru', protocolAddress: '0xp' }]; };
  const n = await batalkanLama(sdk, { address: '0xc', n: 7, maker: '0xm', chain: 'base', kecuali: '0xbaru', ambil });
  assert.equal(n, 1);
  assert.deepEqual(batal, [['0xp', '0xlama', 'base', true]]);
  // gagal membaca daftar → tidak melempar galat (harga baru tetap tampil karena termurah)
  assert.equal(await batalkanLama(sdk, { address: '0xc', n: 1, maker: '0xm', chain: 'base', ambil: async () => { throw new Error('x'); } }), 0);
});
