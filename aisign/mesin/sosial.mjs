/**
 * Autopost GRATIS ke Pinterest, Threads, dan LinkedIn (pemilik, 1 Des 2026: „X jgn di aktifin dulu autopost nya jika
 * berbayar … Focus yg gratis dan nyari yg gratis dulu“). Ketiga API resmi ini gratis untuk akun sendiri.
 * - Token OAuth: R2 privat `private/oauth/<penyedia>.json` (disambungkan sekali dari portal aisign.my.id), kunci aplikasi di
 *   `private/social-credentials.json`. Token yang mendekati kedaluwarsa diperbarui otomatis dan disimpan kembali.
 * - Isi: mahakarya foto nyata 1/1 yang BENAR-BENAR terlisting di OpenSea (cfg penerbit), bahasa Inggris, tanpa kata koin.
 * - Laju aman (di bawah batas tiap platform): Pinterest 1/30 menit, Threads 1/60 menit, LinkedIn 1/4 jam.
 * - Status: R2 `aisign/sosial/status.json` (+ ringkasan langkah GitHub). Tidak ada kunci yang dicetak ke log.
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BUCKET = 'axto-nft-data';
const BASE = 'https://axto.io';
export const JEDA_MENIT = { pinterest: 30, threads: 60, linkedin: 240 };

const tmp = mkdtempSync(join(tmpdir(), 'sos-'));
function r2get(key) {
  const f = join(tmp, 'g');
  try { execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'get', `${BUCKET}/${key}`, '--file', f, '--remote'], { stdio: 'pipe' }); return readFileSync(f, 'utf8'); } catch { return null; }
}
function r2put(key, obj) {
  const f = join(tmp, 'p');
  writeFileSync(f, JSON.stringify(obj, null, 1));
  execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', `${BUCKET}/${key}`, '--file', f, '--content-type', 'application/json', '--remote'], { stdio: 'pipe' });
}
const r2json = (key) => { const t = r2get(key); try { return t ? JSON.parse(t) : null; } catch { return null; } };
const ringkas = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`, { flag: 'a' }); };
const usd = (n) => `$${Number(n).toLocaleString('en-US')}`;

const PEMBUKA = ['New on OpenSea', 'Collector’s pick', 'From the AXTO Museum', 'One of one', 'Living photo art', 'Masterpiece of the hour'];
const TAG = { pinterest: ['#AXTO', '#NFTArt', '#DigitalArt', '#Photography', '#OpenSea', '#ArtCollector', '#NFT'], linkedin: ['#AXTO', '#DigitalArt', '#NFT', '#ArtCollecting', '#Web3'] };
const TOPIK_TAG = { 1: '#NatureArt', 2: '#Supercars', 3: '#Wildlife', 4: '#OceanLife', 5: '#Space' };

/** Semua mahakarya yang sedang terlisting (belum terjual), urut stabil. */
export function daftarMahakarya(cfgSeri) {
  const out = [];
  for (const [s, cfg] of cfgSeri) for (const n of Object.keys(cfg?.listing ?? {}).map(Number).sort((a, b) => a - b)) if (cfg.address && !cfg.terjual?.[n]) out.push({ s, n, cfg });
  return out;
}

/** Bahan posting dari satu mahakarya. */
export function bahan({ s, n, cfg }, M) {
  const m = M.mahakarya(n, s);
  return {
    s, n, judul: `${m.en} — AXTO Masterpiece ${m.kode}`, nama: m.en, seri: M.SERI[s].judul, keluarga: m.tema.en, usd: M.hargaSeri(s),
    foto: `${BASE}/${M.jalurSeri(s)}/img/${n}.png?v=3`, os: `https://opensea.io/item/base/${cfg.address}/${n}`, museum: `${BASE}${M.halamanEn(n, s)}`,
  };
}

/** Teks per platform (bahasa Inggris, tanpa kata koin, sesuai batas panjang masing-masing). */
export function teks(k, platform, i = 0) {
  const buka = PEMBUKA[i % PEMBUKA.length];
  if (platform === 'pinterest') {
    return {
      title: `${k.nama} — ${k.seri}`.slice(0, 100),
      description: `${buka}: “${k.nama}”, a one-of-one photoreal living canvas of 100,000 tiles from ${k.seri} (${k.keluarga}). Fixed price ${usd(k.usd)} on OpenSea, Base network. Zoom in, explore, collect. ${[...TAG.pinterest.slice(0, 5), TOPIK_TAG[k.s] ?? '#Art'].join(' ')}`.slice(0, 500),
      alt: `${k.nama}, photoreal artwork from the AXTO Masterpieces ${k.seri}`.slice(0, 500),
    };
  }
  if (platform === 'threads') {
    // Threads: satu topik (tagar) per posting, ≤500 karakter
    return `✦ ${buka}\n\n${k.nama}\n${k.seri} · 1 of 1 · 100,000 living photo tiles\n\n${usd(k.usd)} fixed price on OpenSea (Base)\n${k.museum}\n\n${TOPIK_TAG[k.s] ?? '#DigitalArt'}`.slice(0, 500);
  }
  return `${buka}: “${k.nama}”\n\nA one-of-one photoreal living canvas from the AXTO Masterpieces — ${k.seri}. Each work holds 100,000 living photo tiles you can zoom into, with its own soundscape.\n\nFixed price: ${usd(k.usd)} on OpenSea (Base network). Collector fee 2.5% until the 10th buyer.\n\nExplore it: ${k.museum}\n\n${[...TAG.linkedin, TOPIK_TAG[k.s] ?? '#Art'].join(' ')}`.slice(0, 2900);
}

