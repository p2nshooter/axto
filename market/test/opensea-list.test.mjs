/**
 * Uji mesin listing OpenSea (keputusan pemilik 24 Nov 2026: 10 koleksi ERC-721 × 10 juta karya, edisi 1 tercetak saat
 * deploy, edisi berikutnya otomatis saat laku, harga tetap $10–$10.000, tanpa lelang) di ganache: kontrak AxtoCollection
 * sungguhan dengan premint 10 juta, listing lewat SDK tiruan (tanpa jaringan), penjualan dibaca dari event Transfer,
 * edisi berikutnya dicetak wallet toko, karya habis diganti calon berikutnya, hasil jual → treasury dari R2 privat.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { run, usdToEth, usdToWei, listingFor, RESERVE } from '../opensea-list.mjs';
import { tokenOf, tokenInfo, WORKS } from '../../engine/src/opensea.js';
import { showcaseCandidate } from '../../engine/src/showcase.js';

const art = (n) => JSON.parse(readFileSync(new URL(`../../contracts/out/${n}.json`, import.meta.url), 'utf8'));
const seal = (pk) => {
  const key = createHmac('sha256', 'local').update('axto:DEPLOYER_ENC').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(pk, 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
};
const TREASURY = '0x' + '7e'.repeat(20); // fiktif — alamat asli hanya ada di R2 privat
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const WIN = 40; // karya terlisting per koleksi di uji (produksi 5.000)
let server, provider, deployer, store, buyer, col, gcol, feed, R2, posted;

before(async () => {
  delete process.env.CLOUDFLARE_API_KEY;
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 4, defaultBalance: 100 }, miner: { blockGasLimit: 120_000_000 } });
  await server.listen(18546);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18546');
  [deployer, store, buyer] = [0, 1, 2].map((i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  const f = new ethers.ContractFactory(art('AxtoCollection').abi, art('AxtoCollection').bytecode, deployer);
  const cfg721 = (k, name, sym) => ({ name, symbol: sym, maxSupply: WORKS * 10, owner: buyer.address, royaltyReceiver: TREASURY, baseURI: `https://axto.io/api/token/${k}/`, contractURI: `https://axto.io/api/contract/${k}`, custody: store.address, premint: WORKS, operator: CONDUIT, signer: ethers.ZeroAddress, minter: store.address, editionStride: WORKS, validator: ethers.ZeroAddress, operators: [] });
  col = await (await f.deploy(cfg721('time', 'AXTO Time', 'AXTIME'), { gasLimit: 30_000_000 })).waitForDeployment();
  gcol = await (await f.deploy(cfg721('g-time', 'AXTO G- Time', 'AXGTIME'), { gasLimit: 30_000_000 })).waitForDeployment();
  feed = await (await new ethers.ContractFactory(art('MockFeed').abi, art('MockFeed').bytecode, deployer).deploy(2500n * 10n ** 8n)).waitForDeployment();
  const cfg = JSON.stringify({ chainId: 8453, standard: 'erc721-editions', works: WORKS, store: store.address, collections: { time: await col.getAddress(), 'g-time': await gcol.getAddress() } });
  R2 = {
    'axto-nft-data/cfg/contracts-8453.json': cfg,
    'axto-nft-data/cfg/active.json': cfg,
    'axto-vault-data/store.enc': seal(store.privateKey),
    'axto-nft-data/private/config.json': JSON.stringify({ wallets: { treasury: TREASURY } }),
  };
  posted = [];
});
after(async () => { await server.close(); });

const io = () => ({
  r2get: (k) => R2[k] ?? null,
  r2put: (k, v) => { R2[k] = v; },
  feed: null,
  fakeListing: { createBulkListings: async ({ listings, accountAddress }) => { posted.push(...listings.map((l) => ({ ...l, accountAddress }))); return { successful: listings, failed: [] }; } },
});
const go = async (extra = {}) => { const x = io(); x.feed = await feed.getAddress(); return run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, ...extra }); };
const winWorks = (n = WIN) => Array.from({ length: n }, (_, i) => showcaseCandidate('time', i));

test('USD → ETH dibulatkan ke atas ke 4 angka penting (aturan OpenSea); listing ERC-721 satu token, harga dari edisi karyanya', () => {
  assert.equal(usdToEth(10, 2500n * 10n ** 8n), '0.004');
  assert.equal(usdToEth(25, 3000n * 10n ** 8n), '0.008334');
  // 4 angka penting, dibulatkan ke atas (galat OpenSea 30 Nov 2026: 0,040025 ETH ditolak)
  assert.equal(usdToEth(66, 1649n * 10n ** 8n), '0.04003');
  assert.equal(usdToEth(10000, 1649n * 10n ** 8n), '6.065');
  assert.equal(usdToEth(15, 1649n * 10n ** 8n), '0.009097');
  assert.equal(usdToEth(1000, 1700n * 10n ** 8n), '0.5883');
  const t = tokenOf(42, 1);
  const l = listingFor('g-quran', '0x' + '11'.repeat(20), t, 3000n * 10n ** 8n, 1);
  assert.deepEqual(l.asset, { tokenAddress: '0x' + '11'.repeat(20), tokenId: String(t) });
  assert.equal(ethers.parseEther(l.amount), usdToWei(tokenInfo('g-quran', t).priceUsd, 3000n * 10n ** 8n));
  assert.throws(() => listingFor('time', '0x' + '11'.repeat(20), 0, 3000n * 10n ** 8n, 1));
});

test('putaran pertama: edisi 1 karya etalase (urutan acak) dilisting harga tetap di kedua koleksi, ditandatangani wallet toko', async () => {
  const r = await go({ budgetMs: 60_000 });
  assert.equal(r.made, WIN * 2);
  const show = JSON.parse(R2['axto-nft-data/os/showcase-time.json']);
  assert.deepEqual(show.ids, winWorks());
  assert.equal(R2['axto-nft-data/os/showcase-g-time.json'], undefined, 'etalase situs hanya untuk koleksi publik');
  const mine = posted.filter((p) => p.asset.tokenAddress === col.target);
  assert.deepEqual(mine.map((p) => Number(p.asset.tokenId)), winWorks().map((w) => tokenOf(w, 1)));
  assert.ok(posted.every((p) => p.accountAddress === store.address && Number(p.amount) > 0));
  assert.equal(JSON.parse(R2['axto-nft-data/cfg/opensea.json']).step, 'berjalan');
  posted.length = 0;
  assert.equal((await go()).made, 0, 'putaran berikutnya tidak melisting ulang');
});

test('laku di OpenSea: edisi berikutnya dicetak & dilisting; karya yang edisi terakhirnya laku diganti calon berikutnya', async () => {
  const works = winWorks();
  const multi = works.find((w) => tokenInfo('time', tokenOf(w, 1)).supply >= 2);
  // karya dengan edisi 1 saja (Mahakarya) — bila tidak ada di etalase uji, pakai edisi terakhir karya multi
  const single = works.find((w) => tokenInfo('time', tokenOf(w, 1)).supply === 1);
  const asStore = col.connect(store);
  await (await asStore.transferFrom(store.address, buyer.address, tokenOf(multi, 1))).wait(); // seperti eksekusi order OpenSea
  if (single) await (await asStore.transferFrom(store.address, buyer.address, tokenOf(single, 1))).wait();
  await buyer.sendTransaction({ to: store.address, value: ethers.parseEther('0.01') }); // hasil penjualan masuk wallet toko
  posted.length = 0;
  const r = await go({ budgetMs: 60_000 });
  assert.equal(r.sold.time, single ? 2 : 1);
  assert.equal(r.minted.time, 1);
  assert.equal(await col.ownerOf(tokenOf(multi, 2)), store.address, 'edisi 2 tercetak ke wallet toko');
  const ids = posted.filter((p) => p.asset.tokenAddress === col.target).map((p) => Number(p.asset.tokenId));
  assert.ok(ids.includes(tokenOf(multi, 2)), 'edisi 2 langsung dilisting');
  const show = JSON.parse(R2['axto-nft-data/os/showcase-time.json']);
  if (single) {
    assert.ok(!show.ids.includes(single), 'karya habis keluar dari etalase');
    assert.equal(show.ids.length, WIN);
    assert.ok(ids.includes(tokenOf(showcaseCandidate('time', WIN), 1)), 'diganti calon berikutnya');
  }
  // hasil penjualan → treasury, cadangan gas cetak tetap di wallet toko
  assert.ok(r.swept && Number(r.swept.eth) > 0);
  const left = await provider.getBalance(store.address);
  assert.ok(left >= RESERVE && left < RESERVE + ethers.parseEther('0.001'), `sisa ${ethers.formatEther(left)}`);  assert.equal(r.swept.to, 'treasury', 'alamat deposit Indodax belum ada → treasury');
  // alamat deposit ETH (Base) Indodax sudah dibaca worker → hasil penjualan + royalti ke Indodax, dicatat sebagai setoran
  const EXCHANGE = '0x' + 'ec'.repeat(20);
  R2['axto-nft-data/pay/cfg.json'] = JSON.stringify({ opts: [{ coin: 'eth', nets: [{ net: 'base', addr: EXCHANGE }] }], at: Date.now() });
  await (await buyer.sendTransaction({ to: store.address, value: ethers.parseEther('0.004'), nonce: Number(await provider.send('eth_getTransactionCount', [buyer.address, 'latest'])) })).wait();
  const small = await go({ budgetMs: 60_000 });
  assert.equal(small.swept ?? null, null, 'di bawah 0,01 ETH tidak dikirim ke bursa (batas minimum deposit)');
  await (await buyer.sendTransaction({ to: store.address, value: ethers.parseEther('0.02'), nonce: Number(await provider.send('eth_getTransactionCount', [buyer.address, 'latest'])) })).wait();
  const balOf = async (a) => BigInt(await provider.send('eth_getBalance', [a, 'latest']));
  const before = await balOf(EXCHANGE);
  const r2 = await go({ budgetMs: 60_000 });
  assert.equal(r2.swept.to, 'indodax');
  assert.equal(await balOf(EXCHANGE) - before, ethers.parseEther(r2.swept.eth));
  assert.ok(R2[`axto-nft-data/pay/sweep/${r2.swept.tx.toLowerCase()}.json`], 'setoran dicatat untuk sinkron deposit');
  delete R2['axto-nft-data/pay/cfg.json'];
});

test('edisi terakhir: tidak ada edisi ke-(supply+1); admin menjeda listing; tanpa kontrak ERC-721 hanya menunggu', async () => {
  const works = winWorks();
  const w = works.find((x) => tokenInfo('time', tokenOf(x, 1)).supply === 2 || tokenInfo('time', tokenOf(x, 1)).supply === 3);
  if (w) {
    const s = tokenInfo('time', tokenOf(w, 1)).supply;
    const asStore = col.connect(store);
    for (let e = 1; e <= s; e += 1) {
      if (!(await col.exists(tokenOf(w, e)))) await go();
      await (await asStore.transferFrom(store.address, buyer.address, tokenOf(w, e))).wait();
      await (await buyer.sendTransaction({ to: store.address, value: ethers.parseEther('0.01') })).wait(); // hasil jual = gas cetak
    }
    await go();
    assert.equal(await col.exists(tokenOf(w, s + 1)), false, 'tidak melebihi jumlah edisi karya');
    assert.ok(!JSON.parse(R2['axto-nft-data/os/showcase-time.json']).ids.includes(w));
  }
  R2['axto-nft-data/cfg/opensea-pause.json'] = JSON.stringify({ paused: true });
  posted.length = 0;
  assert.equal((await go()).waiting, 'paused');
  assert.equal(posted.length, 0);
  delete R2['axto-nft-data/cfg/opensea-pause.json'];
  const old = R2['axto-nft-data/cfg/contracts-8453.json'];
  R2['axto-nft-data/cfg/contracts-8453.json'] = JSON.stringify({ ...JSON.parse(old), standard: 'erc1155' });
  assert.equal((await go()).waiting, 'standard');
  R2['axto-nft-data/cfg/contracts-8453.json'] = old;
});

test('hadiah staking koin AXTO: wallet toko mengirim NFT hadiah dengan transferBatch (gas oleh axto.io), batch tercatat sekali', async () => {
  const d2 = deployer.connect(new ethers.JsonRpcProvider('http://127.0.0.1:18546', undefined, { cacheTimeout: -1 })); // nonce segar
  const f = new ethers.ContractFactory(art('AxtoCollection').abi, art('AxtoCollection').bytecode, d2);
  const scfg = { name: 'AXTO Staking', symbol: 'AXSTAKE', maxSupply: 500, owner: buyer.address, royaltyReceiver: TREASURY, baseURI: 'https://axto.io/api/token/stake/', contractURI: 'https://axto.io/api/contract/stake', custody: store.address, premint: 100, operator: ethers.ZeroAddress, signer: ethers.ZeroAddress, minter: store.address, editionStride: 0, validator: ethers.ZeroAddress, operators: [] };
  const scol = await (await f.deploy(scfg, { gasLimit: 30_000_000 })).waitForDeployment();
  const c = JSON.parse(R2['axto-nft-data/cfg/contracts-8453.json']);
  c.collections.stake = await scol.getAddress();
  R2['axto-nft-data/cfg/contracts-8453.json'] = JSON.stringify(c);
  await (await d2.sendTransaction({ to: store.address, value: ethers.parseEther('0.05') })).wait(); // hasil penjualan = dana gas
  const member = ethers.Wallet.createRandom().address;
  const queue = [{ id: 'abc12345', payout: member, tier: 'classic', offset: 0, ids: [5, 9, 77] }];
  const sent = [];
  const stakeApi = async (method, path, body) => {
    if (method === 'GET' && path === '/internal/stake/kirim') return { items: queue.splice(0) };
    if (method === 'POST' && path === '/internal/stake/terkirim') { sent.push(body); return { ok: true }; }
    throw new Error(`tak terduga ${method} ${path}`);
  };
  const x = io(); x.feed = await feed.getAddress(); x.stakeApi = stakeApi;
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  for (const id of [5, 9, 77]) assert.equal(await scol.ownerOf(id), member);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].count, 3);
  assert.match(sent[0].tx, /^0x[0-9a-f]{64}$/);
  // batch yang sudah terkirim tetapi belum tercatat: dicatat tanpa transaksi baru
  queue.push({ id: 'abc12345', payout: member, tier: 'classic', offset: 0, ids: [5, 9, 77] });
  const x2 = io(); x2.feed = await feed.getAddress(); x2.stakeApi = stakeApi;
  await run({ io: x2, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.equal(sent.length, 2);
  assert.equal(sent[1].tx, null);
  assert.equal(await scol.isApprovedForAll(store.address, CONDUIT), false, 'koleksi staking tidak pernah disetujui konduit OpenSea');
});

test('staking ditutup: sisa hadiah yang belum pernah diundikan dilepas ke pasar OpenSea (1/1, harga tier), konduit disetujui sekali', async () => {
  const { stakeFree, poolToken, stakeTier, REWARD_TIERS } = await import('../../engine/src/stake.js');
  const c = JSON.parse(R2['axto-nft-data/cfg/contracts-8453.json']);
  const scol = new ethers.Contract(c.collections.stake, art('AxtoCollection').abi, provider);
  assert.equal(await scol.isApprovedForAll(store.address, CONDUIT), false);
  const pools = { classic: 50, rare: 10, epic: 0, masterpiece: 0 };
  const api = (open) => async (method, path) => {
    if (path === '/internal/stake/stok') return { open, pools };
    if (path === '/internal/stake/kirim') return { items: [] };
    return { ok: true };
  };
  // staking masih dibuka → tidak ada yang dilisting dari koleksi staking
  const before = posted.length;
  const x0 = io(); x0.feed = await feed.getAddress(); x0.stakeApi = api(true);
  await run({ io: x0, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.equal(posted.slice(before).filter((p) => p.asset.tokenAddress === c.collections.stake).length, 0);
  // staking ditutup → dilepas
  const x = io(); x.feed = await feed.getAddress(); x.stakeApi = api(false);
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.equal(await scol.isApprovedForAll(store.address, CONDUIT), true);
  const listed = posted.slice(before).filter((p) => p.asset.tokenAddress === c.collections.stake).map((p) => Number(p.asset.tokenId));
  assert.equal(listed.length, WIN);
  for (const t of listed) assert.ok(stakeFree(t, pools), `token ${t} sudah menjadi hadiah`);
  // token yang sudah diundikan (posisi < kursor) tidak pernah dilisting
  const given = poolToken('classic', 3);
  assert.equal(stakeTier(given), REWARD_TIERS.classic);
  assert.equal(stakeFree(given, pools), false);
  assert.ok(!listed.includes(given));
});

test('karya belum terindeks OpenSea („Item … not found“): dilewati & diminta refresh, karya lain tetap terlisting', async () => {
  // putaran baru dengan state listing kosong
  delete R2['axto-vault-data/opensea-8453.json'];
  for (const k of Object.keys(R2)) if (k.startsWith('axto-vault-data/opensea')) delete R2[k];
  const bad = String(tokenOf(winWorks()[1], 1));
  const refreshed = [];
  const x = io();
  x.feed = await feed.getAddress();
  posted = [];
  x.fakeListing = { createBulkListings: async ({ listings, accountAddress }) => {
    if (listings.some((l) => l.asset.tokenId === bad)) throw new Error(`Server Error: Item with identifier ${bad} not found`);
    posted.push(...listings.map((l) => ({ ...l, accountAddress })));
    return { successful: listings, failed: [] };
  } };
  x.refresh = async (chain, contract, id) => { refreshed.push([chain, id]); return true; };
  const r = await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.ok(posted.length >= WIN * 2 - 2 && !posted.some((l) => l.asset.tokenId === bad && l.asset.tokenAddress === posted[0].asset.tokenAddress), `terlisting ${posted.length}`);
  assert.ok(refreshed.some(([c, id]) => c === 'base' && String(id) === bad), JSON.stringify(refreshed));
  assert.equal(r.errors.length, 0);
});

test('etalase hanya memilih karya yang sudah terindeks OpenSea (batas dicari biner); metadata karya terlisting diperbarui', async () => {
  for (const k of Object.keys(R2)) if (k.startsWith('axto-vault-data/opensea')) delete R2[k];
  const x = io();
  x.feed = await feed.getAddress();
  posted = [];
  const FRONT = 2_000_000;
  let calls = 0;
  x.indexed = async (chain, contract, id) => { calls += 1; return id <= FRONT; };
  const refreshed = [];
  x.refresh = async (chain, contract, id) => { refreshed.push(id); return true; };
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000, sapu: false });
  assert.ok(posted.length > 0);
  assert.ok(posted.every((l) => Number(l.asset.tokenId) <= FRONT), 'tidak ada karya di atas batas indeks');
  assert.ok(calls < 120, `pencarian biner hemat (${calls} panggilan)`);
  assert.ok(refreshed.length > 0, 'metadata karya terlisting diminta diperbarui');
});

test('OpenSea membaca dari nomor TERBESAR ke bawah (30 Nov 2026): rentang dicari dari atas, listing hanya di dalamnya', async () => {
  for (const k of Object.keys(R2)) if (k.startsWith('axto-vault-data/opensea')) delete R2[k];
  const x = io();
  x.feed = await feed.getAddress();
  posted = [];
  const BAWAH = 9_999_000; // 1.000 karya teratas terbaca (koleksi 10 jt)
  let calls = 0;
  x.indexed = async (chain, contract, id) => { calls += 1; return id >= BAWAH; };
  x.refresh = async () => true;
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.ok(posted.length > 0, 'ada listing baru');
  assert.ok(posted.every((l) => Number(l.asset.tokenId) >= BAWAH), 'tidak ada karya di bawah rentang terindeks');
  assert.ok(calls < 200, `pencarian biner hemat (${calls} panggilan)`);
  // koleksi yang sama sekali belum terbaca: tidak ada panggilan listing untuknya
  posted = [];
  for (const k of Object.keys(R2)) if (k.startsWith('axto-vault-data/opensea')) delete R2[k];
  x.indexed = async () => false;
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.equal(posted.length, 0, 'tanpa karya terindeks tidak ada listing yang pasti gagal');
});

test('sapu penuh: token dibaca dari holding OpenSea (sumber nyata) lalu SEMUA dilisting 180 hari; putaran berikutnya tidak melisting ulang', async () => {
  for (const k of Object.keys(R2)) if (k.startsWith('axto-vault-data/opensea')) delete R2[k];
  const x = io();
  x.feed = await feed.getAddress();
  posted = [];
  // OpenSea mengenal 450 token tersebar (bukan rentang berurutan) per koleksi, dibagi 3 halaman
  const kenal = Array.from({ length: 450 }, (_, i) => 9_000_000 + i * 997);
  x.indexed = async () => false; // rentang tidak terdeteksi (seperti Stamp/Qur'an) — sapu tetap jalan lewat holding
  x.refresh = async () => true;
  x.slugOf = async (chain, contract) => `slug-${contract.slice(2, 8)}`;
  let panggil = 0;
  x.holdings = async (chain, owner, slug, next) => { panggil += 1; const p = Number(next || 0); return { ids: kenal.slice(p * 200, p * 200 + 200), next: p < 2 ? String(p + 1) : null }; };
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 120_000 });
  const st = JSON.parse(R2['axto-nft-data/cfg/opensea.json']);
  const per = Object.values(st.sapu ?? {});
  assert.ok(per.length > 0 && per.every((n) => n === 450), JSON.stringify(st.sapu));
  assert.ok(Object.values(st.sapuSelesai).every(Boolean));
  const sekarang = Math.floor(Date.now() / 1000);
  assert.ok(posted.length >= 450 && posted.every((l) => kenal.includes(Number(l.asset.tokenId))), 'hanya token yang dikenal OpenSea');
  assert.ok(posted.every((l) => Math.abs(l.expirationTime - sekarang - 180 * 86_400) < 3600), 'semua listing 180 hari');
  const n1 = posted.length;
  await run({ io: x, chainId: 8453, rpc: 'http://127.0.0.1:18546', log: () => {}, window: WIN, budgetMs: 60_000 });
  assert.equal(posted.length, n1, 'putaran selesai: tidak ada listing ganda sebelum masa perpanjangan');
});

test('versi harga: bendera R2 sudah terbaru → tidak ada transaksi pembatalan lagi', async () => {
  const { pastikanVersiHarga } = await import('../opensea-list.mjs');
  const R2 = { 'axto-nft-data/cfg/harga-versi-8453.json': JSON.stringify({ versi: 3, counterTx: '0xabc' }) };
  const io = { r2get: (k) => R2[k] ?? null, r2put: (k, v) => { R2[k] = v; } };
  const f = await pastikanVersiHarga({ io, wallet: null, chainId: 8453, versi: 3, log: () => {} });
  assert.equal(f.counterTx, '0xabc');
  assert.equal(f.baru, undefined);
});
