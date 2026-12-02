/**
 * Jual langsung di axto.io (engine/src/jual.js): hash pesanan & digest BulkOrder harus sama persis dengan EIP-712 ethers
 * (yang sama dengan Seaport), bukti Merkle tiap token sampai ke akar yang ditandatangani, harga tidak pernah di luar
 * $1.000–$100.000 dan selalu 6 desimal USDC.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import { keccak_256 } from '@noble/hashes/sha3.js';
import * as J from '../../engine/src/jual.js';
import { tokenInfo } from '../../engine/src/opensea.js';

const K = (b) => keccak_256(b);
const KONTRAK = '0xaAF8d0DE288486bAB44AFF64f7758070bbaB616d';
const DOMAIN = { name: 'Seaport', version: '1.6', chainId: 8453, verifyingContract: J.SEAPORT };
const TYPES = {
  OrderComponents: [
    { name: 'offerer', type: 'address' }, { name: 'zone', type: 'address' }, { name: 'offer', type: 'OfferItem[]' },
    { name: 'consideration', type: 'ConsiderationItem[]' }, { name: 'orderType', type: 'uint8' }, { name: 'startTime', type: 'uint256' },
    { name: 'endTime', type: 'uint256' }, { name: 'zoneHash', type: 'bytes32' }, { name: 'salt', type: 'uint256' },
    { name: 'conduitKey', type: 'bytes32' }, { name: 'counter', type: 'uint256' },
  ],
  OfferItem: [
    { name: 'itemType', type: 'uint8' }, { name: 'token', type: 'address' }, { name: 'identifierOrCriteria', type: 'uint256' },
    { name: 'startAmount', type: 'uint256' }, { name: 'endAmount', type: 'uint256' },
  ],
  ConsiderationItem: [
    { name: 'itemType', type: 'uint8' }, { name: 'token', type: 'address' }, { name: 'identifierOrCriteria', type: 'uint256' },
    { name: 'startAmount', type: 'uint256' }, { name: 'endAmount', type: 'uint256' }, { name: 'recipient', type: 'address' },
  ],
};
const O = { kontrak: KONTRAK, counter: 191789630506732157340973214486376212362n, mulai: 1764720000, akhir: 1780272000, salt: 123456789012345678901234567890n };
const hargaUji = (t) => [1000, 1200, 2500, 9000, 100000][t % 5];
const pesananEthers = (t, o = O, usd = hargaUji(t)) => ({
  offerer: J.TOKO, zone: ethers.ZeroAddress,
  offer: [{ itemType: 2, token: o.kontrak, identifierOrCriteria: t, startAmount: 1, endAmount: 1 }],
  consideration: [{ itemType: 1, token: J.USDC, identifierOrCriteria: 0, startAmount: BigInt(usd) * 1_000_000n, endAmount: BigInt(usd) * 1_000_000n, recipient: J.TOKO }],
  orderType: 0, startTime: o.mulai, endTime: o.akhir, zoneHash: ethers.ZeroHash, salt: o.salt, conduitKey: J.CONDUIT_KEY, counter: o.counter,
});

test('domain Seaport 1.6 Base = konstanta (dibaca dari rantai)', () => {
  assert.equal(ethers.TypedDataEncoder.hashDomain(DOMAIN), J.DOMAIN_SEPARATOR);
});

test('daun = orderHash EIP-712 OrderComponents (sama dengan ethers) untuk berbagai token & harga', () => {
  const pd = J.pembuatDaun(K, O, hargaUji);
  for (const t of [1, 2, 3, 255, 256, 65_537, 9_999_999, 16_666_667]) {
    assert.equal(J.keHex(pd.daun(t)), ethers.TypedDataEncoder.hashStruct('OrderComponents', TYPES, pesananEthers(t)), `token ${t}`);
  }
});

test('satuan USDC: 6 desimal, hanya $1.000–$100.000 bilangan bulat', () => {
  assert.equal(J.satuanUsdc(1000), 1_000_000_000n);
  assert.equal(J.satuanUsdc(100_000), 100_000_000_000n);
  for (const x of [999, 100_001, 1500.5, NaN, 0, -1000, '1000']) assert.throws(() => J.satuanUsdc(x), RangeError, String(x));
  // harga mesin nyata selalu lolos (sampel dari tiap jenis koleksi)
  for (const k of ['time', 'g-quran', 'one-stamp-3', 'heroes-7']) for (let t = 1; t <= 300; t += 1) J.satuanUsdc(tokenInfo(k, t).priceUsd);
});

test('digest BulkOrder (pohon penuh 2^3) = EIP-712 ethers dengan tipe OrderComponents[2][2][2]', () => {
  const n = 8;
  const pd = J.pembuatDaun(K, O, hargaUji);
  const b = 2;
  const akarB = new Uint8Array((n / 4) * 32);
  for (let c = 0; c < n / 4; c += 1) akarB.set(J.bongkahan(K, pd.daun, n, c, b).akar, c * 32);
  const { akar } = J.pohonAtas(K, akarB, 3, b);
  const tree = [[[1, 2], [3, 4]], [[5, 6], [7, 8]]].map((x) => x.map((y) => y.map((t) => pesananEthers(t))));
  const tipe = { BulkOrder: [{ name: 'tree', type: 'OrderComponents[2][2][2]' }], ...TYPES };
  assert.equal(J.keHex(J.digestBulk(K, akar, 3)), ethers.TypedDataEncoder.hash(DOMAIN, tipe, { tree }));
  // string tipe kita = encodeType ethers (Seaport memakai konstanta dari string yang sama)
  assert.equal(J.TIPE.bulk(3), ethers.TypedDataEncoder.from(tipe).encodeType('BulkOrder'));
  assert.equal(J.TIPE.order, ethers.TypedDataEncoder.from(TYPES).encodeType('OrderComponents'));
});

/** Pohon naif (semua daun, kosong = nol) untuk membandingkan pembagian bongkahan. */
function akarNaif(pd, n, h) {
  let lapis = [];
  for (let i = 0; i < 2 ** h; i += 1) lapis.push(i < n ? pd.daun(i + 1) : new Uint8Array(32));
  while (lapis.length > 1) {
    const atas = [];
    for (let i = 0; i < lapis.length; i += 2) { const b = new Uint8Array(64); b.set(lapis[i], 0); b.set(lapis[i + 1], 32); atas.push(K(b)); }
    lapis = atas;
  }
  return J.keHex(lapis[0]);
}

