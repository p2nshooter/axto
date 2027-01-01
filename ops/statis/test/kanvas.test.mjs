// The free painting canvas for a still work of $100k or more (owner, 22 Dec 2026: „Itu claim di portal member, alamat yg d
// input buat kirim canvas, tracking jasa kirim“): the member claims it in the portal for a work held in one of the member's
// wallets, with the shipping address; the admin desk sees every claim with its address and the print file (enlarged only while
// it is downloaded), enters the courier and tracking number, and the member sees them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { akun } from '../akun.mjs';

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
const DAFTAR = { min: 100000, karya: [
  { karya: 'salon/klasik/7', judul: ['Senja Biru', 'Blue Dusk'], harga: 150000, kecil: '/media/salon/7-kecil.webp', besar: '/media/salon/7-besar.webp', kontrak: KONTRAK, id: 7 },
  { karya: 'salon/klasik/8', judul: ['Fajar', 'Dawn'], harga: 250000, kecil: '/media/salon/8-kecil.webp', besar: '/media/salon/8-besar.webp', kontrak: KONTRAK, id: 8 },
  { karya: 'salon/klasik/9', judul: ['Kecil', 'Small'], harga: 50000, kecil: '/media/salon/9-kecil.webp', besar: '/media/salon/9-besar.webp', kontrak: KONTRAK, id: 9 },
] };
const B = r2();
const dicetak = [];
const env = {
  ANGGOTA: B,
  ASSETS: { fetch: async (req) => {
    const p = new URL(req.url).pathname;
    if (p === '/kanvas.json') return new Response(JSON.stringify(DAFTAR), { headers: { 'content-type': 'application/json' } });
    if (p === '/media/salon/7-besar.webp') return new Response('KECIL-WEBP', { headers: { 'content-type': 'image/webp' } });
    return new Response('nf', { status: 404 });
  } },
  CETAK: { fetch: async (req) => { dicetak.push([new URL(req.url).searchParams.get('panjang'), await req.text()]); return new Response('BESAR-JPEG', { headers: { 'content-type': 'image/jpeg', 'x-cetak': 'nested' } }); } },
};
// Base: token 7, 8 and 9 exist; 7 and 9 are in the member's wallet, 8 belongs to someone else
globalThis.fetch = async (url, init = {}) => {
  const b = JSON.parse(init.body || '{}');
  const [{ to, data }] = b.params || [{}];
  assert.equal(to, KONTRAK);
  assert.ok(data.startsWith('0x6352211e'), 'ownerOf');
  const id = Number(BigInt(`0x${data.slice(10)}`));
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: `0x${'0'.repeat(24)}${(id === 8 ? ORANG_LAIN : DOMPET).slice(2)}` }));
};
let ip = 0;
const panggil = (jalur, { method = 'GET', body, kuki = '' } = {}) => akun(new Request(`https://axto.io/api/akun/${jalur}`, { method, headers: { origin: 'https://axto.io', 'content-type': 'application/json', 'cf-connecting-ip': `10.1.0.${++ip}`, cookie: kuki }, body: body ? JSON.stringify(body) : undefined }), env);
const ALAMAT = { nama: 'Erika Mustermann', jalan: 'Hauptstr. 1', kodepos: '10115', kota: 'Berlin', negara: 'Germany', telepon: '+49 30 1234567', email: 'erika@contoh.test' };

