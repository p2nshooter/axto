/**
 * Mahakarya FOTO NYATA & HIDUP (pemilik, 30 Nov 2026: „yg nyata dong gambarnya, lihat karya2 yg biasa bagus2“ · „rubah
 * semua gambar mahakaryanya yg di opensea biar lebih nyata dan hidup begitu jg mahakarya yg di axto dan yg sedang d
 * kerjakan, ubah semuanya biar hidup“ · „Ini sudah upgrade“ — akun Cloudflare berbayar, Workers AI tanpa batas harian).
 *
 * Untuk setiap mahakarya yang sudah lahir (seri I & II) dan BELUM terjual:
 *  1. Workers AI (FLUX, REST API Cloudflare) melukis 1 foto utama 1344×832 + 10 foto detail 832×832, fotorealistis,
 *     tanpa teks/logo/watermark. Setiap foto diperiksa (format JPEG/PNG/WebP, ukuran wajar, tidak hitam/kosong).
 *  2. Foto disimpan ke R2 `axto-nft-data/foto/<jalur>/<nn>-utama0.jpg` & `<nn>-lembar<i>.jpg` (dilayani worker di
 *     `https://axto.io/<jalur>/foto/<berkas>` dengan CORS untuk kanvas pemutar).
 *  3. Pratinjau PNG dipotret ulang dari pemutar foto asli (Chromium, foto dilayani lokal) → `<jalur>/karya/<nn>.png`.
 *  4. Rekaman karya diperbarui: `foto` + `versi: 2` (URL metadata membawa `?v=2`, jadi OpenSea mengambil gambar baru),
 *     indeks ikut. Karya yang sudah terjual TIDAK diubah (milik pembeli).
 *
 * ENV: CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID, [FOTO_SERI="1,2"], [FOTO_MAKS] (karya per putaran),
 *      [FOTO_ULANG=1] (lukis ulang walau sudah berfoto), [FOTO_PARALEL] (panggilan AI bersamaan, bawaan 4)
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JUMLAH, mahakarya, nomor, jalurSeri, SUBJEK2, SERI, DAFTAR_SERI } from '../engine/src/mahakarya.js';
import { buatSumberBebas } from './sumber-bebas.mjs';
import { narasi6 } from './narasi6.mjs';
import { izinAI, akunAI, hdrAI } from './jatah-ai.mjs';

const run = promisify(execFile);
/**
 * Versi 3 (pemilik, 1 Des 2026: „sy berharap karya mahakarya sangat memuaskan dan jgn mengecewakan“): 24 foto detail per
 * karya, SEMUANYA dari adegan karya itu sendiri (sudut pandang berbeda), agar menyelam ke kanvas terasa masuk ke dunia
 * lukisannya — bukan foto acak yang berulang.
 */
export const LEMBAR = 24;
export const VERSI_FOTO = 3;
/**
 * Uji nyata 30 Nov 2026 (foto-uji.yml, adegan & seed sama): klein-4b macet sampai batas 170 dtk, klein-9b 14 dtk, flux-2-dev
 * 17 dtk. Foto utama memakai FLUX.2 dev (mutu tertinggi), foto detail klein-9b; klein-4b & schnell hanya cadangan.
 */
export const MODEL_DEV = '@cf/black-forest-labs/flux-2-dev';
export const MODEL_UTAMA = '@cf/black-forest-labs/flux-2-klein-4b';
export const MODEL_CADANGAN = '@cf/black-forest-labs/flux-1-schnell';
/** Cadangan kedua bermutu sama (ukuran bebas). Log nyata 30 Nov 2026: klein-4b sesekali gagal; schnell menolak `seed`. */
export const MODEL_CADANGAN_9B = '@cf/black-forest-labs/flux-2-klein-9b';
const LARANG = 'photorealistic, ultra detailed, sharp focus, natural colors, award-winning photography, no text, no letters, no logo, no watermark, no brand names, no signature';

