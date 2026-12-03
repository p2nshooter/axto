/**
 * Diagnosa „NFT kosong di OpenSea“ (BACA SAJA) — pemilik, 2 Des 2026 (tangkapan layar: karya GPU kosong saat dibuka di
 * OpenSea, „Content not available yet“ pada AXTO Model #9865110, item Qur'an „masih bermasalah saat buka di opensea“,
 * ruang museum kosong). Untuk setiap halaman koleksi axto.io (karya biasa & ?maker=gpu) diambil karya yang tampil, lalu
 * dicek langsung di API OpenSea: ada/tidak, gambar (image_url, display_image_url), animasi, listing terbaik.
 *   HALAMAN="time quran hadith stamp model"  ·  TOKEN="model:9865110 g-time:1798351"  ·  PER_HALAMAN=12
 * Tidak ada yang diubah; hasil → ringkasan run + R2 cfg/diagnosa-os.json (dibaca perbaikan berikutnya).
 */
import { appendFileSync } from 'node:fs';

const OS = process.env.OPENSEA_API_KEY;
const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY };
const BASE = process.env.AXTO_BASE || 'https://axto.io';
const HAL = (process.env.HALAMAN || 'time quran hadith stamp model').split(/\s+/).filter(Boolean);
const PER = Number(process.env.PER_HALAMAN || 12);
const tunggu = (ms) => new Promise((s) => setTimeout(s, ms));
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };

async function os(path) {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io/api/v2${path}`, { headers: { 'x-api-key': OS, accept: 'application/json' } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await tunggu(2500 * (i + 1)); continue; }
    return r.ok ? r.json() : { galat: r.status };
  }
  return { galat: 'coba-habis' };
}
async function r2(method, key, body) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/axto-nft-data/objects/${encodeURIComponent(key)}`, { method, headers: { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key, ...(body ? { 'content-type': 'application/json' } : {}) }, body });
  if (method === 'GET') return r.ok ? r.json() : {};
  return r.ok;
}
const asal = (u) => (!u ? 'KOSONG' : u.includes('seadn.io') ? 'cdn-os' : u.includes('axto.io') ? 'axto.io' : u.includes('ipfs') ? 'ipfs' : 'lain');

const aktif = await r2('GET', 'cfg/active.json');
const kontrak = aktif.collections ?? {};

