/**
 * Salon studio engine — the curator (owner, 8 Dec 2026). Every day, inside the FREE daily allocation of the account in
 * CLOUDFLARE_ACCOUNT_ID only, it
 *   1. reads the account's REAL usage of the day (GraphQL aiInferenceAdaptiveGroups) together with the shared ledger the
 *      engine keeps in storage, and stops below BATAS_NEURON (default 9,000 of the 10,000 free; reset 00:00 UTC);
 *   2. reads what the partner painter reported about its own free allocation, and plans that many works for it;
 *   3. analyses each hall and designs new one-of-one works: title, concept, narrative and description (Indonesian and
 *      English), visual brief, traits and a price between $100,000 and $10,000,000 with its reasoning;
 *   4. paints its own share — and the partner's unpainted share from earlier days — while its own allocation lasts;
 *   5. writes every finished work (images, metadata, catalogue) and asks the site to publish, so the work appears on
 *      axto.io listed and priced without any further command.
 * Works are original: no artist names, no "in the style of", no brands, characters or real people; every brief is checked
 * and redesigned once when it fails. The creator is always AXTO. Nothing secret is printed.
 */
import { createRequire } from 'node:module';
import { cariGudang } from './gudang.mjs';
import { join } from 'node:path';
import { AULA_MITRA, SLOT_MITRA, HARGA_PUNCAK, benefitsFor, judulMitra } from './mitra.mjs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
const H = { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key };
let GUDANG = '';
const AWALAN = (process.env.STUDIO_PREFIX || 'studio').replace(/\/+$/, '');
const BATAS = Math.min(Number(process.env.BATAS_NEURON || 9000), 9000);
const UJI = process.env.UJI === '1';
const MAKS_LUKIS = Number(process.env.MAKS_LUKIS || 40);
const MODEL_TEKS = '@cf/google/gemma-4-26b-a4b-it';
const MODEL_LUKIS = '@cf/black-forest-labs/flux-2-klein-9b';
// neurons: text ≈ 9,091 in / 27,273 out per million tokens (rounded up ~10 %); painting: 1,364 for the first MP and 182
// for each further one. Works are painted at just under 2 MP (owner, 14 Dec 2026: the best quality; 17 Dec 2026: „bikin yg
// agak banyakan tp kualitas NFT nya tetep tinggi, ga pecah saat d cetak“): the second megapixel costs only 182, so ten
// works a day fit both free allocations, and the print master is enlarged for printing (salon-cetak.yml).
const TARIF_TEKS = [10_000, 30_000];
const NEURON_LUKIS = 1560; // ≤ 2 MP: 1,364 for the first MP + 182 for the second, rounded up
const NEURON_RANCANG = 60; // a design costs ≈ 31 neurons (17 Dec log); twice that is checked before each one
const NEURON_LUKIS_MITRA = 1750; // NFT Partner works: the largest size this model is proven to paint (~2.5 MP)
const MITRA_MAKS = Math.floor(BATAS / NEURON_LUKIS); // the partner paints at most this many a day, whatever it reports
const MITRA_BAWAAN = MITRA_MAKS; // its share until it reports its own allocation
// free storage is 10 GB; stop well before it so storage is never billed (owner: never pay a cent)
const BATAS_GUDANG = Math.min(Number(process.env.BATAS_GUDANG || 9e9), 9e9);
const hariIni = () => new Date().toISOString().slice(0, 10);
const log = (s) => console.log(s);