// ── Seri I: satu adegan foto nyata untuk setiap judul (pemilik: „yg nyata … lihat karya2 yg biasa bagus2“) ──
export const ADEGAN1 = {
  1: 'a cloud of brilliantly colored powder exploding in mid-air in warm sunlight, frozen by high-speed photography, every grain visible',
  2: 'a lush botanical garden in full bloom at golden hour, flowers of every color, dew drops glistening, butterflies, soft mist',
  3: 'a vivid green and violet aurora borealis dancing over snowy mountains reflected in a perfectly still lake at night',
  4: 'long-exposure ribbons of colored light swirling above a grand concert hall with a full orchestra playing on stage',
  5: 'an endless field of tulips and cherry blossom trees stretching to the horizon at sunrise, gentle haze',
  6: 'a monumental folded white stone sculpture in a vast plaza, dramatic sunlight casting long geometric shadows',
  7: 'a colossal quartz crystal statue inside a cathedral-like cavern, shafts of light refracting into rainbows',
  8: 'a flowing white marble sculpture of crashing ocean waves in a sunlit museum hall',
  9: 'a polished bronze sculpture of interlocking spheres on a hilltop under a sky full of stars and the Milky Way',
  10: 'a cathedral interior built entirely of stained glass, beams of colored light falling across the nave',
  11: 'a vibrant coral reef teeming with thousands of tropical fish, sun rays piercing turquoise water',
  12: 'a misty tropical rainforest at first light, light rays through the canopy, a waterfall and hornbills',
  13: 'thousands of migrating cranes flying in formation over golden tundra at sunset',
  14: 'an erupting volcano beside an emerald crater lake at night, glowing lava rivers under a starry sky',
  15: 'aerial view of a tropical archipelago with turquoise lagoons, limestone islands and coral reefs, Raja Ampat',
  16: 'macro photograph of an intricate mechanical watch movement, gears, rubies and blued screws in warm light',
  17: 'an antique brass orrery with glowing planets in a dim wood-paneled library, warm candle light',
  18: 'a spiral galaxy formed by thousands of golden clock gears floating in deep space, nebula colors',
  19: 'a monumental stone sundial in a desert plaza at noon, razor sharp shadows, deep blue sky',
  20: 'a giant brass pendulum swinging inside a domed marble hall above patterns drawn in fine sand',
  21: 'a collection of vintage postage stamps showing harbors and sailing ships spread on an antique wooden desk, macro',
  22: 'an open antique stamp album filled with colorful vintage postage stamps beside a magnifying glass and world map',
  23: 'a vintage propeller mail plane flying over tropical clouds above the equator at sunset',
  24: 'macro photograph of perforated edges of colorful vintage postage stamps glowing in dawn light',
  25: 'a wooden box overflowing with old unsent letters, wax seals and colorful vintage stamps, soft window light',
  26: 'a majestic golden Garuda sculpture with outstretched wings rising above Balinese temple gates at sunrise',
  27: 'a long Chinese silk dragon lantern floating over a winding river at night, reflections and festival lights',
  28: 'a phoenix sculpture made of glowing embers and fire rising into the night sky, sparks everywhere',
  29: 'a giant sea creature silhouette beneath thousands of floating paper lanterns on a calm sea at night',
  30: 'a mythical qilin statue in a moonlit orchard of blossoming peach trees, soft mist and lantern glow',
  31: 'an Islamic arabesque carved ceiling glowing with golden light inside a grand mosque, intricate geometric patterns',
  32: 'a courtyard garden of an Andalusian palace at night with geometric tiles, fountains and a sky full of stars',
  33: 'a mosque mihrab decorated with turquoise mosaic tiles in soft dawn light, intricate geometric patterns',
  34: 'intricate Islamic geometric star patterns in carved wood and colored tiles, symmetric, warm light',
  35: 'many white domes and arches of an Andalusian mosque-cathedral interior with red and white striped arches',
  36: 'a neon-lit futuristic Asian city street during a monsoon downpour at night, reflections on wet asphalt',
  37: 'a futuristic city skyline at dusk with countless glowing windows, flying vehicles and light trails',
  38: 'aerial night view of a megacity grid glowing like a circuit board, light trails on every road',
  39: 'rain falling on a chrome-lined futuristic avenue at night, neon reflections, people with umbrellas',
  40: 'a futuristic harbor at night with holographic light displays over ships and calm water',
  41: 'a grand white staircase rising into the sky toward a floating sea suspended among clouds, surreal',
  42: 'a giant antique clock melting into soft clouds above a calm landscape at sunrise, dreamlike',
  43: 'an orchard of trees bearing glowing glass moons at twilight, surreal, soft reflections',
  44: 'a vast desert of liquid mirror dunes reflecting a pink and orange sky, surreal',
  45: 'a humpback whale swimming through a starry night sky above a quiet seaside village, surreal and magical',
  46: 'Borobudur temple at sunrise with mist over the jungle and long-exposure light trails circling the stupas',
  47: 'an ancient Silk Road caravanserai with camels, lanterns and colorful mosaic walls at dusk',
  48: 'a Renaissance cathedral ceiling fresco viewed from below, golden light, intricate detail',
  49: 'an ancient library with towering bookshelves, ladders and beams of sunlight through dusty air',
  50: 'an old spice market in a harbor town with heaps of colorful spices, wooden ships at the dock, warm sunlight',
};

