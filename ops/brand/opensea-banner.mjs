// Banner OpenSea (pemilik, 28 Nov 2026: „Banner open sea logo nya sebelah kiri, sisanya semua kasih gambar2 NFT sampe
// penuh“). 1400×350: logo koin AXTO di kiri, sisanya mozaik karya NFT asli (Jam, Prangko, Kaligrafi Al-Qur'an & Hadits)
// dari etalase, digambar engine yang sama dengan axto.io/OpenSea.
//   node ops/brand/opensea-banner.mjs <folder>   → <folder>/axto-banner-nft.svg (+ karya-*.svg)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dna } from '../../engine/src/dna.js';
import { renderSvg, renderCtx } from '../../engine/src/metadata.js';
import { fsProvider } from '../../engine/src/provider-fs.js';
import { showcaseCandidate } from '../../engine/src/showcase.js';

const out = process.argv[2] ?? 'worker/public/brand';
mkdirSync(out, { recursive: true });
const KINDS = ['time', 'quran', 'stamp', 'hadith'];
const cells = [];
// 2 baris × 9 kolom karya (175×175) di sebelah kanan logo
for (let i = 0; i < 18; i += 1) {
  const c = KINDS[i % KINDS.length];
  const id = showcaseCandidate(c, Math.floor(i / KINDS.length));
  const d = dna(c, id);
  const svg = renderSvg(d, await renderCtx(d, fsProvider));
  const name = `karya-${c}-${id}.svg`;
  writeFileSync(`${out}/${name}`, svg);
  cells.push(name);
}
const W = 1400;
const H = 350;
const S = 175;
const imgs = cells.map((n, i) => `<image href="${n}" x="${350 + (i % 6) * S}" y="${Math.floor(i / 6) * S}" width="${S}" height="${S}" preserveAspectRatio="xMidYMid slice"/>`).join('');
writeFileSync(`${out}/axto-banner-nft.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0306"/><stop offset="1" stop-color="#7a0d12"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a0306" stop-opacity="1"/><stop offset="1" stop-color="#2a0306" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${imgs}
<rect x="350" y="0" width="70" height="${H}" fill="url(#fade)"/>
<rect x="0" y="0" width="350" height="${H}" fill="url(#bg)"/>
<image href="axto-coin-512.png" x="25" y="25" width="300" height="300"/>
</svg>`);
console.log(`banner + ${cells.length} karya → ${out}`);
