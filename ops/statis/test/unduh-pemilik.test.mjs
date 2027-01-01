// The high-resolution download is only for the museum (admin) and for the wallet that owns the work's token (owner,
// 24 Dec 2026: "Tombol unduh hanya untuk pemilik dan yg berhasil membeli"). Ownership is read on chain at every request.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import { akun } from '../akun.mjs';

function r2() {
  const m = new Map();
  let n = 0;
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { json: async () => JSON.parse(o.v), text: async () => o.v, body: o.v, size: o.v.length, etag: o.etag, customMetadata: o.meta } : null; },
    async put(k, v, opt = {}) {
      const ada = m.get(k);
      if (opt.onlyIf?.etagDoesNotMatch === '*' && ada) return null;
      if (opt.onlyIf?.etagMatches && (!ada || ada.etag !== opt.onlyIf.etagMatches)) return null;
      m.set(k, { v: typeof v === 'string' ? v : new TextDecoder().decode(v), meta: opt.customMetadata || {}, etag: `e${++n}` });
      return {};
    },
    async list({ prefix = '' } = {}) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: m.get(key).meta })) }; },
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

const KONTRAK = `0x${'7f'.repeat(20)}`;
const DOMPET = `0x${'ab'.repeat(20)}`;
const ORANG_LAIN = `0x${'cd'.repeat(20)}`;
const UNDUH = { '/paviliun/aurelith/5/': { k: KONTRAK, n: '5', g: '/media/dunia/aurelith/5.webp' }, '/paviliun/aurelith/6/': { k: KONTRAK, n: '6', g: '/media/dunia/aurelith/6.webp' }, '/atelier/sawah/3/': { k: KONTRAK, n: '5', v: 'sawah/0123abcd' }, '/atelier/sawah/4/': { k: KONTRAK, n: '6', v: 'sawah/4567ef01' }, '/atelier/sawah/9/': { k: KONTRAK, n: '5', v: '../x/0123abcd' } };
const B = r2();
const dicetak = [];
const env = {
  ANGGOTA: B,
  ASSETS: { fetch: async (req) => {
    const p = new URL(req.url).pathname;
    if (p === '/unduh.json') return new Response(JSON.stringify(UNDUH), { headers: { 'content-type': 'application/json' } });
    if (p.startsWith('/media/dunia/aurelith/')) return new Response('GAMBAR-WEBP', { headers: { 'content-type': 'image/webp' } });
    return new Response('nf', { status: 404 });
  } },
  CETAK: { fetch: async (req) => { dicetak.push([new URL(req.url).searchParams.get('panjang'), await req.text()]); return new Response('BESAR-JPEG', { headers: { 'content-type': 'image/jpeg', 'x-cetak': 'besar' } }); } },
};
// Base: token 5 is in the member's wallet, token 6 belongs to someone else
globalThis.fetch = async (url, init = {}) => {
  const [{ to, data }] = JSON.parse(init.body || '{}').params || [{}];
  assert.equal(to, KONTRAK);
  assert.ok(data.startsWith('0x6352211e'), 'ownerOf');
  const id = Number(BigInt(`0x${data.slice(10)}`));
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: `0x${'0'.repeat(24)}${(id === 6 ? ORANG_LAIN : DOMPET).slice(2)}` }));
};
let ip = 0;
const panggil = (jalur, { method = 'GET', body, kuki = '' } = {}) => akun(new Request(`https://axto.io/api/akun/${jalur}`, { method, headers: { origin: 'https://axto.io', 'content-type': 'application/json', 'cf-connecting-ip': `10.2.0.${++ip}`, cookie: kuki }, body: body ? JSON.stringify(body) : undefined }), env);
const unduh = (hal, kuki, cek) => panggil(`unduh?jalur=${encodeURIComponent(hal)}${cek ? '&cek=1' : ''}`, { kuki });

test('a visitor who is not signed in, or signed in without the token, gets no download', async () => {
  assert.equal((await unduh('/paviliun/aurelith/5/', '', true)).status, 401);
  const r = await panggil('daftar', { method: 'POST', body: { nama: 'Tamu', email: 'tamu@contoh.test', sandi: 'sandi-rahasia-1' } });
  const tamu = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await unduh('/paviliun/aurelith/5/', tamu, true)).json()).alasan, 'perlu-dompet', 'no wallet linked');
});

test('the buyer downloads the work in their wallet, enlarged while it downloads, and nothing else', async () => {
  const r = await panggil('daftar', { method: 'POST', body: { nama: 'Pembeli', email: 'pembeli@contoh.test', sandi: 'sandi-rahasia-1' } });
  const kuki = r.headers.get('set-cookie').split(';')[0];
  const id = (await r.json()).profil.id;
  const k = `anggota/${id}.json`;
  B.m.set(k, { ...B.m.get(k), v: JSON.stringify({ ...JSON.parse(B.m.get(k).v), dompet: [DOMPET] }) });

  assert.deepEqual(await (await unduh('/paviliun/aurelith/5/', kuki, true)).json(), { ok: true, boleh: true });
  assert.deepEqual(await (await unduh('/en/paviliun/aurelith/5/', kuki, true)).json(), { ok: true, boleh: true }, 'the English page is the same work');
  const u = await unduh('/paviliun/aurelith/5/', kuki);
  assert.equal(u.headers.get('content-disposition'), 'attachment; filename="axto-paviliun-aurelith-5.jpg"');
  assert.equal(u.headers.get('cache-control'), 'private, no-store');
  assert.equal(await u.text(), 'BESAR-JPEG');
  assert.deepEqual(dicetak.at(-1), ['4800', 'GAMBAR-WEBP']);
  assert.equal((await unduh('/paviliun/aurelith/6/', kuki, true)).status, 403, 'a work in someone else’s wallet');
  assert.equal((await unduh('/paviliun/aurelith/7/', kuki, true)).status, 404, 'a page with no token');
  assert.equal((await unduh('/../media/x/', kuki, true)).status, 400, 'no path tricks');
});

test('the owner of a film downloads its original file, whole; nobody else does', async () => {
  const r = await panggil('daftar', { method: 'POST', body: { nama: 'Kolektor', email: 'kolektor@contoh.test', sandi: 'sandi-rahasia-1' } });
  const kuki = r.headers.get('set-cookie').split(';')[0];
  const id = (await r.json()).profil.id;
  const k = `anggota/${id}.json`;
  B.m.set(k, { ...B.m.get(k), v: JSON.stringify({ ...JSON.parse(B.m.get(k).v), dompet: [DOMPET] }) });
  assert.equal((await unduh('/atelier/sawah/3/', kuki)).status, 404, 'not stored yet');
  B.m.set('asli/atelier/sawah/0123abcd.mp4', { v: 'FILM-ASLI', meta: {}, etag: 'f1' });
  assert.deepEqual(await (await unduh('/atelier/sawah/3/', kuki, true)).json(), { ok: true, boleh: true });
  const u = await unduh('/atelier/sawah/3/', kuki);
  assert.equal(u.headers.get('content-type'), 'video/mp4');
  assert.equal(u.headers.get('content-disposition'), 'attachment; filename="axto-atelier-sawah-3.mp4"');
  assert.equal(u.headers.get('content-length'), '9');
  assert.equal(await u.text(), 'FILM-ASLI');
  assert.equal((await unduh('/atelier/sawah/4/', kuki, true)).status, 403, 'a film in someone else’s wallet');
  assert.equal((await unduh('/atelier/sawah/9/', kuki, true)).status, 404, 'no path tricks in the film key');
});
