/**
 * axto-web — Worker publik axto.io.
 * Generatif tanpa R2: /api/meta, /img/*.svg, /play/* (dihitung dari DNA tiap permintaan, di-cache di tepi).
 * Tiga pasar terpisah (pemilik 23 Nov 2026): toko eksklusif axto.io ($1/edisi, koin AXTO) · pasar member (koin AXTO,
 * fee 10%) · OpenSea (koleksi publik, hanya ditampilkan). Data toko/pasar/kustodi/WD: R2 (shop.js). Kunci privat hanya
 * di vault (Service Binding).
 */
import { dna } from '../../engine/src/dna.js';
import { metadata, contractMetadata, renderCtx, animatedSvg, renderPlayerLive, attributesId, attributesFor, hadithBlurb, browse, browseList, listFacets, seriesKey, seriesOptions, quranRef } from '../../engine/src/metadata.js';
import { showcaseIds, SHOWCASE_KEYS } from '../../engine/src/showcase.js';
import { edition, designOf, PRICE_MAX_USD } from '../../engine/src/editions.js';
import { hadithRef } from '../../engine/src/render/hadith.js';
import { gpuStatis } from '../../engine/src/render/gpu-player.js';
import { collectionSeo, seriesSeo, surahSeo, hubSeo, breadcrumb, itemList, seriesLabel, surahInfo, BREAD } from './seo.js';
import { COLLECTIONS, sha256Hex, kode, ONE_SETS } from '../../engine/src/core.js';
import { canonical } from '../../engine/src/dna.js';
import { MODELS } from '../../engine/src/catalog/model.js';
import { LANGS, T, PATHS, LEGACY, pickLang, pageFromSlug } from './i18n.js';
import { page, nonce, securityHeaders, esc, altPath } from './html.js';
import * as P from './pages.js';
import { ADS_TXT } from './adsense.js';
import { session, siweStart, siweFinish, logout, saveProfile, publicProfile, loadMember, rateLimit, hmac, adminPasswordLogin } from './auth.js';
import { createOrder, captureOrder, webhook } from './paypal.js';
import { dailyBackup, appendLog, readJSON, listKeys } from './r2.js';
import { ownerOf, isAddress, recover, personalHash } from './eth.js';
import { Ledger, KEYS } from './ledger.js';
import { withCfg, saveContracts, NETWORKS } from './config.js';
import { vault } from './vault.js';
import * as COIN from './coin.js';
import * as AFF from './aff.js';
import * as STAKE from './stake.js';
import { STAKE_KEY, validStake, stakeDesign, stakeMetadata, stakeContractMetadata } from '../../engine/src/stake.js';
import * as SHOP from './shop.js';
import * as PAY from './pay.js';
import * as CART from './cart.js';
import * as GPUP from './gpu.js';
import { QA_V, vGambar, promptFor as gpuPrompt } from '../../engine/src/gpu.js';
import * as OSX from '../../engine/src/opensea.js';
import { hadithItem, translateHadith } from './translate.js';
import * as MH from './mahakarya.js';
import { isiRuang } from './museum.js';
import { museumHome } from './museum-page.js';
import { kasirScript } from './kasir-html.js';
import { berkasNft, ukuranNft } from './ipfs-berkas.js';
import { siapkanBeli } from './beli-os.js';
import { DAFTAR_SERI as MH_SERI, JUMLAH as MH_JUMLAH } from '../../engine/src/mahakarya.js';
import * as HP from './heroes-page.js';
import * as KO from './koin-opensea.js';
import { HERO_COLS as HP_COLS } from '../../engine/src/heroes.js';
const HP_KOLEKSI = HP_COLS.length;
import * as XO from './xoauth.js';
import * as LG from './legal.js';
import * as TGW from './telegram.js';
import * as HR from '../../engine/src/heroes.js';

export { Ledger };

/** Nama EIP-712 kontrak eksklusif (harus sama dengan nama saat deploy, contracts/scripts/deploy.mjs). */
export const EX_NAMES = { 'ex-time': 'AXTO Exclusive Time', 'ex-stamp': 'AXTO Exclusive Stamp', 'ex-quran': "AXTO Exclusive Qur'an", 'ex-model': 'AXTO Exclusive Model', 'ex-hadith': 'AXTO Exclusive Hadith' };

const IMMUTABLE = 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800';
const json = (v, status = 200, extra = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });
const ledger = (env) => env.LEDGER.get(env.LEDGER.idFromName('main'));

/**
 * Etalase publik (perintah pemilik #45): 5.000 karya acak per jenis yang belum terjual, ditulis mesin listing ke R2
 * (os/showcase-<c>.json) tiap jam. Sebelum ada (kontrak belum aktif) dihitung langsung dari urutan acak yang sama.
 */
const SHOW = new Map();
async function showcase(env, c) {
  const hit = SHOW.get(c);
  if (hit && Date.now() - hit.at < 300_000) return hit;
  let ids = null;
  try { ids = (await readJSON(env.STORE, `os/showcase-${c}.json`))?.ids ?? null; } catch { ids = null; }
  if (!Array.isArray(ids) || !ids.length) ids = showcaseIds(c).ids;
  const v = { at: Date.now(), ids, set: new Set(ids), facets: null };
  SHOW.set(c, v);
  return v;
}
const facetsOf = (c, sc) => (sc.facets ??= listFacets(c, sc.ids));
/** Koleksi OpenSea aktif (kontrak edisi sudah dideploy) — sebelum itu halaman jujur menyebut „segera hadir di OpenSea". */
const osLive = (env) => /^0x[0-9a-fA-F]{40}$/.test(env.COLLECTION_TIME ?? '');
const colAddrOf = (env) => (c) => env[`COLLECTION_${c.replace('-', '_').toUpperCase()}`] ?? '';
/** Karya GPU (seri G-) per koleksi publik: R2 os/gpu-<c>.json {ids, serial} ditulis ops/gpu-sync.mjs (kunci GPU ulyah.com). */
const GPU = new Map();
async function gpuSet(env, c) {
  const hit = GPU.get(c);
  if (hit && Date.now() - hit.at < 120_000) return hit;
  let doc = null;
  try { doc = await readJSON(env.STORE, `os/gpu-${c}.json`); } catch { doc = null; }
  // Pemilik 25 Nov 2026: „series G- produksi statik aja kaya di awal, ga usah ada animasi, tp jg jgn ada tanda air, bersih aja"
  // — seri G- tampil sebagai LUKISAN DIAM begitu lolos mutu (cap QA_V, src/gpu.js: tanpa tulisan/logo/tanda air, nilai ≥ 8).
  // Tanpa video dan tanpa gerak; karya yang belum lolos menunggu dilukis ulang dengan nomor seri yang sama.
  const baru = (x) => doc?.qa?.[x]?.v === QA_V;
  const semua = Array.isArray(doc?.ids) ? doc.ids.filter((x) => Number.isSafeInteger(x) && x >= 1 && x <= COLLECTIONS[c].max && baru(x)) : [];
  const ids = semua;
  const serial = Object.fromEntries(ids.map((x) => [x, doc.serial?.[x]]));
  const anim = new Set();
  const qa = Object.fromEntries(semua.map((x) => [x, doc.qa[x]]));
  const serialAll = Object.fromEntries(semua.map((x) => [x, doc.serial?.[x]]));
  const v = { at: Date.now(), ids, serial, serialAll, bersih: new Set(semua), anim, qa, by: {} };
  GPU.set(c, v);
  return v;
}
const gpuIds = async (env, c) => (await gpuSet(env, c)).ids;
/** Kartu seri G-: terbaru di depan, nomor seri G-n, gambar GPU. */
const gpuItems = (g, items) => items.map((it) => ({ ...it, gpu: true, g: Number(g.serial[it.id] ?? 0), v: vGambar(Boolean(g.qa[it.id])) }));
/** Edisi eksklusif terjual per karya (cache 60 dtk per isolate). */
const SOLD = new Map();
async function soldOf(env, c) {
  const hit = SOLD.get(c);
  if (hit && Date.now() - hit.at < 60_000) return hit.map;
  const map = await SHOP.soldMap(env, c);
  SOLD.set(c, { at: Date.now(), map });
  return map;
}
const validToken = (c, id) => COLLECTIONS[c] && Number.isSafeInteger(id) && id >= 1 && id <= COLLECTIONS[c].max;
/** Saringan harga galeri (?pmin=&pmax=, USD bulat $1.000–$100.000 (BANDS); sama = satu harga tertentu). */
const priceRange = (q) => {
  const v = (k) => Math.min(PRICE_MAX_USD, Math.max(0, Number(q.get(k) ?? 0) | 0));
  const pmin = v('pmin');
  const pmax = v('pmax');
  return { pmin, pmax: pmax && pmax < pmin ? pmin : pmax };
};
/** Karya koleksi 1/1 (ONE_SETS): 1..jumlah karya koleksi itu. */
const validOne = (c, id) => Boolean(ONE_SETS[c]) && Number.isSafeInteger(id) && id >= 1 && id <= ONE_SETS[c].max;