/** Sudah waktunya memposting? (jeda per platform; jeda lebih panjang setelah galat batas laju) */
export function waktunya(st, platform, now = Date.now()) {
  const s = st?.[platform] ?? {};
  if (s.jedaSampai && s.jedaSampai > now) return false;
  return !s.terakhir || now - s.terakhir >= JEDA_MENIT[platform] * 60_000 - 90_000;
}

async function jsonOk(r) {
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ }
  if (!r.ok) { const e = new Error(`${r.status} ${(j?.message ?? j?.error?.message ?? j?.error_description ?? t).toString().slice(0, 160)}`); e.status = r.status; throw e; }
  return j ?? {};
}

/* ───────────── Pinterest (API v5) ───────────── */
export async function pinterestToken(tok, app, simpan, f = fetch, now = Date.now()) {
  if (!tok.expires_at || tok.expires_at - now > 3 * 86_400_000 || !tok.refresh_token) return tok;
  const r = await f('https://api.pinterest.com/v5/oauth/token', { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${app.app_id}:${app.app_secret}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }) });
  const t = await jsonOk(r);
  const baru = { ...tok, access_token: t.access_token, refresh_token: t.refresh_token ?? tok.refresh_token, expires_at: t.expires_in ? now + t.expires_in * 1000 : tok.expires_at, diperbarui: new Date(now).toISOString() };
  simpan(baru);
  return baru;
}
export async function pinterestPin(tok, k, i, st, f = fetch) {
  const h = { authorization: `Bearer ${tok.access_token}`, 'content-type': 'application/json' };
  let board = st.board;
  if (!board) {
    const b = await jsonOk(await f('https://api.pinterest.com/v5/boards?page_size=100', { headers: h }));
    board = (b.items ?? []).find((x) => /axto/i.test(x.name))?.id;
    if (!board) board = (await jsonOk(await f('https://api.pinterest.com/v5/boards', { method: 'POST', headers: h, body: JSON.stringify({ name: 'AXTO Masterpieces', description: 'One-of-one photoreal living canvases from the AXTO Museum — collect them on OpenSea.', privacy: 'PUBLIC' }) }))).id;
    st.board = board;
  }
  const x = teks(k, 'pinterest', i);
  const pin = await jsonOk(await f('https://api.pinterest.com/v5/pins', { method: 'POST', headers: h, body: JSON.stringify({ board_id: board, title: x.title, description: x.description, alt_text: x.alt, link: k.museum, media_source: { source_type: 'image_url', url: k.foto } }) }));
  return pin.id;
}

/* ───────────── Threads ───────────── */
export async function threadsToken(tok, app, simpan, f = fetch, now = Date.now()) {
  const dibuat = Date.parse(tok.at ?? '') || 0;
  // token dari callback = token jangka pendek (1 jam) → tukar ke token 60 hari
  if (!tok.panjang) {
    const r = await f(`https://graph.threads.net/access_token?${new URLSearchParams({ grant_type: 'th_exchange_token', client_secret: app.app_secret, access_token: tok.access_token })}`);
    const t = await jsonOk(r);
    const baru = { ...tok, access_token: t.access_token, panjang: true, expires_at: now + (t.expires_in ?? 5_184_000) * 1000, diperbarui: new Date(now).toISOString() };
    simpan(baru);
    return baru;
  }
  if (tok.expires_at && tok.expires_at - now < 10 * 86_400_000 && now - dibuat > 86_400_000) {
    const t = await jsonOk(await f(`https://graph.threads.net/refresh_access_token?${new URLSearchParams({ grant_type: 'th_refresh_token', access_token: tok.access_token })}`));
    const baru = { ...tok, access_token: t.access_token, expires_at: now + (t.expires_in ?? 5_184_000) * 1000, diperbarui: new Date(now).toISOString() };
    simpan(baru);
    return baru;
  }
  return tok;
}
export async function threadsPost(tok, k, i, f = fetch, tunggu = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const q = (o) => new URLSearchParams({ ...o, access_token: tok.access_token });
  const c = await jsonOk(await f(`https://graph.threads.net/v1.0/me/threads?${q({ media_type: 'IMAGE', image_url: k.foto, text: teks(k, 'threads', i) })}`, { method: 'POST' }));
  await tunggu(8000); // Threads menyarankan jeda sebelum menerbitkan wadah media
  const p = await jsonOk(await f(`https://graph.threads.net/v1.0/me/threads_publish?${q({ creation_id: c.id })}`, { method: 'POST' }));
  return p.id;
}

