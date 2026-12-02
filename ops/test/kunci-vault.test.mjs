// Kunci layanan pemilik terkunci di vault R2 (pemilik, 2 Des 2026: „save key nya di R2, dan lock“): segel saluran privat
// (AES-256-GCM, HMAC Global API Key) terbuka hanya dengan kunci yang sama; nilai disamarkan di log GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import { bukaSegel, samarkan, bukaKunciVault } from '../kunci-vault.mjs';

function segel(teks, cfKey) { // sama dengan seal() di ops/private-bundle.mjs
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', createHmac('sha256', cfKey).update('axto:BUNDLE_KEY').digest(), iv);
  const ct = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

test('segel vault terbuka dengan kunci yang sama, ditolak dengan kunci lain', () => {
  const s = segel(JSON.stringify({ storacha: { access_key: 'AKSES12345' } }), 'kunci-cf');
  assert.equal(bukaSegel(s, 'kunci-cf').storacha.access_key, 'AKSES12345');
  assert.throws(() => bukaSegel(s, 'kunci-lain'));
});

test('nilai rahasia didaftarkan ::add-mask:: (hanya di GitHub Actions), teks biasa tidak', () => {
  const lama = process.env.GITHUB_ACTIONS;
  process.env.GITHUB_ACTIONS = 'true';
  const keluar = [];
  samarkan({ a: 'RAHASIA-PANJANG-1', b: { c: 'pendek', d: 'kalimat dengan spasi tidak disamarkan' } }, (s) => keluar.push(s));
  process.env.GITHUB_ACTIONS = lama;
  assert.deepEqual(keluar, ['::add-mask::RAHASIA-PANJANG-1']);
});

test('baca vault: nama hanya kunci-*, gagal baca → null', async () => {
  const env = { CF_LAMA_ACCOUNT_ID: 'a', CF_LAMA_EMAIL: 'e', CF_LAMA_API_KEY: 'kunci-cf' };
  assert.equal(await bukaKunciVault('../cfg/x.json', env, async () => { throw new Error('tidak boleh'); }), null);
  assert.equal(await bukaKunciVault('kunci-penyimpanan.json', env, async () => new Response('x', { status: 404 })), null);
  const s = segel(JSON.stringify({ ok: 1 }), 'kunci-cf');
  let url = '';
  const r = await bukaKunciVault('kunci-penyimpanan.json', env, async (u) => { url = u; return new Response(s); });
  assert.equal(r.ok, 1);
  assert.match(url, /\/r2\/buckets\/axto-vault-data\/objects\/kunci%2Fkunci-penyimpanan\.json$/);
});
