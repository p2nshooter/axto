// The Buyback Cashier's hand-made calls must match the contract's signatures and ethers' encoding byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { ethers } = createRequire(new URL('../../../worker/package.json', import.meta.url))('ethers');
import { pemilih } from '../abi.mjs';
import { SEL, GALAT, TRANSFER, panggil, topikAlamat, uraiUnit, uraiAlamat, jumlah, alasan, sahAlamat } from '../kasir-rantai.mjs';

const SIG = {
  daftar: 'daftar()', terdaftar: 'terdaftar(address)', jedaBuyback: 'jedaBuyback()', unit: 'unit(address,uint256)',
  nilaiBuyback: 'nilaiBuyback(address,uint256)', ambilKembali: 'ambilKembali(address,uint256)', ownerOf: 'ownerOf(uint256)',
  balanceOf: 'balanceOf(address)', safeTransferFrom: 'safeTransferFrom(address,address,uint256)',
};
const KAS = '0x1111111111111111111111111111111111111111';
const GAL = '0x2222222222222222222222222222222222222222';
const DOMPET = ethers.getAddress('0xabcdef0123456789abcdef0123456789abcdef01'); // mixed case, as wallets give it

test('every selector belongs to its signature', () => {
  for (const [k, sig] of Object.entries(SIG)) assert.equal(SEL[k], pemilih(sig), sig);
  assert.equal(TRANSFER, ethers.id('Transfer(address,address,uint256)'));
  const errs = { 'BelumTerdaftar()': 'belum-terdaftar', 'TidakBisaBuyback()': 'tidak-bisa', 'Dijeda()': 'dijeda', 'BukanGaleri()': 'bukan-galeri', 'ERC20InsufficientAllowance(address,uint256,uint256)': 'kasir-sibuk', 'ERC20InsufficientBalance(address,uint256,uint256)': 'kasir-sibuk', 'SafeERC20FailedOperation(address)': 'kasir-sibuk' };
  for (const [sig, nama] of Object.entries(errs)) assert.equal(GALAT[pemilih(sig)], nama, sig);
});

test('calls are encoded exactly as ethers encodes them', () => {
  const i = new ethers.Interface(Object.values(SIG).map((s) => `function ${s}`));
  assert.equal(panggil(SEL.daftar), i.encodeFunctionData('daftar', []));
  assert.equal(panggil(SEL.terdaftar, DOMPET), i.encodeFunctionData('terdaftar', [DOMPET]));
  assert.equal(panggil(SEL.unit, GAL, 123456789012345678901234567890n), i.encodeFunctionData('unit', [GAL, 123456789012345678901234567890n]));
  assert.equal(panggil(SEL.safeTransferFrom, DOMPET, KAS, 7n), i.encodeFunctionData('safeTransferFrom(address,address,uint256)', [DOMPET, KAS, 7n]));
  assert.equal(panggil(SEL.ambilKembali, GAL, 42), i.encodeFunctionData('ambilKembali', [GAL, 42]));
  assert.equal(topikAlamat(DOMPET), ethers.zeroPadValue(DOMPET.toLowerCase(), 32));
  assert.throws(() => panggil(SEL.terdaftar, 'bukan-alamat'));
  assert.ok(sahAlamat(KAS) && !sahAlamat('0x12') && !sahAlamat(null));
});

test('a Unit read from the Kas is decoded field by field', () => {
  const kode = ethers.AbiCoder.defaultAbiCoder();
  const hex = kode.encode(['tuple(uint96,uint96,uint16,uint16,uint8,uint8,bool,address)'], [[2n * 10n ** 18n, 93n * 10n ** 16n, 5000, 0, 2, 1, true, DOMPET]]);
  const u = uraiUnit(hex);
  assert.deepEqual(u, { harga: 2n * 10n ** 18n, cadangan: 93n * 10n ** 16n, g: 5000, v: 0, ke: 2, status: 'aktif', eth: true, pemegang: DOMPET.toLowerCase() });
  const usdc = uraiUnit(kode.encode(['tuple(uint96,uint96,uint16,uint16,uint8,uint8,bool,address)'], [[1000n * 10n ** 6n, 465n * 10n ** 6n, 5000, 0, 4, 4, false, DOMPET]]));
  assert.equal(usdc.status, 'gugur');
  assert.equal(usdc.eth, false);
  assert.equal(uraiUnit('0x'), null);
  assert.equal(uraiAlamat(kode.encode(['address'], [DOMPET])), DOMPET.toLowerCase());
});

test('amounts are shown in their own currency', () => {
  assert.equal(jumlah(465_000_000n, false, 'id-ID'), '465,00 USDC');
  assert.equal(jumlah(1_234_567_890n, false, 'en-US'), '1,234.56 USDC');
  assert.equal(jumlah(93n * 10n ** 16n, true, 'id-ID'), '0,93 ETH');
  assert.equal(jumlah(10n ** 18n, true, 'en-US'), '1 ETH');
  assert.equal(jumlah(1_234_567_891_234_567_890n, true, 'en-US'), '1.234567 ETH');
});

test("a wallet's or endpoint's error becomes a plain reason", () => {
  assert.equal(alasan({ code: 4001, message: 'User rejected the request.' }), 'batal');
  assert.equal(alasan({ message: 'execution reverted', data: '0xce27c86e' }), 'belum-terdaftar');
  assert.equal(alasan({ error: { data: { data: '0xfb8f41b2' + '0'.repeat(192) } } }), 'kasir-sibuk');
  assert.equal(alasan({ message: 'insufficient funds for gas * price + value' }), 'gas');
  assert.equal(alasan({ message: 'something else' }), '');
});

test('the Cashier config ships closed and lists no wallet of the business', () => {
  const k = JSON.parse(readFileSync(new URL('../kas.json', import.meta.url), 'utf8'));
  assert.ok(k.kas === null || sahAlamat(k.kas));
  assert.ok(Array.isArray(k.galeri) && k.galeri.every((g) => sahAlamat(g.alamat) && Array.isArray(g.nama)));
  assert.deepEqual(Object.keys(k).sort(), ['_', 'aktif', 'blok', 'galeri', 'kas']);
});
