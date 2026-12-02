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

// ── versi 2 (pemilik, 2 Des 2026: supply 10 per juz, 5 kanvas 30 juz, harga $100k–$250k menurut warna, bisa ditawar) ──
import { tokenQuran, naikVersi, hargaJuz, suasana, HARGA_WARNA, VERSI } from '../../mahakarya/galeri.mjs';
import { pesananKontrak } from '../batal-sebagian.mjs';

test('galeri Al-Qur\'an v2: 30 juz × 10 eksemplar + kanvas 30 juz × 5, harga menurut warna $100k–$250k, lengkap $500k', () => {
  const t = tokenQuran();
  assert.equal(t.length, 31);
  assert.equal(t.reduce((n, x) => n + x.edisi, 0), 305);
  for (const x of t.slice(0, 30)) {
    assert.equal(x.edisi, 10);
    assert.ok(x.usd >= 100_000 && x.usd <= 250_000, `juz ${x.juz}`);
    assert.equal(x.usd, HARGA_WARNA[suasana(x.juz).mood]);
  }
  assert.deepEqual([t[30].id, t[30].edisi, t[30].usd], [31, 5, 500_000]);
  assert.equal(hargaJuz(8), 250_000); // Golden Sand (emas) termahal
  assert.equal(hargaJuz(3), 100_000); // Rose Dawn
  assert.equal(Object.keys(HARGA_WARNA).length, 10);
});

test('naik versi: kontrak lama dicatat di cfg.lama, medan kontrak dikosongkan, media dipakai ulang; tidak berulang', () => {
  const cfg = { cidMedia: 'bafymedia', sumber: 'abc', cidMeta: 'bafymeta1', address: '0xLama', deployTx: '0x1', minted: [1], listing: { 1: { hash: '0xh1' } }, token: [{ id: 1 }] };
  assert.equal(naikVersi(cfg, 2, 'T'), true);
  assert.equal(cfg.versi, 2);
  assert.equal(cfg.address, undefined);
  assert.equal(cfg.cidMeta, undefined);
  assert.equal(cfg.cidMedia, 'bafymedia');
  assert.deepEqual(cfg.lama, [{ versi: 1, address: '0xLama', cidMeta: 'bafymeta1', token: [{ id: 1 }], listing: { 1: { hash: '0xh1' } }, at: 'T' }]);
  assert.equal(naikVersi(cfg, 2), false);
  assert.equal(VERSI, 2);
});

const kompon = (offerer, token, id) => ({ protocol_data: { parameters: { offerer, zone: ethers.ZeroAddress, offer: [{ itemType: 3, token, identifierOrCriteria: String(id), startAmount: '10', endAmount: '10' }], consideration: [], orderType: 1, startTime: '1', endTime: '2', zoneHash: ethers.ZeroHash, salt: '1', conduitKey: ethers.ZeroHash, counter: '0' } } });

test('pesananKontrak: semua listing pemilik di kontrak itu (halaman /all + /best), tanpa duplikat & tanpa milik orang lain', async () => {
  const P = '0x00000000000000000000000000000000000000aa';
  const K = '0x00000000000000000000000000000000000000bb';
  const lain = '0x00000000000000000000000000000000000000cc';
  const halaman = {
    '': { listings: [{ order_hash: '0x01', ...kompon(P, K, 1) }, { order_hash: '0x02', ...kompon(lain, K, 2) }], next: 'n2' },
    n2: { listings: [{ order_hash: '0x03', ...kompon(P, K, 3) }, { order_hash: '0x04', ...kompon(P, lain, 4) }] },
  };
  const get = async (p) => {
    const all = /\/all\?limit=100(?:&next=(\w+))?$/.exec(p);
    if (all) return halaman[all[1] ?? ''];
    const best = /\/nfts\/(\d+)\/best$/.exec(p);
    if (best?.[1] === '1') return { order_hash: '0x01', ...kompon(P, K, 1) }; // duplikat
    if (best?.[1] === '5') return { order_hash: '0x05', ...kompon(P, K, 5) }; // hanya terlihat lewat /best
    throw new Error('404');
  };
  const r = await pesananKontrak({ get, pemilik: P, kontrak: K, slug: 's', ids: [1, 5, 7] });
  assert.deepEqual(r.map((x) => x.hash).sort(), ['0x01', '0x03', '0x05']);
  assert.deepEqual(r.map((x) => x.token).sort(), ['1', '3', '5']);
});