/** Penyedia data Qur'an & foto model dari ASSETS (tanpa R2). */
function assetProvider(env, origin) {
  const get = async (p) => (await env.ASSETS.fetch(new Request(`${origin}/quran/${p}`))).json();
  const prov = {
    async ayah(s, a) { const j = await get(`s/${s}.json`); const v = j.ayat[a - 1]; return { ar: v.ar, tr: v.tr, lt: v.lt }; },
    async page(p) { return get(`h/${p}.json`); },
    async hadith(k, n) { return hadithItem(env, origin, k, n); }, // #49: teks hadits dari aset statis
  };
  // Wajah model hanya disisipkan bila izin tertulis model tercatat (MODEL_CONSENT berisi id model, mis. "luaja-1").
  // Disisipkan sebagai data-URI: SVG yang ditampilkan lewat <img>/OpenSea tidak boleh memuat gambar eksternal.
  const consent = String(env.MODEL_CONSENT ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (consent.length) {
    prov.head = async (modelId, file) => {
      if (!MODELS.some((x) => x.id === modelId) || !consent.includes(modelId) || !/^p\d{1,2}$/.test(file)) return null;
      const o = await env.STORE.get(`model/${modelId}/${file}-s.webp`); // potret privat di R2 (diunggah dari repo coinaxto)
      if (!o) return null;
      const b = new Uint8Array(await o.arrayBuffer());
      let bin = '';
      for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return `data:image/webp;base64,${btoa(bin)}`;
    };
  }
  return prov;
}

/** Versi render: naikkan saat tampilan karya berubah → cache tepi lama otomatis tidak terpakai. */
const RENDER_V = '13';
async function cached(request, ctx, make, versi = '') {
  const cache = caches.default;
  const u = new URL(request.url);
  u.searchParams.set('rv', RENDER_V + versi);
  const key = new Request(u.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await make();
  if (res.ok) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

function sameOrigin(request, env) {
  const o = request.headers.get('origin');
  return o === env.BASE_URL || o === env.BASE_URL.replace('://', '://www.');
}

async function readBody(request, max = 16_384) {
  const t = await request.text();
  if (t.length > max) throw new Error('body_too_large');
  return t ? JSON.parse(t) : {};
}

/** Verifikasi commit engine: HMAC-SHA256(`${ts}.${body}`), jendela 5 menit. */
async function engineAuth(request, env, body) {
  const ts = Number(request.headers.get('x-axto-ts'));
  const sig = request.headers.get('x-axto-sig') ?? '';
  if (!ts || Math.abs(Date.now() - ts) > 300_000) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ENGINE_HMAC_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const raw = Uint8Array.from((sig.match(/../g) ?? []).map((h) => parseInt(h, 16)));
  return crypto.subtle.verify('HMAC', k, raw, new TextEncoder().encode(`${ts}.${body}`));
}

async function api(request, env, ctx, url) {
  const p = url.pathname;
  const method = request.method;
  const ip = request.headers.get('cf-connecting-ip') ?? '0';
  // IPN gerbang pembayaran: datang dari server gerbang (bukan peramban) — dilindungi tanda tangan HMAC-SHA512, bukan Origin
  if (COIN.IPN_PATHS.includes(p)) {
    if (method !== 'POST') return json({ error: 'method' }, 405);
    try {
      const r = await COIN.ipn(request, env);
      return json(r.body, r.status);
    } catch (e) {
      ctx.waitUntil(appendLog(env.STORE, 'error', { path: p, e: String(e?.message ?? e).slice(0, 500) }));
      return json({ error: 'retry' }, 500); // NOWPayments mengirim ulang
    }
  }
  // URL callback akun penampung pembayaran (pemilik, 24 Nov 2026): penarikan tidak pernah diminta sistem → selalu ditolak
  if (p === '/api/indodax') {
    try { return await PAY.callback(request, env); } catch { return new Response('refused', { headers: { 'content-type': 'text/plain' } }); }
  }
  if (method === 'POST' && !p.startsWith('/api/paypal/webhook') && !p.startsWith('/internal/') && !sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  if (!(await rateLimit(env, `ip:${ip}`, method === 'POST' ? 60 : 300))) return json({ error: 'rate_limited' }, 429);

  // metadata (tokenURI) — generatif
  let m = /^\/api\/meta\/([a-z-]+)\/(\d+)$/.exec(p);
  if (m) {
    const [c, id] = [m[1], Number(m[2])];
    if (!validToken(c, id)) return json({ error: 'not_found' }, 404);
    return cached(request, ctx, async () => json(metadata(c, id, env.BASE_URL), 200, { 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*' }));
  }
  // metadata kontrak edisi ERC-1155 (uri = /api/edition/<koleksi>/<id>): koleksi OpenSea → id = urutan rilis k, karyanya
  // designOf(k); eksklusif → id = karya. Edisi & harga dari engine/src/editions.js (sama dengan kontrak & listing).
  m = /^\/api\/edition\/([a-z-]+)\/(\d+)$/.exec(p);
  if (m && COLLECTIONS[m[1]]) {
    const [c, n] = [m[1], Number(m[2])];
    const ex = COLLECTIONS[c].exclusive;
    if (!Number.isSafeInteger(n) || n < 1 || n > COLLECTIONS[c].max) return json({ error: 'not_found' }, 404);
    const design = ex ? n : designOf(c, n);
    const e = edition(c, design);
    return cached(request, ctx, async () => {
      const meta = metadata(c, design, env.BASE_URL);
      return json({ ...meta, external_url: `${env.BASE_URL}/en/nft/${c}/${design}`, properties: { design, edition_size: e.supply, price_usd: e.priceUsd, tier: e.tier } }, 200, { 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*' });
    });
  }
  // metadata token koleksi OpenSea ERC-721 (pemilik 24 Nov 2026; tokenURI = /api/token/<koleksi>/<token>): 10 koleksi
  // (5 publik + 5 seri G-), token = (edisi − 1) × 10 jt + karya, edisi 1–10 menurut kelangkaan (engine/src/opensea.js).
  // Seri G-: lukisan GPU bila sudah ada, selain itu karya aslinya (cache singkat agar penggantian cepat terlihat).
  // koleksi hadiah staking „AXTO Staking" (1/1, tidak dijual; engine/src/stake.js)
  m = /^\/api\/token\/stake\/(\d+)$/.exec(p);
  if (m) return validStake(Number(m[1])) ? json(stakeMetadata(Number(m[1]), env.BASE_URL), 200, { 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*' }) : json({ error: 'not_found' }, 404);
  // MUSEUM: isi ruang dari OpenSea (pemilik, 1 Des 2026: „axto.io cuma nampilin NFT dari opensea“)
  {
    const mu = /^\/api\/museum\/([a-z0-9-]{2,20})$/.exec(p);
    if (mu) return json(await isiRuang(env, mu[1], url.searchParams.get('next') ?? ''), 200, { 'cache-control': 'public, max-age=300' });
  }
  // MAHAKARYA: tokenURI & contractURI (dibaca OpenSea)
  {
    const mk = /^\/api\/(mahakarya[2-6]?)\/koleksi$/.exec(p);
    if (mk) return json(MH.koleksiJson(env.BASE_URL, MH.seriDariJalur(mk[1])), 200, { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
    const mm = /^\/api\/(mahakarya[2-6]?)\/(\d{1,2})$/.exec(p);
    const sr = mm ? MH.seriDariJalur(mm[1]) : 1;
    if (mm && MH.mahakarya(Number(mm[2]), sr)) return json(await MH.metadataJson(env, Number(mm[2]), env.BASE_URL, sr), 200, { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
  }
  if (p === '/api/contract/stake') return json(stakeContractMetadata(env.BASE_URL), 200, { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' });
  // koleksi 1/1 (3 tema × 2 kontrak, 100 jt karya unik; engine/src/core.js ONE_SETS) — metadata token lewat rute OpenSea di bawah
  m = /^\/api\/contract\/(one-[a-z]+(?:-[2-9])?)$/.exec(p);
  if (m && OSX.osCol(m[1])) return json(OSX.oneContractMetadata(m[1], env.BASE_URL), 200, { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' });
  m = /^\/api\/token\/([a-z0-9-]+)\/(\d+)$/.exec(p); // kunci koleksi boleh berangka (one-quran-2, one-stamp-3)
  if (m && OSX.osCol(m[1])) {
    const info = OSX.tokenInfo(m[1], Number(m[2]));
    if (!info) return json({ error: 'not_found' }, 404);
    const meta = metadata(info.base, info.work, env.BASE_URL);
    let gpu = null;
    if (info.g) {
      const gs = await gpuSet(env, info.base);
      // lukisan diam; halaman /gplay menempatkan teks ayat/hadits ASLI di panel kosong lukisan (tanpa gerak)
      if (gs.bersih.has(info.work)) gpu = { img: `${env.BASE_URL}/gpu/${info.base}/${info.work}.png?v=${vGambar(Boolean(gs.qa[info.work]))}`, anim: `${env.BASE_URL}/gplay/${info.base}/${info.work}`, serial: Number(gs.serialAll?.[info.work] ?? 0) };
    }
    return json(OSX.tokenMetadata(info, meta, env.BASE_URL, gpu), 200, { 'cache-control': info.g ? 'public, max-age=3600' : IMMUTABLE, 'access-control-allow-origin': '*' });
  }
  m = /^\/api\/contract\/(g-[a-z]+)$/.exec(p);
  if (m && OSX.osCol(m[1])) return json(OSX.gContractMetadata(contractMetadata(OSX.osCol(m[1]).base, env.BASE_URL), m[1], env.BASE_URL), 200, { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' });
  m = /^\/api\/contract\/([a-z-]+)$/.exec(p);
  if (m && COLLECTIONS[m[1]]) return json(contractMetadata(m[1], env.BASE_URL), 200, { 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*' });

  // #51: daftar token standar (tokenlists.org) dengan logo AXTO Coin
  if (p === '/api/tokenlist' || p === '/tokenlist.json') {
    const tokens = env.AXTO_TOKEN ? [{ chainId: Number(env.CHAIN_ID), address: env.AXTO_TOKEN, name: 'AXTO Coin', symbol: 'AXTO', decimals: 18, logoURI: `${env.BASE_URL}/brand/axto-coin-256.png` }] : [];
    return json({ name: 'AXTO', logoURI: `${env.BASE_URL}/brand/axto-coin-256.png`, keywords: ['axto'], timestamp: new Date().toISOString(), version: { major: 1, minor: 0, patch: tokens.length }, tokens }, 200, { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
  }
  if (p === '/api/stats') return json(await ledger(env).stats(), 200, { 'cache-control': 'public, max-age=30' });
  // penjelajah koleksi cepat (perintah pemilik #37): karya berikutnya + saringan tier/seri, deterministik
  m = /^\/api\/browse\/([a-z-]+)$/.exec(p);
  if (m && COLLECTIONS[m[1]]) {
    const q = url.searchParams;
    const tier = q.get('tier') === null || q.get('tier') === '' ? null : Number(q.get('tier'));
    const n = Math.min(120, Math.max(1, Number(q.get('n') ?? 60) | 0));
    if (!COLLECTIONS[m[1]].exclusive) {
      const gpu = q.get('maker') === 'gpu';
      const gs = gpu ? await gpuSet(env, m[1]) : null;
      const ids = gpu ? [...gs.ids].reverse() : (await showcase(env, m[1])).ids;
      const surah = Math.min(114, Math.max(0, Number(q.get('surah') ?? 0) | 0));
      const r = browseList(m[1], ids, { from: Number(q.get('from') ?? 1) | 0, n, tier: Number.isInteger(tier) && tier >= 0 && tier <= 4 ? tier : null, series: String(q.get('series') ?? '').slice(0, 32), surah, ...priceRange(q) });
      if (gpu) r.items = gpuItems(gs, r.items);
      return json(r, 200, { 'cache-control': 'public, max-age=60' });
    }
    // eksklusif: semua 10.000 karya tersedia di toko; kartu memuat $1 + sisa edisi (mode G-: hanya karya yang dilukis GPU)
    const exg = q.get('maker') === 'gpu' ? await gpuSet(env, m[1]) : null;
    const r = exg
      ? browseList(m[1], [...exg.ids].reverse(), { from: Number(q.get('from') ?? 1) | 0, n, tier: Number.isInteger(tier) && tier >= 0 && tier <= 4 ? tier : null, series: String(q.get('series') ?? '').slice(0, 32) })
      : browse(m[1], { from: Number(q.get('from') ?? 1) | 0, n, tier: Number.isInteger(tier) && tier >= 0 && tier <= 4 ? tier : null, series: String(q.get('series') ?? '').slice(0, 32), produced: COLLECTIONS[m[1]].max });
    if (exg) r.items = gpuItems(exg, r.items);
    const sold = await soldOf(env, m[1]);
    r.items = r.items.map((it) => ({ ...it, usd: 1, left: 10 - (sold[it.id] ?? 0) }));
    return json(r, 200, { 'cache-control': 'public, max-age=30' });
  }
  // #49: mesin penerjemah hadits (terjemahan penerjemah bila ada, selain itu Workers AI), cache tepi 30 hari
  // Terjemah Al-Qur'an tepercaya dalam bahasa pengunjung (QuranEnc → R2, engine/bin/import-quran-tr.mjs) — pemilik,
  // 22 Nov 2026: „Klo Al-quran mah jgn di terjemah sembarangan … Berlaku jg untu axto.io". Tidak ada terjemahan
  // mesin di sini: bahasa tanpa terjemahan tepercaya menjawab 404 dan player tetap pada terjemah Kemenag.
  if (p === '/api/quran/tr') {
    const l = String(url.searchParams.get('l') ?? '').toLowerCase();
    const s = Number(url.searchParams.get('s'));
    const kind = url.searchParams.get('k') === 'mukhtasar' ? 'mukhtasar' : 'tr';
    if (!/^[a-z]{2}$/.test(l) || !Number.isInteger(s) || s < 1 || s > 114) return json({ error: 'params' }, 400);
    const [meta, file] = await Promise.all([env.STORE.get(`quran/${kind}/${l}/meta.json`), env.STORE.get(`quran/${kind}/${l}/${s}.json`)]);
    if (!meta || !file) return json({ error: 'none' }, 404, { 'cache-control': 'public, max-age=3600' });
    const m = await meta.json();
    const f = await file.json();
    return json(
      { lang: l, kind, credit: `${m.title} · ${m.source} v${m.version}`, url: m.url, ayat: f.ayat },
      200,
      { 'cache-control': 'public, max-age=86400' },
    );
  }
  if (p === '/api/hadith/tr') {
    const q = url.searchParams;
    const to = String(q.get('to') ?? '').toLowerCase().slice(0, 3);
    const n = Number(q.get('n'));
    if (!Number.isSafeInteger(n) || n < 1) return json({ error: 'n' }, 400);
    if (!(await rateLimit(env, `tr:${request.headers.get('cf-connecting-ip') ?? 'x'}`, 40))) return json({ error: 'rate_limited' }, 429);
    const r = await translateHadith(env, url.origin, String(q.get('c') ?? ''), n, to, ctx);
    return json(r, r.error ? 400 : 200, r.error ? {} : { 'cache-control': 'public, max-age=86400' });
  }
  // ---- pasar member (baca, publik) ----
  if (p === '/api/market' && method === 'GET') {
    const c = url.searchParams.get('c');
    const mode = url.searchParams.get('mode');
    return json(await SHOP.openListings(env, { c: SHOP.EX_KEYS.includes(c) ? c : undefined, mode: SHOP.MODES.includes(mode) ? mode : undefined, sort: url.searchParams.get('sort') ?? 'new' }), 200, { 'cache-control': 'public, max-age=15' });
  }
  m = /^\/api\/market\/listing\/(l-[0-9a-f]{18})$/.exec(p);
  if (m) { const L = await SHOP.getListing(env, m[1]); return L ? json(SHOP.publicListing(L)) : json({ error: 'not_found' }, 404); }
  m = /^\/api\/shop\/stock\/([a-z-]+)\/(\d+)$/.exec(p);
  if (m && COLLECTIONS[m[1]]?.exclusive && validToken(m[1], Number(m[2]))) return json({ ...(await SHOP.stockOf(env, m[1], Number(m[2]))), priceCoins: COIN.fmtCoins(await SHOP.editionMicro(env)) }, 200, { 'cache-control': 'no-store' });

  // konfigurasi publik untuk klien (alamat kontrak, chain)
  if (p === '/api/config') {
    const cols = Object.fromEntries(KEYS.map((c) => [c, env[`COLLECTION_${c.replace('-', '_').toUpperCase()}`] ?? null]));
    return json({ chainId: Number(env.CHAIN_ID), standard: env.STANDARD ?? 'erc721', usdc: env.USDC ?? null, axto: env.AXTO_TOKEN ?? null, collections: cols, names: EX_NAMES }, 200, { 'cache-control': 'public, max-age=300' });
  }

  // alamat kontrak koleksi aktif (publik di rantai & OpenSea) untuk halaman /fee
  if (p === '/api/kontrak-koleksi') {
    const a = await readJSON(env.STORE, 'cfg/active.json').catch(() => null);
    const h = await readJSON(env.STORE, `cfg/heroes-${Number(env.CHAIN_ID) || 8453}.json`).catch(() => null); // AXTO Heroes
    return json({ collections: { ...(a?.collections ?? {}), ...(h?.collections ?? {}) } }, 200, { 'cache-control': 'public, max-age=300' });
  }
  // formulir kontak (Layanan/Privasi/Syarat) → R2 `kontak/<tanggal>/…` (satu objek per pesan, tulis-sekali)
  if (p === '/api/contact' && method === 'POST') {
    if (!(await rateLimit(env, `kontak:${ip}`, 3))) return json({ error: 'rate_limited' }, 429);
    let b;
    try { b = await readBody(request, 8192); } catch { return json({ error: 'body' }, 400); }
    const c = LG.cekPesan(b);
    if (c.error === 'spam') return json({ ok: true });
    if (c.error) return json({ error: c.error }, 400);
    await LG.simpanPesan(env.STORE, c.ok, { ip });
    return json({ ok: true }, 200, { 'cache-control': 'no-store' });
  }

  // ---- auth (SIWE) ----
  if (p === '/api/auth/nonce' && method === 'POST') {
    const b = await readBody(request);
    if (!isAddress(b.address)) return json({ error: 'address' }, 400);
    return json(await siweStart(env, b.address, b.lang === 'id' ? 'id' : 'en'));
  }
  if (p === '/api/auth/verify' && method === 'POST') {
    if (!(await rateLimit(env, `login:${ip}`, 10))) return json({ error: 'rate_limited' }, 429);
    try {
      const r = await siweFinish(env, await readBody(request));
      // datang lewat tautan rujukan (cookie axref) → sponsor dicatat sekali
      const ref = /(?:^|;\s*)axref=([a-z2-9]{7})/.exec(request.headers.get('cookie') ?? '')?.[1];
      if (ref) ctx.waitUntil(AFF.join(env, r.wallet, ref).catch(() => null));
      return json({ wallet: r.wallet }, 200, { 'set-cookie': r.cookie });
    } catch (e) { return json({ error: String(e.message) }, 401); }
  }
  const s = await session(request, env);
  // afiliasi 3 level: ringkasan & tautan member; bergabung lewat kode
  if (p === '/api/aff/me') {
    if (!s) return json({ error: 'auth' }, 401);
    return json(await AFF.memberView(env, s.wallet, env.BASE_URL || 'https://axto.io'), 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/aff/join' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    const b = await readBody(request, 256).catch(() => ({}));
    return json(await AFF.join(env, s.wallet, String(b.code ?? '')), 200, { 'cache-control': 'private, no-store' });
  }
  // pintu admin tersembunyi (ketuk logo 5×): 2FA + email + sandi admin ulyah.com
  if (p === '/api/auth/admin' && method === 'POST') {
    if (!(await rateLimit(env, `admin-login:${ip}`, 5))) return json({ error: 'rate_limited' }, 429);
    try {
      const r = await adminPasswordLogin(env, await readBody(request, 2048));
      return json({ ok: true, admin: true }, 200, { 'set-cookie': r.cookie, 'cache-control': 'no-store' });
    } catch (e) {
      await appendLog(env.STORE, 'admin', { ev: 'login-sandi-ditolak', why: String(e.message).slice(0, 40), ip });
      return json({ error: String(e.message) }, 401);
    }
  }
  if (p === '/api/auth/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': await logout(env, s) });
  if (p === '/api/me') {
    if (!s) return json({ wallet: null });
    const u = await loadMember(env, s.wallet);
    return json({ ...(u ? await publicProfile(env, u) : { wallet: s.wallet }), admin: s.admin });
  }
  // ---- koin AXTO (beli lewat gerbang pembayaran kripto, status pesanan, cairkan) ----
  if (p === '/api/coin/quote') return json(await COIN.quote(env, { usd: url.searchParams.get('usd'), coin: url.searchParams.get('coin'), net: url.searchParams.get('net') }), 200, { 'cache-control': 'private, max-age=30' });
  // ---- pembayaran kripto (src/pay.js): pilihan koin/jaringan, status, klaim hash, QR ----
  if (p === '/api/pay/options') {
    try { return json({ ok: true, ready: PAY.gatewayReady(env), coins: PAY.gatewayReady(env) ? await PAY.publicOptions(env) : [] }, 200, { 'cache-control': 'public, max-age=120' }); } catch (e) { return json({ ok: false, ready: false, coins: [], reason: /^gw:[a-z0-9_-]{1,20}$/i.test(String(e?.message)) ? e.message : 'error' }, 200, { 'cache-control': 'no-store' }); }
  }
  m = /^\/api\/pay\/(p[0-9a-z]{6,40})(\/qr\.svg|\/check)?$/.exec(p);
  if (m) {
    if (!s) return json({ error: 'auth' }, 401);
    const x = await PAY.getIntent(env, m[1]);
    if (!x || x.wallet !== s.wallet.toLowerCase()) return json({ error: 'not_found' }, 404);
    if (m[2] === '/qr.svg') return new Response(await PAY.qrSvg(x.address), { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'private, max-age=3600' } });
    if (m[2] === '/check' && method === 'POST') {
      if (!(await rateLimit(env, `paycheck:${s.wallet}`, 20))) return json({ error: 'rate_limited' }, 429);
      const b = await readBody(request, 1024);
      if (b.tx) { const c = await PAY.claimTx(env, s.wallet, m[1], b.tx); if (!c.ok) return json(c, 400); }
      await PAY.syncDeposits(env).catch(() => null);
      await PAY.settle(env, m[1]).catch(() => null);
    }
    return json({ ok: true, intent: PAY.publicIntent(await PAY.getIntent(env, m[1])) }, 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/pay/me') {
    if (!s) return json({ error: 'auth' }, 401);
    return json({ ok: true, items: await PAY.myIntents(env, s.wallet) }, 200, { 'cache-control': 'private, no-store' });
  }
  // ---- keranjang: beli massal & WD massal (src/cart.js) ----
  if (p === '/api/cart') {
    if (!s) return json({ error: 'auth' }, 401);
    if (method === 'POST') {
      if (!(await rateLimit(env, `cart:${s.wallet}`, 120))) return json({ error: 'rate_limited' }, 429);
      const r = await CART.edit(env, s.wallet, await readBody(request, 2048));
      return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
    }
    return json(await CART.view(env, s.wallet), 200, { 'cache-control': 'private, no-store' });
  }
  // Beli NFT AXTO yang dilisting di OpenSea langsung dari axto.io (pemilik, 2 Des 2026: „di jual di axto.io“): worker hanya
  // meneruskan ke API OpenSea & menyusun calldata; pembeli menandatangani & membayar di wallet-nya (src/beli-os.js).
  if (p === '/api/beli/os' && method === 'POST') {
    if (!(await rateLimit(env, `beli:${ip}`, 20))) return json({ ok: false, alasan: 'terlalu-sering' }, 429);
    const b = await readBody(request, 1024).catch(() => ({}));
    const izinkan = new Set();
    const [kc, kh] = await Promise.all([readJSON(env.STORE, 'cfg/contracts-8453.json').catch(() => null), readJSON(env.STORE, 'cfg/heroes-8453.json').catch(() => null)]);
    for (const a of [...Object.values(kc?.collections ?? {}), ...Object.values(kh?.collections ?? {})]) if (typeof a === 'string') izinkan.add(a.toLowerCase());
    const r = await siapkanBeli(env, { kontrak: b?.kontrak, id: b?.id, wallet: b?.wallet }, { izinkan });
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/cart/checkout' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `cartpay:${s.wallet}`, 10))) return json({ error: 'rate_limited' }, 429);
    const r = await CART.checkout(env, s.wallet, await readBody(request, 2048));
    if (r.ok) SOLD.clear();
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/cart/wd' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `cartwd:${s.wallet}`, 10))) return json({ error: 'rate_limited' }, 429);
    const r = await CART.withdrawAll(env, s.wallet, await readBody(request, 1024), colAddrOf(env), EX_NAMES);
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/coin/agreement') {
    const l = url.searchParams.get('lang') === 'id' ? 'id' : 'en';
    return json({ v: COIN.AGREEMENT_V, lang: l, items: COIN.AGREEMENT[l], warn: COIN.AGREEMENT_WARN[l], stakeV: STAKE.STAKE_AGREEMENT_V, hash: await COIN.agreementHash(l), limits: COIN.LIMITS }, 200, { 'cache-control': 'public, max-age=300' });
  }
  if (p === '/api/coin/buy' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `coinbuy:${s.wallet}`, 10))) return json({ error: 'rate_limited' }, 429);
    const b = await readBody(request, 2048);
    const r = await COIN.buy(env, s.wallet, b, { lang: b.lang === 'id' ? 'id' : 'en', country: request.headers.get('cf-ipcountry') });
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/coin/me') {
    if (!s) return json({ error: 'auth' }, 401);
    return json(await COIN.memberView(env, s.wallet), 200, { 'cache-control': 'private, no-store' });
  }
  m = /^\/api\/coin\/order\/([0-9a-z]{8,40})$/.exec(p);
  if (m) {
    if (!s) return json({ error: 'auth' }, 401);
    const o = await COIN.orderStatus(env, s.wallet, m[1]);
    return o ? json(o, 200, { 'cache-control': 'private, no-store' }) : json({ error: 'not_found' }, 404);
  }
  if (p === '/api/coin/cashout' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `cashout:${s.wallet}`, 5))) return json({ error: 'rate_limited' }, 429);
    const r = await COIN.requestCashout(env, s.wallet, await readBody(request, 1024));
    if (r.ok) ctx.waitUntil(COIN.processCashouts(env).catch(() => null));
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  // ---- staking koin AXTO (engine/src/stake.js, src/stake.js) ----
  if (p === '/api/stake/quote') return json(await STAKE.quote(env, { coins: url.searchParams.get('coins'), months: url.searchParams.get('months') }), 200, { 'cache-control': 'public, max-age=60' });
  if (p === '/api/stake' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `stake:${s.wallet}`, 6))) return json({ error: 'rate_limited' }, 429);
    const r = await STAKE.lock(env, s.wallet, await readBody(request, 1024));
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/stake/me') {
    if (!s) return json({ error: 'auth' }, 401);
    return json(await STAKE.memberView(env, s.wallet), 200, { 'cache-control': 'private, no-store' });
  }
  m = /^\/api\/stake\/([0-9a-z]{8,40})\/nft$/.exec(p);
  if (m) {
    if (!s) return json({ error: 'auth' }, 401);
    const tier = url.searchParams.get('tier');
    if (!['classic', 'rare', 'epic', 'masterpiece'].includes(tier)) return json({ error: 'tier' }, 400);
    const r = await STAKE.items(env, s.wallet, m[1], tier, Math.max(0, Math.min(100_000, Number(url.searchParams.get('page')) || 0)));
    return r ? json(r, 200, { 'cache-control': 'private, no-store' }) : json({ error: 'not_found' }, 404);
  }
  if (p === '/api/admin/kontak') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json({ pesan: await LG.pesanTerbaru(env.STORE, 50) }, 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/stake') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json(await STAKE.adminView(env), 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/coin') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json(await COIN.adminView(env), 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/coin/cashout' && method === 'POST') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    const r = await COIN.adminCashout(env, s.wallet, await readBody(request, 1024));
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/pay') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    if (method === 'POST') {
      const b = await readBody(request, 1024);
      if (b.op === 'refresh') { try { await PAY.gatewayCfg(env, { refresh: true }); } catch (e) { return json({ error: String(e.message) }, 400); } }
      if (b.op === 'sync') await PAY.syncDeposits(env, { force: true });
      if (b.op === 'assign') { const r = await PAY.adminAssign(env, s.wallet, b); if (!r.ok) return json(r, 400); }
    }
    return json(await PAY.adminView(env), 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/coin/cfg' && method === 'POST') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json(await COIN.setCfg(env, s.wallet, await readBody(request, 512)), 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/me/profile' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    try { return json(await saveProfile(env, s.wallet, await readBody(request))); } catch (e) { return json({ error: String(e.message) }, 400); }
  }

  // ---- portal admin: deploy kontrak dari MetaMask admin ----
  if (p === '/api/admin/setup') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    let signer = null;
    try { signer = (await vault(env, 'signerAddress', {})).address; } catch { signer = null; }
    const coin = { chainId: Number(env.CHAIN_ID), token: env.AXTO_TOKEN || '', sale: env.AXTO_SALE || '', wallets: { bank: env.COIN_WALLET, presale: env.PRESALE_WALLET, vesting: env.VESTING_WALLET, hold: env.HOLD_WALLET, treasury: env.TREASURY } };
    const opensea = { status: await readJSON(env.STORE, 'cfg/opensea.json').catch(() => null), pause: await readJSON(env.STORE, 'cfg/opensea-pause.json').catch(() => null) };
    return json({ admin: env.ADMIN_WALLET, coinWallet: env.COIN_WALLET, treasury: env.TREASURY, signer, networks: NETWORKS, coin, opensea, active: await readJSON(env.STORE, 'cfg/active.json'), deployer: await readJSON(env.STORE, 'cfg/deployer.json') }, 200, { 'cache-control': 'private, no-store' });
  }
  // Kunci wallet toko langsung di Portal admin (pemilik, 29 Nov 2026: „tulis aja di portal admin, nanti sy hapus manual“)
  if (p === '/api/admin/kunci-toko/teks') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    const H = { 'cache-control': 'private, no-store' };
    if (method === 'DELETE') {
      await env.STORE.delete('private/store-key.json');
      await appendLog(env.STORE, 'admin', { ev: 'kunci-toko-dihapus', by: s.wallet });
      return json({ ok: true }, 200, H);
    }
    const d = await readJSON(env.STORE, 'private/store-key.json').catch(() => null);
    if (!d?.ct) return json({ ada: false }, 200, H);
    const k = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`axto-store-portal:${env.ENGINE_HMAC_KEY}`)), 'AES-GCM', false, ['decrypt']);
    const raw = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    const [store, key] = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(d.iv) }, k, raw(d.ct))).split('\n');
    await appendLog(env.STORE, 'admin', { ev: 'kunci-toko-dilihat', by: s.wallet });
    return json({ ada: true, store, key, at: d.at }, 200, H);
  }
  // Serah-terima kunci wallet toko OpenSea ke pemilik (28 Nov 2026: „Dalam bentuk file txt saja, klo sudah sy download lalu
  // hapus“). Worker hanya menyimpan permintaan bertanda tangan & sandi untuk browser pemilik; kunci asli tidak pernah lewat
  // sini (market/serah-kunci.mjs mengenkripsinya di runner untuk kunci publik browser).
  if (p === '/api/admin/kunci-toko') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    const H = { 'cache-control': 'private, no-store' };
    const REQ = 'private/handover/req.json';
    const RES = 'private/handover/res.json';
    const store = (await readJSON(env.STORE, 'cfg/active.json').catch(() => null))?.store ?? '';
    if (method === 'GET') {
      const res = await readJSON(env.STORE, RES).catch(() => null);
      if (res && Date.now() - Date.parse(res.at) > 86_400_000) { await env.STORE.delete(RES); return json({ status: 'kedaluwarsa', store }, 200, H); }
      if (res?.error) return json({ status: 'ditolak', error: res.error, store }, 200, H);
      if (res?.ct) return json({ status: 'siap', ct: res.ct, store: res.store }, 200, H);
      return json({ status: (await env.STORE.head(REQ)) ? 'menunggu' : 'kosong', store }, 200, H);
    }
    if (method === 'DELETE') {
      await env.STORE.delete(RES);
      await env.STORE.delete(REQ);
      await appendLog(env.STORE, 'admin', { ev: 'kunci-toko-diunduh-dihapus', by: s.wallet });
      return json({ ok: true }, 200, H);
    }
    if (method === 'POST') {
      let b;
      try { b = await readBody(request, 4096); } catch { return json({ error: 'body' }, 400); }
      if (!/^[A-Za-z0-9+/=]{300,900}$/.test(String(b.pub ?? '')) || !/^0x[0-9a-fA-F]{130}$/.test(String(b.sig ?? '')) || !store) return json({ error: 'input' }, 400);
      const at = String(b.at ?? '');
      if (!(Math.abs(Date.now() - Date.parse(at)) < 600_000)) return json({ error: 'waktu' }, 400);
      const raw = Uint8Array.from(atob(b.pub), (c) => c.charCodeAt(0));
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map((x) => x.toString(16).padStart(2, '0')).join('');
      const msg = `axto.io — serah-terima kunci wallet toko OpenSea\nWallet toko: ${store}\nSidik kunci browser (SHA-256): ${sha}\nWaktu: ${at}`;
      let who = '';
      try { who = recover(personalHash(msg), b.sig); } catch { who = ''; }
      if (who.toLowerCase() !== String(env.ADMIN_WALLET).toLowerCase()) return json({ error: 'bukan_wallet_pemilik' }, 403);
      await env.STORE.delete(RES);
      await env.STORE.put(REQ, JSON.stringify({ pub: b.pub, sig: b.sig, at }), { httpMetadata: { contentType: 'application/json' } });
      await appendLog(env.STORE, 'admin', { ev: 'kunci-toko-diminta', by: s.wallet });
      return json({ ok: true, status: 'menunggu', store }, 200, H);
    }
    return json({ error: 'method' }, 405);
  }
  // #48 zero hand: listing OpenSea berjalan sendiri; admin hanya bisa menjeda / melanjutkan
  if (p === '/api/admin/opensea-pause' && method === 'POST') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    if (!(request.headers.get('content-type') ?? '').includes('application/json')) return json({ error: 'content_type' }, 415);
    const b = await readBody(request, 512);
    const v = { paused: b.paused === true, by: s.wallet, at: new Date().toISOString() };
    await env.STORE.put('cfg/opensea-pause.json', JSON.stringify(v), { httpMetadata: { contentType: 'application/json' } });
    await appendLog(env.STORE, 'admin', { ev: 'opensea-pause', paused: v.paused, by: s.wallet });
    return json({ ok: true, ...v });
  }
  if (p === '/api/admin/contracts' && method === 'POST') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    const b = await readBody(request, 8192);
    const r = await saveContracts(env, s.wallet, b);
    if (r.ok) {
      try { await vault(env, 'setConfig', { chainId: r.cfg.chainId, standard: r.cfg.standard === 'erc721-editions' ? 'erc1155' : r.cfg.standard /* vault hanya menandatangani WD eksklusif (ERC-1155) */, auctionHouse: r.cfg.auctionHouse, sale: r.cfg.sale, usdc: r.cfg.usdc, rpc: NETWORKS[r.cfg.chainId].rpc }); } catch (e) { r.vault = String(e.message); }
    }
    return json(r, r.ok ? 200 : 400);
  }

  // ---- lelang ----
  // ---- toko eksklusif, pasar member, kustodi & WD (wajib masuk; R2 lewat shop.js) ----
  const act = async (name, max, fn) => {
    if (!s) return json({ error: 'auth' }, 401);
    if (!(await rateLimit(env, `${name}:${s.wallet}`, max))) return json({ error: 'rate_limited' }, 429);
    const r = await fn(await readBody(request, 8192));
    if (r.ok) SOLD.clear();
    return json(r, r.ok ? 200 : 400, { 'cache-control': 'private, no-store' });
  };
  if (method === 'POST') {
    if (p === '/api/shop/buy') return act('shopbuy', 20, (b) => SHOP.buyExclusive(env, s.wallet, b));
    if (p === '/api/market/create') return act('mklist', 20, (b) => SHOP.createListing(env, s.wallet, b));
    if (p === '/api/market/buy') return act('mkbuy', 20, (b) => SHOP.buyListing(env, s.wallet, b));
    if (p === '/api/market/bid') return act('mkbid', 30, (b) => SHOP.bid(env, s.wallet, b));
    if (p === '/api/market/offer') return act('mkoffer', 20, (b) => SHOP.makeOffer(env, s.wallet, b));
    if (p === '/api/market/accept') return act('mkacc', 20, (b) => SHOP.acceptOffer(env, s.wallet, b));
    if (p === '/api/market/drop') return act('mkdrop', 30, (b) => SHOP.dropOffer(env, s.wallet, b));
    if (p === '/api/market/cancel') return act('mkcancel', 20, (b) => SHOP.cancelListing(env, s.wallet, b));
    if (p === '/api/wd') return act('wd', 10, (b) => SHOP.withdraw(env, s.wallet, b, colAddrOf(env), EX_NAMES));
    if (p === '/api/wd/minted') return act('wdmint', 20, (b) => SHOP.markMinted(env, s.wallet, b));
    if (p === '/api/gift') return act('gift', 20, (b) => SHOP.gift(env, s.wallet, b));
  }
  if (p === '/api/me/nft') {
    if (!s) return json({ error: 'auth' }, 401);
    const [h, hist, wd] = await Promise.all([SHOP.holdings(env, s.wallet), SHOP.history(env, s.wallet), SHOP.myWithdrawals(env, s.wallet, colAddrOf(env))]);
    const mine = [];
    for (const o of await listKeys(env.STORE, `x/by/${s.wallet.toLowerCase()}/l/`, 500)) {
      const L = await SHOP.getListing(env, o.key.split('/').pop());
      if (L && L.status === 'open') mine.push({ ...SHOP.publicListing(L), offersFull: L.offers.filter((x) => x.status === 'open').map((x) => ({ oid: x.oid, qty: x.qty, coins: COIN.fmtCoins(x.micro) })) });
    }
    return json({ ...h, history: hist, withdrawals: wd, listings: mine, contractsLive: Object.fromEntries(SHOP.EX_KEYS.map((c) => [c, !!colAddrOf(env)(c)])), chainId: Number(env.CHAIN_ID) }, 200, { 'cache-control': 'private, no-store' });
  }
  // blueprint rahasia perusahaan: hanya dari R2 privat (saluran tersegel), hanya untuk wallet admin
  if (p === '/api/admin/blueprint') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    // blueprint v5 + tambahan perintah pemilik (29–30 Nov 2026: private/blueprint-perintah.md), keduanya dari saluran tersegel
    const [o, tambahan] = await Promise.all([env.STORE.get('private/blueprint.md'), env.STORE.get('private/blueprint-perintah.md')]);
    if (!o && !tambahan) return json({ error: 'not_found' }, 404);
    const teks = [o ? await o.text() : '', tambahan ? await tambahan.text() : ''].filter(Boolean).join('\n\n---\n\n');
    return new Response(teks, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
  }
  // laporan mesin perbaikan AI (ops/ai, workflow perbaikan-ai.yml) — R2 privat, hanya admin
  if (p === '/api/admin/perbaikan-ai') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json((await readJSON(env.STORE, 'private/perbaikan-ai/laporan.json').catch(() => null)) ?? { status: 'belum-pernah-jalan' }, 200, { 'cache-control': 'private, no-store' });
  }
  if (p === '/api/admin/shop') {
    if (!s?.admin) return json({ error: 'admin_only' }, 403);
    return json(await SHOP.adminView(env), 200, { 'cache-control': 'private, no-store' });
  }

  // ---- koin (PayPal) ----
  if (p === '/api/paypal/order' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    const b = await readBody(request);
    return json(await createOrder(env, s.wallet, b.coins));
  }
  if (p === '/api/paypal/capture' && method === 'POST') {
    if (!s) return json({ error: 'auth' }, 401);
    const b = await readBody(request);
    return json(await captureOrder(env, s.wallet, b.orderId));
  }
  if (p === '/api/paypal/webhook' && method === 'POST') return webhook(request, env);

  // ---- engine (GitHub Actions) ----
  if (p === '/internal/engine/state') {
    const c = url.searchParams.get('c');
    if (!COLLECTIONS[c]) return json({ error: 'collection' }, 400);
    if (!(await engineAuth(request, env, ''))) return json({ error: 'auth' }, 401);
    return json(await ledger(env).engineState(c));
  }
  // deploy otomatis oleh sistem (contracts/scripts/auto-deploy.mjs): simpan alamat setelah diverifikasi on-chain
  if (p === '/internal/contracts' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    const r = await saveContracts(env, env.ADMIN_WALLET, JSON.parse(body));
    if (r.ok) {
      try { await vault(env, 'setConfig', { chainId: r.cfg.chainId, standard: r.cfg.standard === 'erc721-editions' ? 'erc1155' : r.cfg.standard /* vault hanya menandatangani WD eksklusif (ERC-1155) */, auctionHouse: r.cfg.auctionHouse, sale: r.cfg.sale, usdc: r.cfg.usdc, rpc: NETWORKS[r.cfg.chainId].rpc }); } catch (e) { r.vault = String(e.message); }
    }
    return json(r, r.ok ? 200 : 400);
  }
  // pembayaran kripto: alamat deposit & riwayat deposit dibaca runner GitHub (API menolak jaringan worker) — HMAC
  if (p === '/internal/pay/ingest' && method === 'POST') {
    const body = await request.text();
    if (body.length > 2_000_000) return json({ error: 'too_large' }, 413);
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    return json({ ok: true, ...(await PAY.ingest(env, JSON.parse(body))) });
  }
  // Pratinjau seri G- (ops/gpu-pratinjau.mjs): lukis + periksa mutu TANPA disimpan, untuk melihat hasil sebelum produksi.
  // MAHAKARYA foto nyata (mahakarya/foto.mjs): satu lukisan AI per panggilan, disimpan ke R2
  if (p === '/internal/mahakarya/lukis' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    try { return json(await MH.lukisFoto(env, JSON.parse(body))); } catch (e) {
      const m = String(e?.message ?? e);
      return json({ error: MH.jatahHabis(m) ? 'jatah' : m === 'input' ? 'input' : 'ai', detail: m.slice(0, 300) }, MH.jatahHabis(m) ? 429 : m === 'input' ? 400 : 502);
    }
  }
  if (p === '/internal/gpu/pratinjau' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    const b = JSON.parse(body);
    if (!['time', 'stamp', 'quran', 'hadith', 'ex-time', 'ex-stamp', 'ex-quran', 'ex-hadith'].includes(b.c) || !validToken(b.c, Number(b.id))) return json({ error: 'input' }, 400);
    const prompt = gpuPrompt(b.c, Number(b.id));
    const r = await GPUP.lukisGratis(env, b.c, Number(b.id), prompt, { rata: false, simpan: false });
    if (!r.gambar) return json({ error: r.alasan === 'jatah' ? 'jatah' : 'ai', detail: String(r.alasan).slice(0, 300) }, r.alasan === 'jatah' ? 429 : 502);
    return json({ ok: r.ok, alasan: r.alasan, qa: r.qa, model: r.model, type: r.type, prompt, klein: r.alasanKlein ?? '', image: btoa(Array.from(new Uint8Array(r.gambar), (x) => String.fromCharCode(x)).join('')) });
  }
  // pengiriman hadiah staking oleh wallet toko (market/opensea-list.mjs) — gas ditanggung axto.io
  if (p === '/internal/stake/kirim') {
    if (!(await engineAuth(request, env, ''))) return json({ error: 'auth' }, 401);
    return json({ items: await STAKE.pendingSends(env) });
  }
  // WD tanpa gas: wallet gas sistem (market/gas-relay.mjs) mengambil antrean voucher lalu melapor
  if (p === '/internal/wd/antre') {
    if (!(await engineAuth(request, env, ''))) return json({ error: 'auth' }, 401);
    return json({ items: await SHOP.relayQueue(env, colAddrOf(env)) });
  }
  if (p === '/internal/wd/terkirim' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    return json(await SHOP.relayDone(env, JSON.parse(body)));
  }
  if (p === '/internal/stake/stok') {
    if (!(await engineAuth(request, env, ''))) return json({ error: 'auth' }, 401);
    return json(await STAKE.stockState(env));
  }
  if (p === '/internal/stake/terkirim' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    return json(await STAKE.markSent(env, JSON.parse(body)));
  }
  if (p === '/internal/engine/commit' && method === 'POST') {
    const body = await request.text();
    if (!(await engineAuth(request, env, body))) return json({ error: 'auth' }, 401);
    const b = JSON.parse(body);
    // engine: from = jumlah sebelum batch (eksklusif), to = token terakhir (inklusif) → token from+1..to
    try { return json(await ledger(env).commit({ c: b.collection, from: Number(b.from) + 1, to: Number(b.to), root: String(b.root) })); } catch (e) { return json({ error: String(e.message) }, 409); }
  }
  return json({ error: 'not_found' }, 404);
}

/** Tautan OpenSea untuk karya publik bila kontrak koleksi sudah aktif. */
/** Kontrak edisi: karya → token id OpenSea (urutan rilis k), untuk karya yang sudah dirilis. Peta dibuat sekali per isolate. */
const RELEASE_MAP = new Map();
function tokenIdOf(env, c, design) {
  // ERC-721 edisi (24 Nov 2026): edisi 1 setiap karya tercetak saat deploy, token = nomor karya
  if (env.STANDARD !== 'erc1155') return design;
  const released = Number(JSON.parse(env.RELEASED || '{}')[c] ?? 0);
  let hit = RELEASE_MAP.get(c);
  if (!hit || hit.n !== released) {
    const map = new Map();
    for (let k = 1; k <= released; k += 1) map.set(designOf(c, k), k);
    hit = { n: released, map };
    RELEASE_MAP.set(c, hit);
  }
  return hit.map.get(design) ?? null;
}

function openseaUrl(env, c, id) {
  if (COLLECTIONS[c]?.exclusive) return '';
  const addr = env[`COLLECTION_${c.replace('-', '_').toUpperCase()}`];
  const net = NETWORKS[Number(env.CHAIN_ID)];
  if (!addr || !net) return '';
  const tokenId = tokenIdOf(env, c, id);
  if (tokenId === null) return '';
  return `${Number(env.CHAIN_ID) === 8453 ? 'https://opensea.io' : 'https://testnets.opensea.io'}/assets/${net.opensea}/${addr}/${tokenId}`;
}

async function svg(request, env, ctx, c, id, origin) {
  return cached(request, ctx, async () => {
    const d = dna(c, id);
    const body = animatedSvg(d, await renderCtx(d, assetProvider(env, origin)));
    return new Response(body, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data: https:", 'x-content-type-options': 'nosniff' } });
  });
}

/** Player seri G-: video buatan GPU dari lukisan G- (+ teks Arab asli diam pada koleksi kaligrafi). */
async function gpuPlay(env, c, id, origin) {
  const gs = await gpuSet(env, c);
  if (!gs.ids.includes(id)) return new Response('not found', { status: 404 });
  const d = dna(c, id);
  const meta = metadata(c, id, env.BASE_URL);
  const H = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
  let ctx = {};
  let ref = '';
  if (d.kind === 'quran' || d.kind === 'hadith') {
    try { ctx = await renderCtx(d, assetProvider(env, origin)); } catch { ctx = {}; }
    if (d.kind === 'quran' && ctx.surah) ref = ctx.ayah ? `${ctx.surahLt ?? ''} · ${ctx.surah}:${ctx.ayah}` : `${ctx.surahLt ?? ''}`;
    if (d.kind === 'hadith') { const hr = hadithRef(d); ref = `${hr.nameId} · No. ${hr.number}`; }
  }
  // pemilik 25 Nov 2026: G- statis — lukisan diam + teks ASLI di panel kosong (Qur'an & hadits), tanpa video & tanpa gerak
  const html = gpuStatis(d, meta, ctx, { img: `/gpu/${c}/${id}.png?v=${vGambar(true)}`, g: Number(gs.serial[id] ?? 0), kode: kode(c, id, Number(gs.serial[id] ?? 0)), ref, qa: gs.qa[id] ?? null });
  return new Response(html, { headers: H });
}

async function player(request, env, ctx, c, id, origin) {
  // Qur'an: kunci cache baru setiap kali isi pemutar berubah (-q3: qari kembali menjadi bawaan); koleksi lain tetap.
  return cached(request, ctx, async () => {
    const d = dna(c, id);
    const meta = metadata(c, id, env.BASE_URL);
    const rctx = await renderCtx(d, assetProvider(env, origin));
    // Qur'an: pemilik, 2 Des 2026: „NFT alquran ini kmn qori, kok jadi beda sama yg awal gw bikin“ — animation_url OpenSea
    // kembali ke rancangan awal: pemutar LENGKAP dengan qari pilihan & penunjuk tiap kata (audio qari dari sumbernya).
    // ?suara=0 = varian mandiri tanpa alamat luar (font tersemat, halaman mushaf disisipkan) — cadangan, bukan bawaan.
    const suara = new URL(request.url).searchParams.get('suara') !== '0';
    let halaman = null;
    if (d.kind === 'quran' && !suara && d.series?.series !== 'ayah' && Array.isArray(rctx.pages) && rctx.pages.length && rctx.pages.length <= 40) {
      halaman = {};
      for (const pg of rctx.pages) halaman[pg] = await (await env.ASSETS.fetch(new Request(`${origin}/quran/h/${pg}.json`))).json();
    }
    const html = renderPlayerLive(d, meta, rctx, { base: env.BASE_URL, suara, halaman });
    // /play boleh di-frame (OpenSea animation_url); tanpa iklan
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': IMMUTABLE, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
  }, /quran/.test(c) ? '-q3' : '');
}

async function sitemap(env, url) {
  const base = env.BASE_URL;
  const m = /^\/sitemap-([a-z-]+)-(\d+)\.xml$/.exec(url.pathname);
  const xml = (inner) => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${inner}`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  if (url.pathname === '/sitemap.xml') {
    const parts = [];
    parts.push(`<sitemap><loc>${base}/sitemap-pages-1.xml</loc></sitemap>`, `<sitemap><loc>${base}/sitemap-gallery-1.xml</loc></sitemap>`);
    // publik hanya etalase (yang lain noindex); eksklusif seluruhnya (10.000 per koleksi, semuanya dijual di toko)
    for (const c of KEYS) for (let i = 1; i <= (COLLECTIONS[c].exclusive ? Math.ceil(COLLECTIONS[c].max / 25_000) : 1); i += 1) parts.push(`<sitemap><loc>${base}/sitemap-${c}-${i}.xml</loc></sitemap>`);
    return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${parts.join('')}</sitemapindex>`);
  }
  if (!m) return null;
  const alt = (path) => LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}/${l}${path}"/>`).join('');
  const urls = [];
  if (m[1] === 'pages') {
    const altP = (k) => LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}/${l}${k ? `/${PATHS[k][l]}` : ''}"/>`).join('');
    for (let n = 1; n <= MH.JUMLAH; n += 1) urls.push(`<url><loc>${base}/id/${PATHS.mahakarya.id}/${n}</loc>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}/${l}/${PATHS.mahakarya[l]}/${n}"/>`).join('')}</url>`);
    for (let i = 1; i <= HP_KOLEKSI; i += 1) urls.push(`<url><loc>${base}/id/heroes/${i}</loc>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}/${l}/heroes/${i}"/>`).join('')}</url>`);
    for (const k of ['', 'mahakarya', 'heroes', 'exclusive', 'market', 'opensea', 'coin', 'affiliate', 'services', 'privacy', 'terms']) urls.push(`<url><loc>${base}/id${k ? `/${PATHS[k].id}` : ''}</loc>${altP(k)}</url>`);
    for (const c of KEYS) urls.push(`<url><loc>${base}/id/c/${c}</loc>${alt(`/c/${c}`)}</url>`);
  } else if (m[1] === 'gallery') {
    for (const c of SHOWCASE_KEYS) {
      const f = listFacets(c, (await showcase(env, c)).ids);
      for (const [k] of seriesOptions(c)) if (f.series[k]) urls.push(`<url><loc>${base}/id/c/${c}/${k}</loc>${alt(`/c/${c}/${k}`)}</url>`);
      if (c === 'quran') for (const n of Object.keys(f.surah)) urls.push(`<url><loc>${base}/id/c/quran/surah/${n}</loc>${alt(`/c/quran/surah/${n}`)}</url>`);
    }
  } else if (COLLECTIONS[m[1]] && !COLLECTIONS[m[1]].exclusive) {
    if (m[2] !== '1') return null;
    for (const id of (await showcase(env, m[1])).ids) urls.push(`<url><loc>${base}/id/nft/${m[1]}/${id}</loc>${alt(`/nft/${m[1]}/${id}`)}</url>`);
  } else if (COLLECTIONS[m[1]]) {
    const c = m[1];
    const from = (Number(m[2]) - 1) * 25_000 + 1;
    const to = Math.min(COLLECTIONS[c].max, from + 24_999);
    for (let id = from; id <= to; id += 1) urls.push(`<url><loc>${base}/id/nft/${c}/${id}</loc>${alt(`/nft/${c}/${id}`)}</url>`);
  } else return null;
  return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>`);
}

async function html(request, env, ctx, url) {
  // tautan rujukan afiliasi (?ref=<kode>): simpan 30 hari, lalu buka alamat yang sama tanpa parameter (tautan bersih)
  const ref = url.searchParams.get('ref');
  if (ref && /^[a-z2-9]{7}$/.test(ref)) {
    const clean = new URL(url);
    clean.searchParams.delete('ref');
    return new Response(null, { status: 302, headers: { location: `${clean.pathname}${clean.search}`, 'set-cookie': `axref=${ref}; Path=/; Max-Age=2592000; Secure; SameSite=Lax`, 'cache-control': 'private, no-store' } });
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const lang = parts[0];
  const n = nonce();
  const base = env.BASE_URL;
  const out = (o, status = 200, extra = {}) => new Response(page({ lang, base, n, ...o }), { status, headers: { ...securityHeaders(n), 'cache-control': o.private ? 'private, no-store' : 'public, max-age=60', vary: 'cookie', ...extra } });
  const sub = parts[1];
  const live = osLive(env);
  // alamat lama (galeri, lelang, menunggu) → tiga pasar baru
  if (sub && LEGACY[sub] && !parts[2]) return new Response(null, { status: 301, headers: { location: `/${lang}/${PATHS[LEGACY[sub]][lang]}${url.search}` } });
  if (!sub) {
    const showcaseIds2 = {};
    for (const c of SHOWCASE_KEYS) showcaseIds2[c] = (await showcase(env, c)).ids;
    let exSold = 0;
    for (const c of SHOP.EX_KEYS) exSold += Object.values(await soldOf(env, c)).reduce((a, b) => a + b, 0);
    const mhSemua = await MH.semuaSeri(env);
    // Beranda = AXTO MUSEUM (pemilik, 1 Des 2026). Beranda lama tetap ada di kode untuk halaman lain (P.home tidak dipakai).
    void showcaseIds2; void exSold; void mhSemua;
    // channel Telegram (pemilik, 1 Des 2026: „Channel2 TELEGRAM nya di promosiin jg“) — tautan publik dari mesin Telegram
    const tg = await readJSON(env.STORE, 'cfg/telegram-publik.json').catch(() => null);
    const h = museumHome(lang, { coinHref: altPath('coin', lang), faq: T[lang]?.faq?.items ?? [], tg });
    return out({ page: 'home', title: lang === 'id' ? 'AXTO Museum — museum NFT hidup di OpenSea' : 'AXTO Museum — the living NFT museum on OpenSea', desc: lang === 'id' ? `Museum NFT AXTO di OpenSea: ${MH_SERI.length * MH_JUMLAH} mahakarya foto nyata 1/1, kaligrafi Al-Qur'an & hadits, jam hidup, prangko, figur & AXTO Heroes. Harga $1.000–$1 juta, jaringan Base. Koin AXTO $10 di kasir axto.io & OpenSea.` : `The AXTO NFT museum on OpenSea: ${MH_SERI.length * MH_JUMLAH} photoreal 1/1 masterpieces, Qur'an & hadith calligraphy, living clocks, stamps, figures & AXTO Heroes. $1,000–$1M on Base. AXTO Coin $10 in the axto.io cashier & on OpenSea.`, body: h.body, jsonld: h.jsonld, script: `import('/museum.js');${kasirScript}` });
  }
  if (sub === 'c' && COLLECTIONS[parts[2]] && !COLLECTIONS[parts[2]].exclusive) {
    const c = parts[2];
    const sc = await showcase(env, c);
    const facets = facetsOf(c, sc);
    const maker = url.searchParams.get('maker') === 'gpu' ? 'gpu' : '';
    const gs = await gpuSet(env, c);
    const gpu = [...gs.ids].reverse();
    let series = String(url.searchParams.get('series') ?? '').slice(0, 32);
    let surah = 0;
    let rest = `/c/${c}`;
    if (c === 'quran' && parts[3] === 'surah' && /^\d{1,3}$/.test(parts[4] ?? '') && Number(parts[4]) >= 1 && Number(parts[4]) <= 114 && !parts[5]) { surah = Number(parts[4]); rest += `/surah/${surah}`; }
    else if (parts[3]) {
      if (parts[4] || !seriesOptions(c).some(([k]) => k === parts[3])) return out({ page: 'home', title: '404', body: P.notFound(lang), noindex: true }, 404);
      series = parts[3];
      rest += `/${series}`;
    }
    const count = surah ? facets.surah[surah] ?? 0 : series ? facets.series[series] ?? 0 : sc.ids.length;
    const seo = surah ? surahSeo(lang, surah, count, live) : parts[3] ? seriesSeo(lang, c, series, count, live) : collectionSeo(lang, c, count, live);
    const from = Math.max(1, Number(url.searchParams.get('from') ?? 1) | 0);
    const tq = url.searchParams.get('tier');
    const tier = tq !== null && tq !== '' && /^[0-4]$/.test(tq) ? Number(tq) : null;
    const price = priceRange(url.searchParams);
    const first = browseList(c, maker ? gpu : sc.ids, { from, n: 60, tier, series, surah, ...price });
    if (maker) first.items = gpuItems(gs, first.items);
    const crumbs = [[BREAD[lang].home, `/${lang}`], [BREAD[lang].hub, `/${lang}/${PATHS.opensea[lang]}`], [P.collName(lang, c), `/${lang}/c/${c}`]];
    if (surah) crumbs.push([`${surah}. ${surahInfo(surah)[2]}`, `/${lang}${rest}`]);
    else if (parts[3]) crumbs.push([seriesLabel(c, series, lang), `/${lang}${rest}`]);
    const filtered = url.searchParams.has('from') || tier !== null || url.searchParams.has('series') || !!maker || !!price.pmin || !!price.pmax;
    return out({ page: 'home', rest, title: seo.title, desc: seo.desc, image: `${base}/img/${c}/${first.items[0]?.id ?? sc.ids[0] ?? 1}.svg`, noindex: filtered || count === 0, jsonld: [breadcrumb(base, crumbs.map(([nm, h]) => [nm, h])), itemList(base, lang, c, first.items, seo.h1)], body: P.collectionPage(lang, c, { produced: maker ? gpu.length : sc.ids.length, from, tier, series, surah, ...price, first, facets, seo, crumbs, view: url.searchParams.get('view') ?? 'mosaic', live, maker, gpuCount: gpu.length }) });
  }
  if (sub === 'c' && COLLECTIONS[parts[2]] && !parts[3]) {
    // koleksi eksklusif: semua 10.000 karya dijual di toko axto.io ($1/edisi)
    const c = parts[2];
    const produced = COLLECTIONS[c].max;
    const from = Math.min(Math.max(1, Number(url.searchParams.get('from') ?? 1) | 0), produced);
    const tq = url.searchParams.get('tier');
    const tier = tq !== null && tq !== '' && /^[0-4]$/.test(tq) ? Number(tq) : null;
    const series = String(url.searchParams.get('series') ?? '').slice(0, 32);
    const maker = url.searchParams.get('maker') === 'gpu' && c !== 'ex-model' ? 'gpu' : '';
    const gs = await gpuSet(env, c);
    const first = maker ? browseList(c, [...gs.ids].reverse(), { from, n: 60, tier, series }) : browse(c, { from, n: 60, tier, series, produced });
    if (maker) first.items = gpuItems(gs, first.items);
    const sold = await soldOf(env, c);
    first.items = first.items.map((it) => ({ ...it, usd: 1, left: 10 - (sold[it.id] ?? 0) }));
    const crumbs = [[BREAD[lang].home, `/${lang}`], [BREAD[lang].ex, `/${lang}/${PATHS.exclusive[lang]}`], [P.collName(lang, c), `/${lang}/c/${c}`]];
    const filtered = url.searchParams.has('from') || tier !== null || !!series || !!maker;
    const name = P.collName(lang, c);
    const desc = lang === 'id' ? `${name}: ${produced.toLocaleString('id-ID')} karya eksklusif, masing-masing 10 edisi, harga tetap $1 per edisi dengan koin AXTO di axto.io.` : `${name}: ${produced.toLocaleString('en-US')} exclusive works, 10 editions each, a fixed $1 per edition in AXTO coin on axto.io.`;
    return out({ page: 'home', rest: `/c/${c}`, title: `${name} — $1`, desc, noindex: filtered, jsonld: [breadcrumb(base, crumbs)], body: P.collectionPage(lang, c, { produced: maker ? gs.ids.length : produced, from, tier, series, first, crumbs, view: url.searchParams.get('view') ?? 'mosaic', maker, gpuCount: gs.ids.length }) });
  }
  if (sub === 'nft' && validToken(parts[2], Number(parts[3]))) {
    const [c, id] = [parts[2], Number(parts[3])];
    const meta = metadata(c, id, base);
    if (!COLLECTIONS[c].exclusive) {
      const sc = await showcase(env, c);
      const d = dna(c, id);
      const sk = seriesKey(d);
      const ref = d.kind === 'quran' ? quranRef(d) : null;
      const e = edition(c, id);
      const usd = e.priceUsd;
      const gal = ref && ref.series === 'ayah' ? [`/${lang}/c/quran/surah/${ref.surah}`, `${lang === 'id' ? 'Surah' : 'Surah'} ${ref.surahLt}`] : sk ? [`/${lang}/c/${c}/${sk}`, seriesLabel(c, sk, lang)] : [`/${lang}/c/${c}`, P.collName(lang, c)];
      const crumbs = [[BREAD[lang].home, `/${lang}`], [BREAD[lang].hub, `/${lang}/${PATHS.opensea[lang]}`], [P.collName(lang, c), `/${lang}/c/${c}`], [gal[1], gal[0]]];
      const related = browseList(c, sc.ids, ref && ref.series === 'ayah' ? { surah: ref.surah, n: 9 } : { series: sk, n: 9 }).items.filter((it) => it.id !== id).slice(0, 8);
      const os = openseaUrl(env, c, id);
      const inStock = sc.set.has(id);
      if (d.kind === 'hadith') {
        const hr = hadithRef(d);
        meta.name = lang === 'id' ? `${kode(c, id)} · Hadits ${hr.nameId} Nomor ${hr.number} — ${d.pick[0][2]}` : meta.name;
      }
      const offer = os ? { '@type': 'Offer', priceCurrency: 'USD', price: usd, availability: 'https://schema.org/InStock', url: os, seller: { '@type': 'Organization', name: 'AXTO' } } : { '@type': 'Offer', priceCurrency: 'USD', price: usd, availability: 'https://schema.org/PreOrder', url: `${base}/${lang}/nft/${c}/${id}`, seller: { '@type': 'Organization', name: 'AXTO' } };
      const product = { '@context': 'https://schema.org', '@type': 'Product', name: meta.name, image: meta.image, description: meta.description.slice(0, 500), sku: `${c}-${id}`, category: gal[1], brand: { '@type': 'Brand', name: 'AXTO' }, offers: offer };
      const desc = `${meta.name}: ${gal[1]} · ${meta.attributes.find((a) => a.trait_type === 'Tier')?.value} · ${e.supply} ${lang === 'id' ? 'edisi' : 'editions'} · $${usd} ${os ? (lang === 'id' ? 'di OpenSea (jaringan Base)' : 'on OpenSea (Base network)') : (lang === 'id' ? '— segera di OpenSea' : '— coming to OpenSea')}.`.slice(0, 160);
      const gs = await gpuSet(env, c);
      const gpuSerial = gs.serial[id] ? Number(gs.serial[id]) : 0;
      return out({ page: 'home', rest: `/nft/${c}/${id}`, title: `${meta.name} — $${usd}`, desc, image: meta.image, noindex: !inStock, jsonld: [product, breadcrumb(base, [...crumbs, [meta.name, `/${lang}/nft/${c}/${id}`]])], ...(os ? { script: HP.SKRIP_BELI } : {}), body: P.nftPage(lang, c, id, meta, attributesFor(c, id, lang), os, { usd, ed: e.supply, crumbs, related, galleryHref: gal[0], galleryName: gal[1], desc: c === 'hadith' ? hadithBlurb(c, id, lang) : null, gpuSerial, gpuAnim: gs.anim.has(id), gpuFirst: gpuSerial > 0 && url.searchParams.get('v') === 'g' }) });
    }
    // eksklusif: toko $1/edisi + listing pasar member untuk karya ini
    const stock = await SHOP.stockOf(env, c, id);
    const listings = [];
    for (const r of (await SHOP.openListings(env, { c, limit: 500 })).rows.filter((x) => x.id === id).slice(0, 20)) {
      const L = await SHOP.getListing(env, r.lid);
      if (L) listings.push(SHOP.publicListing(L));
    }
    const priceCoins = COIN.fmtCoins(await SHOP.editionMicro(env));
    const exgs = await gpuSet(env, c);
    const crumbs = [[BREAD[lang].home, `/${lang}`], [BREAD[lang].ex, `/${lang}/${PATHS.exclusive[lang]}`], [P.collName(lang, c), `/${lang}/c/${c}`]];
    const product = { '@context': 'https://schema.org', '@type': 'Product', name: meta.name, image: meta.image, description: meta.description.slice(0, 300), sku: `${c}-${id}`, brand: { '@type': 'Brand', name: 'AXTO' }, offers: { '@type': 'Offer', priceCurrency: 'USD', price: 1, availability: stock.left > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: `${base}/${lang}/nft/${c}/${id}`, seller: { '@type': 'Organization', name: 'AXTO' } } };
    return out({ page: 'home', rest: `/nft/${c}/${id}`, title: `${meta.name} — $1`, desc: `${meta.name}: ${lang === 'id' ? 'karya eksklusif, 10 edisi, $1 per edisi dengan koin AXTO di axto.io' : 'exclusive work, 10 editions, $1 per edition in AXTO coin on axto.io'}.`.slice(0, 160), image: meta.image, jsonld: [product, breadcrumb(base, [...crumbs, [meta.name, `/${lang}/nft/${c}/${id}`]])], body: P.nftPage(lang, c, id, meta, attributesFor(c, id, lang), '', { stock, listings, priceCoins, crumbs, gpuSerial: exgs.serial[id] ? Number(exgs.serial[id]) : 0, gpuAnim: exgs.anim.has(id), gpuFirst: Boolean(exgs.serial[id]) && url.searchParams.get('v') === 'g' }), script: "const x=document.createElement('script');x.type='module';x.src='/market.js?v=2';document.head.append(x);" });
  }
  const key = pageFromSlug(sub);
  // Galeri AXTO Heroes (pemilik, 1 Des 2026: „10JT NFT karya tadi tampilin di axto.io sambil nunggu tampil di opensea“)
  if (key === 'heroes') {
    const cfgH = await readJSON(env.STORE, `cfg/heroes-${Number(env.CHAIN_ID) || 8453}.json`).catch(() => null);
    const alamat = cfgH?.collections ?? {};
    if (!parts[2]) return out({ page: 'heroes', ...HP.heroesIndex(lang, alamat, base) });
    // halaman detail satu Hero (pemilik, 2 Des 2026: „mana detilsnya dan gimana cara belinya“)
    if (/^\d{1,2}$/.test(parts[2]) && /^\d{1,7}$/.test(parts[3] ?? '') && !parts[4]) {
      const osH = await readJSON(env.STORE, 'cfg/heroes-opensea.json').catch(() => null);
      const D = HP.heroesDetail(lang, Number(parts[2]), Number(parts[3]), alamat, base, Array.isArray(osH?.terindeks) ? osH.terindeks : HP.TERINDEKS_BAWAAN, osH?.disentuh ?? {});
      if (D) return out({ page: 'heroes', rest: `/${parts[2]}/${parts[3]}`, ...D });
    }
    const nk = /^\d{1,2}$/.test(parts[2]) && !parts[3] ? Number(parts[2]) : 0;
    const no = Number(url.searchParams.get('no'));
    if (nk && Number.isSafeInteger(no) && no > 0) return new Response(null, { status: 302, headers: { location: `/${lang}/heroes/${nk}?hal=${HP.halamanUntuk(no)}`, 'cache-control': 'no-store' } });
    const H = nk ? HP.heroesKoleksi(lang, nk, url.searchParams.get('hal'), alamat, base) : null;
    if (H) return out({ page: 'heroes', rest: `/${nk}`, ...H });
  }
  // Layanan · Privasi · Syarat (pemilik: „privacy policy … untuk mendapatkan api key Pinterest“, „kaya xaa.es/services“)
  if (key === 'fee' && !parts[2]) {
    const script = "const x=document.createElement('script');x.type='module';x.src='/fee.js?v=5';document.head.append(x);";
    return out({ page: 'home', rest: `/${PATHS.fee[lang]}`, title: lang === 'id' ? 'Creator fee 2,5% — pemilik koleksi AXTO' : 'Creator fee 2.5% — AXTO collection owner', desc: 'AXTO', noindex: true, ads: false, body: LG.halamanFee(lang), script });
  }
  if ((key === 'services' || key === 'privacy' || key === 'terms') && !parts[2]) {
    const kontakTeks = `axto.io/${lang}/${PATHS.services[lang]}#contact`;
    const crumbs = [[BREAD[lang].home, `/${lang}`]];
    const L = {
      services: { title: lang === 'id' ? 'Layanan & harga AXTO Museum — koleksi $1.000–$100.000, mahakarya 1/1 hingga $1 juta' : 'AXTO Museum services & prices — collections $1,000–$100,000, 1/1 masterpieces up to $1M', desc: lang === 'id' ? 'Semua layanan AXTO Museum: koleksi NFT di OpenSea $1.000–$100.000 menurut kelangkaan, lima seri mahakarya 1/1 $25.000–$1.000.000, Koin AXTO $10 di OpenSea (Base), dan formulir kontak.' : 'Every AXTO Museum service: NFT collections on OpenSea from $1,000 to $100,000 by rarity, five series of 1/1 masterpieces from $25,000 to $1,000,000, AXTO Coin at $10 on OpenSea (Base), and a contact form.', h: lang === 'id' ? 'Layanan' : 'Services' },
      privacy: { title: lang === 'id' ? 'Kebijakan Privasi — AXTO Museum (axto.io)' : 'Privacy Policy — AXTO Museum (axto.io)', desc: lang === 'id' ? 'Data apa yang dikumpulkan axto.io, untuk apa, cookie yang dipakai, iklan Google AdSense, media sosial, dan hak Anda.' : 'What data axto.io collects and why, the cookies it uses, Google AdSense advertising, social media, and your rights.', h: lang === 'id' ? 'Kebijakan Privasi' : 'Privacy Policy' },
      terms: { title: lang === 'id' ? 'Syarat Penggunaan — AXTO Museum (axto.io)' : 'Terms of Use — AXTO Museum (axto.io)', desc: lang === 'id' ? 'Aturan memakai axto.io, lisensi karya NFT AXTO, harga dan biaya di OpenSea, serta Koin AXTO.' : 'Rules for using axto.io, the AXTO NFT artwork licence, prices and fees on OpenSea, and AXTO Coin.', h: lang === 'id' ? 'Syarat Penggunaan' : 'Terms of Use' },
    }[key];
    const tg = key === 'services' ? await readJSON(env.STORE, 'cfg/telegram-publik.json').catch(() => null) : null;
    const body = key === 'services' ? LG.halamanLayanan(lang, { museumHref: `/${lang}`, mhHref: `/${lang}/${PATHS.mahakarya[lang]}`, tg }) : key === 'privacy' ? LG.halamanPrivasi(lang, kontakTeks) : LG.halamanSyarat(lang, kontakTeks);
    const ld = [breadcrumb(base, [...crumbs, [L.h, `/${lang}/${PATHS[key][lang]}`]])];
    if (key === 'services') ld.push({ '@context': 'https://schema.org', '@type': 'OfferCatalog', name: L.h, url: `${base}/${lang}/${PATHS.services[lang]}`, itemListElement: [{ '@type': 'Offer', name: 'AXTO Museum collections', priceCurrency: 'USD', price: 1000, url: `${base}/${lang}` }, { '@type': 'Offer', name: 'AXTO Masterpieces 1/1', priceCurrency: 'USD', price: 25000, url: `${base}/${lang}/${PATHS.mahakarya[lang]}` }] });
    const script = key === 'services' ? "const x=document.createElement('script');x.type='module';x.src='/kontak.js?v=1';document.head.append(x);" : '';
    return out({ page: key, title: L.title, desc: L.desc, jsonld: ld, body, script });
  }
  if (key === 'mahakarya') {
    const semua = await MH.semuaSeri(env);
    const crumbs = [[BREAD[lang].home, `/${lang}`], [lang === 'id' ? 'Mahakarya' : 'Masterpieces', `/${lang}/${PATHS.mahakarya[lang]}`]];
    if (!parts[2]) return out({ page: key, title: `${MH_SERI.length * MH_JUMLAH} AXTO Masterpieces — 100,000 living artworks in one canvas`, desc: 'Six series of AXTO one-of-one masterpieces: art & nature, vehicles, wild earth, ocean worlds, cosmos, flagship & odyssey. Each living canvas holds 100,000 tiles you can explore, with sound. From $25,000 to $1,000,000 on OpenSea (Base).', image: `${base}/mahakarya/img/1.png`, jsonld: [breadcrumb(base, crumbs)], body: MH.halamanDaftar(lang, semua) });
    const srSlug = MH.seriDariSlug(parts[2]);
    const sr = srSlug ?? 1;
    const nTeks = srSlug ? parts[3] : parts[2];
    const n = /^\d{1,2}$/.test(nTeks ?? '') && !(srSlug ? parts[4] : parts[3]) ? Number(nTeks) : 0;
    const mh = MH.mahakarya(n, sr);
    if (!mh) return srSlug && !parts[3] ? new Response(null, { status: 302, headers: { location: `/${lang}/${PATHS.mahakarya[lang]}#seri-${srSlug}` } }) : out({ page: 'home', title: '404', body: P.notFound(lang), noindex: true }, 404);
    const { indeks, cfg } = semua[sr];
    const k = indeks[n] ? await MH.karyaOf(env, n, sr) : null;
    const rest = srSlug ? `/${parts[2]}/${n}` : `/${n}`;
    const hargaTeks = `$${MH.hargaSeri(sr).toLocaleString('en-US')}`;
    return out({ page: key, rest, title: `${mh.en} — AXTO Masterpiece ${mh.kode} · ${hargaTeks}`, desc: (k?.deskripsi_en ?? `${mh.en} — ${mh.tema.en}. One-of-one AXTO masterpiece, ${hargaTeks}.`).slice(0, 160), image: k ? `${base}/${MH.jalurSeri(sr)}/img/${n}.png` : undefined, noindex: !k, jsonld: [MH.productLd(base, lang, n, k, cfg, sr), breadcrumb(base, [...crumbs, [mh.en, `/${lang}/${PATHS.mahakarya[lang]}${rest}`]])], body: MH.halamanKarya(lang, n, k, cfg, sr, base) });
  }

  const mk = "const x=document.createElement('script');x.type='module';x.src='/market.js?v=2';document.head.append(x);";
  if (key === 'exclusive' && !parts[2]) {
    const sold = {};
    const gpuEx = {};
    for (const c of SHOP.EX_KEYS) { sold[c] = Object.values(await soldOf(env, c)).reduce((a, b) => a + b, 0); gpuEx[c] = (await gpuIds(env, c)).length; }
    return out({ page: key, title: T[lang].exclusive.title, desc: T[lang].exclusive.lead.slice(0, 160), jsonld: [breadcrumb(base, [[BREAD[lang].home, `/${lang}`], [BREAD[lang].ex, `/${lang}/${PATHS.exclusive[lang]}`]])], body: P.exclusivePage(lang, { sold, gpu: gpuEx, priceCoins: COIN.fmtCoins(await SHOP.editionMicro(env)) }) });
  }
  if (key === 'market' && !parts[2]) {
    const q = url.searchParams;
    const f = { c: SHOP.EX_KEYS.includes(q.get('c')) ? q.get('c') : '', mode: SHOP.MODES.includes(q.get('mode')) ? q.get('mode') : '', sort: ['new', 'ending', 'low', 'high'].includes(q.get('sort')) ? q.get('sort') : 'new' };
    const data = await SHOP.openListings(env, { c: f.c || undefined, mode: f.mode || undefined, sort: f.sort });
    return out({ page: key, title: T[lang].market.title, desc: T[lang].market.lead.slice(0, 160), noindex: !!(f.c || f.mode || q.has('sort')), jsonld: [breadcrumb(base, [[BREAD[lang].home, `/${lang}`], [BREAD[lang].mk, `/${lang}/${PATHS.market[lang]}`]])], body: P.marketPage(lang, data, f) });
  }
  if (key === 'opensea' && !parts[2]) {
    const facets = {};
    const gpu = {};
    for (const c of SHOWCASE_KEYS) { facets[c] = facetsOf(c, await showcase(env, c)); gpu[c] = (await gpuIds(env, c)).length; }
    const seo = hubSeo(lang, live);
    return out({ page: key, title: seo.title, desc: seo.desc, jsonld: [breadcrumb(base, [[BREAD[lang].home, `/${lang}`], [BREAD[lang].hub, `/${lang}/${PATHS.opensea[lang]}`]])], body: P.openseaPage(lang, facets, seo, live, gpu) });
  }
  if (key === 'coin') {
    // pemilik, 1 Des 2026: seluruh info koin diganti penjualan voucher Koin AXTO di OpenSea (koin-opensea.js)
    const ko = await readJSON(env.STORE, `cfg/koin-opensea-${Number(env.CHAIN_ID) || 8453}.json`).catch(() => null);
    return out({ page: key, ...KO.halamanKoin(lang, { alamat: ko?.address ?? '', opensea: ko?.opensea ?? '' }, base), script: kasirScript });
  }
  if (key === 'affiliate') {
    const d = T[lang].aff;
    return out({ page: key, title: d.title, desc: d.desc, image: `${base}/brand/axto-coin-512.png`, body: P.affiliatePage(lang), script: "const x=document.createElement('script');x.type='module';x.src='/aff.js?v=1';document.head.append(x);const y=document.createElement('link');y.rel='stylesheet';y.href='/aff.css?v=1';document.head.append(y);" });
  }
  if (key === 'cart') {
    return out({ page: key, title: T[lang].nav.cart, body: P.cartPage(lang), noindex: true, private: true, ads: false, script: "const x=document.createElement('script');x.type='module';x.src='/cart.js?v=1';document.head.append(x);" });
  }
  if (key === 'member') {
    // wallet admin selalu ke Portal admin (perintah pemilik #34)
    if ((await session(request, env))?.admin) return new Response(null, { status: 302, headers: { location: `/${lang}/${PATHS.admin[lang]}`, 'cache-control': 'private, no-store' } });
    return out({ page: key, title: T[lang].member.title, body: P.memberPage(lang), noindex: true, private: true, script: mk + kasirScript });
  }
  if (key === 'admin') {
    const s = await session(request, env);
    const loader = s?.admin ? `${mk}const y=document.createElement('script');y.type='module';y.src='/admin-deploy.js';document.head.append(y);const z=document.createElement('script');z.type='module';z.src='/kunci-toko.js';document.head.append(z);const f=document.createElement('script');f.type='module';f.src='/admin-fee.js';document.head.append(f);const k=document.createElement('script');k.type='module';k.src='/admin-kontak.js';document.head.append(k);` : '';
    return out({ page: key, title: T[lang].admin.title, body: P.adminPage(lang, s?.admin), noindex: true, ads: false, private: true, script: s?.admin ? loader + kasirScript : loader });
  }
  if (key === 'verify' && validToken(parts[2], Number(parts[3]))) {
    const [c, id] = [parts[2], Number(parts[3])];
    const meta = metadata(c, id, base);
    const hash = await sha256Hex(canonical(dna(c, id)));
    const col = env[`COLLECTION_${c.replace('-', '_').toUpperCase()}`];
    const owner = col && !COLLECTIONS[c].exclusive ? await ownerOf(env.BASE_RPC, col, id).catch(() => null) : null;
    return out({ page: key, rest: `/${c}/${id}`, title: `${T[lang].verify.title} · ${meta.name}`, body: P.verifyPage(lang, c, id, meta, hash, owner) });
  }
  return out({ page: 'home', title: '404', body: P.notFound(lang), noindex: true }, 404);
}