export const AULA = [
  {
    slug: 'fine-art-klasik', nama: ['Fine Art Klasik', 'Classical Fine Art'],
    tema: ['Potret bangsawan, sejarah, kemegahan, dan filosofi kehidupan.', 'Portraits of nobility, history, grandeur and the philosophy of life.'],
    arah: 'museum-grade classical oil painting: masterful chiaroscuro, layered glazes, visible brushwork, rich varnished depth; invented noble figures, historic grandeur, allegories of time, virtue and mortality; regal interiors, heavy drapery, gilded details',
    ukuran: [1184, 1760], ukuranKecil: [832, 1216], harga: [250_000, 10_000_000],
  },
  {
    slug: 'conceptual-art', nama: ['Conceptual Art', 'Conceptual Art'],
    tema: ['Karya sederhana dengan gagasan intelektual yang mendalam.', 'Simple works carrying a deep intellectual idea.'],
    arah: 'museum-grade conceptual art: one striking, simple visual idea; minimal composition, generous negative space, precise materials and light; a single object or gesture that makes the viewer think about time, value, identity, memory or freedom',
    ukuran: [1440, 1440], ukuranKecil: [1024, 1024], harga: [100_000, 6_000_000],
  },
  {
    slug: 'digital-cinematic-art', nama: ['Digital Cinematic Art', 'Digital Cinematic Art'],
    tema: ['Dunia imajinatif, sejarah peradaban, dan masa depan manusia.', 'Imagined worlds, the history of civilisation and the future of humankind.'],
    arah: 'museum-grade cinematic digital painting: epic scale, dramatic volumetric light, atmospheric depth, a single decisive moment; lost civilisations, monumental architecture, the future of humankind among the stars, invented worlds',
    ukuran: [1760, 1184], ukuranKecil: [1216, 832], harga: [150_000, 8_000_000],
  },
  {
    // owner, 16 Dec 2026: works above $10,000,000 — and the engine only ever makes works below $100,000,000
    slug: 'archeon', nama: ['ARCHEON', 'ARCHEON'],
    tema: ['Aula karya puncak: mahakarya monumental bernilai $10 juta hingga di bawah $100 juta.', 'The hall of summit works: monumental masterpieces from $10 million to below $100 million.'],
    arah: 'museum-grade monumental masterpiece, the most ambitious single composition of a great collection: an epic allegory or grand historical vision with invented figures, breathtaking architecture and landscape, supreme draughtsmanship, luminous layered glazes, profound symbolism and a flawless finish',
    ukuran: [1760, 1184], ukuranKecil: [1216, 832], harga: [10_000_000, HARGA_PUNCAK - 50_000],
  },
];
// works at or above this price come with a canvas print, the master download and a certificate (owner, 16 Dec 2026:
// „untuk karya $10M … di download … certificate nya + bonus di cetak di canvas“ — $10M, in place of the earlier $50M)
export const HARGA_MANFAAT = 10_000_000;
export const cariAula = (slug) => (slug === AULA_MITRA.slug ? AULA_MITRA : AULA.find((x) => x.slug === slug));

// names and phrases that would copy someone else or invite a claim (every text field), and what a picture must not show
const NAMA = new RegExp([
  'in the style of', 'style of', 'inspired by', '\\bà la\\b', 'homage to',
  'rembrandt', 'vermeer', 'caravaggio', 'da vinci', 'leonardo', 'michelangelo', 'raphael', 'titian', 'vel[aá]zquez', '\\bgoya\\b', 'rubens', 'van eyck', 'hieronymus', 'bruegel', 'j\\.?\\s?m\\.?\\s?w\\.? turner', 'constable',
  '\\bmonet\\b', '\\bmanet\\b', 'renoir', '\\bdegas\\b', 'c[eé]zanne', 'van gogh', 'gauguin', 'seurat', 'klimt', 'schiele', '\\bmunch\\b', 'picasso', 'matisse', '\\bdal[ií]\\b', 'magritte', '\\bmir[oó]\\b', 'kandinsky',
  'mondrian', 'malevich', 'rothko', 'pollock', 'warhol', 'lichtenstein', 'hockney', 'basquiat', 'keith haring', '\\bkoons\\b', 'damien hirst', 'banksy', 'kusama', 'ai weiwei', 'beeple', 'hokusai', 'hiroshige',
  'frida', 'diego rivera', "o'keeffe", 'edward hopper', 'wyeth', 'singer sargent', 'whistler', 'ingres', 'delacroix', 'g[eé]ricault', 'caspar david', 'bouguereau', '\\bmucha\\b', 'moebius', '\\bgiger\\b', 'frazetta',
  'rutkowski', 'syd mead', 'beksi[nń]ski', 'raden saleh', 'affandi', 'basuki abdullah', 'artstation', 'unreal engine',
  'disney', 'pixar', 'marvel', 'dc comics', 'star wars', 'pok[eé]mon', 'harry potter', 'ghibli', 'nintendo', 'batman', 'superman', 'spider-?man', 'mickey', 'barbie', '\\blego\\b',
  'prophet', '\\bnabi\\b', 'muhammad', 'jesus', '\\bchrist\\b', 'buddha', 'virgin mary',
].join('|'), 'i');
const GAMBAR = /\b(nude|naked|nudity|gore|gory|corpse)\b/i;

