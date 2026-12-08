/**
 * Painted grounds for the Sacred Instruments: one for each of the 12 palettes × 10 atmospheres (120 in all), so the 100
 * works of every instrument each stand on a different ground.
 *
 * FREE ONLY: the daily free allocation of the account in CLOUDFLARE_ACCOUNT_ID. Before the first image and every 10
 * images the account's REAL usage of the day is read (GraphQL aiInferenceAdaptiveGroups); the run stops while the day's
 * total is still below BATAS_NEURON (default 9,000 of the 10,000 free). Images already made are skipped, so the run can be
 * repeated the next day until all 120 exist. No credentials are printed.
 *
 * Output: mahakarya/instrumen/latar/<palette>-<atmosphere>.webp (1024 × 1024).
 */
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.OUT || join(AKAR, 'mahakarya', 'instrumen', 'latar');
const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
const H = { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key };
const BATAS = Number(process.env.BATAS_NEURON || 9000);
const LANGKAH = 5;
const PER_GAMBAR = 4 * 4.8 + LANGKAH * 9.6; // flux-1-schnell, 1024×1024 = four 512 tiles
const MODEL = '@cf/black-forest-labs/flux-1-schnell';

export const PALET = [
  'deep onyx black and polished gold',
  'royal indigo violet and radiant gold',
  'deep sapphire blue and gold',
  'deep ruby crimson and champagne gold',
  'rich espresso brown and ivory cream',
  'deep lapis lazuli blue and bright turquoise',
  'deep amethyst purple and polished silver',
  'burgundy wine red and rose gold',
  'obsidian black and iridescent pearl white',
  'deep magenta plum and rose silver',
  'midnight navy blue and burnished copper',
  'deep emerald green and gold',
];
// the ivory palette is light on the arabesque, petal garden and marble atmospheres (gaya.css .warna-4:is(...))
const TERANG = 'luminous ivory, pearl white and antique gold';
export const terang = (w, s) => w === 4 && [2, 4, 6].includes(s);

export const SUASANA = [
  'a vast desert of rippled sand dunes at dusk under a low glowing sun, a distant elegant mosque silhouette with slender minarets',
  'a starry night sky with the Milky Way and a glowing crescent moon above calm silent hills',
  'an intricate Islamic geometric arabesque of interlaced stars and polygons with inlaid gilded lines, like a palace ceiling',
  'an ocean of light, luminous rolling waves under a radiant horizon, sparkling reflections',
  'a garden of roses and jasmine around a carved marble fountain, petals drifting in soft light',
  'a majestic aurora of flowing ribbons of light over still mountains mirrored in a calm lake',
  'polished luxurious marble with flowing gilded veins, soft light gliding across the stone',
  'ornate pierced Moroccan lanterns glowing in a dark palace hall, soft bokeh lights',
  'elegant abstract flowing ink and smoke swirls like calligraphy brush strokes on rich paper, purely abstract',
  'heavenly clouds lit by rays of light from above, a majestic living sky at golden hour',
];

export const prompt = (w, s) => `Luxurious, opulent background artwork: ${SUASANA[s]}. Colour palette: ${terang(w, s) ? TERANG : PALET[w]}, high contrast, rich jewel tones, gilded highlights, refined and harmonious. Ultra detailed, cinematic lighting, elegant and serene, a calm ${terang(w, s) ? 'lighter' : 'darker'} open area in the centre of the composition. Strictly no people, no animals, no living beings, no faces, no hands, no text, no letters, no writing, no numbers, no logos, no watermark, no frame.`;

async function neuron() {
  const q = 'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){aiInferenceAdaptiveGroups(limit:1000,filter:{date:$d}){sum{totalNeurons}}}}}';
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { a: A.acc, d: new Date().toISOString().slice(0, 10) } }) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(`usage query: ${j.errors[0].message}`);
  return (j.data.viewer.accounts[0]?.aiInferenceAdaptiveGroups ?? []).reduce((n, x) => n + Number(x.sum?.totalNeurons ?? 0), 0);
}

async function lukis(teks) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${MODEL}`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prompt: teks, steps: LANGKAH }), signal: AbortSignal.timeout(120_000) });
  const j = await r.json().catch(() => ({}));
  if (!j.result?.image) { const e = new Error(JSON.stringify(j.errors ?? j).slice(0, 200)); e.status = r.status; throw e; }
  return Buffer.from(j.result.image, 'base64');
}

async function utama() {
  if (!A.acc || !A.email || !A.key) { console.log('akun Cloudflare belum tersedia — tidak ada yang dibuat'); return; }
  const sharp = createRequire(join(process.env.SHARP_DIR || '/tmp/sharp', 'x.js'))('sharp');
  mkdirSync(OUT, { recursive: true });
  const kurang = [];
  for (let s = 0; s < 10; s += 1) for (let w = 0; w < 12; w += 1) if (!existsSync(join(OUT, `${w}-${s}.webp`))) kurang.push([w, s]);
  console.log(`latar yang belum ada: ${kurang.length} dari 120`);
  if (!kurang.length) return;
  let nyata = await neuron();
  const awal = nyata;
  let lokal = 0, sejakBaca = 0, jadi = 0, gagal = 0;
  console.log(`pemakaian nyata hari ini sebelum mulai: ${Math.round(nyata)} neuron · batas ${BATAS} (gratis 10.000)`);
  for (const [w, s] of kurang) {
    if (sejakBaca >= 10) { nyata = Math.max(await neuron().catch(() => nyata), awal + lokal); sejakBaca = 0; }
    const perkiraan = Math.max(nyata + sejakBaca * PER_GAMBAR, awal + lokal);
    if (perkiraan + PER_GAMBAR > BATAS) { console.log(`berhenti di batas gratis: ≈${Math.round(perkiraan)} neuron hari ini — sisanya dilanjutkan besok`); break; }
    try {
      const b = await lukis(prompt(w, s));
      lokal += PER_GAMBAR; sejakBaca += 1;
      const webp = await sharp(b).resize(1024, 1024, { fit: 'cover' }).webp({ quality: 74 }).toBuffer();
      writeFileSync(join(OUT, `${w}-${s}.webp`), webp);
      jadi += 1;
      console.log(`${w}-${s}: ${Math.round(webp.length / 1024)} KB`);
    } catch (e) {
      gagal += 1;
      console.log(`${w}-${s}: gagal (${String(e.message).slice(0, 140)})`);
      if (e.status === 429 || /neuron|limit|quota|allocation/i.test(e.message)) { console.log('jatah harian habis — berhenti'); break; }
      if (gagal >= 6) { console.log('terlalu banyak kegagalan — berhenti'); break; }
    }
  }
  await new Promise((r) => setTimeout(r, 90_000));
  const akhir = await neuron().catch(() => null);
  console.log(`dibuat ${jadi} latar · neuron nyata dipakai ≈ ${akhir === null ? '?' : Math.round(akhir - awal)} · total hari ini ≈ ${akhir === null ? '?' : Math.round(akhir)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
