/**
 * Dorong OpenSea membaca item AXTO Heroes (pemilik, 1 Des 2026: „Trus yg 2.4jt NFT nya mana, di opensea g ada“). Tanpa gas:
 * hanya API OpenSea. Untuk setiap koleksi Heroes yang aktif: cek token teratas & #1; bila belum terbaca, minta OpenSea
 * me-refresh 40 token teratas + 10 terbawah (OpenSea membaca event ERC-2309 dari nomor terbesar). Hasil nyata dicetak.
 */
import { realIO } from './opensea-list.mjs';
import { HERO_COLS } from '../engine/src/heroes.js';

const io = realIO();
const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
let diminta = 0;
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