// ───────────────────────────── storage ─────────────────────────────
const alamat = (key) => `https://api.cloudflare.com/client/v4/accounts/${A.acc}/r2/buckets/${GUDANG}/objects/${encodeURIComponent(`${AWALAN}/${key}`)}`;
async function simpan(key, isi, jenis) {
  if (UJI) return;
  for (let i = 0; i < 5; i += 1) {
    const r = await fetch(alamat(key), { method: 'PUT', headers: { ...H, 'content-type': jenis }, body: isi, signal: AbortSignal.timeout(90_000) }).catch(() => null);
    if (r?.ok) return;
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error(`storage put failed: ${key}`);
}
async function baca(key) {
  for (let i = 0; i < 4; i += 1) {
    const r = await fetch(alamat(key), { headers: H, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
    if (r?.status === 404) return null;
    await new Promise((s) => setTimeout(s, 1000 * (i + 1)));
  }
  return null;
}
const bacaJson = async (key, awal) => { const b = await baca(key); try { return b ? JSON.parse(b.toString('utf8')) : awal; } catch { return awal; } };

// ───────────────────────────── free allocation ─────────────────────────────
async function neuronNyata() {
  const q = 'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){aiInferenceAdaptiveGroups(limit:1000,filter:{date:$d}){sum{totalNeurons}}}}}';
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { a: A.acc, d: hariIni() } }), signal: AbortSignal.timeout(30_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors?.length || !j.data) throw new Error(`usage query ${r.status}`);
  return (j.data.viewer.accounts[0]?.aiInferenceAdaptiveGroups ?? []).reduce((n, x) => n + Number(x.sum?.totalNeurons ?? 0), 0);
}
export async function gudangPenuh() {
  const q = 'query($a:String!,$s:Time!,$e:Time!){viewer{accounts(filter:{accountTag:$a}){r2StorageAdaptiveGroups(limit:10000,filter:{datetime_geq:$s,datetime_leq:$e},orderBy:[datetime_DESC]){max{payloadSize metadataSize}dimensions{bucketName datetime}}}}}';
  const variables = { a: A.acc, s: new Date(Date.now() - 3 * 86_400_000).toISOString(), e: new Date().toISOString() };
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables }), signal: AbortSignal.timeout(30_000) }).catch(() => null);
  const j = await r?.json().catch(() => ({}));
  if (!r?.ok || j.errors?.length || !j.data) { log(`::warning::storage check unavailable (HTTP ${r?.status ?? '-'}: ${String(j?.errors?.[0]?.message ?? '').slice(0, 120)})`); return false; }
  const terakhir = new Map(); // newest reading per bucket
  for (const x of j.data.viewer.accounts[0]?.r2StorageAdaptiveGroups ?? []) if (!terakhir.has(x.dimensions.bucketName)) terakhir.set(x.dimensions.bucketName, Number(x.max.payloadSize) + Number(x.max.metadataSize));
  return [...terakhir.values()].reduce((a, b) => a + b, 0) >= BATAS_GUDANG;
}
const jatah = { hari: '', nyata: 0, kini: 0, mitra: 0, habis: false };
async function segarkan() {
  const d = hariIni();
  if (jatah.hari !== d) Object.assign(jatah, { hari: d, nyata: 0, kini: 0, mitra: 0, habis: false });
  const buku = await bacaJson(`neuron/${d}.json`, {});
  const n = await neuronNyata();
  jatah.nyata = Math.max(n, Number(buku.kurator || 0), jatah.nyata + jatah.kini);
  jatah.kini = 0;
  jatah.mitra = Math.max(Number(buku.mitra || 0), jatah.mitra); // partner paintings asked for today
  await simpan(`neuron/${d}.json`, JSON.stringify({ ...buku, kurator: Math.round(jatah.nyata), mitra: jatah.mitra, diperbarui: new Date().toISOString() }), 'application/json');
}
const cukup = (butuh) => !jatah.habis && jatah.nyata + jatah.kini + butuh <= BATAS;

