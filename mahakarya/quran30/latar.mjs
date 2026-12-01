/**
 * Latar indah 30 juz untuk kanvas Al-Qur'an (pemilik, 1 Des 2026: „background indah … gunakan worker AI berbayar di akun
 * lama“). FLUX.2 dev (cadangan klein-9b) di akun Cloudflare LAMA; tanpa makhluk hidup, tanpa tulisan. Rem biaya: berhenti
 * bila pemakaian tambahan melewati BATAS_LATAR neuron (bawaan 400.000 ≈ $4,4); pemakaian NYATA dibaca dari GraphQL.
 * Keluaran: worker/public/quran30/latar/<juz>.webp (1600×900) — dikomit ke GitHub oleh workflow.
 */
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'worker', 'public', 'quran30', 'latar');
const A = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY };
const BATAS = Number(process.env.BATAS_LATAR || 400_000);
const H = { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key };
const sharp = createRequire(join(process.env.SHARP_DIR || '/tmp/sharp', 'x.js'))('sharp');
const TEMA = [
  'golden dawn light over a vast desert of rippled sand dunes, a distant elegant mosque silhouette with slender minarets',
  'a serene Andalusian courtyard garden with a long reflecting pool, orange trees and carved arches at sunset',
  'a starry night sky with the Milky Way above calm desert hills and a glowing crescent moon',
  'turquoise ocean waves at sunrise under soft pastel clouds, rays of light through the clouds',
  'an intricate golden Islamic geometric mosaic dome interior, glowing lanterns, deep blue and gold tiles',
  'misty green mountains with a waterfall valley at early morning, soft sunbeams',
  'a palm oasis with a still pond mirroring a pink and orange sky at dusk',
  'snow covered mountain peaks at blue hour with a clear sky full of stars',
  'a grand marble mosque courtyard at night lit by warm lanterns, polished floor reflections, empty and quiet',
  'endless field of lavender and wildflowers under a dramatic cloudscape with sunbeams',
  'a calm lake at dawn surrounded by autumn forest in red and gold colours, light fog',
  'ornate arabesque gold patterns on deep emerald background, soft bokeh light, elegant and luxurious',
  'aurora over silent fjords and mountains reflected in still water at night',
  'sunlight streaming through tall carved wooden mashrabiya windows into a quiet hall with patterned shadows',
  'terraced green rice fields on hills at sunrise with mist in the valleys',
  'a gentle river winding through a canyon of red sandstone at golden hour',
  'crescent moon rising over a calm sea at twilight, purple and gold sky',
  'a garden of white roses and jasmine with a marble fountain, morning dew, soft light',
  'an old stone mosque with a tall minaret on a hill above the clouds at sunrise',
  'a tropical beach with clear turquoise water and white sand under a radiant sky',
  'blue and white ceramic tiles with intricate floral Islamic patterns, sunlight and soft shadows',
  'a forest of tall cedar trees with light beams through morning fog',
  'golden wheat fields under a sunset sky with long soft clouds',
  'majestic domes and minarets silhouetted against a fiery orange sunset sky',
  'a peaceful mountain lake with crystal clear water and pebbles, pine trees, clear blue sky',
  'the cosmos with colourful nebulae and countless stars, deep space, serene',
  'moonlit desert dunes under a sky full of stars, calm and silent',
  'cherry blossom petals floating over a calm pond with a stone bridge, soft spring light',
  'gentle rain drops on lush green leaves with warm morning light, serene',
  'heavenly clouds lit by golden light rays from above, peaceful and majestic, soft gradients',
];
const PROMPT = (t) => `Breathtaking serene background artwork: ${t}. Ultra detailed, cinematic lighting, harmonious colours, calm and reverent mood, wide composition with soft empty space in the centre. Strictly no people, no animals, no living beings, no faces, no text, no letters, no calligraphy, no logos, no watermark.`;

async function neuron() {
  const q = 'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){aiInferenceAdaptiveGroups(limit:1000,filter:{date:$d}){sum{totalNeurons}}}}}';
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { a: A.acc, d: new Date().toISOString().slice(0, 10) } }) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(`GraphQL: ${j.errors[0].message}`);
  return (j.data.viewer.accounts[0]?.aiInferenceAdaptiveGroups ?? []).reduce((n, x) => n + Number(x.sum?.totalNeurons ?? 0), 0);
}
async function lukis(model, prompt) {
  const f = new FormData();
  f.append('prompt', prompt);
  f.append('width', '1600');
  f.append('height', '912');
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${model}`, { method: 'POST', headers: H, body: f, signal: AbortSignal.timeout(180_000) });
  const j = await r.json().catch(() => ({}));
  if (!j.result?.image) throw new Error(`${model}: ${JSON.stringify(j.errors ?? j).slice(0, 200)}`);
  return Buffer.from(j.result.image, 'base64');
}

mkdirSync(OUT, { recursive: true });
const awal = await neuron();
let pakai = 0;
console.log(`neuron akun lama hari ini sebelum mulai: ${awal} · batas tambahan ${BATAS}`);
for (let j = 1; j <= 30; j += 1) {
  const f = join(OUT, `${j}.webp`);
  if (existsSync(f)) continue;
  if (pakai + 1300 > BATAS) { console.log('batas biaya tercapai — berhenti'); break; }
  const model = pakai + 7600 <= BATAS ? '@cf/black-forest-labs/flux-2-dev' : '@cf/black-forest-labs/flux-2-klein-9b';
  try {
    let b;
    try {
      b = await lukis(model, PROMPT(TEMA[j - 1]));
      pakai += model.includes('dev') ? 7600 : 1300;
    } catch (e) {
      console.log(`juz ${j}: ${e.message} — coba klein-9b`);
      b = await lukis('@cf/black-forest-labs/flux-2-klein-9b', PROMPT(TEMA[j - 1]));
      pakai += 1300;
    }
    const w = await sharp(b).resize(1600, 900, { fit: 'cover' }).webp({ quality: 78 }).toBuffer();
    writeFileSync(f, w);
    console.log(`juz ${j}: ${model.split('/').pop()} · ${Math.round(w.length / 1024)} KB`);
  } catch (e) { console.log(`juz ${j}: GAGAL ${String(e.message).slice(0, 160)}`); }
}
await new Promise((s) => setTimeout(s, 180_000));
const akhir = await neuron().catch(() => null);
if (akhir !== null) console.log(`neuron NYATA dipakai latar: ${akhir - awal} ≈ $${(((akhir - awal) * 0.011) / 1000).toFixed(2)}`);