// Seri I — 10 sudut detail per tema (foto petak saat diperbesar)
const DETAIL1 = {
  'living-art': ['ink drops blooming in water', 'macro of a flower petal with dew', 'colored smoke swirls on black', 'a butterfly wing macro', 'paint pigments mixing', 'soap bubble iridescence macro', 'a peacock feather macro', 'light refracting through a prism', 'a dandelion seed head backlit', 'liquid gold and blue marbling'],
  sculpture: ['a classical marble bust in a museum', 'a bronze statue detail', 'a modern steel sculpture in a park', 'carved wooden relief', 'a glass sculpture in light', 'stone carving texture macro', 'a museum gallery of sculptures', 'a terracotta figure', 'an origami-like metal sculpture', 'a sculptor\'s chisel on marble'],
  planet: ['a sea turtle swimming over coral', 'a snow leopard on a rocky cliff', 'a misty mountain valley', 'an orangutan in the rainforest', 'a lavender field at sunset', 'a whale breaching', 'a desert dune landscape', 'a kingfisher catching a fish', 'a glacier lagoon with icebergs', 'a herd of elephants at a waterhole'],
  timepiece: ['an antique pocket watch open', 'a grandfather clock face', 'an hourglass with golden sand', 'watch gears macro', 'a sundial in a garden', 'an astronomical clock tower', 'a skeleton watch on a wrist', 'a vintage alarm clock', 'a cuckoo clock', 'a ship chronometer in a wooden box'],
  stamp: ['a vintage stamp showing a sailing ship', 'a stamp of a tropical bird', 'a stamp of a mountain landscape', 'a stamp of a steam train', 'a stamp of flowers', 'a stack of postmarked envelopes', 'tweezers holding a rare stamp', 'a stamp of a lighthouse', 'a stamp of an airplane', 'a sheet of colorful stamps'],
  mythic: ['a dragon sculpture on a temple roof', 'a carved Garuda statue', 'a phoenix embroidery in gold thread', 'a lion dance costume at a festival', 'a stone guardian statue', 'a winged horse sculpture', 'a sea serpent wood carving', 'a qilin bronze statue', 'a griffin stone carving', 'a temple festival with dragon lanterns'],
  calligraphy: ['geometric tile mosaic close-up', 'a carved wooden mashrabiya screen', 'a mosque dome interior', 'a turquoise tiled archway', 'muqarnas ceiling detail', 'a brass lantern with star patterns', 'a courtyard fountain with tiles', 'marble inlay patterns', 'a minaret at sunset', 'stained glass with geometric stars'],
  cyberpunk: ['a neon-lit alley in the rain', 'a futuristic train at a night station', 'a street food stall under neon signs', 'reflections in a wet street', 'a rooftop view of glowing towers', 'a futuristic motorbike at night', 'holographic billboards', 'a crowded night market', 'a glass skyscraper at night', 'a drone flying between buildings'],
  surreal: ['a floating island with a waterfall', 'a door standing alone in a desert', 'a giant moon over a calm sea', 'a tree growing upside down', 'clouds inside a glass room', 'a boat sailing on clouds', 'a staircase into the sea', 'a field of floating lanterns', 'a giant seashell in a forest', 'a mirror lake reflecting two suns'],
  historical: ['an ancient temple relief carving', 'an old illuminated manuscript', 'a Roman mosaic floor', 'a medieval castle at dawn', 'an ancient sailing ship replica', 'a pyramid at sunrise', 'a historic bazaar arch', 'an antique map and compass', 'stone stupas at a temple', 'a museum of ancient artifacts'],
};

// ── Seri II: kendaraan nyata — satu bentuk tunggal per subjek & panggung per keluarga ──
export const TUNGGAL2 = ['jetliner', 'propeller plane', 'fighter jet', 'glider', 'seaplane', 'helicopter', 'drone', 'hot-air balloon', 'airship', 'parachute', 'kite', 'rocket', 'flying saucer', 'satellite', 'space shuttle',
  'ocean liner', 'cargo ship', 'traditional Indonesian pinisi wooden sailing schooner', 'speedboat', 'fishing boat', 'passenger ferry', 'tanker ship', 'canoe', 'Venetian gondola', 'jet ski', 'hovercraft', 'submarine', 'sailing yacht',
  'car', 'race car', 'vintage car', 'taxi', 'police car', 'ambulance', 'bus', 'truck', 'fire engine', 'monster truck', 'tractor', 'excavator', 'bulldozer',
  'motorcycle', 'scooter', 'bicycle', 'Indonesian becak (three-wheeled pedal rickshaw)', 'Jakarta bajaj (small three-wheeled auto rickshaw)', 'passenger train', 'steam locomotive', 'high-speed bullet train', 'cable car'];
const PANGGUNG = {
  pesawat: ['flying above the clouds at sunset', 'lined up on an airport apron at dawn'],
  rotor: ['hovering over a city skyline', 'flying over green mountains'],
  udara: ['in a clear sky over a valley at sunrise', 'above a colorful festival field'],
  antariksa: ['in orbit above Earth', 'at a spaceport launch pad at night'],
  kapal: ['on a calm turquoise sea', 'in a busy harbor at golden hour'],
  mobil: ['on a coastal highway', 'on a city street at dusk'],
  roda2: ['on a busy Jakarta street', 'on a scenic countryside road'],
  rel: ['crossing a bridge through mountains', 'arriving at a grand station'],
};
const ERA2 = ['a classic vintage {x} from the 1950s', 'a modern {x}', 'a futuristic concept {x} from the year 2100', 'a {x} in dramatic motion {p}', 'a {x} at night with glowing lights', 'a {x} in heavy rain', 'close-up details of a {x}', 'a colorful custom-painted {x} {p}', 'a {x} in a snowy landscape', 'a pristine {x} in a museum hall',
  'a 1920s antique {x}', 'a luxury {x} with elegant details', 'a rugged heavy-duty {x}', 'a tiny compact {x}', 'a gigantic {x}', 'a racing {x} at full speed', 'an electric {x} charging at dusk', 'a {x} seen from directly above', 'a {x} in golden sunset light {p}', 'a {x} in dense fog', 'the cockpit or control panel of a {x}', 'a row of different {x}s side by side', 'a {x} reflected in still water', 'a hand-built prototype {x} in a workshop'];
