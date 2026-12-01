/**
 * Dorong OpenSea membaca item AXTO Heroes (pemilik, 1 Des 2026: „Trus yg 2.4jt NFT nya mana, di opensea g ada“). Tanpa gas:
 * hanya API OpenSea. Untuk setiap koleksi Heroes yang aktif: cek token teratas & #1; bila belum terbaca, minta OpenSea
 * me-refresh 40 token teratas + 10 terbawah (OpenSea membaca event ERC-2309 dari nomor terbesar). Hasil nyata dicetak.
 */
import { realIO } from './opensea-list.mjs';
import { HERO_COLS } from '../engine/src/heroes.js';

const io = realIO();
const KEY = process.env.OPENSEA_API_KEY ?? '';
const os = async (method, path) => {
  const r = await fetch(`https://api.opensea.io${path}`, { method, headers: { accept: 'application/json', 'x-api-key': KEY } });
  return { s: r.status, t: (await r.text()).replace(/\s+/g, ' ').slice(0, 220) };
};
const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
let diminta = 0;
// diagnosa jalur gratis (tanpa gas) pada token teratas Heroes I: mana yang diterima OpenSea
{
  const c = HERO_COLS[0];
  const addr = hc.collections?.[c.key];
  if (addr) {
    for (const [m, path] of [
      ['GET', `/api/v2/chain/base/contract/${addr}`],
      ['POST', `/api/v2/chain/base/contract/${addr}/nfts/${c.works}/refresh`],
      ['POST', `/api/v2/chain/base/contract/${addr}/nfts/1/refresh`],
      ['GET', `/api/v2/metadata/base/${addr}/${c.works}`],
      ['GET', `/api/v2/metadata/base/${addr}/1`],
      ['GET', `/api/v2/chain/base/contract/${addr}/nfts/${c.works}`],
    ]) { const r = await os(m, path); console.log(`DIAGNOSA ${m} ${path.replace(addr, 'heroes-1')}: ${r.s} ${r.t}`); }
  }
}
for (const c of HERO_COLS) {
  const addr = hc.collections?.[c.key];
  if (!addr) continue;
  const atas = await io.indexed('base', addr, c.works).catch(() => false);
  const bawah = await io.indexed('base', addr, 1).catch(() => false);
  let ok = 0;
  if (!atas || !bawah) {
    const ids = [...Array.from({ length: 40 }, (_, i) => c.works - i), ...Array.from({ length: 10 }, (_, i) => i + 1)];
    for (const id of ids) if (await io.refresh('base', addr, id).catch(() => false)) ok += 1;
    diminta += ids.length;
  }
  console.log(`${c.key} ${addr}: token #${c.works} ${atas ? 'TERBACA' : 'belum'} · token #1 ${bawah ? 'TERBACA' : 'belum'}${ok ? ` · refresh diterima ${ok}/50` : ''}`);
}
console.log(`refresh diminta: ${diminta}`);
