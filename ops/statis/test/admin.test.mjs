import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { akun, langkahTotp } from '../akun.mjs';

// in-memory stand-in for an R2 bucket, with the conditional writes the portal relies on
function r2() {
  const m = new Map();
  let n = 0;
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { json: async () => JSON.parse(o.v), text: async () => o.v, etag: o.etag, customMetadata: o.meta } : null; },
    async put(k, v, opt = {}) {
      const ada = m.get(k);
      if (opt.onlyIf?.etagDoesNotMatch === '*' && ada) return null;
      if (opt.onlyIf?.etagMatches && (!ada || ada.etag !== opt.onlyIf.etagMatches)) return null;
      m.set(k, { v: typeof v === 'string' ? v : new TextDecoder().decode(v), meta: opt.customMetadata || {}, etag: `e${++n}` });
      return {};
    },
    async list({ prefix = '' } = {}) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
    async delete(k) { m.delete(k); },
  };
}
const RAHASIA = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
function kodeTotp(rahasia, kini = Date.now()) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bit = '';
  for (const ch of rahasia) bit += A.indexOf(ch).toString(2).padStart(5, '0');
  const kunci = Buffer.from(Array.from({ length: Math.floor(bit.length / 8) }, (_, i) => parseInt(bit.slice(i * 8, i * 8 + 8), 2)));
  const m = Buffer.alloc(8);
  m.writeBigUInt64BE(BigInt(Math.floor(kini / 30_000)));
  const h = createHmac('sha1', kunci).update(m).digest();
  const o = h[19] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
let ip = 0;
const masuk = (B, body) => akun(new Request('https://axto.io/api/akun/admin/masuk', { method: 'POST', headers: { origin: 'https://axto.io', 'content-type': 'application/json', 'cf-connecting-ip': `10.0.0.${++ip}` }, body: JSON.stringify(body) }), { ANGGOTA: B });

test('TOTP: the current code is accepted, a wrong one is not', async () => {
  const kini = Date.now();
  assert.ok((await langkahTotp(RAHASIA, kodeTotp(RAHASIA, kini), kini)) > 0);
  assert.ok((await langkahTotp(RAHASIA, kodeTotp(RAHASIA, kini - 30_000), kini)) > 0, 'a code typed one step late still works');
  const sah = new Set([-2, -1, 0, 1].map((d) => kodeTotp(RAHASIA, kini + d * 30_000)));
  const salah = ['000000', '111111', '222222', '333333', '444444'].find((x) => !sah.has(x));
  assert.equal(await langkahTotp(RAHASIA, salah, kini), -1);
});

test('admin sign-in: axto.io’s own 2FA, first sign-in sets the password, codes work once', async () => {
  const B = r2();
  // no 2FA key yet: nobody can sign in with a password
  let j = await (await masuk(B, { email: 'admin@contoh.test', sandi: 'sandi-rahasia-1', kode: '123456' })).json();
  assert.equal(j.alasan, '2fa-belum');
  await B.put('sistem/admin-2fa.json', JSON.stringify({ totp: RAHASIA }));
  // a wrong code is refused and nothing is claimed
  j = await (await masuk(B, { email: 'admin@contoh.test', sandi: 'sandi-rahasia-1', kode: kodeTotp(RAHASIA) === '111111' ? '222222' : '111111' })).json();
  assert.equal(j.alasan, 'kode-2fa');
  assert.ok(!B.m.has('sistem/admin.json'));
  // the first sign-in with a valid code sets the admin e-mail and password
  const kode = kodeTotp(RAHASIA);
  const r = await masuk(B, { email: 'Admin@Contoh.test', sandi: 'sandi-rahasia-1', kode });
  j = await r.json();
  assert.equal(j.ok, true);
  assert.match(r.headers.get('set-cookie') || '', /axto_sesi=/);
  assert.equal(JSON.parse(B.m.get('sistem/admin.json').v).email, 'admin@contoh.test');
  // the same code cannot be used again
  j = await (await masuk(B, { email: 'admin@contoh.test', sandi: 'sandi-rahasia-1', kode })).json();
  assert.equal(j.alasan, 'kode-terpakai');
  // a wrong password or another e-mail is refused even with a valid code
  B.m.delete([...B.m.keys()].find((k) => k.startsWith('nonce/totp-')));
  j = await (await masuk(B, { email: 'admin@contoh.test', sandi: 'salah-sandinya', kode })).json();
  assert.equal(j.alasan, 'kredensial');
  j = await (await masuk(B, { email: 'lain@contoh.test', sandi: 'sandi-rahasia-1', kode })).json();
  assert.equal(j.alasan, 'kredensial');
  // nothing in the answers names another site
  assert.ok(!JSON.stringify(j).includes('ulyah'));
});

test('admin sign-in: too many failures lock the door for ten minutes', async () => {
  const B = r2();
  await B.put('sistem/admin-2fa.json', JSON.stringify({ totp: RAHASIA }));
  await B.put('sistem/admin-gagal.json', JSON.stringify({ slot: Math.floor(Date.now() / 600_000), n: 20 }));
  const j = await (await masuk(B, { email: 'admin@contoh.test', sandi: 'sandi-rahasia-1', kode: kodeTotp(RAHASIA) })).json();
  assert.equal(j.alasan, 'terlalu-sering');
});