const KERUMUNAN = {
  pesawat: 'hundreds of different {xs} of every era, model and color filling a vast airfield and the sky above it',
  rotor: 'hundreds of different {xs} of every model and color flying over a huge modern city',
  udara: 'hundreds of different colorful {xs} filling the sky over a wide valley at sunrise',
  antariksa: 'dozens of different {xs} of every era and design at a giant spaceport, Earth and stars above',
  kapal: 'hundreds of different {xs} of every era, size and color in a vast harbor and open sea',
  mobil: 'hundreds of different {xs} of every era, model and color, from classic to futuristic, on a giant highway interchange',
  roda2: 'hundreds of different {xs} of every model and color on a wide busy street',
  rel: 'dozens of different {xs} of every era, from steam to futuristic maglev, in a huge rail yard',
};
const jamak = (x) => (/(s|sh|ch)$/.test(x) ? `${x}es` : /y$/.test(x) && !/(ay|ey|oy)$/.test(x) ? `${x.slice(0, -1)}ies` : `${x}s`);

/** 24 sudut pandang per jenis dunia — setiap foto detail tetap di dalam adegan karya. */
const SUDUT = {
  darat: ['an extreme close-up macro of its most beautiful detail', 'a close-up of the main subject', 'another subject from the same place', 'the same place seen from a low angle', 'a breathtaking aerial view of the same place', 'the same place in warm golden-hour light', 'the same place in soft morning mist', 'the same place at blue hour', 'a dramatic moment of motion in the same place', 'a quiet intimate detail of the same place', 'a wide panoramic view of the same place', 'a fine texture close-up from the same place', 'a symmetrical composition of the same place', 'the main subject backlit with glowing rim light', 'a detail with shallow depth of field and creamy bokeh', 'reflections of the same place in water or glass', 'the whole place seen from far away', 'the most vivid colorful detail of the same place', 'a minimalist composition with negative space in the same place', 'light rays streaming through the same place', 'a playful candid moment in the same place', 'the same place just after rain with glistening drops', 'a top-down view of the same place', 'an elegant portrait-style close-up of one element of the same place'],
  laut: ['an extreme close-up macro of its most beautiful detail', 'a close-up of the main creature', 'another sea creature living in the same place', 'the view from below toward the shimmering surface', 'a wide view of the same underwater landscape', 'a school of fish passing through the same place', 'sun rays streaming through the water', 'a glowing bioluminescent detail', 'sand, shells and corals on the sea floor of the same place', 'a sea turtle or ray gliding past', 'silver bubbles rising toward the light', 'a silhouette against the bright surface', 'a fine texture close-up of scales, skin or coral', 'coral polyps in macro', 'swaying kelp and sea grass', 'a colorful nudibranch on the reef', 'a minimalist deep-blue composition', 'a playful moment of marine life', 'the main subject in crystal-clear turquoise water', 'a dramatic encounter in open water', 'a quiet intimate detail of the reef', 'a split view above and below the waterline', 'the same place at twilight with deep colors', 'an elegant portrait of one creature'],
  kosmos: ['an extreme close-up of glowing gas filaments', 'a dense star cluster in the same region', 'a wide starfield around the main subject', 'the main subject with a planet in the foreground', 'the most colorful region of the scene', 'a bright star with sharp diffraction spikes', 'dark dust lanes in silhouette', 'the glowing core in detail', 'the same region in infrared colors', 'a comet passing through the scene', 'a cratered moon surface with the scene in the sky', 'a dramatic burst of light', 'delicate wisps and shock fronts', 'a deep field of distant galaxies behind the scene', 'the scene as seen from the surface of an alien world', 'a symmetrical composition of the main subject', 'a fine texture close-up of gas and dust', 'a minimalist composition with deep black space', 'a vivid magenta and teal region', 'the main subject at the edge of the frame with vast space', 'a slow sweeping panorama of the region', 'twin stars illuminating clouds of gas', 'a golden glowing ring of light', 'an elegant close portrait of the main subject'],
};
const dunia = (seri) => (seri === 4 ? 'laut' : seri === 5 ? 'kosmos' : 'darat');

/** Deskripsi bahasa Inggris untuk karya yang lahir langsung sebagai foto (seri II–V). */
export function deskripsiFoto(seri, n) {
  const m = mahakarya(n, seri);
  if (seri >= 6) {
    const dari = String(m.adegan).startsWith('flagship:')
      ? 'a flagship portrait series from the AXTO creator\'s own artworks, re-imagined in a new costume and world'
      : 'real NASA photographs (public domain)';
    return `${m.en} — ${SERI[seri].judul}, ${m.tema.en}. A living canvas of 100,000 tiles built from ${dari}. From afar the tiles form one picture; zoom in and every tile comes alive. Narrated in English, Indonesian and Arabic. The camera tours the canvas on its own — pause, zoom, pan and switch the sound and narration on or off.`;
  }
  const isi = m.adegan ?? `${m.en.replace(/^A Hundred Thousand /, '').toLowerCase()}${/every kind/i.test(m.en) ? '' : ' of every era, model and color'}`;
  return `${m.en} — ${SERI[seri].judul}, ${m.tema.en}. A photoreal living canvas of 100,000 tiles: ${isi}. From afar the tiles form one breathtaking picture; zoom in and every tile comes alive. The camera tours the canvas on its own — pause, zoom, pan and switch the sound on or off.`;
}

