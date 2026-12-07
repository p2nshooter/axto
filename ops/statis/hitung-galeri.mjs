/**
 * Exact supply and price range of every generative gallery, computed once from the engine (deterministic) and saved to
 * ops/statis/galeri.json so the site shows real numbers without recomputing them on every build.
 *   node ops/statis/hitung-galeri.mjs
 */
import { writeFileSync } from 'node:fs';
import { edition, BANDS, EXCLUSIVE_PRICE_USD, EXCLUSIVE_SUPPLY } from '../../engine/src/editions.js';
import { COLLECTIONS, ONE_SETS } from '../../engine/src/core.js';
import { STAKE_SETS } from '../../engine/src/stake.js';
import { HERO_COLS } from '../../engine/src/heroes.js';

const harga = [BANDS[0].price[0], BANDS.at(-1).price.at(-1)];
const out = {};
for (const c of Object.values(COLLECTIONS)) {
  if (c.exclusive) { out[c.key] = { karya: c.max, edisi: [EXCLUSIVE_SUPPLY, EXCLUSIVE_SUPPLY], supply: c.max * EXCLUSIVE_SUPPLY, harga: [EXCLUSIVE_PRICE_USD, EXCLUSIVE_PRICE_USD] }; continue; }
  let supply = 0, lo = Infinity, hi = 0, eMin = Infinity, eMax = 0;
  for (let id = 1; id <= c.max; id++) {
    const e = edition(c.key, id);
    supply += e.supply; lo = Math.min(lo, e.priceUsd); hi = Math.max(hi, e.priceUsd); eMin = Math.min(eMin, e.supply); eMax = Math.max(eMax, e.supply);
  }
  out[c.key] = { karya: c.max, edisi: [eMin, eMax], supply, harga: [lo, hi] };
  console.log(c.key, out[c.key]);
}
for (const c of Object.values(ONE_SETS)) out[c.key] = { karya: c.max, edisi: [1, 1], supply: c.max, harga };
for (const c of Object.values(STAKE_SETS)) out[c.key] = { karya: c.max, edisi: [1, 1], supply: c.max, harga };
for (const c of HERO_COLS) out[c.key] = { karya: c.works, edisi: [1, 1], supply: c.works, harga };
out._total = Object.values(out).reduce((a, x) => a + x.supply, 0);
writeFileSync(new URL('./galeri.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log('total supply', out._total.toLocaleString('en-US'));
