/**
 * Logo koleksi OpenSea dari karya koleksi itu sendiri (pemilik, 2 Des 2026: „Logo galery ini di ubah, jgn logo itu, biar
 * selaras dengan isinya, dan namanya jg d rubah biar enak di bacanya“). Untuk setiap koleksi: karya Masterpiece pertama
 * (tingkat tertinggi) dirender mesin yang sama dengan NFT-nya, dipotret Chromium 512×512 PNG → worker/public/koleksi/<k>.png
 * (aset statis, dirujuk contractURI). Jalankan: node engine/bin/logo-koleksi.mjs  (perlu Playwright/Chromium).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dna } from '../src/dna.js';
import { renderCtx, animatedSvg } from '../src/metadata.js';
import { fsProvider } from '../src/provider-fs.js';

export const KOLEKSI_LOGO = ['time', 'stamp', 'quran', 'model', 'hadith', 'ex-time', 'ex-stamp', 'ex-quran', 'ex-model', 'ex-hadith'];

/** Karya tingkat tertinggi pertama (Masterpiece, lalu Legendary) di 1..batas. */
export function karyaLogo(key, batas = 20_000) {
  let cadangan = 1;
  for (let id = 1; id <= batas; id += 1) {
    const d = dna(key, id);
    if (d.tier.rank === 4) return id;
    if (d.tier.rank === 3 && cadangan === 1) cadangan = id;
  }
  return cadangan;
}

if (process.argv[1] && /logo-koleksi\.mjs$/.test(process.argv[1])) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const out = fileURLToPath(new URL('../../worker/public/koleksi/', import.meta.url));
  mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  const pilihan = {};
  for (const key of KOLEKSI_LOGO) {
    const id = karyaLogo(key);
    const d = dna(key, id);
    const svg = animatedSvg(d, await renderCtx(d, fsProvider)).replace(/<svg\b/, '<svg preserveAspectRatio="xMidYMid slice"');
    await p.setContent(`<!doctype html><html><body style="margin:0;background:#0b0b10"><div style="width:512px;height:512px;overflow:hidden">${svg.replace(/<svg\b([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="512" height="512">`)}</div></body></html>`);
    await p.waitForTimeout(300);
    writeFileSync(`${out}${key}.png`, await p.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 512, height: 512 } }));
    pilihan[key] = { id, tier: d.tier.name };
    console.log(`${key}: karya #${id} (${d.tier.name}) → worker/public/koleksi/${key}.png`);
  }
  writeFileSync(`${out}logo.json`, `${JSON.stringify(pilihan, null, 1)}\n`);
  await b.close();
}
