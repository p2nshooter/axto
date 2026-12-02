// Pintu admin tersembunyi: 2FA + email + sandi admin ulyah.com, diverifikasi lewat API ulyah.com (tanpa sandi di axto.io).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminPasswordLogin, session } from '../src/auth.js';

const mem = () => {
  const m = new Map();
  return {
    m,
    async get(k) { const v = m.get(k); return v == null ? null : { text: async () => v, json: async () => JSON.parse(v) }; },
    async put(k, v) { m.set(k, typeof v === 'string' ? v : JSON.stringify(v)); return { etag: '1' }; },
    async head(k) { return m.has(k) ? { etag: '1' } : null; },
    async delete(k) { m.delete(k); },
    async list() { return { objects: [...m.keys()].map((key) => ({ key })), truncated: false }; },
  };
};
const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
const ulyah = (log) => async (url, init) => {
  const b = JSON.parse(init.body);
  log.push([url, b]);
  const res = (s, j) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
  if (url.endsWith('/admin/auth/login')) return b.email === 'owner@ulyah.com' && b.password === 'benar' ? res(200, { needsTotpCode: true, pendingToken: 'P1' }) : b.email === 'adik@ulyah.com' ? res(200, { ok: true }) : res(401, { error: 'x' });
  if (url.endsWith('/admin/auth/totp')) return b.pendingToken === 'P1' && b.code === '123456' ? res(200, { ok: true }) : res(401, { error: 'Invalid code' });
  return res(404, {});
};

test('2FA + sandi benar → sesi admin axto.io; salah satu salah → ditolak; akun tanpa 2FA ditolak', async () => {
  const env = { STORE: mem(), ADMIN_WALLET: ADMIN };
  const log = [];
  await assert.rejects(adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'benar', code: '12' }, ulyah(log)), /kode_2fa/);
  assert.equal(log.length, 0, 'tanpa kode 2FA tidak ada panggilan ke ulyah.com');
  await assert.rejects(adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'salah', code: '123456' }, ulyah(log)), /kredensial/);
  await assert.rejects(adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'benar', code: '654321' }, ulyah(log)), /kode_2fa/);
  await assert.rejects(adminPasswordLogin(env, { email: 'adik@ulyah.com', password: 'apa', code: '123456' }, ulyah(log)), /wajib_2fa/);
  const r = await adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'benar', code: '123456' }, ulyah(log));
  assert.equal(r.wallet, ADMIN);
  const tok = /__Host-axto=([A-Za-z0-9_-]{43})/.exec(r.cookie)[1];
  const s = await session(new Request('https://axto.io/', { headers: { cookie: `__Host-axto=${tok}` } }), env);
  assert.equal(s.admin, true);
  assert.ok(![...env.STORE.m.values()].some((v) => v.includes('benar')), 'sandi tidak pernah disimpan');
});

test('kunci 2FA milik axto.io (R2 privat): kode TOTP diperiksa lokal, sandi tetap lewat ulyah.com', async () => {
  const { totpOk } = await import('../src/auth.js');
  // vektor uji RFC 6238 (SHA-1): kunci "12345678901234567890" → base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ, t=59 s → 94287082 (6 digit: 287082)
  assert.equal(await totpOk('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '287082', 59_000), true);
  assert.equal(await totpOk('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '287083', 59_000), false);
  const env = { STORE: mem(), ADMIN_WALLET: ADMIN };
  await env.STORE.put('private/admin-2fa.json', JSON.stringify({ totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }));
  const log = [];
  await assert.rejects(adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'salah', code: '000000' }, ulyah(log)), /kredensial/);
  await assert.rejects(adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'benar', code: '000000' }, ulyah(log)), /kode_2fa/);
});

test('kode dari 2FA ulyah.com juga diterima walau kunci axto ada (pemilik 2 Des 2026: „2Fa nya ini bermasalah“)', async () => {
  const env = { STORE: mem(), ADMIN_WALLET: ADMIN };
  await env.STORE.put('private/admin-2fa.json', JSON.stringify({ totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }));
  const log = [];
  // 123456 bukan kode kunci axto saat ini, tetapi kode 2FA ulyah.com yang sah → masuk
  const r = await adminPasswordLogin(env, { email: 'owner@ulyah.com', password: 'benar', code: '123456' }, ulyah(log));
  assert.equal(r.wallet, ADMIN);
  assert.ok(log.some(([u]) => u.endsWith('/admin/auth/totp')));
});

test('jendela waktu: kode yang baru berganti (sampai 2 langkah ke belakang) masih diterima, lebih jauh ditolak', async () => {
  const { totpOk } = await import('../src/auth.js');
  const K = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(await totpOk(K, '287082', 59_000 + 60_000), true); // kode t=59 s dipakai 60 s kemudian
  assert.equal(await totpOk(K, '287082', 59_000 + 120_000), false);
});