export default {
  async fetch(request, env0, ctx) {
    const env = await withCfg(env0); // alamat kontrak aktif dari R2 (hasil deploy dari portal admin)
    const url = new URL(request.url);
    if (url.hostname === 'www.axto.io') return Response.redirect(`https://axto.io${url.pathname}${url.search}`, 301);
    const p = url.pathname;
    try {
      if (p === '/ads.txt') return ADS_TXT ? new Response(ADS_TXT, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } }) : new Response('not found', { status: 404 }); // AdSense dibersihkan (pemilik, 7 Des 2026)
      if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /internal/\nDisallow: /id/member\nDisallow: /en/member\nDisallow: /id/keranjang\nDisallow: /en/cart\nDisallow: /id/admin\nDisallow: /en/admin\nSitemap: ${env.BASE_URL}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      if (p.startsWith('/sitemap')) return (await sitemap(env, url)) ?? new Response('not found', { status: 404 });
      // AXTO Heroes (engine/src/heroes.js; pemilik 1 Des 2026, 10 jt NFT per 300 rb): metadata, gambar SVG & pemutar — murni,
      // tercache di edge, SEBELUM pembatas laju (tanpa tulis KV per permintaan: OpenSea membaca jutaan token, jangan jadi biaya)
      {
        let hm = /^\/api\/token\/(heroes-\d{1,2})\/(\d{1,7})$/.exec(p);
        // '-h2': animation_url Heroes pindah dari GitHub Pages (404) ke pemutar mandiri — kunci cache baru
        if (hm) return await cached(request, ctx, async () => { const meta = HR.heroMetadata(hm[1], Number(hm[2]), env.BASE_URL); return meta ? json(meta, 200, { 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*' }) : json({ error: 'not_found' }, 404); }, '-h3'); // -h3: external_url → halaman detail Hero
        hm = /^\/api\/contract\/(heroes-\d{1,2})$/.exec(p);
        if (hm && HR.heroCol(hm[1])) return json(HR.heroContractMetadata(hm[1], env.BASE_URL), 200, { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' });
        hm = /^\/heroes\/(heroes-\d{1,2})\/(\d{1,7})(\.svg)?$/.exec(p);
        // Orang yang membuka pemutar langsung di tab (bukan iframe OpenSea / bukan crawler) → halaman detail + cara beli
        // (pemilik, 2 Des 2026: „Ini kok masih begini, mana detilsnya dan gimana cara belinya“). ?penuh=1 = tetap pemutar.
        if (hm && !hm[3] && request.headers.get('sec-fetch-dest') === 'document' && !url.searchParams.has('penuh')) {
          const no = HR.HERO_COLS.findIndex((x) => x.key === hm[1]) + 1;
          if (no > 0 && Number(hm[2]) <= HR.HERO_COLS[no - 1].works) return new Response(null, { status: 302, headers: { location: `/${pickLang(request)}/heroes/${no}/${hm[2]}`, 'cache-control': 'no-store' } });
        }
        if (hm) {
          return await cached(request, ctx, async () => {
            const body = hm[3] ? HR.heroSvg(hm[1], Number(hm[2])) : HR.heroPlayerHtml(hm[1], Number(hm[2]), env.BASE_URL);
            if (!body) return new Response('not found', { status: 404 });
            return new Response(body, { headers: { 'content-type': hm[3] ? 'image/svg+xml; charset=utf-8' : 'text/html; charset=utf-8', 'cache-control': IMMUTABLE, 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors *" } });
          }, hm[3] ? '' : '-h2'); // pemutar mandiri (SVG tersemat) — kunci cache baru
        }
      }
      // Mahakarya Al-Qur'an 30 Juz (pemilik, 1 Des 2026): 1 NFT, kanvasnya /quran30/ — metadata disiapkan, BELUM dicetak/dilisting
      if (p === '/api/quran30/kontrak' || p === '/api/quran30/1') {
        const meta = { name: "AXTO Mahakarya — Al-Qur'an 30 Juz", description: "One living canvas holding the whole Qur'an: 30 juz, 604 mushaf pages in KFGQPC Uthmanic Hafs script, recited verse by verse by 59 reciters (switchable), a pointer that follows every verse, automatic page turning, 17 translations and tafsir in 14 languages (switchable) and a serene background for every juz. 1/1 on Base.", image: 'https://p2nshooter.github.io/axto/quran30/latar/1.webp', animation_url: 'https://p2nshooter.github.io/axto/quran30/', external_url: 'https://p2nshooter.github.io/axto/quran30/' }; // GitHub Pages, lepas dari axto.io
        return json(p.endsWith('kontrak') ? { name: meta.name, description: meta.description, image: meta.image, external_link: meta.external_url, seller_fee_basis_points: 250, fee_recipient: KO.ADMIN } : { ...meta, attributes: [{ trait_type: 'Juz', value: 30 }, { trait_type: 'Pages', value: 604 }, { trait_type: 'Reciters', value: 59 }, { trait_type: 'Translations & tafsir', value: 17 }, { trait_type: 'Languages', value: 14 }, { trait_type: 'Edition', value: '1/1' }] }, 200, { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
      }
      // voucher Koin AXTO di OpenSea (koin-opensea.js): contractURI & metadata ERC-1155 ({id} heksadesimal 64 digit)
      if (p === '/api/koin/kontrak') return json(KO.koinKontrak(env.BASE_URL), 200, { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
      if (/^\/api\/koin\/(0{63}1|1)$/.test(p)) return json(KO.koinMeta(env.BASE_URL), 200, { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
      if (p.startsWith('/api/') || p.startsWith('/internal/') || p === '/tokenlist.json') return await api(request, env, ctx, url);
      let m = /^\/img\/stake\/(\d+)\.svg$/.exec(p);
      if (m && validStake(Number(m[1]))) { const sd = stakeDesign(Number(m[1])); return await svg(request, env, ctx, sd.key, sd.id, url.origin); }
      m = /^\/play\/stake\/(\d+)$/.exec(p);
      if (m && validStake(Number(m[1]))) { const sd = stakeDesign(Number(m[1])); return await player(request, env, ctx, sd.key, sd.id, url.origin); }
      m = /^\/(img|play)\/(one-[a-z]+(?:-[2-9])?)\/(\d+)(\.svg)?$/.exec(p);
      if (m && validOne(m[2], Number(m[3])) && (m[1] === 'img') === Boolean(m[4])) return m[1] === 'img' ? await svg(request, env, ctx, m[2], Number(m[3]), url.origin) : await player(request, env, ctx, m[2], Number(m[3]), url.origin);
      m = /^\/img\/([a-z-]+)\/(\d+)\.svg$/.exec(p);
      if (m && validToken(m[1], Number(m[2]))) return await svg(request, env, ctx, m[1], Number(m[2]), url.origin);
      m = /^\/gpu\/([a-z-]+)\/(\d+)\.png$/.exec(p);
      if (m && validToken(m[1], Number(m[2]))) {
        // gambar lolos-mutu saja (bahan video GPU & poster)
        if (!(await gpuSet(env, m[1])).bersih.has(Number(m[2]))) return new Response('not found', { status: 404 });
        const o = await berkasNft(env, `gpu/${m[1]}/${m[2]}.png`); // R2 (karya baru) → IPFS
        if (!o) return new Response('not found', { status: 404 });
        return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType ?? 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=31536000, immutable', 'x-content-type-options': 'nosniff' } });
      }
      m = /^\/gpu\/([a-z-]+)\/(\d+)\.mp4$/.exec(p);
      if (m && validToken(m[1], Number(m[2]))) {
        // video seri G- buatan GPU — dukung Range agar peramban bisa memutar & melompat
        if (!(await gpuSet(env, m[1])).anim.has(Number(m[2]))) return new Response('not found', { status: 404 });
        const key = `gpu/${m[1]}/${m[2]}.mp4`;
        const rg = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
        const size = await ukuranNft(env, key); // R2 (karya baru) → catatan IPFS
        if (!size) return new Response('not found', { status: 404 });
        const H = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400, immutable', 'x-content-type-options': 'nosniff' };
        if (rg && (rg[1] || rg[2])) {
          const start = rg[1] ? Number(rg[1]) : Math.max(0, size - Number(rg[2]));
          const end = rg[1] && rg[2] ? Math.min(size - 1, Number(rg[2])) : size - 1;
          if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
          const o = await berkasNft(env, key, { range: { offset: start, length: end - start + 1 } });
          if (!o) return new Response('not found', { status: 404 });
          return new Response(o.body, { status: 206, headers: { ...H, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
        }
        const o = await berkasNft(env, key);
        if (!o) return new Response('not found', { status: 404 });
        return new Response(o.body, { headers: { ...H, 'content-length': String(size) } });
      }
      m = /^\/gplay\/([a-z-]+)\/(\d+)$/.exec(p);
      if (m && validToken(m[1], Number(m[2]))) return await gpuPlay(env, m[1], Number(m[2]), url.origin);
      m = /^\/play\/([a-z-]+)\/(\d+)$/.exec(p);
      if (m && validToken(m[1], Number(m[2]))) return await player(request, env, ctx, m[1], Number(m[2]), url.origin);
      m = /^\/(mahakarya[2-6]?)\/foto\/([\w.-]{1,40})$/.exec(p);
      if (m) return await MH.fotoPublik(env, MH.seriDariJalur(m[1]), m[2]);
      m = /^\/(mahakarya[2-6]?)\/play\/(\d{1,2})$/.exec(p);
      if (m && MH.mahakarya(Number(m[2]), MH.seriDariJalur(m[1]))) return await MH.pemutar(env, Number(m[2]), MH.seriDariJalur(m[1]));
      m = /^\/(mahakarya[2-6]?)\/img\/(\d{1,2})\.png$/.exec(p);
      if (m && MH.mahakarya(Number(m[2]), MH.seriDariJalur(m[1]))) return await MH.gambar(env, Number(m[2]), MH.seriDariJalur(m[1]));
      // OAuth 2.0 X tiga akun (pemilik, 30 Nov 2026): mulai hanya dari Portal admin; callback universal
      if (p === '/x/mulai') return await XO.mulai(request, env, url, Boolean((await session(request, env))?.admin));
      if (p === '/x/callback') return await XO.callback(request, env, url);
      // Cadangan lengkap Cloudflare (pemilik, 1 Des 2026): SATU link unduh untuk zip terenkripsi yang tersimpan sebagai
      // potongan di R2 privat. Token rahasia dicocokkan dengan hash di manifest; berlaku 7 hari; tanpa token → 404.
      m = /^\/unduh\/cadangan\/([a-f0-9]{48})$/.exec(p);
      if (m) {
        if (!(await rateLimit(env, `unduh:${request.headers.get('cf-connecting-ip') ?? '0'}`, 10))) return new Response('terlalu sering', { status: 429 });
        const mf = await readJSON(env.STORE, 'private/cadangan/terbaru.json').catch(() => null);
        if (!mf || !(mf.sampai > Date.now()) || (await sha256Hex(m[1])) !== mf.tokenHash) return new Response('tidak ditemukan', { status: 404 });
        let i = 0;
        let rd = null;
        const sumber = new ReadableStream({
          async pull(ctrl) {
            for (;;) {
              if (!rd) {
                if (i >= mf.bagian.length) { ctrl.close(); return; }
                const o = await env.STORE.get(mf.bagian[i].key);
                i += 1;
                if (!o) { ctrl.error(new Error('bagian hilang')); return; }
                rd = o.body.getReader();
              }
              const { done, value } = await rd.read();
              if (done) { rd = null; continue; }
              ctrl.enqueue(value);
              return;
            }
          },
        });
        const tetap = new FixedLengthStream(mf.ukuran);
        ctx.waitUntil(sumber.pipeTo(tetap.writable).catch(() => null));
        return new Response(request.method === 'HEAD' ? null : tetap.readable, { headers: { 'content-type': 'application/zip', 'content-length': String(mf.ukuran), 'content-disposition': `attachment; filename="${mf.nama}"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
      }
      const lg = { '/fee': 'fee', '/services': 'services', '/layanan': 'services', '/contact': 'services', '/kontak': 'services', '/privacy': 'privacy', '/privacy-policy': 'privacy', '/privasi': 'privacy', '/terms': 'terms', '/syarat': 'terms' }[p];
      if (lg) return new Response(null, { status: 302, headers: { location: `${altPath(lg, pickLang(request))}${/^\/(contact|kontak)$/.test(p) ? '#contact' : ''}`, vary: 'cookie, cf-ipcountry', 'cache-control': 'private, no-store' } });
      if (p === '/mahakarya' || p === '/masterpieces') return new Response(null, { status: 302, headers: { location: `/${pickLang(request)}/${MH.SLUG[pickLang(request)]}`, 'cache-control': 'private, no-store' } });
      m = /^\/lang\/(id|en)$/.exec(p);
      if (m) {
        const to = url.searchParams.get('to') ?? `/${m[1]}`;
        const safe = /^\/(id|en)(\/[\w\-/]*)?$/.test(to) ? to : `/${m[1]}`;
        return new Response(null, { status: 302, headers: { location: safe, 'set-cookie': `lang=${m[1]}; Path=/; Max-Age=31536000; Secure; SameSite=Lax` } });
      }
      if (p === '/') return new Response(null, { status: 302, headers: { location: `/${pickLang(request)}`, vary: 'cookie, cf-ipcountry', 'cache-control': 'private, no-store' } });
      const first = p.split('/')[1];
      if (LANGS.includes(first)) return await html(request, env, ctx, url);
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) return asset;
      // alamat tanpa awalan bahasa (/coin, /koin, /member, /admin, /swap, /kasir …) → halaman yang sama dalam bahasa
      // pengunjung: cookie pilihan bila ada, selain itu IP Indonesia → id, lainnya → en (pemilik, 2 Des 2026)
      const lgDefault = pickLang(request);
      const kasir = ['swap', 'kasir', 'cashier'].includes(first);
      const kunci = kasir ? 'coin' : pageFromSlug(first);
      if (kunci && !p.split('/')[2]) return new Response(null, { status: 302, headers: { location: `/${lgDefault}/${PATHS[kunci][lgDefault]}${kasir ? '#kasir' : ''}`, vary: 'cookie, cf-ipcountry', 'cache-control': 'private, no-store' } });
      return new Response(null, { status: 302, headers: { location: `/${lgDefault}`, vary: 'cookie, cf-ipcountry', 'cache-control': 'private, no-store' } });
    } catch (e) {
      ctx.waitUntil(appendLog(env.STORE, 'error', { path: p, e: String(e?.stack ?? e).slice(0, 2000) }));
      return new Response(`<!doctype html><meta charset="utf-8"><title>AXTO</title><p>${esc('Terjadi gangguan sementara / Temporary error')}</p>`, { status: 500, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
  },

  async scheduled(event, env, ctx) {
    if (event.cron === '17 2 * * *') {
      ctx.waitUntil(dailyBackup(env.STORE));
      ctx.waitUntil(LG.bersihkanPesan(env.STORE).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:kontak', e: String(e?.message ?? e).slice(0, 300) })));
      return;
    }
    // pasar member: lelang berakhir diselesaikan, pekerjaan terputus dilanjutkan (toko/pasar/WD)
    const e2 = await withCfg(env);
    ctx.waitUntil(SHOP.settleDue(e2).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:settle', e: String(e?.message ?? e).slice(0, 300) })));
    ctx.waitUntil(SHOP.recover(e2, colAddrOf(e2), EX_NAMES).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:recover', e: String(e?.message ?? e).slice(0, 300) })));
    ctx.waitUntil(COIN.processCashouts(env).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:cashout', e: String(e?.message ?? e).slice(0, 300) })));
    // pembayaran kripto: deposit diterima → pembelian berhasil; tidak dibayar → pesanan dilepas
    ctx.waitUntil(PAY.cron(e2).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:pay', e: String(e?.message ?? e).slice(0, 300) })));
    // staking: hadiah 10%/bulan terkumpul; pokok + hadiah cair ke saldo setelah koin masuk DEX & masa kunci selesai
    ctx.waitUntil(STAKE.processDue(env).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:stake', e: String(e?.message ?? e).slice(0, 300) })));
    // promosi Telegram (channel NFT tiap 10 menit, channel koin tiap 30 menit) — cron Worker, bukan jadwal GitHub yang tertunda
    ctx.waitUntil(TGW.tick(env).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:telegram', e: String(e?.message ?? e).slice(0, 300) })));
    // seri G- 24 jam: satu karya per tick bila jatah gratis harian terbuka (lihat src/gpu.js)
    if (env.AI_MATI !== '1') ctx.waitUntil(GPUP.gpuTick(env).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:gpu', e: String(e?.message ?? e).slice(0, 300) })));
  },
};

export { hmac };
