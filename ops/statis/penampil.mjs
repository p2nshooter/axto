// Renders generative works in the browser (bundled to /penampil.js by ops/statis/museum.mjs). Each work is drawn from
// its token number, so the static site can show every token without a server; supporting texts are read from /quran
// and /hadith on the same site.
import { COLLECTIONS, ONE_SETS, STAKE_SETS } from '../../engine/src/core.js';
import { dna } from '../../engine/src/dna.js';
import { animatedSvg, metadata, renderCtx } from '../../engine/src/metadata.js';
import { HERO_COLS, heroMetadata, heroSvg } from '../../engine/src/heroes.js';
import { indexOfNumber } from '../../engine/src/catalog/hadith.js';

const tembolok = new Map();
// another site (aisign.my.id) sets globalThis.AXTO_ASAL so the texts come from axto.io (served with open CORS)
const json = (p) => { if (!tembolok.has(p)) tembolok.set(p, fetch((globalThis.AXTO_ASAL || '') + p).then((r) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r.json(); })); return tembolok.get(p); };
const penyedia = {
  async ayah(s, a) { const v = (await json(`/quran/s/${s}.json`)).ayat[a - 1]; return { ar: v.ar, tr: v.tr, lt: v.lt }; },
  page: (p) => json(`/quran/h/${p}.json`),
  async hadith(k, n) { const i = indexOfNumber(k, n); if (i < 0) return {}; return (await json(`/hadith/${k}/${Math.floor(i / 100)}.json`))[i % 100]; },
  // a model's face, from the portrait the admin uploaded (none → the neutral illustrated head)
  head(model, file) {
    const k = `potret:${model}/${file}`;
    if (!tembolok.has(k)) tembolok.set(k, potret(model, file));
    return tembolok.get(k);
  },
};
async function potret(model, file) {
  try {
      const r = await fetch(`${globalThis.AXTO_ASAL || ''}/potret/${encodeURIComponent(model)}/${encodeURIComponent(file)}.webp`);
      if (!r.ok) return null;
      const b = new Uint8Array(await r.arrayBuffer());
      let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return `data:image/webp;base64,${btoa(s)}`;
  } catch { return null; }
}
const pahlawan = new Set(HERO_COLS.map((c) => c.key));
export const daftar = () => [
  ...Object.values(COLLECTIONS).map((c) => ({ key: c.key, symbol: c.symbol, max: c.max, exclusive: !!c.exclusive })),
  ...Object.values(ONE_SETS).map((c) => ({ key: c.key, symbol: c.symbol, max: c.max, one: true })),
  // Bekas koleksi hadiah staking: program hadiah & staking DIBATALKAN, karyanya tetap tampil dan dijual dengan harga 1/1
  // per kelangkaan (pemilik, 7 Des 2026: „Koleksi hadiah dan staking tetep tampilkan dan kasih harga, yg di batalkan hadiah
  // dan staking nya“). Harga dari engine/src/editions.js (c.stake → 1/1, BANDS).
  ...Object.values(STAKE_SETS).map((c) => ({ key: c.key, symbol: c.symbol, max: c.max, reserve: true, kind: c.kind })),
  ...HERO_COLS.map((c) => ({ key: c.key, symbol: c.symbol, max: c.works, name: c.name, heroes: true })),
];
export const harga = (m) => (m?.attributes || []).find((a) => /^price/i.test(a.trait_type))?.value ?? null;
export function meta(key, id) { return pahlawan.has(key) ? heroMetadata(key, id) : metadata(key, id); }
export async function svg(key, id) {
  if (pahlawan.has(key)) return heroSvg(key, id);
  const d = dna(key, id);
  // the moving version (its own motion genome + light sweep), as on OpenSea — never a still picture
  return animatedSvg(d, await renderCtx(d, penyedia));
}