// HITUNG=1: hitung token yang BENAR-BENAR dikenal OpenSea per kontrak (daftar NFT per kontrak, 200 per halaman) —
// rentang nomor, jumlah bergambar. Hasil → R2 os/terindeks-<koleksi>.json {ids} (dipakai mesin listing & etalase axto.io).
if (process.env.HITUNG) {
  const maks = Number(process.env.MAKS_HALAMAN || 60);
  tulis(`# Token terindeks OpenSea per kontrak (maks ${maks} halaman × 200)`);
  const ringkas = {};
  for (const k of (process.env.HITUNG === '1' ? Object.keys(kontrak) : process.env.HITUNG.split(/\s+/))) {
    const a = kontrak[k];
    if (!a) continue;
    const ids = [];
    let gambar = 0;
    let next = '';
    let hal = 0;
    let galat = null;
    do {
      const j = await os(`/chain/base/contract/${a}/nfts?limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
      if (j.galat) { galat = j.galat; break; }
      for (const n of j.nfts ?? []) { ids.push(Number(n.identifier)); if (n.display_image_url || n.image_url) gambar += 1; }
      next = j.next ?? '';
      hal += 1;
      await tunggu(300);
    } while (next && hal < maks);
    ids.sort((x, y) => x - y);
    ringkas[k] = { n: ids.length, gambar, lengkap: !next, min: ids[0] ?? null, max: ids.at(-1) ?? null, galat };
    tulis(`- ${k} ${a}: ${ids.length}${next ? '+' : ''} token terindeks · bergambar ${gambar} · nomor ${ids[0] ?? '-'}–${ids.at(-1) ?? '-'}${galat ? ` · galat ${galat}` : ''}`);
    if (ids.length) await r2('PUT', `os/terindeks-${k}.json`, JSON.stringify({ k, kontrak: a, ids, lengkap: !next, at: new Date().toISOString() }));
  }
  await r2('PUT', 'cfg/terindeks-ringkas.json', JSON.stringify({ at: new Date().toISOString(), ringkas }));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
  process.exit(0);
}
tulis(`# Diagnosa NFT di OpenSea — ${new Date().toISOString().slice(0, 16)} UTC`);
tulis(`kontrak di cfg/active.json: ${Object.keys(kontrak).join(' ') || '-'}`);

const sampel = [];
for (const c of HAL) {
  for (const gpu of [false, true]) {
    const url = `${BASE}/en/c/${c}${gpu ? '?maker=gpu' : ''}`;
    const html = await fetch(url).then((r) => r.text()).catch(() => '');
    const ids = [...new Set([...html.matchAll(new RegExp(`/en/nft/${c}/(\\d+)(\\?v=g)?`, 'g'))].filter((m) => Boolean(m[2]) === gpu).map((m) => Number(m[1])))].slice(0, PER);
    const osLinks = [...new Set([...html.matchAll(/https:\/\/opensea\.io\/[^"'\s<]+/g)].map((m) => m[0]))].slice(0, 3);
    sampel.push({ halaman: `${c}${gpu ? ' (GPU)' : ''}`, c, gpu, ids, osLinks });
  }
}
for (const t of (process.env.TOKEN || 'model:9865110 g-time:1798351 quran:6903128 hadith:4882339').split(/\s+/).filter(Boolean)) {
  const [k, id] = t.split(':');
  sampel.push({ halaman: `token ${t}`, c: k.replace(/^g-/, ''), gpu: k.startsWith('g-'), ids: [Number(id)], osLinks: [] });
}

const hasil = {};
for (const s of sampel) {
  const kunci = s.gpu ? `g-${s.c}` : s.c;
  const a = kontrak[kunci];
  tulis(`\n## ${s.halaman} — kontrak ${kunci}: ${a ?? 'TIDAK ADA di cfg'} · ${s.ids.length} karya tampil di axto.io`);
  if (s.osLinks.length) tulis(`- tautan OpenSea di halaman: ${s.osLinks.join(' · ')}`);
  if (!a || !s.ids.length) continue;
  const ring = { ada: 0, tidakAda: 0, gambar: 0, tanpaGambar: 0, listing: 0 };
  const contoh = [];
  for (const id of s.ids) {
    const j = await os(`/chain/base/contract/${a}/nfts/${id}`);
    if (j.galat) { ring.tidakAda += 1; contoh.push(`#${id}: TIDAK ADA di OpenSea (${j.galat})`); continue; }
    const n = j.nft ?? {};
    ring.ada += 1;
    if (n.display_image_url || n.image_url) ring.gambar += 1; else ring.tanpaGambar += 1;
    const l = await os(`/listings/collection/${encodeURIComponent(n.collection ?? '')}/nfts/${id}/best`);
    const harga = l?.price?.current ? `${(Number(l.price.current.value) / 10 ** (l.price.current.decimals ?? 18)).toPrecision(4)} ${l.price.current.currency}` : null;
    if (harga) ring.listing += 1;
    if (contoh.length < 4 || !(n.display_image_url || n.image_url)) contoh.push(`#${id}: gambar ${asal(n.display_image_url || n.image_url)} · animasi ${asal(n.display_animation_url || n.animation_url)} · listing ${harga ?? 'tidak ada'} · disembunyikan ${n.is_disabled ?? '-'} · koleksi ${n.collection ?? '-'}`);
    await tunggu(250);
  }
  hasil[s.halaman] = { kontrak: a, ...ring };
  tulis(`- ringkas: ada ${ring.ada}/${s.ids.length} · bergambar ${ring.gambar} · tanpa gambar ${ring.tanpaGambar} · terlisting ${ring.listing}`);
  for (const x of contoh.slice(0, 8)) tulis(`  - ${x}`);
}
await r2('PUT', 'cfg/diagnosa-os.json', JSON.stringify({ at: new Date().toISOString(), hasil }));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