// ───────────────────────────── text & painting ─────────────────────────────
// thinking is on by default for this model and used up max_tokens before the JSON was complete, so it is turned off
async function tanya(messages, max_tokens) {
  if (!cukup(NEURON_RANCANG)) throw new Error('free allocation reached');
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${MODEL_TEKS}`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ messages, max_tokens, temperature: 0.85, chat_template_kwargs: { enable_thinking: false } }), signal: AbortSignal.timeout(180_000) });
  const j = await r.json().catch(() => ({}));
  if (!j.success) {
    const m = (j.errors ?? []).map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${r.status}`;
    if (/4006|daily free allocation|neurons/i.test(m)) jatah.habis = true;
    throw new Error(m.slice(0, 200));
  }
  const res = j.result ?? {};
  let teks = res.response ?? res.choices?.[0]?.message?.content ?? '';
  if (teks && typeof teks === 'object') teks = JSON.stringify(teks);
  teks = String(teks ?? '');
  const u = res.usage ?? {};
  const masuk = Number(u.prompt_tokens ?? 0) || Math.ceil(JSON.stringify(messages).length / 3.2);
  const keluar = Number(u.completion_tokens ?? 0) || Math.ceil(teks.length / 3.2);
  jatah.kini += (masuk * TARIF_TEKS[0] + keluar * TARIF_TEKS[1]) / 1e6;
  return teks;
}
function jsonDari(teks) {
  const m = /\{[\s\S]*\}/.exec(String(teks).replace(/```(?:json)?/g, ''));
  if (!m) throw new Error('reply is not JSON');
  return JSON.parse(m[0]);
}
async function lukis(prompt, [w, h]) {
  if (!cukup(NEURON_LUKIS)) throw new Error('free allocation reached');
  const f = new FormData();
  f.append('prompt', prompt);
  f.append('width', String(w));
  f.append('height', String(h));
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${MODEL_LUKIS}`, { method: 'POST', headers: H, body: f, signal: AbortSignal.timeout(180_000) });
  jatah.kini += NEURON_LUKIS;
  const jenis = r.headers.get('content-type') || '';
  if (r.ok && jenis.startsWith('image/')) return Buffer.from(await r.arrayBuffer());
  const j = await r.json().catch(() => ({}));
  if (j.result?.image) return Buffer.from(j.result.image, 'base64');
  const m = (j.errors ?? []).map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${r.status}`;
  if (/4006|daily free allocation|neurons/i.test(m)) jatah.habis = true;
  throw new Error(m.slice(0, 200));
}

// ───────────────────────────── design ─────────────────────────────
const bulat = (x) => (x >= 1_000_000 ? Math.round(x / 50_000) * 50_000 : Math.round(x / 5_000) * 5_000);
export function hargaWajar(x, [lo, hi]) {
  const n = Number(String(x).replace(/[^0-9.]/g, ''));
  const atas = Math.min(hi, HARGA_PUNCAK - 50_000);
  return Math.min(atas, bulat(Math.min(atas, Math.max(Math.min(lo, atas), Number.isFinite(n) && n > 0 ? n : lo * 2))));
}
export const melanggar = (r) => [r.title_en, r.title_id, r.prompt, r.narrative_en, r.narrative_id, r.subject, r.description_en].some((t) => NAMA.test(String(t ?? ''))) || GAMBAR.test(String(r.prompt ?? ''));

async function rancang(aula, judulAda, pelukis, slot) {
  const sistem = 'You are the chief curator of AXTO, a museum of one-of-one fine art. You analyse the collection, then design new original works of the highest museum quality, write their story with restraint and depth, and set prices the way a major auction house would. You never imitate or name any artist, school leader, brand, character or real person, and never ask for text, letters, logos or signatures in an image.';
  const minta = slot ? `Gallery: NFT Partner — the four summit works of the AXTO Salon, made once and never again. This work is ${slot.nama[1]}${slot.utama ? ', the Grand Partner: the single most important work of the whole museum, its crown' : ', one of the three Partner works'}.
Theme of this work: ${slot.tema}.
Artistic direction: ${aula.arah}.
Works already in this gallery (this one must differ completely): ${judulAda.join(' · ') || 'none yet'}.
Write with restraint and depth. Never mention money, price, value, profit, revenue, royalties, shares, investment or returns.

Design ONE new original work. Return ONLY JSON:
{"title_en": "...", "title_id": "...", "subject": "a few words", "concept_en": "one sentence: the idea", "narrative_en": "200-260 words, museum wall-text quality, no invented facts or people", "narrative_id": "the same narrative in natural Indonesian", "description_en": "one sentence, 120-180 characters", "description_id": "the same in Indonesian", "prompt": "a precise visual brief for the painting, 70-130 words: subject, composition, light, palette, texture and mood; invented figures only; no text, letters or signatures", "medium": "e.g. oil on canvas", "palette": "three or four colours", "mood": "one or two words", "era": "the world or period depicted"}` : `Hall: ${aula.nama[1]} — ${aula.tema[1]}
Artistic direction: ${aula.arah}.
Works already in this hall (do not repeat their subject or idea): ${judulAda.slice(-60).join(' · ') || 'none yet'}.
Placement: ${pelukis === 2 ? 'the hall\'s Principal Collection' : 'the Curator\'s Selection'}.

Design ONE new original work. Return ONLY JSON:
{"title_en": "...", "title_id": "...", "subject": "a few words", "concept_en": "one sentence: the idea", "narrative_en": "180-230 words, museum wall-text quality, no invented facts or people", "narrative_id": "the same narrative in natural Indonesian", "description_en": "one sentence, 120-180 characters", "description_id": "the same in Indonesian", "prompt": "a precise visual brief for the painting, 60-120 words: subject, composition, light, palette, texture and mood; invented figures only; no text, letters or signatures", "medium": "e.g. oil on canvas", "palette": "three or four colours", "mood": "one or two words", "era": "the world or period depicted", "price_usd": number between ${aula.harga[0]} and ${aula.harga[1]}, "price_reason_en": "one sentence"}`;
  for (let i = 0; i < 2; i += 1) {
    const r = jsonDari(await tanya([{ role: 'system', content: sistem }, { role: 'user', content: i ? `${minta}\n\nIMPORTANT: your previous design named an artist, brand, character, real person or sacred figure, or asked for text. Design something entirely original.` : minta }], 1800));
    if (!r.title_en || !r.prompt || !r.narrative_en) continue;
    if (slot) { r.price_usd = slot.harga; r.price_reason_en = `${slot.nama[1]} of the NFT Partner gallery: a fixed price set by the museum.`; }
    if (melanggar(r)) { log(`  design rejected (originality guard): ${String(r.title_en).slice(0, 60)}`); continue; }
    if (judulAda.some((t) => t.toLowerCase() === String(r.title_en).toLowerCase())) continue;
    return r;
  }
  throw new Error('no original design after two attempts');
}

// ───────────────────────────── finish a work ─────────────────────────────
let sharp = null;
const muatSharp = () => (sharp ??= createRequire(join(process.env.SHARP_DIR || '/tmp/sharp', 'x.js'))('sharp'));
async function selesaikan(k, gambar) {
  const s = muatSharp();
  const info = await s(gambar).metadata();
  if (gambar.length < 40_000 || !info.width) throw new Error(`empty image (${gambar.length} B)`);
  const besar = await s(gambar).webp({ quality: 90 }).toBuffer();
  const sedang = await s(gambar).resize({ width: info.width >= info.height ? 1000 : undefined, height: info.width < info.height ? 1000 : undefined }).webp({ quality: 84 }).toBuffer();
  const kecil = await s(gambar).resize({ width: info.width >= info.height ? 480 : undefined, height: info.width < info.height ? 480 : undefined }).webp({ quality: 78 }).toBuffer();
  const dasar = `karya/${k.n}`;
  // the model's own file is the original (bit-exact; re-encoding it as PNG only made it larger)
  await simpan(`${dasar}/asli.${info.format === 'jpeg' ? 'jpg' : info.format}`, gambar, `image/${info.format}`);
  await simpan(`${dasar}/besar.webp`, besar, 'image/webp');
  await simpan(`${dasar}/sedang.webp`, sedang, 'image/webp');
  await simpan(`${dasar}/kecil.webp`, kecil, 'image/webp');
  Object.assign(k, { lebar: info.width, tinggi: info.height, status: 'pajang', dilukis: new Date().toISOString(), listing: { axto: hariIni() } });
  const aula = cariAula(k.aula);
  const meta = {
    name: k.judul[1], description: `${k.narasi[1]}\n\n${aula.nama[1]} · AXTO Salon · 1/1`, image: `https://axto.io/media/salon/${k.n}-besar.webp`,
    external_url: `https://axto.io/en/salon/${k.aula}/${k.n}/`, created_by: 'AXTO', seller_fee_basis_points: 250,
    attributes: k.sifat.map(([trait_type, value]) => ({ trait_type, value })),
  };
  await simpan(`${dasar}/meta.json`, JSON.stringify(meta, null, 2), 'application/json');
}