/** Prompt foto untuk satu karya: jenis 'utama' (i=0) atau 'lembar' (i=0..9). Deterministik (bisa diuji). */
export function promptFoto(seri, n, jenis = 'utama', i = 0) {
  const m = mahakarya(n, seri);
  if (!m) throw new Error(`karya ${seri}/${n} tidak ada`);
  if (m.adegan) {
    // seri III–V: adegan dari engine/src/mahakarya-seri.js; 24 sudut dari adegan yang sama
    if (jenis === 'utama') return `Breathtaking wide cinematic photograph: ${m.adegan}. ${LARANG}`;
    const su = SUDUT[dunia(seri)];
    return `Photograph from the same world as "${m.en}" (${m.adegan}): ${su[i % su.length]}. ${LARANG}`;
  }
  if (seri === 1) {
    if (jenis === 'utama') return `Breathtaking wide cinematic photograph: ${ADEGAN1[n]}. ${LARANG}`;
    const su = SUDUT.darat;
    return `Photograph from the same world as "${m.en}" (${ADEGAN1[n]}): ${su[i % su.length]}. ${LARANG}`;
  }
  const kel = SUBJEK2[n - 1][2];
  const x = TUNGGAL2[n - 1];
  const p = PANGGUNG[kel] ?? PANGGUNG.mobil;
  if (jenis === 'utama') {
    const xs = n === 29 ? 'cars of every kind (sedans, sports cars, SUVs, classics, electric and futuristic concept cars)' : jamak(x.replace(/ \(.*\)$/, ''));
    return `Epic aerial cinematic photograph of ${KERUMUNAN[kel].replace('{xs}', xs)}, golden hour light. ${LARANG}`;
  }
  const varian = n === 29 ? ['a classic 1960s sports car', 'a modern family sedan', 'a futuristic electric concept car', 'an off-road SUV in desert dust', 'a luxury convertible on a coastal road', 'a hypercar at night with glowing lights', 'a compact city car in the rain', 'a 1930s vintage roadster', 'a flying car concept above a city', 'a solar-powered car of the future'] : null;
  const varian2 = varian ? [...varian, 'a 1950s American classic car', 'a tiny city microcar', 'a rally car jumping over a crest', 'an elegant limousine', 'a pickup truck on a farm road', 'a retro camper van', 'a Formula-style race car', 'a police interceptor concept', 'a desert dune buggy', 'an armored luxury SUV', 'a convertible on a mountain pass', 'a car show line-up of different cars', 'a driverless pod car of the future', 'a restored muscle car'] : null;
  const isi = varian2 ? `${varian2[i % varian2.length]} ${p[i % 2]}` : ERA2[i % ERA2.length].replace('{x}', x).replace('{p}', p[i % 2]);
  return `Professional photograph of ${isi}. ${LARANG}`;
}

// ── Cloudflare: Workers AI (REST) & R2 (wrangler) ──
export const jatahHabis = (t) => /\b4006\b|daily free allocation|neurons/i.test(String(t));

/** Jenis berkas dari byte awal; null bila bukan gambar. */
export function jenisGambar(b) {
  if (b?.length > 3 && b[0] === 0xff && b[1] === 0xd8) return ['image/jpeg', 'jpg'];
  if (b?.length > 8 && b[0] === 0x89 && b[1] === 0x50) return ['image/png', 'png'];
  if (b?.length > 12 && b.toString('latin1', 8, 12) === 'WEBP') return ['image/webp', 'webp'];
  return null;
}

async function aiRest(model, fields, multipart) {
  await izinAI(model); // pengaman biaya: hanya jatah gratis harian (jatah-ai.mjs) — lewat batas = galat 4006, mesin berhenti rapi
  const A = akunAI();
  const url = `https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${model}`;
  let init;
  if (multipart) {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) f.append(k, String(v));
    init = { method: 'POST', headers: hdrAI(A), body: f };
  } else init = { method: 'POST', headers: { ...hdrAI(A), 'content-type': 'application/json' }, body: JSON.stringify(fields) };
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ }
  if (!r.ok || !j?.success || !j?.result?.image) throw Object.assign(new Error(`${model} ${r.status}: ${t.slice(0, 240)}`), { status: r.status });
  return Buffer.from(j.result.image, 'base64');
}