let anggota = '';
test('a member claims the canvas for a work in one of the member’s wallets, with the shipping address', async () => {
  let r = await panggil('daftar', { method: 'POST', body: { nama: 'Erika', email: 'erika@contoh.test', sandi: 'sandi-rahasia-1' } });
  anggota = r.headers.get('set-cookie').split(';')[0];
  const id = (await r.json()).profil.id;
  // the member links a wallet (a signed message in the portal; written straight here)
  const k = `anggota/${id}.json`;
  const doc = JSON.parse(B.m.get(k).v);
  B.m.set(k, { ...B.m.get(k), v: JSON.stringify({ ...doc, dompet: [DOMPET] }) });

  assert.equal((await panggil('kanvas', { method: 'POST', body: { karya: 'salon/klasik/7', ...ALAMAT } })).status, 401, 'only signed in');
  let j = await (await panggil('kanvas', { kuki: anggota })).json();
  assert.deepEqual(j.kanvas, []);
  j = await (await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'salon/klasik/7', nama: 'E' } })).json();
  assert.equal(j.alasan, 'alamat-kirim', 'the shipping address is required');
  r = await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'salon/klasik/8', ...ALAMAT } });
  assert.equal(r.status, 403, 'a work in someone else’s wallet');
  j = await (await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'salon/klasik/9', ...ALAMAT } })).json();
  assert.equal(j.alasan, 'di-bawah-minimum', 'below $100k');
  j = await (await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'atelier/senja/1', ...ALAMAT } })).json();
  assert.equal(j.alasan, 'karya', 'only works on the list');
  r = await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'salon/klasik/7', ...ALAMAT } });
  assert.equal(r.status, 200);
  r = await panggil('kanvas', { method: 'POST', kuki: anggota, body: { karya: 'salon/klasik/7', ...ALAMAT } });
  assert.equal(r.status, 409, 'one canvas per work');
  j = await (await panggil('kanvas', { kuki: anggota })).json();
  assert.equal(j.kanvas.length, 1);
  assert.equal(j.kanvas[0].status, 'diminta');
  assert.equal(j.kanvas[0].judul, 'Blue Dusk');
});

test('the admin desk sees every claim, downloads the enlarged print file and enters the tracking; the member sees it', async () => {
  assert.equal((await panggil('admin/kanvas', { kuki: anggota })).status, 401, 'admins only');
  await B.put('sistem/admin-2fa.json', JSON.stringify({ totp: RAHASIA }));
  const r = await panggil('admin/masuk', { method: 'POST', body: { email: 'admin@contoh.test', sandi: 'sandi-rahasia-1', kode: kodeTotp(RAHASIA) } });
  const admin = r.headers.get('set-cookie').split(';')[0];
  let j = await (await panggil('admin/kanvas', { kuki: admin })).json();
  assert.equal(j.kanvas.length, 1);
  assert.deepEqual({ ...j.kanvas[0].alamat }, { ...ALAMAT, tambahan: '', wilayah: '' });
  assert.equal(j.kanvas[0].dompet, DOMPET);

  let u = await panggil('admin/kanvas/unduh?karya=salon/klasik/7', { kuki: admin });
  assert.equal(u.headers.get('content-disposition'), 'attachment; filename="axto-salon-klasik-7-cetak.jpg"');
  assert.equal(u.headers.get('x-cetak'), 'nested');
  assert.equal(await u.text(), 'BESAR-JPEG');
  assert.deepEqual(dicetak, [['9600', 'KECIL-WEBP']], 'the stored small picture goes to the print Worker');
  u = await panggil('admin/kanvas/unduh?karya=salon/klasik/7&ringan=1', { kuki: admin });
  assert.equal(await u.text(), 'KECIL-WEBP', 'the light file is the stored picture');

  j = await (await panggil('admin/kanvas', { method: 'POST', kuki: admin, body: { karya: 'salon/klasik/7', status: 'dikirim', kurir: 'DHL Express', resi: 'JD014600006281', tautan: 'javascript:alert(1)' } })).json();
  assert.equal(j.alasan, 'tautan', 'tracking links are https only');
  j = await (await panggil('admin/kanvas', { method: 'POST', kuki: admin, body: { karya: 'salon/klasik/7', status: 'dikirim', kurir: 'DHL Express', resi: 'JD014600006281', tautan: '' } })).json();
  assert.ok(j.ok);
  assert.deepEqual(j.kanvas.riwayat.map((x) => x.status), ['diminta', 'dikirim']);
  j = await (await panggil('kanvas', { kuki: anggota })).json();
  assert.deepEqual([j.kanvas[0].status, j.kanvas[0].kurir, j.kanvas[0].resi], ['dikirim', 'DHL Express', 'JD014600006281']);
});

test('the print Worker is never public and enlarges only through the site’s binding, AI first', () => {
  const t = readFileSync(new URL('../../cetak/wrangler.toml', import.meta.url), 'utf8');
  assert.match(t, /^workers_dev = false$/m);
  assert.match(t, /^preview_urls = false$/m);
  assert.match(t, /^\[images\]\nbinding = "IMAGES"$/m);
  assert.doesNotMatch(t, /routes?\s*=/);
});