// ───────────────────────────── partner painter ─────────────────────────────
// The partner paints with its own account's free allocation; this job proves who it is with a GitHub OIDC token, so no
// key is shared. Its address comes from PELUKIS_MITRA (a repository secret); it is never logged.
const MITRA = (process.env.PELUKIS_MITRA || '').replace(/\/+$/, '');
async function tokenMitra() {
  const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, t = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!u || !t) throw new Error('no identity token in this job');
  const r = await fetch(`${u}&audience=pelukis`, { headers: { Authorization: `bearer ${t}` }, signal: AbortSignal.timeout(30_000) });
  const j = await r.json().catch(() => ({}));
  if (!j.value) throw new Error(`identity token ${r.status}`);
  return j.value;
}
async function jatahMitra() {
  const r = await fetch(`${MITRA}/jatah`, { headers: { Authorization: `Bearer ${await tokenMitra()}` }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`partner allocation ${r.status}`);
  return r.json();
}
async function lukisMitra(prompt, [w, h]) {
  const r = await fetch(`${MITRA}/lukis`, { method: 'POST', headers: { Authorization: `Bearer ${await tokenMitra()}`, 'content-type': 'application/json' }, body: JSON.stringify({ prompt, width: w, height: h }), signal: AbortSignal.timeout(240_000) });
  if (r.status === 429) { const j = await r.json().catch(() => ({})); const e = new Error(`partner: ${j.sebab || 'free allocation reached'}`); e.habis = true; e.jatah = j; throw e; }
  if (!r.ok) throw new Error(`partner ${r.status}: ${(await r.text().catch(() => '')).slice(0, 120)}`);
  const sisa = (() => { try { return JSON.parse(r.headers.get('x-jatah') || 'null'); } catch { return null; } })();
  const gambar = r.headers.get('x-bentuk') === 'base64' ? Buffer.from((await r.text()).trim(), 'base64') : Buffer.from(await r.arrayBuffer());
  return { gambar, sisa };
}
const perintahLukis = (k, aula) => `${k.brief} ${aula.arah}. Museum masterpiece, exquisite detail, no text, no letters, no signature, no watermark, no frame.`;

export async function utama() {
  GUDANG = await cariGudang(A);
  if (!A.acc || !A.email || !A.key || !GUDANG) { log('account or storage not configured — nothing made'); return; }
  if (await gudangPenuh()) { log('::error::free storage is nearly full — new works are paused so nothing is ever billed'); process.exitCode = 1; return; }
  await segarkan();
  log(`free allocation today: ${Math.round(jatah.nyata)} of ${BATAS} neurons used`);
  const katalog = await bacaJson('katalog.json', { karya: [] });
  // a NFT Partner work whose title is only its slot's name takes its slot's own title (once; the catalogue keeps it)
  let judulBaru = 0;
  for (const k of katalog.karya.filter((x) => x.aula === AULA_MITRA.slug)) {
    const j = judulMitra(k);
    if (j[0] !== k.judul[0] || j[1] !== k.judul[1]) { k.judulAwal ??= k.judul; k.judul = j; judulBaru += 1; log(`NFT Partner Nº ${k.n}: titled "${j[1]}"`); }
  }
  if (judulBaru) await simpan('katalog.json', JSON.stringify({ ...katalog, diperbarui: new Date().toISOString() }), 'application/json');
  let mitra = await bacaJson('jatah-mitra.json', null);
  let mitraHidup = false;
  if (MITRA) {
    try { mitra = { ...(await jatahMitra()), diperiksa: new Date().toISOString() }; mitraHidup = true; await simpan('jatah-mitra.json', JSON.stringify(mitra), 'application/json'); } catch (e) { log(`partner painter unreachable: ${String(e.message).slice(0, 120)}`); }
  }
  // the partner's share of today: its own reading of its free allocation; without one, an estimate from its last report
  // The partner paints only once it has read its real usage of the day (its own job, often started hours late). Until
  // then its share is still designed here and waits; a later run of the day has it painted. The curator never takes a
  // reachable partner's works for itself — on 17 Dec it did, and the day ended with five works instead of ten.
  const mitraSiap = mitraHidup && mitra?.tanggal === hariIni() && mitra?.terpakai != null;
  const perkiraanMitra = Math.min(MITRA_MAKS, Math.max(0, Math.floor(Number(mitra?.batas ?? 9000) / NEURON_LUKIS)));
  const kapasitasMitra = mitraSiap ? Math.max(0, Number(mitra.kapasitas ?? 0)) : mitra ? perkiraanMitra : MITRA_BAWAAN;
  log(`partner painter: ${mitraSiap ? `today ${mitra.terpakai} of ${mitra.batas ?? '?'} neurons used` : mitraHidup ? 'reachable, waiting for its usage reading of today' : mitra ? `last report ${mitra.tanggal}` : 'no report yet'} · its share today ${kapasitasMitra} work(s)`);
  let n = katalog.karya.reduce((m, k) => Math.max(m, k.n), 0);
  let dibuat = 0, dilukis = 0, gagal = 0;
  const simpanKatalog = () => simpan('katalog.json', JSON.stringify({ ...katalog, diperbarui: new Date().toISOString() }), 'application/json');

  async function rancangan(aula, pelukis, slot) {
    const judulAda = katalog.karya.filter((k) => k.aula === aula.slug).map((k) => k.judul[1]);
    const r = await rancang(aula, judulAda, pelukis, slot);
    n += 1;
    const ukuran = slot?.ukuran ?? aula.ukuran;
    const k = {
      n, aula: aula.slug, pelukis, status: 'rancangan', dibuat: new Date().toISOString(),
      judul: [String(r.title_id || r.title_en).trim(), String(r.title_en).trim()],
      desk: [String(r.description_id || r.description_en).trim().slice(0, 200), String(r.description_en).trim().slice(0, 200)],
      narasi: [String(r.narrative_id || r.narrative_en).trim(), String(r.narrative_en).trim()],
      konsep: String(r.concept_en ?? '').trim(), brief: String(r.prompt).trim(),
      harga: slot ? slot.harga : hargaWajar(r.price_usd, aula.harga), alasanHarga: String(r.price_reason_en ?? '').trim(), ukuran,
      ...(slot ? { slot: slot.slot } : {}),
      sifat: [['Hall', aula.nama[1]], ['Placement', slot ? slot.nama[1] : pelukis === 2 ? 'Principal Collection' : 'Curator’s Selection'], ['Medium', String(r.medium ?? '').slice(0, 60)], ['Palette', String(r.palette ?? '').slice(0, 80)], ['Mood', String(r.mood ?? '').slice(0, 40)], ['Era', String(r.era ?? '').slice(0, 60)], ['Subject', String(r.subject ?? '').slice(0, 60)], ['Orientation', ukuran[0] > ukuran[1] ? 'Landscape' : ukuran[0] < ukuran[1] ? 'Portrait' : 'Square'], ['Edition', '1/1'], ['Creator', 'AXTO'], ['Year', String(new Date().getUTCFullYear())]].filter(([, v]) => v),
    };
    if (slot || k.harga >= HARGA_MANFAAT) k.sifat.push(...benefitsFor(slot).map(([, en]) => ['Benefit', en]));
    katalog.karya.push(k);
    dibuat += 1;
    log(`+ designed Nº ${n} · ${aula.nama[1]} · ${pelukis === 2 ? 'partner' : 'curator'} · "${k.judul[1]}" · $${k.harga.toLocaleString('en-US')}`);
    return k;
  }

  // 0. NFT Partner — made ONCE (owner, 16 Dec 2026), before any daily work while the allocation is fresh. The catalogue is
  //    the record: a slot is done when its work is on view; a slot designed but not yet painted is finished on the next
  //    run, and while one waits the daily works leave the allocation to it (up to three failed runs per slot). When all
  //    four are on view, a marker ends this step for good; the gallery never receives a fifth work.
  const mitraSelesai = await bacaJson('mitra/selesai.json', null);
  const slotKarya = (s) => katalog.karya.find((x) => x.aula === AULA_MITRA.slug && x.slot === s.slot);
  let mitraMenunggu = false;
  if (!mitraSelesai) {
    const lukisSlot = async (k) => {
      if (cukup(NEURON_LUKIS_MITRA)) return lukis(perintahLukis(k, AULA_MITRA), k.ukuran);
      if (mitraHidup && jatah.mitra < MITRA_MAKS) { jatah.mitra += 1; const { gambar } = await lukisMitra(perintahLukis(k, AULA_MITRA), k.ukuran); k.dilukisMitra = true; return gambar; }
      return null;
    };
    for (const s of SLOT_MITRA) {
      let k = slotKarya(s);
      if (k?.status === 'pajang') continue;
      try {
        if (!k) {
          if (!cukup(NEURON_RANCANG)) { log('NFT Partner: free allocation reached — the rest is made after 00:00 UTC'); break; }
          k = await rancangan(AULA_MITRA, 3, s);
          await simpanKatalog();
        }
        // one more try in the same run when the first painting fails (a busy model, a timeout)
        const gambar = await lukisSlot(k).catch(async (e) => { log(`  NFT Partner ${s.nama[1]}: ${String(e.message).slice(0, 120)} — trying once more`); if (jatah.habis) throw e; return lukisSlot(k); });
        if (!gambar) { log('NFT Partner: free allocation reached — the rest is painted after 00:00 UTC'); break; }
        await selesaikan(k, gambar);
        dilukis += 1;
        log(`  NFT Partner ${s.nama[1]}: Nº ${k.n} "${k.judul[1]}" (${k.lebar}×${k.tinggi})`);
        await simpanKatalog();
      } catch (e) {
        gagal += 1;
        if (k) { k.gagalLukis = (k.gagalLukis ?? 0) + 1; await simpanKatalog().catch(() => {}); }
        log(`  ✗ NFT Partner ${s.nama[1]}: ${String(e.message).slice(0, 160)}`);
        if (jatah.habis || gagal >= 5) break;
      }
    }
    if (SLOT_MITRA.every((s) => slotKarya(s)?.status === 'pajang')) {
      await simpan('mitra/selesai.json', JSON.stringify({ selesai: new Date().toISOString(), karya: SLOT_MITRA.map((s) => ({ slot: s.slot, n: slotKarya(s).n })) }), 'application/json');
      log('NFT Partner: all four works are on view — this step is closed for good');
    } else {
      mitraMenunggu = SLOT_MITRA.some((s) => slotKarya(s)?.status !== 'pajang' && (slotKarya(s)?.gagalLukis ?? 0) < 3);
    }
  }
  if (mitraMenunggu) {
    await simpanKatalog();
    await segarkan().catch(() => {});
    log(`NFT Partner still waiting — the daily works leave today's free allocation to it · allocation ≈ ${Math.round(jatah.nyata)} of ${BATAS}`);
    if (process.env.GITHUB_OUTPUT) (await import('node:fs')).appendFileSync(process.env.GITHUB_OUTPUT, `baru=${dilukis}\n`);
    return;
  }
  gagal = 0;

  // 1. designs, descriptions, narratives and prices for the partner painter, up to its share of today
  const antreMitra = katalog.karya.filter((k) => k.status === 'rancangan' && k.pelukis === 2).length;
  const rancangMitra = Math.max(0, Math.min(kapasitasMitra, MITRA_MAKS - jatah.mitra) - antreMitra);
  log(`plan: ${rancangMitra} new design(s) for the partner (${antreMitra} waiting)`);
  for (let i = 0; i < rancangMitra; i += 1) {
    if (!cukup(NEURON_RANCANG)) { log('free allocation reached — stopping; resumes after 00:00 UTC'); break; }
    try { await rancangan(AULA[n % AULA.length], 2); await simpanKatalog(); } catch (e) { gagal += 1; log(`  ✗ ${String(e.message).slice(0, 160)}`); if (jatah.habis || gagal >= 5) break; }
  }

  // 2. the partner paints its designs (oldest first) until its free allocation for today is reached
  if (mitraSiap) {
    for (const k of katalog.karya.filter((x) => x.status === 'rancangan' && x.pelukis === 2 && x.aula !== AULA_MITRA.slug)) {
      if (jatah.mitra >= MITRA_MAKS) break;
      const aula = cariAula(k.aula);
      try {
        jatah.mitra += 1;
        // should the partner refuse the large size, it paints the standard one instead
        const { gambar, sisa } = await lukisMitra(perintahLukis(k, aula), k.ukuran).catch((e) => {
          if (e.habis || jatah.mitra >= MITRA_MAKS) throw e;
          jatah.mitra += 1;
          return lukisMitra(perintahLukis(k, aula), aula.ukuranKecil);
        });
        await selesaikan(k, gambar);
        dilukis += 1;
        if (sisa) mitra = { ...sisa, diperiksa: new Date().toISOString() };
        log(`  partner painted Nº ${k.n} (${k.lebar}×${k.tinggi})`);
        await simpanKatalog();
        await segarkan().catch(() => {});
      } catch (e) {
        log(`  partner: ${String(e.message).slice(0, 160)}`);
        if (e.jatah) mitra = { ...e.jatah, diperiksa: new Date().toISOString() };
        if (e.habis) break;
      }
    }
    await simpan('jatah-mitra.json', JSON.stringify(mitra), 'application/json').catch(() => {});
  }

  // 3. help the partner only when it cannot be reached (earlier days' designs; today's still wait for it). While it is
  //    reachable its designs stay its own, painted as soon as it is ready. A curator design whose painting failed on an
  //    earlier day is finished here too.
  for (const k of katalog.karya.filter((x) => x.status === 'rancangan' && x.aula !== AULA_MITRA.slug && (x.pelukis === 3 || !MITRA || (!mitraHidup && x.dibuat.slice(0, 10) < hariIni())))) {
    if (!cukup(NEURON_LUKIS)) break;
    const aula = cariAula(k.aula);
    try {
      await selesaikan(k, await lukis(perintahLukis(k, aula), k.ukuran));
      if (k.pelukis === 2) {
        k.pelukis = 3; k.dibantu = true;
        k.sifat = k.sifat.map(([t, v]) => (t === 'Placement' ? [t, 'Curator’s Selection'] : [t, v]));
      }
      dilukis += 1;
      log(`  ${k.dibantu ? 'helped: painted the partner’s' : 'painted the waiting'} Nº ${k.n}`);
      await simpanKatalog();
    } catch (e) { log(`  ✗ help Nº ${k.n}: ${String(e.message).slice(0, 160)}`); if (jatah.habis) break; }
  }

  // 4. the curator's own works with what remains of this allocation
  let sendiri = 0;
  while (sendiri < MAKS_LUKIS && cukup(NEURON_RANCANG + NEURON_LUKIS)) {
    try {
      const k = await rancangan(AULA[n % AULA.length], 3);
      await selesaikan(k, await lukis(perintahLukis(k, cariAula(k.aula)), k.ukuran));
      dilukis += 1;
      log(`  painted Nº ${k.n} (${k.lebar}×${k.tinggi})`);
      await simpanKatalog();
    } catch (e) {
      gagal += 1;
      log(`  ✗ ${String(e.message).slice(0, 160)}`);
      if (jatah.habis || gagal >= 5) break;
    }
    sendiri += 1;
    if (sendiri % 4 === 0) await segarkan().catch(() => {});
  }
  await simpanKatalog();
  await segarkan().catch(() => {});
  log(`done: ${dibuat} designed · ${dilukis} painted · ${gagal} failed · allocation ≈ ${Math.round(jatah.nyata)} of ${BATAS} · works in the salon: ${katalog.karya.filter((k) => k.status === 'pajang').length}`);
  if (process.env.GITHUB_OUTPUT) (await import('node:fs')).appendFileSync(process.env.GITHUB_OUTPUT, `baru=${dilukis}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