/** Lukis satu foto: FLUX.2 klein (ukuran bebas) → cadangan FLUX.1 schnell. Gambar hitam/kecil ditolak. */
export async function lukis(prompt, { w, h, seed, ai = aiRest, jeda = 2500, utama = false } = {}) {
  const galat = [];
  // klein-4b ×3 (jeda bertambah) → klein-9b ×2 → schnell ×1 (schnell: tanpa seed/ukuran — skemanya menolak keduanya)
  const urutan = utama
    ? [[MODEL_DEV, true], [MODEL_DEV, true], [MODEL_CADANGAN_9B, true], [MODEL_CADANGAN_9B, true], [MODEL_UTAMA, true], [MODEL_CADANGAN, false]]
    : [[MODEL_CADANGAN_9B, true], [MODEL_CADANGAN_9B, true], [MODEL_DEV, true], [MODEL_UTAMA, true], [MODEL_CADANGAN, false]];
  for (let i = 0; i < urutan.length; i += 1) {
    const [model, multipart] = urutan[i];
    try {
      const b = multipart ? await ai(model, { prompt, width: w, height: h, seed }, true) : await ai(model, { prompt, steps: 8 }, false);
      const jenis = jenisGambar(b);
      if (!jenis) { galat.push(`${model}: bukan gambar`); continue; }
      if (b.length < 40_000) { galat.push(`${model}: gambar terlalu kecil/kosong (${b.length} B)`); continue; }
      return { bytes: b, type: jenis[0], ext: jenis[1], model };
    } catch (e) {
      const m = String(e.message);
      galat.push(m.slice(0, 160));
      if (jatahHabis(m)) throw e;
      await new Promise((r) => setTimeout(r, jeda * (i + 1)));
    }
  }
  throw new Error(galat.join(' | ') || 'gagal melukis');
}

