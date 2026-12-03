/** Penerbit galeri kanvas di ganache: hanya wallet pemilik, deploy sekali, cetak edisi 1–10.000, listing per kanvas. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { terbitGaleri, weiSatuan, pecahDigit, CONDUIT } from '../galeri-terbit.mjs';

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
  // Al-Qur'an v2: $1.000 per eksemplar → 0,334 ETH; total 10.000 eksemplar = 3.340 ETH (tetap 3 angka penting)
  const satu = weiSatuan(1_000, 3000n * 10n ** 8n);
  assert.equal(satu, 334_000_000_000_000_000n);
  assert.equal((satu * 10_000n).toString().replace(/0+$/, ''), '334');
});

test('sisa edisi dipecah per digit; total tiap bagian ≤ 4 angka penting', () => {
  assert.deepEqual(pecahDigit(10_000), [10_000]);
  assert.deepEqual(pecahDigit(9_997), [9_000, 900, 90, 7]);
  assert.deepEqual(pecahDigit(10_500), [10_000, 500]);
  assert.deepEqual(pecahDigit(7), [7]);
  for (const n of [9_997, 1_234, 9_999, 5_001]) {
    const b = pecahDigit(n);
    assert.equal(b.reduce((x, y) => x + y, 0), n);
    for (const q of b) assert.ok((999n * BigInt(q)).toString().replace(/0+$/, '').length <= 4, `${q}`);
  }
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

// ── versi 2 (pemilik, 3 Des 2026: „Supply alquran juga di bikin 10000/10000“ · „listing biasa aja“ · „Harganya di rubah jadi
// $100, untuk yg 30 juz harganya $250, klo kitab & hadits harganya $100 jg.“) ──
import { tokenQuran, naikVersi, metadataQuran, koleksiQuran, EDISI, HARGA_USD, HARGA_30_JUZ_USD, HARGA_KITAB_USD, VERSI } from '../../mahakarya/galeri.mjs';
import { pesananKontrak } from '../batal-sebagian.mjs';

test('galeri Al-Qur\'an v2: 31 kanvas × 10.000 eksemplar, juz $100, kanvas 30 juz $250, kitab & hadits $100, tanpa tawaran', () => {
  const t = tokenQuran();
  assert.equal(t.length, 31);
  assert.deepEqual([EDISI, HARGA_USD, HARGA_30_JUZ_USD, HARGA_KITAB_USD], [10_000, 100, 250, 100]);
  assert.equal(t.reduce((n, x) => n + x.edisi, 0), 310_000);
  for (const x of t) assert.deepEqual([x.edisi, x.usd], [10_000, x.id === 31 ? 250 : 100], `token ${x.id}`);
  assert.deepEqual([t[30].id, t[30].juz], [31, 0]);
  const meta = { surah: [{ n: 1, lt: 'Al-Fatihah', ayat: 7 }, { n: 2, lt: 'Al-Baqarah', ayat: 286 }], juz: [{ mulai: '1:1', hal: 1 }, { mulai: '2:142', hal: 22 }] };
  const m1 = metadataQuran(meta, t[0], 'bafymedia');
  const m31 = metadataQuran(meta, t[30], 'bafymedia');
  for (const teks of [m1.description, m31.description, koleksiQuran('bafymedia').description]) {
    assert.doesNotMatch(teks, /offer|negotia|tawar/i, 'listing biasa — tanpa tawaran');
    assert.match(teks, /10,000/);
  }
  assert.ok(m31.attributes.some((a) => a.trait_type === 'Edition Size' && a.value === 10_000));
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

test('versi baru: listing lama mati → kontrak lama ditutup, kontrak baru dideploy & dicetak 31 × 10.000, lalu dilisting', async () => {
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
  assert.equal(await c.balanceOf(w[1].address, 8), 10_000n);
  assert.equal(await c.balanceOf(w[1].address, 31), 10_000n);
  assert.equal(await c.totalSupply(31), 10_000n);
  const l31 = listings.find((l) => l.asset.tokenId === '31');
  assert.equal(l31.quantity, 10_000);
  assert.equal(ethers.parseEther(l31.amount), weiSatuan(250, 3000n * 10n ** 8n) * 10_000n); // kanvas 30 juz $250
  const l8 = listings.find((l) => l.asset.tokenId === '8');
  assert.equal(ethers.parseEther(l8.amount), weiSatuan(100, 3000n * 10n ** 8n) * 10_000n); // kanvas juz $100
  assert.equal(listings.length, 31);
  // putaran berikutnya: kontrak lama sudah tertutup → tidak ada pembatalan lagi
  dibatal = [];
  await terbitGaleri({ io: x, provider, sdk, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {}, api, batal, cekAktif: async () => [], jeda: 0 });
  assert.deepEqual(dibatal, []);
});

test('terbeli sebagian: listing yang ada tetap dipakai (tanpa listing ganda); saat diperpanjang, total yang ditolak OpenSea dipecah per digit', async () => {
  const R2 = { [KUNCI]: JSON.stringify({ ...cfgAwal(), token: [{ id: 7, juz: 7, edisi: 10_000, usd: 1_000 }] }) };
  const listings = [];
  let tolak = false;
  const sdk = {
    createListing: async (o) => {
      // OpenSea (bila memeriksa total harga listing): lebih dari 4 angka penting ditolak
      if (tolak && ethers.parseEther(o.amount).toString().replace(/0+$/, '').length > 4) throw new Error('Listings at this price are not allowed. Please list at the nearest allowed increment (up to 4 significant digits)');
      listings.push(o);
      return { orderHash: `0x${String(listings.length).padStart(64, '0')}` };
    },
  };
  const x = { ...io(R2), feed: await feed.getAddress() };
  const opsi = { io: x, provider, sdk, kunci: w[1].privateKey, pemilik: w[1].address, log: () => {} };
  assert.equal((await terbitGaleri(opsi)).dibuat, 1);
  const satuan = weiSatuan(1_000, 3000n * 10n ** 8n);
  assert.deepEqual([listings[0].quantity, ethers.parseEther(listings[0].amount)], [10_000, satuan * 10_000n]);
  // 3 eksemplar terjual dari listing itu (Seaport: pembelian sebagian) → sisa 9.997, listing lama tetap berlaku
  const cfg = JSON.parse(R2[KUNCI]);
  const c = new ethers.Contract(cfg.address, art('AxtoKanvas').abi, w[1]);
  await (await c.safeTransferFrom(w[1].address, w[2].address, 7, 3, '0x')).wait();
  assert.equal((await terbitGaleri(opsi)).dibuat, 0, 'penjualan sebagian tidak memicu listing baru');
  assert.equal(listings.length, 1);
  // 1 hari sebelum habis → diperpanjang; total 9.997 × harga ditolak → 9.000 + 900 + 90 + 7, harga per eksemplar sama
  const c2 = JSON.parse(R2[KUNCI]);
  c2.listing[7].until = Math.floor(Date.now() / 1000) + 86_400;
  R2[KUNCI] = JSON.stringify(c2);
  tolak = true;
  const r = await terbitGaleri(opsi);
  assert.equal(r.dibuat, 1);
  assert.deepEqual(r.errors, []);
  const baru = listings.slice(1);
  assert.deepEqual(baru.map((o) => o.quantity), [9_000, 900, 90, 7]);
  for (const o of baru) assert.equal(ethers.parseEther(o.amount), satuan * BigInt(o.quantity));
  const l = JSON.parse(R2[KUNCI]).listing[7];
  assert.equal(l.qty, 9_997);
  assert.deepEqual(l.bagian.map((b) => b.qty), [9_000, 900, 90, 7]);
  assert.equal(l.bagian.length, 4);
});
