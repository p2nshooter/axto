/** Mesin pindah akun Cloudflare: rencana dalam jatah gratis & segel ulang vault (tanpa jaringan). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import { rencana, buka, segel } from '../../ops/pindah-cf.mjs';

test('rencana: vault dulu, terkecil → terbesar, bucket yang melewati penyimpanan gratis ditunda', () => {
  const r = rencana({ 'axto-nft-data': { count: 900_000, bytes: 7e9 }, 'axto-vault-data': { count: 10, bytes: 5e4 }, 'xaa-data': { count: 62, bytes: 1e6 }, 'ulyah-media': { count: 54_316, bytes: 2e9 } }, 8e9);
  assert.deepEqual(r.salin, ['axto-vault-data', 'xaa-data', 'ulyah-media']);
  assert.deepEqual(r.tunda, ['axto-nft-data']);
  assert.ok(r.total <= 8e9);
});

test('segel ulang: berkas kunci lama terbuka & tersegel kunci baru (isi sama), berkas biasa dikenali', () => {
  const lama = 'kunci-lama';
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', createHmac('sha256', lama).update('axto:DEPLOYER_ENC').digest(), iv);
  const ct = Buffer.concat([c.update('rahasia', 'utf8'), c.final()]);
  const teks = JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
  const h = buka(teks, lama);
  assert.equal(h.label, 'axto:DEPLOYER_ENC');
  assert.equal(h.isi.toString(), 'rahasia');
  const baru = segel(h.isi, 'kunci-baru', h.label);
  assert.equal(buka(baru, 'kunci-baru').isi.toString(), 'rahasia');
  assert.equal(buka(baru, lama).label, null);
  assert.equal(buka('{"a":1}', lama), null);
});
