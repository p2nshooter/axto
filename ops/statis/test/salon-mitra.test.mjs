/**
 * NFT Partner (owner, 16 Dec 2026): the Salon engine makes the four NFT Partner works ONCE — three at $500M and one at
 * $1B, each with its own contract address — then never again, and every other work it makes stays below $100M.
 * The engine runs here against an in-memory stand-in for the Cloudflare API (storage, usage, text and painting).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { SLOT_MITRA, AULA_MITRA, HARGA_PUNCAK, cariSlot } from '../../studio/mitra.mjs';

const SHARP_DIR = process.env.SHARP_DIR || '/tmp/sharp';
const adaSharp = existsSync(join(SHARP_DIR, 'node_modules', 'sharp'));
Object.assign(process.env, { CLOUDFLARE_ACCOUNT_ID: 'akun-uji', CLOUDFLARE_EMAIL: 'uji@contoh.invalid', CLOUDFLARE_API_KEY: 'kunci-uji', STUDIO_BUCKET: 'gudang-uji', SHARP_DIR, BATAS_NEURON: '9000', MAKS_LUKIS: '2', PELUKIS_MITRA: '' });

test('the four NFT Partner slots: fixed prices, distinct contract addresses, nothing financial in public text', () => {
  assert.equal(SLOT_MITRA.length, 4);
  assert.deepEqual(SLOT_MITRA.map((s) => s.harga), [500_000_000, 500_000_000, 500_000_000, 1_000_000_000]);
  assert.equal(new Set(SLOT_MITRA.map((s) => s.kontrak.toLowerCase())).size, 4);
  for (const s of SLOT_MITRA) assert.match(s.kontrak, /^0x[0-9a-fA-F]{40}$/);
  assert.equal(cariSlot(4).utama, true);
  const publik = JSON.stringify({ SLOT_MITRA, AULA_MITRA });
  assert.doesNotMatch(publik, /\d+\s?%|royalt|profit|revenue|share|keuntungan|bagi hasil/i);
});

test('every daily price stays below $100M, whatever the model asks for', async () => {
  const { hargaWajar, AULA } = await import('../../studio/mesin.mjs');
  for (const a of AULA) {
    assert.ok(a.harga[1] < HARGA_PUNCAK, `${a.slug} upper bound below $100M`);
    for (const x of [1, a.harga[1], 99_999_999, 100_000_000, 500_000_000, 1e12, 'nonsense']) assert.ok(hargaWajar(x, a.harga) < HARGA_PUNCAK);
  }
  assert.equal(hargaWajar(250_000_000, [10_000_000, 200_000_000]), 99_950_000);
  assert.ok(AULA.some((a) => a.slug === 'archeon' && a.harga[0] === 10_000_000));
  assert.ok(!AULA.some((a) => a.slug === AULA_MITRA.slug), 'the Partner gallery never takes part in the daily rotation');
});

// ── an in-memory Cloudflare API ──
function awan({ gagalLukis = new Set() } = {}) {
  const gudang = new Map();
  let judul = 0, lukisan = 0;
  const png = (async () => {
    const sharp = createRequire(join(SHARP_DIR, 'x.js'))('sharp');
    const raw = randomBytes(320 * 480 * 3); // noise does not compress: a picture well above the engine's empty-image floor
    return sharp(raw, { raw: { width: 320, height: 480, channels: 3 } }).png().toBuffer();
  })();
  const jawab = (x, status = 200, h = { 'content-type': 'application/json' }) => new Response(typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x), { status, headers: h });
  async function fetchPalsu(url, o = {}) {
    const u = String(url);
    if (u.endsWith('/graphql')) {
      const q = JSON.parse(o.body).query;
      return jawab(q.includes('aiInference') ? { data: { viewer: { accounts: [{ aiInferenceAdaptiveGroups: [] }] } } } : { data: { viewer: { accounts: [{ r2StorageAdaptiveGroups: [] }] } } });
    }
    const m = /\/r2\/buckets\/gudang-uji\/objects\/(.+)$/.exec(u);
    if (m) {
      const key = decodeURIComponent(m[1]);
      if ((o.method || 'GET') === 'PUT') { gudang.set(key, Buffer.from(o.body instanceof Uint8Array ? o.body : String(o.body))); return jawab({ success: true }); }
      return gudang.has(key) ? jawab(gudang.get(key), 200, { 'content-type': 'application/octet-stream' }) : jawab('nf', 404);
    }
    if (u.includes('/ai/run/@cf/google/')) {
      judul += 1;
      const r = { title_en: `Summit Study ${judul}`, title_id: `Kajian Puncak ${judul}`, subject: 'allegory', concept_en: 'An idea.', narrative_en: 'A calm and considered narrative. '.repeat(20), narrative_id: 'Narasi yang tenang. '.repeat(20), description_en: 'A considered description of an original work, written for the museum wall and the catalogue entry.', description_id: 'Deskripsi karya asli untuk dinding museum.', prompt: 'an invented allegorical figure in a vast hall of light, gilded architecture, oil on canvas, layered glazes', medium: 'oil on canvas', palette: 'gold, umber, ivory', mood: 'serene', era: 'timeless', price_usd: 250_000_000, price_reason_en: 'Ambitious.' };
      return jawab({ success: true, result: { response: JSON.stringify(r), usage: { prompt_tokens: 600, completion_tokens: 900 } } });
    }
    if (u.includes('/ai/run/@cf/black-forest-labs/')) {
      lukisan += 1;
      if (gagalLukis.has(lukisan)) return jawab({ success: false, errors: [{ code: 5000, message: 'busy' }] }, 500);
      return jawab(await png, 200, { 'content-type': 'image/png' });
    }
    return jawab({ success: false, errors: [{ code: 404, message: `not stubbed: ${u}` }] }, 404);
  }
  return { gudang, fetchPalsu, katalog: () => JSON.parse(gudang.get('studio/katalog.json')?.toString('utf8') ?? '{"karya":[]}') };
}
const jalankan = async (cf, run) => {
  const asli = globalThis.fetch;
  globalThis.fetch = cf.fetchPalsu;
  const log = console.log; console.log = process.env.LOG_UJI ? log : () => {};
  try { const { utama } = await import(`../../studio/mesin.mjs?jalan=${run}`); await utama(); } finally { globalThis.fetch = asli; console.log = log; }
};

test('NFT Partner is made once: four works on the first run (resuming a failed painting), never a fifth', { skip: !adaSharp && 'sharp is not installed' }, async () => {
  // the third painting and its retry fail on the first run: that slot is finished on the next run (a new day)
  const cf = awan({ gagalLukis: new Set([3, 4]) });
  cf.gudang.set('studio/katalog.json', Buffer.from(JSON.stringify({ karya: [{ n: 7, aula: 'conceptual-art', pelukis: 3, status: 'pajang', judul: ['A', 'A'], harga: 900_000, dibuat: '2026-12-01T00:00:00Z' }] })));
  await jalankan(cf, 1);
  let mitra = cf.katalog().karya.filter((k) => k.aula === AULA_MITRA.slug);
  assert.equal(mitra.length, 4, 'four designs');
  assert.equal(mitra.filter((k) => k.status === 'pajang').length, 3, 'three painted, one waits');
  assert.equal(cf.gudang.has('studio/mitra/selesai.json'), false, 'not closed while a slot waits');
  assert.equal(cf.katalog().karya.filter((k) => k.aula !== AULA_MITRA.slug).length, 1, 'no daily work while a Partner slot waits');
  for (const k of [...cf.gudang.keys()].filter((x) => x.startsWith('studio/neuron/'))) cf.gudang.delete(k); // the next day
  await jalankan(cf, 2);
  mitra = cf.katalog().karya.filter((k) => k.aula === AULA_MITRA.slug);
  assert.equal(mitra.length, 4, 'still four: the waiting slot was painted, not designed again');
  assert.ok(mitra.every((k) => k.status === 'pajang'));
  assert.deepEqual(mitra.map((k) => k.slot).sort(), [1, 2, 3, 4]);
  for (const k of mitra) {
    assert.equal(k.harga, cariSlot(k.slot).harga);
    assert.ok(k.sifat.some(([t, v]) => t === 'Placement' && v === cariSlot(k.slot).nama[1]));
    assert.ok(cf.gudang.has(`studio/karya/${k.n}/besar.webp`) && cf.gudang.has(`studio/karya/${k.n}/meta.json`));
    const meta = JSON.parse(cf.gudang.get(`studio/karya/${k.n}/meta.json`).toString('utf8'));
    assert.match(meta.external_url, /\/salon\/nft-partner\/\d+\/$/);
  }
  assert.ok(cf.gudang.has('studio/mitra/selesai.json'), 'closed for good');
  await jalankan(cf, 3);
  assert.equal(cf.katalog().karya.filter((k) => k.aula === AULA_MITRA.slug).length, 4, 'never a fifth');
  for (const k of cf.katalog().karya.filter((x) => x.aula !== AULA_MITRA.slug)) assert.ok(k.harga < HARGA_PUNCAK, `Nº ${k.n} below $100M`);
});
