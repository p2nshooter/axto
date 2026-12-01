/** Penerbit AXTO Heroes di ganache: hanya penerbit resmi, satu deploy = seluruh karya koleksi, fee 2,5%, gas dari wallet gas. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { terbitHeroes, CADANGAN_GAS, ADMIN, configKoleksi } from '../heroes-terbit.mjs';
import { HERO_COLS } from '../../engine/src/heroes.js';

const art = (n) => JSON.parse(readFileSync(new URL(`../../contracts/out/${n}.json`, import.meta.url), 'utf8'));
const seal = (pk) => {
  const key = createHmac('sha256', 'local').update('axto:DEPLOYER_ENC').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(pk, 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
};
let server, provider, w;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, miner: { blockGasLimit: 60_000_000 }, wallet: { mnemonic, totalAccounts: 4, defaultBalance: 100 } });
  await server.listen(18573);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18573', undefined, { cacheTimeout: -1 });
  w = [0, 1, 2, 3].map((i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  // penerbit (w[3]) mulai kosong: semua gas datang dari wallet gas (w[0])
  await (await w[3].sendTransaction({ to: w[2].address, value: (await provider.getBalance(w[3].address)) - 21_000n * 3_000_000_000n, gasLimit: 21_000n, gasPrice: 3_000_000_000n })).wait();
});
after(async () => { await server.close(); });
const fakeIO = (R2) => ({ r2get: (k) => R2[k] ?? null, r2put: (k, v) => { R2[k] = v; } });

test('wallet vault bukan penerbit resmi → berhenti tanpa transaksi', async () => {
  process.env.MAHAKARYA_PENERBIT = w[3].address;
  const R2 = { 'axto-vault-data/store.enc': seal(w[1].privateKey) };
  const r = await terbitHeroes({ io: fakeIO(R2), provider, gasKey: w[0].privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  assert.equal(r.waiting, 'penerbit');
  assert.equal(await provider.getTransactionCount(w[1].address), 0);
});

test('deploy per koleksi: 300.000 NFT milik penerbit, fee 2,5% & owner pemilik sejak lahir, gas dari wallet gas, aman diulang', async () => {
  process.env.MAHAKARYA_PENERBIT = w[3].address;
  const R2 = { 'axto-vault-data/store.enc': seal(w[3].privateKey) };
  const gas0 = await provider.getBalance(w[0].address);
  const r = await terbitHeroes({ io: fakeIO(R2), provider, perRun: 2, gasKey: w[0].privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  assert.equal(r.baru, 2);
  assert.equal(r.aktif, 2);
  assert.equal(r.nft, 600_000);
  const cfg = JSON.parse(R2['axto-nft-data/cfg/heroes-8453.json']);
  for (const c of HERO_COLS.slice(0, 2)) {
    const col = new ethers.Contract(cfg.collections[c.key], art('AxtoCollection').abi, provider);
    assert.equal(await col.name(), c.name);
    assert.equal(await col.balanceOf(w[3].address), 300_000n);
    assert.equal((await col.ownerOf(1)).toLowerCase(), w[3].address.toLowerCase());
    assert.equal((await col.ownerOf(300_000)).toLowerCase(), w[3].address.toLowerCase());
    await assert.rejects(col.ownerOf(300_001));
    const [rcv, amt] = await col.royaltyInfo(1, 10_000);
    assert.equal(amt, 250n);
    assert.equal(rcv, '0xDC39C04E704b1fec2BE648c49c842B2B17AfEBDA');
    assert.equal(await col.tokenURI(7), `https://axto.io/api/token/${c.key}/7`);
    assert.ok(await col.isApprovedForAll(w[3].address, '0x1E0049783F008A0085193E00003D00cd54003c71'));
    assert.ok(cfg.royalty[c.key].ok);
    assert.equal(await col.owner(), ADMIN, 'owner = wallet pemilik → tampil di OpenSea Studio pemilik');
  }
  assert.ok(cfg.isiGas.length >= 1, 'penerbit diisi dari wallet gas');
  assert.ok((await provider.getBalance(w[0].address)) < gas0);
  // putaran berikutnya melanjutkan ke koleksi ke-3, tidak mendeploy ulang
  const r2 = await terbitHeroes({ io: fakeIO(R2), provider, perRun: 1, gasKey: w[0].privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  assert.equal(r2.aktif, 3);
  assert.equal(r2.baru, 1);
  assert.ok(JSON.parse(R2['axto-nft-data/cfg/heroes-8453.json']).collections['heroes-3']);
});

test('cadangan wallet gas tidak pernah dipakai heroes', async () => {
  process.env.MAHAKARYA_PENERBIT = w[3].address;
  const R2 = { 'axto-vault-data/store.enc': seal(w[3].privateKey) };
  // wallet gas baru dengan saldo tepat di bawah cadangan
  const gw = ethers.Wallet.createRandom().connect(provider);
  await (await w[2].sendTransaction({ to: gw.address, value: CADANGAN_GAS })).wait();
  const pen0 = await provider.getBalance(w[3].address);
  if (pen0 > 0n) await (await w[3].sendTransaction({ to: w[2].address, value: pen0 - 21_000n * 3_000_000_000n, gasLimit: 21_000n, gasPrice: 3_000_000_000n })).wait();
  const r = await terbitHeroes({ io: fakeIO(R2), provider, perRun: 1, gasKey: gw.privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  assert.equal(r.baru, 0);
  assert.equal(await provider.getBalance(gw.address), CADANGAN_GAS);
  assert.match(JSON.parse(R2['axto-nft-data/cfg/heroes-8453.json']).step, /menunggu gas/);
});

test('koleksi lama (owner penerbit, lahir 10%) → fee 2,5% lalu kepemilikan diserahkan ke wallet pemilik', async () => {
  process.env.MAHAKARYA_PENERBIT = w[3].address;
  await (await w[2].sendTransaction({ to: w[3].address, value: ethers.parseEther('1') })).wait();
  const c = HERO_COLS[10];
  const cfgLama = { ...configKoleksi(c, w[3].address, { validator: ethers.ZeroAddress, operators: [] }), owner: w[3].address };
  const lama = await (await new ethers.ContractFactory(art('AxtoCollection').abi, art('AxtoCollection').bytecode, w[3]).deploy(cfgLama)).waitForDeployment();
  await (await lama.setRoyalty('0xDC39C04E704b1fec2BE648c49c842B2B17AfEBDA', 1000)).wait(); // tiruan koleksi I–IV yang lahir 10%
  const R2 = { 'axto-vault-data/store.enc': seal(w[3].privateKey), 'axto-nft-data/cfg/heroes-8453.json': JSON.stringify({ collections: { [c.key]: await lama.getAddress() } }) };
  await terbitHeroes({ io: fakeIO(R2), provider, perRun: 0, gasKey: w[0].privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  const [, amt] = await lama.royaltyInfo(1, 10_000);
  assert.equal(amt, 250n);
  assert.equal(await lama.owner(), w[3].address, 'masih penerbit sampai pemilik menerima');
  assert.equal(await lama.pendingOwner(), ADMIN);
  assert.ok(JSON.parse(R2['axto-nft-data/cfg/heroes-8453.json']).serah[c.key].menunggu);
  // diulang: tidak mengirim transferOwnership lagi
  const n0 = await provider.getTransactionCount(w[3].address);
  await terbitHeroes({ io: fakeIO(R2), provider, perRun: 0, gasKey: w[0].privateKey, validator: ethers.ZeroAddress, operators: [], log: () => {} });
  assert.equal(await provider.getTransactionCount(w[3].address), n0);
});
