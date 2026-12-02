/**
 * Uji: apakah OpenSea mau mengindeks token Heroes I–XXXIII satu per satu bila diminta refresh (pemilik, 2 Des 2026: „mana
 * detilsnya dan gimana cara belinya“). Koleksi 300 rb/kontrak belum terbaca OpenSea (ERC-2309 di tx deploy). Bila refresh
 * per token membuat token terbaca, token itu bisa dilisting 0xc619 dan dibeli di OpenSea. Hanya API OpenSea; tanpa transaksi.
 */
import { realIO } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));
async function os(path, method = 'GET') {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { method, headers: { accept: 'application/json', 'x-api-key': KEY } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await tidur(1500 * (i + 1)); continue; }
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch { /* bukan JSON */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 160) };
  }
  return { s: 429, j: null, t: 'gagal' };
}
const io = realIO();
const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
const uji = (process.env.UJI || 'heroes-1:1,heroes-1:2,heroes-1:150000,heroes-2:1,heroes-33:7').split(',').map((x) => x.split(':'));
const keadaan = async (addr, t) => { const n = await os(`/api/v2/chain/base/contract/${addr}/nfts/${t}`); return n.s === 200 ? `terbaca (${n.j?.nft?.collection ?? '?'})` : `${n.s} ${n.t}`; };
console.log(`# Uji indeks OpenSea per token Heroes (${new Date().toISOString().slice(0, 16)} UTC)`);
for (const [k, t] of uji) {
  const addr = hc.collections?.[k];
  if (!addr) { console.log(`- ${k}: alamat tidak ada`); continue; }
  const awal = await keadaan(addr, t);
  const r = await os(`/api/v2/chain/base/contract/${addr}/nfts/${t}/refresh`, 'POST');
  console.log(`- ${k} #${t}: sebelum ${awal} · refresh ${r.s} ${r.s >= 300 ? r.t : ''}`);
}
console.log('menunggu 3 menit…');
await tidur(180_000);
for (const [k, t] of uji) {
  const addr = hc.collections?.[k];
  if (addr) console.log(`- ${k} #${t}: sesudah ${await keadaan(addr, t)}`);
}
const kon = await os(`/api/v2/chain/base/contract/${hc.collections?.['heroes-1']}`);
console.log(`- kontrak heroes-1 menurut OpenSea: ${kon.s} ${kon.j?.collection ?? kon.t}`);
