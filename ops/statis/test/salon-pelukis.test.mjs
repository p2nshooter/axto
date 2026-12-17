/**
 * Partner painter timing (owner, 17 Dec 2026: „ini engine salon kenapa berenti, bikinya kok sedikit bangat skrg“).
 * The partner paints only once it has read its real usage of the day, and that reading is often written hours late. The
 * engine must still design the partner's share, leave it waiting, never paint it with the curator's own allocation while
 * the partner is reachable, and have the partner paint it on a later run of the same day: ten works a day, not five.
 * The engine runs against an in-memory stand-in for the Cloudflare API and the partner.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

const SHARP_DIR = process.env.SHARP_DIR || '/tmp/sharp';
const adaSharp = existsSync(join(SHARP_DIR, 'node_modules', 'sharp'));
const MITRA = 'https://pelukis.uji.invalid';
Object.assign(process.env, {
  CLOUDFLARE_ACCOUNT_ID: 'akun-uji', CLOUDFLARE_EMAIL: 'uji@contoh.invalid', CLOUDFLARE_API_KEY: 'kunci-uji', STUDIO_BUCKET: 'gudang-uji', SHARP_DIR,
  BATAS_NEURON: '9000', MAKS_LUKIS: '40', PELUKIS_MITRA: MITRA,
  ACTIONS_ID_TOKEN_REQUEST_URL: 'https://token.uji.invalid/?x=1', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'token-uji',
});
const hariIni = () => new Date().toISOString().slice(0, 10);

function awan() {
  const gudang = new Map();
  const mitra = { bacaan: false, lukis: 0, ditolak: 0 };
  let judul = 0;
  const png = (async () => {
    const sharp = createRequire(join(SHARP_DIR, 'x.js'))('sharp');
    return sharp(randomBytes(320 * 480 * 3), { raw: { width: 320, height: 480, channels: 3 } }).png().toBuffer();
  })();
  const jawab = (x, status = 200, h = { 'content-type': 'application/json' }) => new Response(typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x), { status, headers: h });
  async function fetchPalsu(url, o = {}) {
    const u = String(url);
    if (u.startsWith('https://token.uji.invalid/')) return jawab({ value: 'oidc-uji' });
    if (u === `${MITRA}/jatah`) {
      return jawab(mitra.bacaan
        ? { tanggal: hariIni(), terpakai: mitra.lukis * 1450, batas: 9000, kapasitas: Math.max(0, Math.floor((9000 - mitra.lukis * 1450) / 1450)) }
        : { tanggal: hariIni(), terpakai: null, batas: 9000, kapasitas: 0, sebab: 'no real-usage reading yet today' });
    }
    if (u === `${MITRA}/lukis`) {
      if (!mitra.bacaan) { mitra.ditolak += 1; return jawab({ tanggal: hariIni(), terpakai: null, batas: 9000, kapasitas: 0, sebab: 'no real-usage reading yet today' }, 429); }
      mitra.lukis += 1;
      return jawab(await png, 200, { 'content-type': 'image/png', 'x-bentuk': 'png', 'x-jatah': JSON.stringify({ tanggal: hariIni(), terpakai: mitra.lukis * 1450, batas: 9000, kapasitas: 5 - mitra.lukis }) });
    }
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
      const r = { title_en: `Quiet Study ${judul}`, title_id: `Kajian Sunyi ${judul}`, subject: 'allegory', concept_en: 'An idea.', narrative_en: 'A calm and considered narrative. '.repeat(20), narrative_id: 'Narasi yang tenang. '.repeat(20), description_en: 'A considered description of an original work, written for the museum wall and the catalogue entry.', description_id: 'Deskripsi karya asli untuk dinding museum.', prompt: 'an invented figure in a vast hall of light, gilded architecture, oil on canvas, layered glazes', medium: 'oil on canvas', palette: 'gold, umber, ivory', mood: 'serene', era: 'timeless', price_usd: 900_000, price_reason_en: 'Measured.' };
      return jawab({ success: true, result: { response: JSON.stringify(r), usage: { prompt_tokens: 600, completion_tokens: 900 } } });
    }
    if (u.includes('/ai/run/@cf/black-forest-labs/')) return jawab(await png, 200, { 'content-type': 'image/png' });
    return jawab({ success: false, errors: [{ code: 404, message: `not stubbed: ${u}` }] }, 404);
  }
  const katalog = () => JSON.parse(gudang.get('studio/katalog.json')?.toString('utf8') ?? '{"karya":[]}');
  return { gudang, mitra, fetchPalsu, katalog };
}
const jalankan = async (cf, run) => {
  const asli = globalThis.fetch;
  globalThis.fetch = cf.fetchPalsu;
  const log = console.log; console.log = process.env.LOG_UJI ? log : () => {};
  try { const { utama } = await import(`../../studio/mesin.mjs?pelukis=${run}`); await utama(); } finally { globalThis.fetch = asli; console.log = log; }
};

test('a late partner reading still gives ten works a day: the partner share waits, then the partner paints it', { skip: !adaSharp && 'sharp is not installed' }, async () => {
  const cf = awan();
  // the four NFT Partner works are long made; the daily rotation runs
  cf.gudang.set('studio/mitra/selesai.json', Buffer.from('{"selesai":"2026-12-16T12:18:00Z"}'));
  cf.gudang.set('studio/katalog.json', Buffer.from(JSON.stringify({ karya: [{ n: 54, aula: 'conceptual-art', pelukis: 3, status: 'pajang', judul: ['A', 'A'], harga: 850_000, dibuat: '2026-12-17T01:52:00Z' }] })));

  // first run of the day: the partner is reachable but has not read its usage yet
  await jalankan(cf, 1);
  let k = cf.katalog().karya.filter((x) => x.n > 54);
  const menunggu = k.filter((x) => x.pelukis === 2 && x.status === 'rancangan');
  const sendiri = k.filter((x) => x.pelukis === 3 && x.status === 'pajang');
  assert.equal(menunggu.length, 5, 'the partner share is designed and waits');
  assert.equal(sendiri.length, 5, 'the curator paints five works of its own');
  assert.ok(!k.some((x) => x.dibantu), 'the curator never takes the waiting partner works');
  assert.equal(cf.mitra.lukis, 0);
  for (const x of sendiri) assert.ok(x.ukuran[0] * x.ukuran[1] <= 1024 * 1024 * 2, `Nº ${x.n} at most 2 MP (${x.ukuran.join('×')})`);

  // a later run of the same day: the partner has its reading now and paints the waiting works
  cf.mitra.bacaan = true;
  await jalankan(cf, 2);
  k = cf.katalog().karya.filter((x) => x.n > 54);
  assert.equal(cf.mitra.lukis, 5, 'the partner painted its five');
  assert.equal(k.filter((x) => x.status === 'pajang').length, 10, 'ten works on view today');
  assert.equal(k.filter((x) => x.status === 'rancangan').length, 0);
  for (const x of k) assert.ok(cf.gudang.has(`studio/karya/${x.n}/besar.webp`) && cf.gudang.has(`studio/karya/${x.n}/meta.json`));
  assert.equal(new Set(k.map((x) => x.judul[1])).size, 10, 'ten different titles');
});