const B = 'axto-nft-data';
const tmp = mkdtempSync(join(tmpdir(), 'axto-foto-'));
let seq = 0;
async function wr(args) {
  for (let coba = 0; ; coba += 1) {
    try { return await run('npx', ['--yes', 'wrangler@4.156.1', ...args, '--remote'], { maxBuffer: 64 << 20 }); } catch (e) {
      if (coba >= 3) throw e;
      await new Promise((r) => setTimeout(r, 2000 * (coba + 1)));
    }
  }
}
export const realR2 = {
  async get(key) {
    const f = join(tmp, `g${seq += 1}`);
    try { await run('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'get', `${B}/${key}`, '--file', f, '--remote'], { maxBuffer: 64 << 20 }); return readFileSync(f); } catch { return null; }
  },
  async put(key, data, type) {
    const f = join(tmp, `p${seq += 1}`);
    writeFileSync(f, data);
    await wr(['r2', 'object', 'put', `${B}/${key}`, '--file', f, '--content-type', type, '--cache-control', 'public, max-age=86400']);
  },
};

/** Batas paralel sederhana. */
function batas(n) {
  let aktif = 0; const antre = [];
  const lepas = () => { aktif -= 1; if (antre.length) antre.shift()(); };
  return async (fn) => {
    if (aktif >= n) await new Promise((r) => antre.push(r));
    aktif += 1;
    try { return await fn(); } finally { lepas(); }
  };
}

/**
 * Kompres ke JPEG mutu tinggi di Chromium (tanpa paket baru) — R2 tetap ringan (pemilik: „supaya R2 nya … lebih ringan“):
 * PNG AI ±1 MB → JPEG ±150–250 KB, sisi terpanjang `maks` px. Gagal → berkas asli dipakai.
 */
export async function kompres(page, bytes, type, { maks = 1344, mutu = 0.86 } = {}) {
  try {
    const out = await page.evaluate(async ({ b64, type: t, maks: m, mutu: q }) => {
      const blob = await (await fetch(`data:${t};base64,${b64}`)).blob();
      const bmp = await createImageBitmap(blob);
      const sk = Math.min(1, m / Math.max(bmp.width, bmp.height));
      const c = new OffscreenCanvas(Math.round(bmp.width * sk), Math.round(bmp.height * sk));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const j = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer());
      let bin = '';
      for (let i = 0; i < j.length; i += 0x8000) bin += String.fromCharCode(...j.subarray(i, i + 0x8000));
      return btoa(bin);
    }, { b64: Buffer.from(bytes).toString('base64'), type, maks, mutu });
    const jpg = Buffer.from(out, 'base64');
    return jpg.length > 20_000 && jpg[0] === 0xff ? { bytes: jpg, type: 'image/jpeg', ext: 'jpg' } : null;
  } catch { return null; }
}

/** Potret pratinjau dari pemutar foto asli; foto dilayani lokal (tanpa menunggu deploy worker). */
export async function potretFoto(page, k, berkas, pratinjau) {
  const J = jalurSeri(k.seri ?? 1);
  const pola = `https://axto.io/${J}/foto/**`;
  await page.route(pola, (r) => {
    const nama = r.request().url().split('/').pop().split('?')[0];
    const f = berkas[nama];
    return f ? r.fulfill({ status: 200, contentType: f.type, body: f.bytes, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, body: '' });
  });
  try { return await pratinjau(page, k); } finally { await page.unroute(pola); }
}

export async function jalankan({ r2 = realR2, browser, seriList = String(process.env.FOTO_SERI || DAFTAR_SERI.join(',')).split(',').map(Number).filter((x) => DAFTAR_SERI.includes(x)), maks = Number(process.env.FOTO_MAKS || JUMLAH * DAFTAR_SERI.length), ulang = process.env.FOTO_ULANG === '1', hanyaBaru = process.env.FOTO_HANYA_BARU === '1', paralel = Number(process.env.FOTO_PARALEL || 4), menit = Number(process.env.FOTO_MENIT || 150), ai, log = console.log } = {}) {
  const { pratinjau } = await import('./mutu.mjs');
  const t0 = Date.now();
  const kuota = batas(Math.max(1, paralel));
  const bebas = buatSumberBebas({ r2, log }); // Seri VI: tanpa AI berbayar (NASA domain publik + flagship dalam kuota gratis)
  const ringkas = (s) => process.env.GITHUB_STEP_SUMMARY && writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`, { flag: 'a' });
  const hasil = { selesai: [], lewati: [], gagal: [] };
  const page = await browser.newPage();
  const halKompres = await browser.newPage();
  let kunciPotret = Promise.resolve();
  const potret = (fn) => { const p = kunciPotret.then(fn, fn); kunciPotret = p.catch(() => {}); return p; };
  let dikerjakan = 0;

  for (const seri of seriList) {
    const J = jalurSeri(seri);
    const indeksBuf = await r2.get(`${J}/indeks.json`);
    const indeks = indeksBuf ? JSON.parse(indeksBuf.toString('utf8')) : { karya: {} };
    indeks.karya ??= {};
    const cfgBuf = await r2.get(`cfg/${J}-8453.json`);
    const cfg = cfgBuf ? JSON.parse(cfgBuf.toString('utf8')) : {};
    let kunciIndeks = Promise.resolve();
    const simpanIndeks = () => { kunciIndeks = kunciIndeks.then(() => r2.put(`${J}/indeks.json`, JSON.stringify(indeks), 'application/json')).catch((e) => log(`indeks: ${e.message}`)); return kunciIndeks; };

    // seri I: karya yang sudah lahir & dicetak diganti fotonya; seri II–V: ke-50 karya lahir langsung sebagai foto nyata
    // (pemilik, 1 Des 2026: „skrg bikin lg yg lebih realistis untuk opensea“)
    const nomorLahir = seri === 1 ? Object.keys(indeks.karya).map(Number).filter((n) => n >= 1 && n <= JUMLAH).sort((a, b) => a - b) : Array.from({ length: JUMLAH }, (_, i) => i + 1);
    const kerja = [];
    for (const n of nomorLahir) {
      if (cfg.terjual?.[n]) { hasil.lewati.push(`${seri}/${n} terjual`); continue; }
      if (!ulang && Number(indeks.karya[n]?.versi) >= VERSI_FOTO) continue;
      // hemat (pemilik, 1 Des 2026: „jgn make biaya“ → „terusin produksinya“): hanya karya yang BELUM lahir, yang sudah
      // berfoto tidak dilukis ulang
      if (hanyaBaru && indeks.karya[n]?.foto) continue;
      kerja.push(n);
    }
    log(`Seri ${seri}: ${nomorLahir.length} karya lahir, ${kerja.length} perlu foto nyata.`);

    // Seri VI: jatah AI gratis harian habis → karya flagship sisanya menunggu besok, karya foto NASA (tanpa AI) tetap jalan
    let aiHabis = false;
    async function satu(n) {
      if (dikerjakan >= maks) return;
      const m = mahakarya(n, seri);
      if (aiHabis && String(m.adegan).startsWith('flagship:')) { hasil.lewati.push(`${seri}/${n} jatah AI gratis hari ini habis`); return; }
      dikerjakan += 1;
      if (Date.now() - t0 > menit * 60_000) { hasil.lewati.push(`${seri}/${n} waktu habis`); return; }
      try {
        const kb = await r2.get(`${J}/karya/${nomor(n)}.json`);
        if (!kb && seri === 1) throw new Error('rekaman karya tidak ada');
        const k0 = kb ? JSON.parse(kb.toString('utf8')) : {};
        // bahasa Inggris saja (pemilik, 1 Des 2026); karya baru mendapat deskripsi & teknik sendiri
        const { deskripsi_id: _id, ...k1 } = k0;
        const k = { n, seri, en: m.en, tema: m.tema.key, teknik: 'Photoreal living canvas', deskripsi_en: k1.deskripsi_en ?? deskripsiFoto(seri, n), ...k1, palet: k1.palet ?? [] };
        const benih = seri * 100_000 + n * 100;
        const tugas = [{ jenis: 'utama', i: 0, w: 1344, h: 832 }, ...Array.from({ length: LEMBAR }, (_, i) => ({ jenis: 'lembar', i, w: 832, h: 832 }))];
        const berkas = {};
        const model = new Set();
        const kredit = [];
        const gagalFoto = [];
        await Promise.all(tugas.map(async (t) => {
          try {
            const f0 = seri >= 6
              ? await bebas(m.adegan, n, t.jenis, t.i)
              : await kuota(() => lukis(promptFoto(seri, n, t.jenis, t.i), { w: t.w, h: t.h, seed: benih + (t.jenis === 'utama' ? 0 : t.i + 1), ai, utama: t.jenis === 'utama' }));
            if (f0.kredit) kredit.push(f0.kredit);
            const kecil = await kompres(halKompres, f0.bytes, f0.type, { maks: t.jenis === 'utama' ? 1600 : 1024 });
            const f = kecil ? { ...f0, ...kecil } : f0;
            const nama = `${nomor(n)}-${t.jenis}${t.i}.${f.ext}`;
            await r2.put(`foto/${J}/${nama}`, f.bytes, f.type);
            berkas[nama] = f;
            model.add(f.model);
          } catch (e) {
            if (jatahHabis(e.message)) throw e;
            gagalFoto.push(`${t.jenis}${t.i}: ${String(e.message).slice(0, 200)}`);
          }
        }));
        // foto utama wajib; foto detail boleh kurang 1–2 (karya tetap hidup & tetap berbeda per petak)
        if (!Object.keys(berkas).some((x) => x.includes('-utama0.'))) throw new Error(`foto utama gagal: ${gagalFoto.join(' ; ').slice(0, 400)}`);
        if (Object.keys(berkas).length < LEMBAR - 3) throw new Error(`foto detail terlalu sedikit (${Object.keys(berkas).length - 1}/${LEMBAR}): ${gagalFoto.join(' ; ').slice(0, 400)}`);
        if (gagalFoto.length) log(`  seri ${seri} #${n}: ${gagalFoto.length} foto detail dilewati — ${gagalFoto[0]}`);
        const utama = Object.keys(berkas).find((x) => x.includes('-utama0.'));
        const lembar = Array.from({ length: LEMBAR }, (_, i) => Object.keys(berkas).find((x) => x.startsWith(`${nomor(n)}-lembar${i}.`))).filter(Boolean);
        const baru = { ...k, seri, versi: VERSI_FOTO, foto: { utama, lembar, grid: 1, model: [...model], dibuat: new Date().toISOString() }, ...(seri >= 6 ? { narasi: narasi6(n), kredit: kredit.slice(0, 30) } : {}) };
        const png = await potret(() => potretFoto(page, baru, berkas, pratinjau));
        if (!png || png.length < 50_000) throw new Error(`pratinjau kosong (${png?.length ?? 0} B)`);
        const pk = await kompres(halKompres, png, 'image/png', { maks: 1600, mutu: 0.9 }); // pratinjau OpenSea, R2 ringan
        await r2.put(`${J}/karya/${nomor(n)}.png`, pk?.bytes ?? png, pk?.type ?? 'image/png');
        await r2.put(`${J}/karya/${nomor(n)}.json`, JSON.stringify(baru), 'application/json');
        indeks.karya[n] = { ...indeks.karya[n], en: m.en, versi: VERSI_FOTO, foto: true, dibuat: indeks.karya[n]?.dibuat ?? baru.foto.dibuat };
        await simpanIndeks();
        hasil.selesai.push(`${seri}/${n}`);
        log(`✓ seri ${seri} #${n} "${m.en}": ${Object.keys(berkas).length} foto nyata (${[...model].join(', ')})`);
        ringkas(`- ✅ Seri ${seri} #${n} **${m.en}** — ${Object.keys(berkas).length} foto`);
      } catch (e) {
        hasil.gagal.push({ karya: `${seri}/${n}`, alasan: String(e.message).slice(0, 240) });
        log(`✗ seri ${seri} #${n}: ${String(e.message).slice(0, 240)}`);
        ringkas(`- ❌ Seri ${seri} #${n} ${m.en}: ${String(e.message).slice(0, 160)}`);
        if (jatahHabis(e.message)) { if (seri >= 6) { aiHabis = true; return; } throw e; }
      }
    }
    // dua karya bersamaan; foto di dalamnya berbagi kuota panggilan AI
    const sisa = [...kerja];
    await Promise.all(Array.from({ length: 2 }, async () => { while (sisa.length) await satu(sisa.shift()); }));
    await kunciIndeks;
  }
  await page.close();
  await halKompres.close();
  await r2.put(seriList.length === 1 ? `${jalurSeri(seriList[0])}/foto-status.json` : 'mahakarya/foto-status.json', JSON.stringify({ at: new Date().toISOString(), selesai: hasil.selesai.length, gagal: hasil.gagal, lewati: hasil.lewati.slice(0, 50) }), 'application/json');
  ringkas(`\n**Foto nyata:** ${hasil.selesai.length} karya selesai, ${hasil.gagal.length} gagal, ${hasil.lewati.length} dilewati.`);
  return hasil;
}

if (process.argv[1] && /foto\.mjs$/.test(process.argv[1])) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const r = await jalankan({ browser });
    console.log(`Selesai: ${r.selesai.length}, gagal: ${r.gagal.length}, dilewati: ${r.lewati.length}`);
    if (r.gagal.length && !r.selesai.length) process.exitCode = 1;
  } finally { await browser.close(); }
}
