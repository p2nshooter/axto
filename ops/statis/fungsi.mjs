/**
 * axto.io — the one dynamic part of the static site: token metadata, images and players that the on-chain collections
 * point at (tokenURI / contractURI / image / animation_url). Everything is computed from the work's DNA, with no storage
 * and no keys (the member portal in ./akun.mjs keeps its records in the site's private bucket). Bundled to `_worker.js`; `_routes.json` sends only these paths here, every other page stays a static file.
 */
import { dna } from '../../engine/src/dna.js';
import { metadata, contractMetadata, renderCtx, animatedSvg, renderPlayerLive } from '../../engine/src/metadata.js';
import { edition, designOf } from '../../engine/src/editions.js';
import { COLLECTIONS, ONE_SETS, STAKE_SETS } from '../../engine/src/core.js';
import { validStake, stakeDesign, stakeMetadata, stakeContractMetadata } from '../../engine/src/stake.js';
import * as OSX from '../../engine/src/opensea.js';
import * as HR from '../../engine/src/heroes.js';
import { indexOfNumber } from '../../engine/src/catalog/hadith.js';
import { MODELS } from '../../engine/src/catalog/model.js';
import { siapkanBeli } from './beli-os.mjs';
import { kutipanKas } from './kas-jual.mjs';
import { bacaToken, metaEdisi, metaInstrumen, posterInstrumen, HADITS_EDISI } from './kas-nomor.mjs';
import { akun } from './akun.mjs';
import { suratMasuk } from './surat.mjs';

const BASE = 'https://axto.io';
const VERSI = 's2'; // s2 (7 Dec 2026): living players re-rendered with the __name2 shim — the s1 copies at the edge froze
const ABADI = 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800';
const HARI = 'public, max-age=86400';
export const RUTE = ['/api/*', '/resend/*', '/potret/*', '/img/*', '/play/*', '/heroes/*', '/en/heroes/*', '/nft/*', '/en/nft/*', '/verifikasi/*', '/en/verify/*', '/en/verifikasi/*'];

