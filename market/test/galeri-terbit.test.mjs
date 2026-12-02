/** Penerbit galeri kanvas di ganache: hanya wallet pemilik, deploy sekali, cetak edisi 1–10, listing per kanvas. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { terbitGaleri, weiSatuan, CONDUIT } from '../galeri-terbit.mjs';

const art = (n) => JSON.parse(readFileSync(new URL(`../../contracts/out/${n}.json`, import.meta.url), 'utf8'));
let server, provider, w, feed;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 3, defaultBalance: 100 } });
  await server.listen(18581);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18581', undefined, { cacheTimeout: -1 });
  w = [0, 1, 2].map((i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  feed = await (await new ethers.ContractFactory(art('MockFeed').abi, art('MockFeed').bytecode, w[0]).deploy(3000n * 10n ** 8n)).waitForDeployment();
});
after(async () => { await server.close(); });

const KUNCI = 'axto-nft-data/cfg/galeri-quran.json';
const cfgAwal = () => ({ cidMeta: 'bafymeta1', nama: "Al-Qur'an Al-Karim — The Living Illuminated Mushaf", simbol: 'QURAN', token: [{ id: 1, juz: 1, edisi: 1, usd: 250_000 }, { id: 2, juz: 2, edisi: 5, usd: 50_000 }, { id: 31, juz: 0, edisi: 1, usd: 500_000 }] });
const io = (R2, indexed = async () => true) => ({ r2get: (k) => R2[k] ?? null, r2put: (k, v) => { R2[k] = v; }, indexed, refresh: async () => true, feed: null });

test('harga per eksemplar dibulatkan ke atas 3 angka penting', () => {
  const wei = weiSatuan(250_000, 3000n * 10n ** 8n);
  assert.equal(wei, 83_400_000_000_000_000_000n); // 83,333… ETH → 83,4 ETH
  assert.ok(wei * 3000n >= 250_000n * 10n ** 18n);
  assert.equal(weiSatuan(10_000, 3123_45678901n), 3_210_000_000_000_000_000n);
});

test('berhenti tanpa transaksi bila kunci bukan wallet pemilik', async () => {
  const R2 = { [KUNCI]: JSON.stringify(cfgAwal()) };
  const r = await terbitGaleri({ io: io(R2), provider, kunci: w[2].privateKey, pemilik: w[1].address, log: () => {} });
  assert.equal(r.waiting, 'pemilik');
  assert.equal(await provider.getTransactionCount(w[2].address), 0);
});

test('deploy sekali, cetak edisi, setujui konduit, listing seluruh sisa edisi per kanvas; putaran kedua tidak mengulang', async () => {
  const R2 = { [KUNCI]: JSON.stringify(cfgAwal()) };
  const listings = [];
  const sdk = { createListing: async (o) => { listings.push(o); return { orderHash: `0x${String(listings.length).padStart(64, '0')}` }; } };
  const now = () => Math.floor(Date.now() / 1000);
  const x = { ...io(R2), feed: await feed.getAddress() };
  const r = await terbitGaleri({ io: x, provider, sdk, now, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {} });
  assert.equal(r.minted, 3);
  assert.equal(r.dibuat, 3);
  const cfg = JSON.parse(R2[KUNCI]);
  const c = new ethers.Contract(cfg.address, art('AxtoKanvas').abi, provider);
  assert.equal(await c.owner(), w[1].address);
  assert.equal(await c.balanceOf(w[1].address, 2), 5n);
  assert.equal(await c.uri(2), 'ipfs://bafymeta1/2.json');
  assert.equal(await c.contractURI(), 'ipfs://bafymeta1/koleksi.json');
  assert.equal(await c.isApprovedForAll(w[1].address, CONDUIT), true);
  const l2 = listings.find((l) => l.asset.tokenId === '2');
  assert.equal(l2.quantity, 5);
  assert.equal(ethers.parseEther(l2.amount), weiSatuan(50_000, 3000n * 10n ** 8n) * 5n);
  assert.equal(cfg.listing[2].qty, 5);
  // putaran kedua: tidak deploy/cetak/listing ulang
  const nonce = await provider.getTransactionCount(w[1].address);
  const r2 = await terbitGaleri({ io: x, provider, sdk, now, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {} });
  assert.equal(r2.dibuat, 0);
  assert.equal(await provider.getTransactionCount(w[1].address), nonce);
  assert.equal(JSON.parse(R2[KUNCI]).address, cfg.address);
  // folder metadata IPFS baru → setURIs, tanpa deploy ulang
  R2[KUNCI] = JSON.stringify({ ...JSON.parse(R2[KUNCI]), cidMeta: 'bafymeta2' });
  await terbitGaleri({ io: x, provider, sdk, now, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {} });
  assert.equal(await c.uri(31), 'ipfs://bafymeta2/31.json');
});

test('kanvas yang belum terindeks OpenSea diminta refresh dan dicatat menunggu', async () => {
  const R2 = { [KUNCI]: JSON.stringify(cfgAwal()) };
  const sdk = { createListing: async () => ({}) };
  const x = { ...io(R2, async (_c, _a, id) => id !== 31), feed: await feed.getAddress() };
  const r = await terbitGaleri({ io: x, provider, sdk, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {}, tungguIndeksMs: 0 });
  assert.equal(r.menunggu, 1);
  assert.deepEqual(JSON.parse(R2[KUNCI]).menungguIndeks, [31]);
});