function manifesUji(n, b, wallet, harga = hargaUji) {
  const h = J.tinggi(n);
  const pd = J.pembuatDaun(K, { ...O, toko: wallet.address }, harga);
  const m = Math.ceil(n / 2 ** b);
  const akarB = new Uint8Array(m * 32);
  for (let c = 0; c < m; c += 1) akarB.set(J.bongkahan(K, pd.daun, n, c, b).akar, c * 32);
  const { akar } = J.pohonAtas(K, akarB, h, b);
  const sig = wallet.signingKey.sign(J.digestBulk(K, akar, h)).serialized;
  return { ...O, salt: O.salt.toString(), counter: O.counter.toString(), toko: wallet.address, n, h, b, root: J.keHex(akar), sig, akar: Buffer.from(akarB).toString('base64'), pd };
}

test('pohon berbongkah = pohon naif (n tidak pangkat dua, bongkahan terakhir sebagian, bongkahan kosong)', () => {
  const w = ethers.Wallet.createRandom();
  for (const [n, b] of [[1, 1], [5, 1], [37, 2], [100, 3], [1000, 4]]) {
    const m = manifesUji(n, b, w);
    assert.equal(m.root, akarNaif(m.pd, n, J.tinggi(n)), `n=${n} b=${b}`);
  }
});

test('tanda tangan token: sig ‖ indeks ‖ bukti sampai akar; penanda tangan = wallet toko; panjang = Seaport', () => {
  const w = ethers.Wallet.createRandom();
  const n = 20_000;
  const m = manifesUji(n, 13, w);
  assert.equal(m.h, 15);
  for (const t of [1, 2, 8192, 8193, 16_384, 19_999, 20_000]) {
    const tt = J.tandaTanganToken(K, m, hargaUji, t);
    const u = J.hexKe(tt);
    assert.equal(u.length, 65 + 3 + 32 * m.h);
    assert.equal((u[65] << 16) | (u[66] << 8) | u[67], t - 1, 'indeks 3 bita big-endian');
    assert.equal(ethers.recoverAddress(J.digestBulk(K, J.hexKe(m.root), m.h), ethers.hexlify(u.subarray(0, 65))), w.address);
  }
  // harga berbeda dari yang ditandatangani → ditolak sebelum ada transaksi
  assert.throws(() => J.tandaTanganToken(K, m, (t) => hargaUji(t + 1), 5), /tidak cocok/);
  assert.throws(() => J.tandaTanganToken(K, m, hargaUji, n + 1), RangeError);
});

test('parameter beli: BasicOrderParameters ERC20→ERC721 (tipe 8), harga USDC, conduit OpenSea', () => {
  const m = { ...O, toko: J.TOKO, salt: '7' };
  const p = J.parameterBeli(m, 42, 2500, '0xab');
  assert.equal(p.length, 18);
  assert.equal(p[0], J.USDC);
  assert.equal(p[2], '2500000000');
  assert.equal(p[5], KONTRAK);
  assert.equal(p[6], 42);
  assert.equal(p[8], 8);
  assert.equal(p[13], J.CONDUIT_KEY);
  assert.equal(p[17], '0xab');
});
