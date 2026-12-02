/**
 * Minta OpenSea membaca ulang metadata koleksi (nama & logo baru dari contractURI) — pemilik, 2 Des 2026: „Logo galery ini
 * di ubah … biar selaras dengan isinya, dan namanya jg d rubah biar enak di bacanya“. POST /collections/{slug}/refresh
 * hanya diterima dari pemilik/editor koleksi di OpenSea; hasil nyata per koleksi dicetak (nama & logo sekarang, status).
 */
import { appendFileSync } from 'node:fs';
import { realIO } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
async function os(path, method = 'GET') {
  for (let i = 0; i < 5; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { method, headers: { accept: 'application/json', 'x-api-key': KEY } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await tidur(1500 * (i + 1)); continue; }
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch { /* bukan JSON */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 140) };
  }
  return { s: 429, j: null, t: 'gagal' };
}
const io = realIO();
const kc = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
const hanya = (process.env.KOLEKSI || '').split(',').map((s) => s.trim()).filter(Boolean);
const daftar = Object.entries(kc.collections ?? {}).filter(([k]) => !hanya.length || hanya.includes(k));
tulis(`# Segarkan nama & logo koleksi di OpenSea (${new Date().toISOString().slice(0, 16)} UTC) — ${daftar.length} kontrak`);
let ok = 0;
for (const [k, addr] of daftar) {
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  if (!slug) { tulis(`- ${k}: kontrak belum dikenal OpenSea (${kon.s})`); continue; }
  const r = await os(`/api/v2/collections/${slug}/refresh`, 'POST');
  if (r.s >= 200 && r.s < 300) ok += 1;
  const c = await os(`/api/v2/collections/${slug}`);
  tulis(`- ${k} (${slug}): refresh ${r.s}${r.s >= 300 ? ` ${r.t}` : ''} · nama sekarang „${c.j?.name ?? '?'}“ · logo ${String(c.j?.image_url ?? '-').slice(0, 70)}`);
  await tidur(600);
}
tulis(`\nRefresh diterima: ${ok}/${daftar.length}. Bila ditolak (bukan pemilik koleksi), nama & logo diganti pemilik di OpenSea Studio → Collection settings (logo: https://axto.io/koleksi/<koleksi>.png).`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
