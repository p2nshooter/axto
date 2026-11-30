/**
 * Uji indeks OpenSea (baca + permintaan refresh, tanpa transaksi): (1) di mana rentang token Stamp & Qur'an yang terbaca;
 * (2) apakah permintaan refresh membuat token di luar rentang menjadi terbaca (Time: tepat di bawah batas 9.560.001).
 */
import { realIO } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const PENERBIT = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const os = async (path, method = 'GET') => {
  for (let i = 0; i < 4; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { method, headers: { accept: 'application/json', 'x-api-key': KEY } });
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 2000 * (i + 1))); continue; }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 160) };
  }
  return { s: 429 };
};
const cfg = JSON.parse(realIO().r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
const ada = async (k, id) => (await os(`/api/v2/chain/base/contract/${cfg.collections[k]}/nfts/${id}`)).s === 200;

for (const slug of ['axto-stamp', 'axto-quran', 'axto-time', 'axto-model']) {
  const r = await os(`/api/v2/chain/base/account/${PENERBIT}/nfts?collection=${slug}&limit=200`);
  const ids = (r.j?.nfts ?? []).map((n) => Number(n.identifier)).sort((a, b) => a - b);
  console.log(`${slug}: ${r.s} · ${ids.length} contoh · min ${ids[0]} · max ${ids.at(-1)} · ${ids.slice(0, 6).join(',')}`);
}
// uji refresh: 5 token Time tepat di bawah batas + 5 token Hadith (koleksi yang belum terbaca sama sekali)
const uji = [['time', 9_559_996], ['time', 9_559_997], ['time', 9_559_998], ['time', 9_559_999], ['time', 9_560_000], ['hadith', 10_000_000], ['hadith', 9_999_999], ['hadith', 1], ['g-time', 10_000_000], ['one-stamp', 16_666_667]];
for (const [k, id] of uji) console.log(`sebelum ${k}#${id}: ${(await ada(k, id)) ? 'TERBACA' : 'belum'}`);
for (const [k, id] of uji) { const r = await os(`/api/v2/chain/base/contract/${cfg.collections[k]}/nfts/${id}/refresh`, 'POST'); console.log(`refresh ${k}#${id}: ${r.s} ${r.s >= 300 ? r.t : ''}`); }
for (const tunggu of [60, 120, 240]) {
  await new Promise((s) => setTimeout(s, (tunggu === 60 ? 60 : tunggu / 2) * 1000));
  const h = [];
  for (const [k, id] of uji) h.push(`${k}#${id}=${(await ada(k, id)) ? 'TERBACA' : 'belum'}`);
  console.log(`setelah ±${tunggu} dtk: ${h.join(' · ')}`);
}
