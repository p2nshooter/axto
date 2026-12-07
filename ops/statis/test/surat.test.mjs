import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suratAdmin, suratMasuk } from '../surat.mjs';

// a small in-memory stand-in for an R2 bucket
function r2() {
  const m = new Map();
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { json: async () => JSON.parse(o.v), text: async () => o.v, customMetadata: o.meta } : null; },
    async put(k, v, opt = {}) { m.set(k, { v: typeof v === 'string' ? v : new TextDecoder().decode(v), meta: opt.customMetadata || {} }); return {}; },
    async list({ prefix = '' } = {}) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: m.get(key).meta })) }; },
    async delete(k) { m.delete(k); },
  };
}
const draf = {
  dari: { nama: 'AXTO Museum', email: 'salam@axto.dev' },
  penerima: [{ grup: 'A', kantor: 'New York', email: 'satu@contoh.test', pilih: true }],
  paket: [{ kode: 'P01', judul: 'Satu', subjek: 'Untuk {{kantor}}', jumlah: 1, total: 100, karya: [{ nama: 'Karya', aula: 'I', harga: 100, url: 'https://axto.io/', gambar: 'https://axto.io/x.webp' }], teks: 'Halo {{kantor}}', html: '<p>Halo {{kantor}}</p>' }],
};

test('impor draf: hanya bentuk draf yang sah dan pengirim @axto.dev', async () => {
  const B = r2();
  const panggil = (b) => suratAdmin({ jalur: 'admin/surat/draf', request: new Request('https://axto.io/api/akun/admin/surat/draf', { method: 'POST' }), b, B, env: {}, admin: 'a' });
  let r = await (await panggil({ nama: 'contoh', isi: draf })).json();
  assert.equal(r.ok, true);
  assert.equal(r.paket, 1);
  assert.ok(B.m.has('surat/draf/contoh.json'));
  r = await (await panggil({ nama: '../x', isi: draf })).json();
  assert.equal(r.ok, false);
  r = await (await panggil({ nama: 'lain', isi: { ...draf, dari: { email: 'orang@luar.test' } } })).json();
  assert.equal(r.ok, false);
  const daftar = await (await suratAdmin({ jalur: 'admin/surat', request: new Request('https://axto.io/api/akun/admin/surat'), b: {}, B, env: {}, admin: 'a' })).json();
  assert.equal(daftar.draf.length, 1);
  assert.equal(daftar.layanan.kunci, false);
  // sending without a connected mail service is refused, nothing is sent
  const kirim = await (await suratAdmin({ jalur: 'admin/surat/kirim', request: new Request('https://axto.io/api/akun/admin/surat/kirim', { method: 'POST' }), b: { draf: 'contoh', paket: 'P01', penerima: ['satu@contoh.test'] }, B, env: {}, admin: 'a' })).json();
  assert.equal(kirim.ok, false);
});

test('webhook surat masuk: tanpa tanda tangan sah ditolak', async () => {
  const B = r2();
  const rahasia = 'whsec_' + btoa('kunci-uji-yang-cukup-panjang-123');
  const env = { ANGGOTA: B, SURAT_WEBHOOK: rahasia };
  const body = JSON.stringify({ type: 'email.received', data: { email_id: 'e1', from: 'a@b.test', to: ['salam@axto.dev'], subject: 'Halo' } });
  const tolak = await suratMasuk(new Request('https://axto.io/resend/webhook', { method: 'POST', body, headers: { 'svix-id': 'msg_1', 'svix-timestamp': String(Math.floor(Date.now() / 1000)), 'svix-signature': 'v1,salah' } }), env);
  assert.equal(tolak.status, 401);
  const ts = String(Math.floor(Date.now() / 1000));
  const kunci = await crypto.subtle.importKey('raw', Uint8Array.from(atob(rahasia.slice(6)), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const tt = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', kunci, new TextEncoder().encode(`msg_1.${ts}.${body}`)))));
  const ok = await suratMasuk(new Request('https://axto.io/resend/webhook', { method: 'POST', body, headers: { 'svix-id': 'msg_1', 'svix-timestamp': ts, 'svix-signature': `v1,${tt}` } }), env);
  assert.equal(ok.status, 200);
  assert.equal([...B.m.keys()].filter((k) => k.startsWith('surat/masuk/')).length, 1);
});