const validToken = (c, id) => Boolean(COLLECTIONS[c]) && Number.isSafeInteger(id) && id >= 1 && id <= COLLECTIONS[c].max;
const validSt = (c, id) => Boolean(STAKE_SETS[c]) && Number.isSafeInteger(id) && id >= 1 && id <= STAKE_SETS[c].max;
const validOne = (c, id) => Boolean(ONE_SETS[c]) && Number.isSafeInteger(id) && id >= 1 && id <= ONE_SETS[c].max;
const json = (o, status = 200, cc = ABADI) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? cc : 'public, max-age=60', 'access-control-allow-origin': '*' } });
const tidakAda = () => json({ error: 'not_found' }, 404);
const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data: https:";
const svgRes = (body) => new Response(body, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': ABADI, 'access-control-allow-origin': '*', 'content-security-policy': SVG_CSP, 'x-content-type-options': 'nosniff' } });
const htmlRes = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': ABADI, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });

/** Qur'an pages and hadith texts come from the site's own static files. */
function penyedia(env, origin) {
  const ambil = async (p) => (await env.ASSETS.fetch(new Request(`${origin}${p}`))).json();
  return {
    async ayah(s, a) { const v = (await ambil(`/quran/s/${s}.json`)).ayat[a - 1]; return { ar: v.ar, tr: v.tr, lt: v.lt }; },
    async page(p) { return ambil(`/quran/h/${p}.json`); },
    async hadith(k, n) {
      const i = indexOfNumber(k, n);
      if (i < 0) return null;
      const r = await env.ASSETS.fetch(new Request(`${origin}/hadith/${k}/${Math.floor(i / 100)}.json`));
      return r.ok ? ((await r.json())[i % 100] ?? null) : null;
    },
    // a model's face is set only from a portrait the admin uploaded (consent recorded) — inlined as a data URI, because
    // an SVG shown through <img> or on a marketplace may not load outside images
    async head(model, file) { const b = await potret(env, model, file); return b ? `data:image/webp;base64,${b64(b)}` : null; },
  };
}
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
/** A model portrait: the private bucket (uploaded in the admin desk) first, then the copy published with the site. */
async function potret(env, model, file) {
  if (!MODELS.some((x) => x.id === model) || !/^p\d{1,2}$/.test(file)) return null;
  const o = env.ANGGOTA ? await env.ANGGOTA.get(`potret/${model}/${file}.webp`) : null;
  if (o) return new Uint8Array(await o.arrayBuffer());
  const r = env.ASSETS ? await env.ASSETS.fetch(new Request(`https://axto.io/potret/${model}/${file}.webp`)).catch(() => null) : null;
  return r?.ok && (r.headers.get('content-type') || '').includes('webp') ? new Uint8Array(await r.arrayBuffer()) : null;
}

async function gambar(env, origin, c, id) {
  const d = dna(c, id);
  return svgRes(animatedSvg(d, await renderCtx(d, penyedia(env, origin))));
}
async function pemutar(env, origin, c, id) {
  const d = dna(c, id);
  const rc = await renderCtx(d, penyedia(env, origin));
  return htmlRes(renderPlayerLive(d, metadata(c, id, BASE), rc, { base: BASE, suara: true, halaman: null }));
}

// "Buy on axto.io" for works listed on OpenSea: contracts allowed are the ones the last build found listed
const jatah = new Map();
function bolehBeli(ip) {
  const menit = Math.floor(Date.now() / 60000);
  const k = `${ip}:${menit}`;
  const n = (jatah.get(k) ?? 0) + 1;
  jatah.set(k, n);
  if (jatah.size > 5000) for (const x of jatah.keys()) if (!x.endsWith(`:${menit}`)) jatah.delete(x);
  return n <= 20;
}
export async function beliOs(request, env) {
  const tanpaSimpan = { 'cache-control': 'private, no-store' };
  if (!bolehBeli(request.headers.get('cf-connecting-ip') || 'x')) return json({ ok: false, alasan: 'terlalu-sering' }, 429, tanpaSimpan['cache-control']);
  let b = {};
  try { const t = await request.text(); if (t.length > 1024) throw new Error('besar'); b = JSON.parse(t); } catch { return json({ ok: false, alasan: 'masukan' }, 400, 'no-store'); }
  const r = await env.ASSETS.fetch(new Request(new URL('/opensea/kontrak.json', request.url)));
  const izinkan = new Set(r.ok ? (await r.json()).map((a) => String(a).toLowerCase()) : []);
  const hasil = await siapkanBeli(env, { kontrak: b?.kontrak, id: b?.id, wallet: b?.wallet }, { izinkan });
  return new Response(JSON.stringify(hasil), { status: hasil.ok ? 200 : 400, headers: { 'content-type': 'application/json; charset=utf-8', ...tanpaSimpan } });
}

/** Answers one request, or returns null when the path is not one of ours (then the static file is served). */
export async function jawab(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;
  const o = url.origin;
  let m;

  // ── metadata (tokenURI / uri / contractURI) ──
  if ((m = /^\/api\/meta\/([a-z-]+)\/(\d+)$/.exec(p))) return validToken(m[1], Number(m[2])) ? json(metadata(m[1], Number(m[2]), BASE)) : tidakAda();
  if ((m = /^\/api\/edition\/([a-z-]+)\/(\d+)$/.exec(p))) {
    const [c, n] = [m[1], Number(m[2])];
    if (!COLLECTIONS[c] || !Number.isSafeInteger(n) || n < 1 || n > COLLECTIONS[c].max) return tidakAda();
    const design = COLLECTIONS[c].exclusive ? n : designOf(c, n);
    const e = edition(c, design);
    return json({ ...metadata(c, design, BASE), external_url: `${BASE}/en/galleries/${c}/token/?id=${design}`, properties: { design, edition_size: e.supply, price_usd: e.priceUsd, tier: e.tier } });
  }
  if ((m = /^\/api\/token\/stake\/(\d+)$/.exec(p))) return validStake(Number(m[1])) ? json(stakeMetadata(Number(m[1]), BASE)) : tidakAda();
  if ((m = /^\/api\/token\/(heroes-\d{1,2})\/(\d{1,7})$/.exec(p))) { const mt = HR.heroMetadata(m[1], Number(m[2]), BASE); return mt ? json(mt) : tidakAda(); }
  if ((m = /^\/api\/token\/([a-z0-9-]+)\/(\d+)$/.exec(p)) && OSX.osCol(m[1])) {
    const info = OSX.tokenInfo(m[1], Number(m[2]));
    if (!info) return tidakAda();
    return json(OSX.tokenMetadata(info, metadata(info.base, info.work, BASE), BASE, null));
  }
  // the Kas halls (tokenURI = https://axto.io/api/<hall>/<token>, ops/statis/kas-nomor.mjs): Salon and Atelier works (one of
  // one) as the static build wrote them; a Hadith edition reads its volume; a Sacred Instrument edition is computed
  if ((m = /^\/api\/(salon|atelier)\/(\d{1,7}|contract)$/.exec(p))) {
    const r = await env.ASSETS.fetch(new Request(`${o}/api/${m[1]}/${m[2]}.json`));
    return r.ok ? json(await r.json(), 200, HARI) : tidakAda();
  }
  if ((m = /^\/api\/kitab-hadits\/(\d{1,7}|contract)$/.exec(p))) {
    const t = m[1] === 'contract' ? null : bacaToken('hadits', Number(m[1]));
    if (m[1] !== 'contract' && !t) return tidakAda();
    const r = await env.ASSETS.fetch(new Request(`${o}/api/kitab-hadits/${t ? `jilid/${t.jilid}` : 'contract'}.json`));
    return r.ok ? json(t ? metaEdisi(await r.json(), t.edisi, HADITS_EDISI) : await r.json(), 200, HARI) : tidakAda();
  }
  if (p === '/api/instrumen-suci/contract') {
    const r = await env.ASSETS.fetch(new Request(`${o}/api/instrumen-suci/contract.json`));
    return r.ok ? json(await r.json(), 200, HARI) : tidakAda();
  }
  if ((m = /^\/api\/instrumen-suci\/(\d{1,7})$/.exec(p))) { const mt = metaInstrumen(Number(m[1]), BASE); return mt ? json(mt, 200, HARI) : tidakAda(); }
  if ((m = /^\/api\/instrumen-suci\/poster\/([a-z]{2,20})-(\d{1,3})\.svg$/.exec(p))) {
    const svg = posterInstrumen(m[1], Number(m[2]));
    return svg ? new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': HARI } }) : tidakAda();
  }
  // NFT Partner: each work's own contract reads /api/nft-partner/<slot>/1 and /api/nft-partner/<slot>/contract (fixed inside it)
  if ((m = /^\/api\/nft-partner\/([1-4])\/(1|contract)$/.exec(p))) {
    const r = await env.ASSETS.fetch(new Request(`${o}/api/nft-partner/${m[1]}/${m[2]}.json`));
    return r.ok ? json(await r.json(), 200, HARI) : tidakAda();
  }
  if (p === '/api/contract/stake') return json(stakeContractMetadata(BASE), 200, HARI);
  if ((m = /^\/api\/contract\/(heroes-\d{1,2})$/.exec(p))) return HR.heroCol(m[1]) ? json(HR.heroContractMetadata(m[1], BASE), 200, HARI) : tidakAda();
  if ((m = /^\/api\/contract\/(one-[a-z]+(?:-[2-9])?)$/.exec(p))) return OSX.osCol(m[1]) ? json(OSX.oneContractMetadata(m[1], BASE), 200, HARI) : tidakAda();
  if ((m = /^\/api\/contract\/(g-[a-z]+)$/.exec(p))) { const col = OSX.osCol(m[1]); return col ? json(OSX.gContractMetadata(contractMetadata(col.base, BASE), m[1], BASE), 200, HARI) : tidakAda(); }
  if ((m = /^\/api\/contract\/([a-z-]+)$/.exec(p))) return COLLECTIONS[m[1]] ? json(contractMetadata(m[1], BASE), 200, HARI) : tidakAda();

  // ── images and living players (image / animation_url) ──
  if ((m = /^\/potret\/([a-z0-9-]{1,24})\/(p\d{1,2})\.webp$/.exec(p))) { const b = await potret(env, m[1], m[2]); return b ? new Response(b, { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } }) : tidakAda(); }
  if ((m = /^\/img\/stake\/(\d+)\.svg$/.exec(p)) && validStake(Number(m[1]))) { const s = stakeDesign(Number(m[1])); return gambar(env, o, s.key, s.id); }
  if ((m = /^\/play\/stake\/(\d+)$/.exec(p)) && validStake(Number(m[1]))) { const s = stakeDesign(Number(m[1])); return pemutar(env, o, s.key, s.id); }
  if ((m = /^\/img\/(one-[a-z]+(?:-[2-9])?)\/(\d+)\.svg$/.exec(p)) && validOne(m[1], Number(m[2]))) return gambar(env, o, m[1], Number(m[2]));
  if ((m = /^\/play\/(one-[a-z]+(?:-[2-9])?)\/(\d+)$/.exec(p)) && validOne(m[1], Number(m[2]))) return pemutar(env, o, m[1], Number(m[2]));
  // former reward sets (st-*): still shown and sold, so their works keep their living player
  if ((m = /^\/img\/(st-[a-z]+)\/(\d+)\.svg$/.exec(p)) && validSt(m[1], Number(m[2]))) return gambar(env, o, m[1], Number(m[2]));
  if ((m = /^\/play\/(st-[a-z]+)\/(\d+)$/.exec(p)) && validSt(m[1], Number(m[2]))) return pemutar(env, o, m[1], Number(m[2]));
  if ((m = /^\/img\/([a-z-]+)\/(\d+)\.svg$/.exec(p)) && validToken(m[1], Number(m[2]))) return gambar(env, o, m[1], Number(m[2]));
  if ((m = /^\/play\/([a-z-]+)\/(\d+)$/.exec(p)) && validToken(m[1], Number(m[2]))) return pemutar(env, o, m[1], Number(m[2]));
  if ((m = /^\/heroes\/(heroes-\d{1,2})\/(\d{1,7})(\.svg)?$/.exec(p))) {
    const col = HR.heroCol(m[1]);
    const k = Number(m[2]);
    if (!col || k < 1 || k > col.works) return new Response('not found', { status: 404 });
    // a person opening the player in a tab gets the work's page; OpenSea frames and crawlers get the player itself
    if (!m[3] && request.headers.get('sec-fetch-dest') === 'document' && !url.searchParams.has('penuh')) return Response.redirect(`${o}/en/galleries/${m[1]}/token/?id=${k}`, 302);
    const body = m[3] ? HR.heroSvg(m[1], k) : HR.heroPlayerHtml(m[1], k, BASE);
    if (!body) return new Response('not found', { status: 404 });
    return m[3] ? svgRes(body) : htmlRes(body);
  }

  // ── old work links (external_url and certificate links of tokens already on chain) → the work's page ──
  if ((m = /^\/(en\/)?heroes\/(\d{1,2})(?:\/(\d{1,7}))?\/?$/.exec(p)) && HR.heroCol(`heroes-${m[2]}`)) {
    return new Response(null, { status: 301, headers: { location: `${o}/${m[1] ? 'en/' : ''}galleries/heroes-${m[2]}/${m[3] ? `token/?id=${m[3]}` : ''}`, 'cache-control': HARI } });
  }
  if ((m = /^\/(en\/)?(?:nft|verifikasi|verify)\/([a-z0-9-]+)\/(\d+)\/?$/.exec(p))) {
    const c = m[2];
    if (!COLLECTIONS[c] && !ONE_SETS[c] && !HR.heroCol(c)) return null;
    return new Response(null, { status: 301, headers: { location: `${o}/${m[1] ? 'en/' : ''}galleries/${c}/token/?id=${m[3]}`, 'cache-control': HARI } });
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'www.axto.io') return Response.redirect(`${BASE}${url.pathname}${url.search}`, 301);
    if (request.method === 'POST' && url.pathname === '/api/beli/os') return beliOs(request, env);
    // a signed price quote for a Kas work (the buyer pays the Kas from their own wallet; the site holds no funds)
    if (request.method === 'POST' && url.pathname === '/api/kas/kutipan') { try { return await kutipanKas(request, env); } catch { return new Response('{"ok":false,"alasan":"galat"}', { status: 503, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } }); } }
    // incoming mail and delivery events for the admin mail desk (signed by the mail service)
    if (url.pathname.toLowerCase() === '/resend/webhook') { if (request.method !== 'POST') return new Response('POST only', { status: 405 }); try { return await suratMasuk(request, env); } catch { return new Response('{"ok":false}', { status: 503, headers: { 'content-type': 'application/json' } }); } }
    // member and admin portal: never cached, any method
    if (url.pathname.startsWith('/api/akun/')) { try { return await akun(request, env); } catch { return new Response('{"ok":false,"alasan":"galat"}', { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); } }
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    const cache = caches.default;
    const kunci = new Request(`${url.origin}${url.pathname}?v=${VERSI}`, { method: 'GET' });
    const ada = await cache.match(kunci);
    if (ada) return ada;
    let res;
    try {
      res = await jawab(request, env);
    } catch {
      return new Response('temporarily unavailable', { status: 503, headers: { 'retry-after': '60', 'cache-control': 'no-store' } });
    }
    if (!res) return env.ASSETS.fetch(request);
    if (res.status === 200) ctx.waitUntil(cache.put(kunci, res.clone()));
    return res;
  },
};
