// Layanan · Privasi · Syarat · formulir kontak axto.io: isi halaman, validasi pesan, simpan R2 tulis-sekali, retensi 24 bulan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as LG from '../src/legal.js';
import { PATHS, pageFromSlug } from '../src/i18n.js';

const mem = () => {
  const m = new Map();
  const meta = new Map();
  let n = 0;
  return {
    m,
    async get(k) { return m.has(k) ? { etag: `e${n}`, json: async () => JSON.parse(m.get(k)) } : null; },
    async put(k, v, o = {}) {
      if (o.onlyIf?.etagDoesNotMatch === '*' && m.has(k)) return null;
      m.set(k, typeof v === 'string' ? v : JSON.stringify(v)); meta.set(k, o.customMetadata); n += 1;
      return { etag: `e${n}` };
    },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: meta.get(key) })), truncated: false }; },
  };
};

test('jalur halaman dua bahasa terdaftar', () => {
  assert.deepEqual(PATHS.services, { id: 'layanan', en: 'services' });
  assert.equal(pageFromSlug('privacy'), 'privacy');
  assert.equal(pageFromSlug('syarat'), 'terms');
});

test('Layanan: harga nyata dari mesin (koleksi $1.000–$100.000, mahakarya $25.000–$1.000.000) + formulir kontak', () => {
  for (const lang of ['en', 'id']) {
    const h = LG.halamanLayanan(lang, { museumHref: `/${lang}`, mhHref: `/${lang}/x` });
    assert.match(h, /\$1,000 – \$100,000/);
    assert.match(h, /\$25,000 – \$1,000,000/);
    assert.match(h, /id="contact"/);
    assert.match(h, /id="kontak-form"/);
    assert.match(h, /name="website"/, 'honeypot');
    assert.doesNotMatch(h, /undefined|NaN/);
  }
});

test('Privasi & Syarat: cookie nyata, AdSense, media sosial, hak data, tanpa data pribadi pemilik', () => {
  const p = LG.halamanPrivasi('en', 'axto.io/en/services#contact');
  for (const w of ['__Host-axto', 'axref', 'lang', 'AdSense', 'Pinterest', 'Telegram', 'GDPR', '27/2022', 'R2']) assert.ok(p.includes(w), w);
  assert.doesNotMatch(p, /@gmail|0x38Cd/i);
  const s = LG.halamanSyarat('id', 'axto.io/id/layanan#contact');
  assert.match(s, /2,5%/);
  assert.match(s, /bukan produk investasi/);
});

test('cekPesan: wajib nama, email, pesan ≥10; honeypot diabaikan diam-diam; topik tak dikenal → other', () => {
  assert.equal(LG.cekPesan({ name: 'A', email: 'a@b.co', message: 'x'.repeat(20) }).error, 'name');
  assert.equal(LG.cekPesan({ name: 'Ann', email: 'nope', message: 'x'.repeat(20) }).error, 'email');
  assert.equal(LG.cekPesan({ name: 'Ann', email: 'a@b.co', message: 'short' }).error, 'message');
  assert.equal(LG.cekPesan({ name: 'Ann', email: 'a@b.co', message: 'x'.repeat(20), website: 'http://spam' }).error, 'spam');
  const ok = LG.cekPesan({ name: ' Ann\u0007 ', email: 'Ann@Example.COM', message: 'Hello AXTO museum!', topic: 'hack' }).ok;
  assert.deepEqual(ok, { name: 'Ann', email: 'ann@example.com', topic: 'other', message: 'Hello AXTO museum!', lang: 'en' });
});

test('simpan di R2 (satu objek per pesan), terbaru dulu, retensi 24 bulan', async () => {
  const B = mem();
  const now = Date.UTC(2026, 11, 1, 10);
  const k1 = await LG.simpanPesan(B, { name: 'A', email: 'a@b.co', topic: 'coin', message: 'satu satu satu', lang: 'id' }, { ip: '203.0.113.9', now: now - 800 * 86_400_000 });
  const k2 = await LG.simpanPesan(B, { name: 'B', email: 'b@b.co', topic: 'other', message: 'dua dua dua', lang: 'en' }, { now });
  assert.match(k1, /^kontak\/2024-/);
  assert.match(k2, /^kontak\/2026-12-01\//);
  assert.equal(JSON.parse(B.m.get(k1)).ipHint, '203.0.113.*', 'IP disimpan terpotong');
  const t = await LG.pesanTerbaru(B, 10);
  assert.deepEqual(t.map((x) => x.name), ['B', 'A']);
  assert.equal(await LG.bersihkanPesan(B, now), 1);
  assert.deepEqual((await LG.pesanTerbaru(B, 10)).map((x) => x.name), ['B']);
});
