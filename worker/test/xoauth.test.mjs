import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buatState, bacaState, tantangan, callback, AKUN, REDIRECT } from '../src/xoauth.js';

test('state OAuth X bertanda tangan: sah, kedaluwarsa 10 menit, tidak bisa dipalsukan', async () => {
  const s = await buatState('kunci', 'KPinisi', 'abcdefghijklmnopqrstu', 1_000_000_000_000);
  assert.deepEqual(await bacaState('kunci', s, 1_000_000_100_000), { akun: 'KPinisi', id: 'abcdefghijklmnopqrstu' });
  assert.equal(await bacaState('kunci', s, 1_000_000_700_000), null);
  assert.equal(await bacaState('lain', s, 1_000_000_100_000), null);
  assert.equal(await bacaState('kunci', s.replace('KPinisi', 'axtodigital'), 1_000_000_100_000), null);
  assert.deepEqual(AKUN, ['axtodigital', 'KPinisi', 'Flagship_2026']);
  assert.equal(REDIRECT, 'https://axto.io/x/callback');
});

test('PKCE S256 = base64url(SHA-256(verifier))', async () => {
  const { createHash } = await import('node:crypto');
  const v = 'dBjftJeZ4CVP-mJ92K1ZhNpOIRXVaHGnXz4lzNVo0wk';
  assert.equal(await tantangan(v), createHash('sha256').update(v).digest('base64url'));
});

test('callback: tukar kode, cocokkan @username, simpan token di R2 privat (tanpa menampilkan token)', async () => {
  const R2 = { 'private/x-oauth2-awal.json': JSON.stringify({ akun: { KPinisi: { client_id: 'cid', client_secret: 'sec', jenis_aplikasi: 'web' } } }) };
  const KV = {};
  const env = {
    DATA_KEY: 'k',
    STORE: { get: async (k) => (R2[k] ? { json: async () => JSON.parse(R2[k]), etag: '1' } : null), put: async (k, v) => { R2[k] = v; return {}; } },
    CACHE: { get: async (k) => KV[k] ?? null, put: async (k, v) => { KV[k] = v; }, delete: async (k) => { delete KV[k]; } },
  };
  KV['xpkce:abcdefghijklmnopqrstu'] = 'verifier';
  const state = await buatState('k', 'KPinisi', 'abcdefghijklmnopqrstu');
  const calls = [];
  const fetchImpl = async (u, o = {}) => { calls.push([u, o]); return u.endsWith('/token') ? new Response(JSON.stringify({ access_token: 'AT', refresh_token: 'RT', expires_in: 7200, scope: 'tweet.read' })) : new Response(JSON.stringify({ data: { id: '9', username: 'kpinisi' } })); };
  const r = await callback(new Request('https://axto.io/x/callback'), env, new URL(`https://axto.io/x/callback?code=C&state=${state}`), fetchImpl);
  const html = await r.text();
  assert.equal(r.status, 200);
  assert.ok(!html.includes('AT') && !html.includes('RT'));
  const saved = JSON.parse(R2['private/x-oauth/KPinisi.json']);
  assert.equal(saved.refresh_token, 'RT');
  assert.match(calls[0][1].headers.authorization, /^Basic /);
  assert.match(calls[0][1].body, /code_verifier=verifier/);
  assert.equal(KV['xpkce:abcdefghijklmnopqrstu'], undefined); // sekali pakai
});