/* ───────────── LinkedIn (Posts API, izin w_member_social) ───────────── */
/** "Little text format" LinkedIn: tagar → templat hashtag, karakter khusus lain di-escape. */
export const teksLinkedIn = (s) => s.replace(/#(\w+)|([|{}@[\]()<>\\*_~#])/g, (m, tag, c) => (tag ? `{hashtag|\\#|${tag}}` : `\\${c}`));
export const versiLinkedIn = (now = Date.now()) => { const d = new Date(now); d.setUTCMonth(d.getUTCMonth() - 2); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
export async function linkedinPost(tok, k, i, st, f = fetch, now = Date.now()) {
  const h = { authorization: `Bearer ${tok.access_token}` };
  if (!st.urn) st.urn = `urn:li:person:${(await jsonOk(await f('https://api.linkedin.com/v2/userinfo', { headers: h }))).sub}`;
  const rest = { ...h, 'LinkedIn-Version': versiLinkedIn(now), 'X-Restli-Protocol-Version': '2.0.0', 'content-type': 'application/json' };
  let gambar = null;
  try {
    const up = await jsonOk(await f('https://api.linkedin.com/rest/images?action=initializeUpload', { method: 'POST', headers: rest, body: JSON.stringify({ initializeUploadRequest: { owner: st.urn } }) }));
    const bytes = Buffer.from(await (await f(k.foto)).arrayBuffer());
    const put = await f(up.value.uploadUrl, { method: 'PUT', headers: { authorization: h.authorization }, body: bytes });
    if (put.ok) gambar = up.value.image;
  } catch { /* posting tetap jalan tanpa gambar */ }
  const body = { author: st.urn, commentary: teksLinkedIn(teks(k, 'linkedin', i)), visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false };
  if (gambar) body.content = { media: { title: k.judul.slice(0, 200), id: gambar, altText: `${k.nama} — AXTO Masterpiece` } };
  const r = await f('https://api.linkedin.com/rest/posts', { method: 'POST', headers: rest, body: JSON.stringify(body) });
  if (!r.ok) await jsonOk(r);
  return r.headers.get('x-restli-id') ?? 'ok';
}

async function main() {
  const M = await import('../../engine/src/mahakarya.js');
  const kunci = r2json('private/social-credentials.json') ?? {};
  const st = r2json('aisign/sosial/status.json') ?? {};
  st.putaran = (st.putaran ?? 0) + 1;
  ringkas(`## Autopost gratis (Pinterest · Threads · LinkedIn) — putaran ${st.putaran} · ${new Date().toISOString()}\n`);
  const daftar = daftarMahakarya(M.DAFTAR_SERI.map((s) => [s, r2json(`cfg/${M.jalurSeri(s)}-8453.json`)]));
  if (!daftar.length) { ringkas('- belum ada mahakarya terlisting'); r2put('aisign/sosial/status.json', st); return; }
  for (const p of ['pinterest', 'threads', 'linkedin']) {
    const s = st[p] = st[p] ?? {};
    let tok = r2json(`private/oauth/${p}.json`);
    if (!tok?.access_token) { s.tersambung = false; ringkas(`- ${p}: belum tersambung — sambungkan sekali di portal aisign.my.id (tombol „${p[0].toUpperCase()}${p.slice(1)} — sambungkan“)`); continue; }
    s.tersambung = true;
    if (!waktunya(st, p)) { ringkas(`- ${p}: menunggu jeda ${JEDA_MENIT[p]} menit`); continue; }
    const i = s.posting ?? 0;
    // urutan seri bergiliran agar kelima seri tampil merata
    const k = bahan(daftar[(i * 7 + { pinterest: 0, threads: 11, linkedin: 23 }[p]) % daftar.length], M);
    const simpan = (baru) => { r2put(`private/oauth/${p}.json`, baru); };
    try {
      let id;
      if (p === 'pinterest') { tok = await pinterestToken(tok, kunci.pinterest ?? {}, simpan); id = await pinterestPin(tok, k, i, s); }
      else if (p === 'threads') { tok = await threadsToken(tok, kunci.threads ?? {}, simpan); id = await threadsPost(tok, k, i); }
      else {
        if (tok.expires_at && tok.expires_at < Date.now()) throw Object.assign(new Error('token LinkedIn kedaluwarsa (60 hari) — sambungkan ulang di portal aisign.my.id'), { status: 401 });
        id = await linkedinPost(tok, k, i, s);
      }
      s.posting = i + 1; s.terakhir = Date.now(); s.galat = null; s.jedaSampai = null; s.idTerakhir = String(id ?? '');
      ringkas(`- ${p}: ✓ diposting „${k.judul}“ · ${usd(k.usd)} (id ${String(id).slice(0, 40)})`);
    } catch (e) {
      s.galat = String(e.message).slice(0, 200);
      s.jedaSampai = Date.now() + (e.status === 429 ? 6 : 1) * 3_600_000;
      ringkas(`- ${p}: galat ${s.galat}${e.status === 401 || e.status === 403 ? ' — sambungkan ulang di portal aisign.my.id' : ''}`);
    }
  }
  r2put('aisign/sosial/status.json', st);
}

if (process.argv[1] && /sosial\.mjs$/.test(process.argv[1])) await main();
