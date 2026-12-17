/** Segel ECIES: hanya kunci privat pasangan kunci publik tujuan yang bisa membuka; isi tidak terbaca di berkas segel. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { tutup, buka } from '../scripts/segel.mjs';

test('tutup lalu buka dengan kunci yang benar; kunci lain ditolak', () => {
  const dompet = ethers.Wallet.createRandom();
  const lain = ethers.Wallet.createRandom();
  const teks = ethers.Wallet.createRandom().address;
  const s = tutup(teks, dompet.signingKey.publicKey);
  assert.ok(!JSON.stringify(s).toLowerCase().includes(teks.slice(2).toLowerCase()));
  assert.equal(buka(s, dompet.privateKey), teks);
  assert.throws(() => buka(s, lain.privateKey));
  assert.throws(() => buka({ ...s, data: s.data.replace(/^./, (c) => (c === '0' ? '1' : '0')) }, dompet.privateKey));
});

test('segel alamat pengelola lelang berformat benar dan tidak memuat alamat terbuka', () => {
  const s = JSON.parse(readFileSync(new URL('../segel/pengelola-lelang.json', import.meta.url), 'utf8'));
  assert.equal(s.v, 1);
  assert.equal(s.skema, 'secp256k1-ecdh+hkdf-sha256+aes-256-gcm');
  assert.doesNotMatch(JSON.stringify(s), /0x[0-9a-fA-F]{40}/);
  assert.equal(Buffer.from(s.efemeral, 'hex').length, 33);
});