test('versi baru: listing kontrak lama dibatalkan DULU; masih ada yang aktif → kontrak baru TIDAK dideploy', async () => {
  const R2 = { [KUNCI]: JSON.stringify({ ...cfgAwal(), versi: 2, lama: [{ versi: 1, address: '0x62e6E2c44a4b3E7C68d44626C7B80B6e243e1549', token: [{ id: 1 }, { id: 2 }], listing: { 1: { hash: '0xaa' } } }] }) };
  const urut = [];
  const api = async (p) => (p.startsWith('/chain/base/contract/') ? { collection: 'quran-lama' } : { listings: [{ order_hash: '0xaa', ...kompon(w[1].address, '0x62e6E2c44a4b3E7C68d44626C7B80B6e243e1549', 1) }] });
  const batal = async ({ pesanan }) => { urut.push(['batal', pesanan.map((x) => x.hash)]); return { dikirim: false, alasan: 'saldo tidak cukup' }; };
  const nonce = await provider.getTransactionCount(w[1].address);
  const r = await terbitGaleri({ io: io(R2), provider, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {}, api, batal, cekAktif: async (hs) => hs, jeda: 0 });
  assert.equal(r.waiting, 'versi-lama');
  assert.deepEqual(urut, [['batal', ['0xaa']]]);
  assert.equal(await provider.getTransactionCount(w[1].address), nonce, 'tidak ada transaksi deploy');
  const cfg = JSON.parse(R2[KUNCI]);
  assert.equal(cfg.address, undefined);
  assert.equal(cfg.lama[0].tutup, undefined);
  assert.match(cfg.errors.join(' '), /masih aktif/);
});

test('versi baru: listing lama mati → kontrak lama ditutup, kontrak baru dideploy & dicetak 10/5, lalu dilisting', async () => {
  const lamaAddr = '0x62e6E2c44a4b3E7C68d44626C7B80B6e243e1549';
  const token = tokenQuran().map(({ id, juz, edisi, usd }) => ({ id, juz, edisi, usd }));
  const R2 = { [KUNCI]: JSON.stringify({ ...cfgAwal(), token, versi: 2, lama: [{ versi: 1, address: lamaAddr, token: [{ id: 1 }], listing: { 1: { hash: '0xaa' } } }] }) };
  const api = async (p) => (p.startsWith('/chain/base/contract/') ? { collection: 'quran-lama' } : { listings: [{ order_hash: '0xaa', ...kompon(w[1].address, lamaAddr, 1) }] });
  let dibatal = [];
  const batal = async ({ pesanan }) => { dibatal = pesanan.map((x) => x.hash); return { dikirim: true, tx: '0xtx', batal: dibatal, biayaEth: '0.0000066' }; };
  const listings = [];
  const sdk = { createListing: async (o) => { listings.push(o); return { orderHash: `0x${String(listings.length).padStart(64, '0')}` }; } };
  const x = { ...io(R2), feed: await feed.getAddress() };
  const r = await terbitGaleri({ io: x, provider, sdk, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {}, api, batal, cekAktif: async () => [], jeda: 0 });
  assert.deepEqual(dibatal, ['0xaa']);
  assert.equal(r.minted, 31);
  assert.equal(r.dibuat, 31);
  const cfg = JSON.parse(R2[KUNCI]);
  assert.equal(cfg.lama[0].tutup, true);
  assert.equal(cfg.lama[0].batal[0].dibatalkan, 1);
  assert.notEqual(cfg.address.toLowerCase(), lamaAddr.toLowerCase());
  const c = new ethers.Contract(cfg.address, art('AxtoKanvas').abi, provider);
  assert.equal(await c.balanceOf(w[1].address, 8), 10n);
  assert.equal(await c.balanceOf(w[1].address, 31), 5n);
  const l31 = listings.find((l) => l.asset.tokenId === '31');
  assert.equal(l31.quantity, 5);
  assert.equal(ethers.parseEther(l31.amount), weiSatuan(500_000, 3000n * 10n ** 8n) * 5n);
  // putaran berikutnya: kontrak lama sudah tertutup → tidak ada pembatalan lagi
  dibatal = [];
  await terbitGaleri({ io: x, provider, sdk, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {}, api, batal, cekAktif: async () => [], jeda: 0 });
  assert.deepEqual(dibatal, []);
});
