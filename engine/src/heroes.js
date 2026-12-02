/**
 * AXTO HEROES — 10.000.000 karakter kartun orisinal dari wajah pemilik AXTO (pemilik, 1 Des 2026: „Bikinin 10jt NFT lg seperti
 * yg harga $1k-$100k … bebas termasuk wajah sy, bikin perseri, pertema atau 1/1, atau karakter kartun dari wajah sy" ·
 * „Per 500rb kirimnya … Atau per 300rb" · „Untuk NFT yg karya biasa harganya $1k-$100k tergantung kelangkaan").
 *
 *  - 34 koleksi (33 × 300.000 + 1 × 100.000), satu tema per koleksi, satu kontrak AxtoCollection per koleksi: seluruh
 *    karya koleksi itu tercetak saat deploy (ERC-2309, 5.000 per event) — „dikirim per 300 ribu".
 *  - Ciri wajah pemilik di setiap karakter: kopiah, janggut kambing tipis + kumis tipis, rambut bergelombang, syal tenun
 *    bergaris, senyum tenang. Busana, latar, benda, ekspresi, kacamata & teman kecil berganti menurut tema & DNA.
 *  - Digambar seluruhnya oleh kode (SVG beranimasi: berkedip, bernapas, latar bergerak) — tanpa AI, tanpa biaya, tanpa
 *    gambar milik pihak lain.
 *  - Unik dijamin konstruksi: karya k → permutasi Feistel bijektif pada ruang kombinasi sifat tema itu (≥ 49 juta) →
 *    tidak ada dua karya sekoleksi yang sama; tema berbeda antar koleksi → tidak ada yang sama di seluruh 10 juta.
 *  - Kelangkaan dari poin sifat → persentil tepat → tier (Classic … Masterpiece) → harga BANDS $1.000–$100.000.
 * Murni & deterministik: worker (metadata + gambar), mesin listing dan penerbit memakai fungsi yang sama.
 */
import { hash32, rng, permute, decodeRadix, product, percentileTable, tierFor, TIERS } from './core.js';
import { BANDS } from './editions.js';

export const HEROES_TOTAL = 10_000_000;
export const HEROES_PER = 300_000;

const ROMAN = (n) => [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]
  .reduce((s, [r, v]) => { while (n >= v) { s += r; n -= v; } return s; }, '');

/** [nama, adegan, opsi adegan, busana, penutup kepala, benda, peran]. Urutan tetap (menentukan kontrak heroes-1 … heroes-34). */
const TEMA = [
  ['Kingdom', 'palace', '', ['royal', 'robe', 'suit'], ['peci', 'pecigold', 'pecimaroon', 'crown'], ['scroll', 'lantern', 'book', 'globe', 'trophy', 'star'], ['Prince', 'Vizier', 'Royal Envoy', 'Court Sage', 'Crown Keeper']],
  ['Space Voyagers', 'space', '', ['space', 'pilot'], ['peci', 'pecigold', 'helmet', 'headphones'], ['rocket', 'globe', 'star', 'tablet', 'telescope'], ['Star Navigator', 'Astronaut', 'Orbit Pilot', 'Moon Walker']],
  ['Seafarers', 'sea', '', ['captain', 'explorer'], ['peci', 'pecimaroon', 'captain', 'kufi'], ['compass', 'telescope', 'fish', 'lantern', 'scroll'], ['Captain', 'Navigator', 'Sailor', 'Harbor Master']],
  ['Scholars', 'library', '', ['robe', 'suit', 'koko'], ['peci', 'kufi', 'pecigold', 'turban'], ['book', 'quill', 'scroll', 'globe', 'lantern'], ['Scholar', 'Poet', 'Librarian', 'Philosopher']],
  ['Village Heroes', 'fields', '', ['farmer', 'koko'], ['peci', 'pecimaroon', 'kufi', 'explorerhat'], ['seedling', 'coffee', 'kite', 'lantern', 'fish'], ['Farmer', 'Kite Maker', 'Village Chief', 'Fisherman']],
  ['Desert Caravan', 'desert', '', ['robe', 'explorer'], ['turban', 'peci', 'kufi', 'pecigold'], ['lantern', 'compass', 'scroll', 'coffee', 'star'], ['Caravan Leader', 'Desert Guide', 'Star Reader', 'Merchant']],
  ['Night City', 'city', '', ['suit', 'pilot', 'jersey'], ['peci', 'headphones', 'pecimaroon', 'pecigold'], ['tablet', 'mic', 'camera', 'coffee', 'star'], ['Night Rider', 'Reporter', 'Radio Host', 'Detective']],
  ['Jungle Explorers', 'forest', '', ['explorer', 'farmer'], ['explorerhat', 'peci', 'kufi', 'pecigold'], ['compass', 'camera', 'lantern', 'seedling', 'telescope'], ['Explorer', 'Botanist', 'Ranger', 'Tracker']],
  ['Snow Peaks', 'snow', '', ['parka', 'pilot'], ['earmuffs', 'peci', 'pecimaroon', 'pecigold'], ['coffee', 'compass', 'lantern', 'camera', 'kite'], ['Mountaineer', 'Snow Ranger', 'Summit Seeker', 'Ice Fisher']],
  ['Deep Ocean', 'underwater', '', ['diver', 'space'], ['helmet', 'peci', 'pecigold', 'kufi'], ['fish', 'compass', 'lantern', 'camera', 'star'], ['Deep Diver', 'Reef Keeper', 'Pearl Seeker', 'Aquanaut']],
  ['Sky Pilots', 'sky', '', ['pilot', 'suit'], ['aviator', 'peci', 'pecigold', 'headphones'], ['kite', 'compass', 'telescope', 'globe', 'rocket'], ['Pilot', 'Sky Captain', 'Cloud Rider', 'Wing Commander']],
  ['Gardeners', 'garden', '', ['farmer', 'koko', 'robe'], ['kufi', 'peci', 'flowercrown', 'explorerhat'], ['seedling', 'brush', 'book', 'coffee', 'kite'], ['Gardener', 'Florist', 'Beekeeper', 'Herbalist']],
  ['Market Merchants', 'market', '', ['koko', 'robe', 'suit'], ['peci', 'pecigold', 'pecimaroon', 'kufi'], ['coffee', 'lantern', 'scroll', 'trophy', 'fish'], ['Merchant', 'Spice Trader', 'Tea Master', 'Weaver']],
  ['Inventors', 'workshop', '', ['lab', 'explorer', 'space'], ['peci', 'headphones', 'hardhat', 'aviator'], ['wrench', 'rocket', 'tablet', 'globe', 'star'], ['Inventor', 'Engineer', 'Clockmaker', 'Robot Builder']],
  ['Champions', 'stadium', '', ['jersey', 'suit'], ['peci', 'headphones', 'pecigold', 'kufi'], ['trophy', 'mic', 'star', 'camera', 'kite'], ['Champion', 'Team Captain', 'Coach', 'Star Striker']],
  ['Ancient Wonders', 'ruins', '', ['explorer', 'robe'], ['explorerhat', 'turban', 'peci', 'kufi'], ['scroll', 'compass', 'camera', 'lantern', 'book'], ['Archaeologist', 'Historian', 'Map Maker', 'Relic Keeper']],
  ['Chefs', 'market', 'kitchen', ['chef', 'koko'], ['chef', 'peci', 'kufi', 'pecimaroon'], ['coffee', 'fish', 'seedling', 'trophy', 'book'], ['Head Chef', 'Baker', 'Spice Master', 'Tea Brewer']],
  ['Musicians', 'stadium', 'stage', ['suit', 'koko', 'robe'], ['peci', 'headphones', 'pecigold', 'pecimaroon'], ['oud', 'mic', 'star', 'book', 'camera'], ['Singer', 'Oud Player', 'Composer', 'Drummer']],
  ['Healers', 'library', 'clinic', ['lab', 'koko'], ['peci', 'kufi', 'pecigold', 'pecimaroon'], ['book', 'seedling', 'tablet', 'coffee', 'star'], ['Doctor', 'Healer', 'Pharmacist', 'Nurse']],
  ['Astronomers', 'observatory', '', ['robe', 'suit', 'lab'], ['peci', 'kufi', 'pecigold', 'turban'], ['telescope', 'globe', 'star', 'book', 'scroll'], ['Astronomer', 'Star Mapper', 'Moon Watcher', 'Comet Hunter']],
  ['Painters & Poets', 'garden', 'studio', ['robe', 'koko', 'suit'], ['peci', 'kufi', 'pecimaroon', 'flowercrown'], ['brush', 'quill', 'book', 'camera', 'oud'], ['Painter', 'Poet', 'Calligrapher', 'Sculptor']],
  ['Lighthouse Keepers', 'sea', 'lighthouse', ['captain', 'parka'], ['peci', 'captain', 'pecimaroon', 'earmuffs'], ['lantern', 'telescope', 'compass', 'fish', 'coffee'], ['Lighthouse Keeper', 'Signal Master', 'Night Watch', 'Storm Guide']],
  ['Silk Road', 'desert', 'silk', ['robe', 'explorer'], ['turban', 'peci', 'pecigold', 'kufi'], ['scroll', 'compass', 'coffee', 'lantern', 'globe'], ['Silk Trader', 'Traveler', 'Envoy', 'Cartographer']],
  ['Rainforest Guardians', 'forest', 'rain', ['explorer', 'farmer'], ['explorerhat', 'peci', 'kufi', 'flowercrown'], ['seedling', 'camera', 'compass', 'lantern', 'book'], ['Forest Guardian', 'Rain Keeper', 'Bird Watcher', 'Seed Saver']],
  ['Polar Explorers', 'snow', 'polar', ['parka', 'explorer'], ['earmuffs', 'peci', 'pecigold', 'kufi'], ['compass', 'camera', 'lantern', 'fish', 'telescope'], ['Polar Explorer', 'Ice Captain', 'Aurora Watcher', 'Snow Scout']],
  ['Island Voyagers', 'sea', 'island', ['explorer', 'captain', 'koko'], ['peci', 'explorerhat', 'kufi', 'pecimaroon'], ['fish', 'compass', 'kite', 'coffee', 'camera'], ['Island Voyager', 'Reef Sailor', 'Pearl Diver', 'Boat Builder']],
  ['Builders', 'city', 'build', ['explorer', 'jersey'], ['hardhat', 'peci', 'pecimaroon', 'kufi'], ['wrench', 'tablet', 'coffee', 'trophy', 'camera'], ['Master Builder', 'Architect', 'Bridge Maker', 'Site Captain']],
  ['Teachers', 'library', 'classroom', ['suit', 'koko', 'robe'], ['peci', 'kufi', 'pecigold', 'pecimaroon'], ['book', 'globe', 'quill', 'tablet', 'scroll'], ['Teacher', 'Headmaster', 'Math Mentor', 'Science Guide']],
  ['Storytellers', 'fields', 'night', ['robe', 'koko'], ['peci', 'kufi', 'turban', 'pecigold'], ['lantern', 'book', 'scroll', 'oud', 'coffee'], ['Storyteller', 'Fable Keeper', 'Night Poet', 'Legend Singer']],
  ['Guardians of the Stars', 'space', 'guard', ['royal', 'space'], ['helmet', 'pecigold', 'crown', 'peci'], ['star', 'globe', 'rocket', 'telescope', 'compass'], ['Star Guardian', 'Galaxy Keeper', 'Nebula Knight', 'Comet Rider']],
  ['Royal Court', 'palace', 'court', ['royal', 'suit', 'robe'], ['crown', 'pecigold', 'peci', 'turban'], ['trophy', 'scroll', 'star', 'book', 'lantern'], ['King', 'Sultan', 'Court Herald', 'Royal Advisor']],
  ['Harbor Captains', 'sea', 'harbor', ['captain', 'pilot'], ['captain', 'peci', 'pecigold', 'pecimaroon'], ['compass', 'telescope', 'fish', 'trophy', 'lantern'], ['Harbor Captain', 'Admiral', 'Fleet Navigator', 'Dock Master']],
  ['Balloon Riders', 'sky', 'balloon', ['pilot', 'explorer'], ['aviator', 'peci', 'explorerhat', 'kufi'], ['kite', 'telescope', 'compass', 'camera', 'coffee'], ['Balloon Rider', 'Wind Reader', 'Sky Explorer', 'Cloud Mapper']],
  ['Festival Heroes', 'market', 'festival', ['koko', 'robe', 'suit'], ['peci', 'pecigold', 'pecimaroon', 'kufi'], ['lantern', 'kite', 'star', 'oud', 'trophy'], ['Festival Host', 'Lantern Maker', 'Drum Leader', 'Fireworks Master']],
].map(([name, scene, opt, outfits, heads, props, roles], i) => ({ i, name, scene, opt, outfits, heads, props, roles }));

/** 34 koleksi kontrak: heroes-1 … heroes-34. */
export const HERO_COLS = TEMA.map((t, i) => ({
  key: `heroes-${i + 1}`, base: 'heroes', heroes: true, one: true, theme: i, name: `AXTO Heroes ${ROMAN(i + 1)} — ${t.name}`,
  symbol: `AXHERO${i + 1}`, works: i < 33 ? HEROES_PER : HEROES_TOTAL - 33 * HEROES_PER, editions: 1,
}));
export const HERO_KEYS = HERO_COLS.map((c) => c.key);
export const heroCol = (key) => HERO_COLS.find((c) => c.key === key) ?? null;

// ------------------------------------------------------------------------------------------------ sifat & poin kelangkaan
const SCENE_TIME = ['Dawn', 'Bright Day', 'Golden Hour', 'Sunset', 'Dusk', 'Starry Night'];
const OUTFIT_COLORS = [['Royal Blue', '#2f5bd3', '#f4c34a'], ['Emerald', '#13865f', '#f7d774'], ['Crimson', '#c0263a', '#f6d28b'], ['Saffron', '#e8902a', '#5b2a86'], ['Midnight', '#1f2a4d', '#e6b450'], ['Plum', '#6d2b8f', '#f2c14e'], ['Teal', '#127c88', '#ffd27a'], ['Ivory', '#efe6d2', '#a0522d'], ['Charcoal', '#33363d', '#e0b24a'], ['Rose Gold', '#c97a7e', '#fde7c8']];
const SCARVES = [
  ['Ikat Sunrise', '#c2410c', '#f59e0b', '#1e3a8a'], ['Ocean Weave', '#0e7490', '#e0f2fe', '#1e293b'], ['Forest Weave', '#166534', '#fde68a', '#7c2d12'],
  ['Royal Songket', '#7e1d1d', '#facc15', '#111827'], ['Rainbow Loom', '#db2777', '#22c55e', '#3b82f6'], ['Desert Stripe', '#b45309', '#fef3c7', '#78350f'],
  ['Night Indigo', '#1e1b4b', '#a5b4fc', '#f59e0b'], ['Cloud Grey', '#9ca3af', '#f9fafb', '#374151'], ['Coral Reef', '#f97316', '#fecdd3', '#0f766e'],
  ['Lavender Field', '#7c3aed', '#ede9fe', '#a16207'], ['Batik Brown', '#5b3a1e', '#e9c46a', '#264653'], ['Golden Thread', '#b8860b', '#fff7cc', '#7f1d1d'],
];
const EXPR = ['Calm Smile', 'Joyful', 'Wink', 'Determined', 'Surprised', 'Dreamy'];
const BEARD = ['Classic Goatee', 'Goatee & Moustache', 'Short Beard', 'Long Goatee'];
const HAIR = [['Black Waves', '#1b1411'], ['Dark Brown Waves', '#3b2418'], ['Salt & Pepper', '#5e5853'], ['Silver Waves', '#b9b4ad']];
const SKIN = [['Warm Tan', '#d29b72', '#b97c55'], ['Golden Brown', '#c48a5f', '#a56c44'], ['Light Honey', '#e0ae86', '#c58f68']];
const GLASSES = ['None', 'Round Gold', 'Bold Square', 'Sunglasses', 'Monocle', 'Star Glasses'];
const COMPANION = ['None', 'Cat', 'Little Bird', 'Mini Robot', 'Turtle', 'Light Orb'];
const HEAD_NAME = { peci: 'Black Kopiah', pecigold: 'Embroidered Kopiah', pecimaroon: 'Maroon Kopiah', kufi: 'White Kufi', crown: 'Golden Crown', helmet: 'Glass Helmet', headphones: 'Headphones', captain: 'Captain Hat', turban: 'Turban', explorerhat: 'Explorer Hat', earmuffs: 'Earmuffs', aviator: 'Aviator Cap', hardhat: 'Hard Hat', chef: 'Chef Hat', flowercrown: 'Flower Crown' };
const OUTFIT_NAME = { royal: 'Royal Cape', robe: 'Embroidered Robe', suit: 'Tailored Suit', space: 'Space Suit', pilot: 'Pilot Jacket', captain: 'Captain Coat', explorer: 'Explorer Vest', koko: 'Koko Shirt', farmer: 'Plaid Shirt', parka: 'Snow Parka', diver: 'Diving Suit', lab: 'Lab Coat', jersey: 'Team Jersey', chef: 'Chef Coat' };
const PROP_NAME = { scroll: 'Scroll', lantern: 'Lantern', book: 'Book', globe: 'Globe', trophy: 'Trophy', star: 'Star Wand', rocket: 'Rocket', tablet: 'Glowing Tablet', telescope: 'Telescope', compass: 'Compass', fish: 'Golden Fish', quill: 'Quill', seedling: 'Seedling', coffee: 'Coffee Cup', kite: 'Kite', mic: 'Microphone', camera: 'Camera', wrench: 'Wrench', brush: 'Paintbrush', oud: 'Oud' };
const RARE_HEAD = { peci: 0, pecimaroon: 1, kufi: 1, pecigold: 2, crown: 3, helmet: 2, flowercrown: 2 };
const RARE_PROP = { star: 3, trophy: 2, rocket: 2, globe: 1, telescope: 1, oud: 2 };
const ADJ = ['Brave', 'Gentle', 'Bright', 'Bold', 'Kind', 'Wise', 'Swift', 'Steady', 'Noble', 'Cheerful', 'Fearless', 'Patient', 'Radiant', 'Humble', 'Clever', 'Golden', 'Starlit', 'Calm', 'Mighty', 'Loyal', 'Curious', 'Daring', 'Faithful', 'Shining'];

/** Daftar sifat per tema: [nama sifat, opsi[], poin[]]. */
function sifatTema(t) {
  return [
    ['Scene', SCENE_TIME, [0, 0, 1, 1, 1, 2]],
    ['Outfit', t.outfits.map((o) => OUTFIT_NAME[o]), t.outfits.map((o, i) => (o === 'royal' ? 2 : i ? 1 : 0))],
    ['Outfit Color', OUTFIT_COLORS.map((c) => c[0]), [0, 0, 0, 0, 1, 1, 0, 1, 0, 2]],
    ['Scarf', SCARVES.map((s) => s[0]), [0, 0, 0, 2, 1, 0, 1, 0, 1, 1, 0, 3]],
    ['Headwear', t.heads.map((h) => HEAD_NAME[h]), t.heads.map((h) => RARE_HEAD[h] ?? 1)],
    ['Expression', EXPR, [0, 1, 1, 0, 1, 2]],
    ['Beard', BEARD, [0, 0, 1, 2]],
    ['Hair', HAIR.map((h) => h[0]), [0, 0, 1, 2]],
    ['Skin', SKIN.map((s) => s[0]), [0, 0, 0]],
    ['Prop', t.props.map((p) => PROP_NAME[p]), t.props.map((p) => RARE_PROP[p] ?? 0)],
    ['Glasses', GLASSES, [0, 1, 1, 1, 3, 3]],
    ['Companion', COMPANION, [0, 1, 1, 2, 2, 3]],
  ];
}
const CACHE = new Map();
function ruang(theme) {
  if (!CACHE.has(theme)) {
    const s = sifatTema(TEMA[theme]);
    CACHE.set(theme, { sifat: s, radix: s.map((x) => x[1].length), n: product(s.map((x) => x[1].length)), pct: percentileTable(s.map((x) => x[2])) });
  }
  return CACHE.get(theme);
}
/** Ukuran ruang kombinasi sifat sebuah tema (untuk tes keunikan). */
export const ruangTema = (theme) => ruang(theme).n;

/** DNA karya k (1..works) koleksi `key`: sifat, skor, tier, harga. null bila di luar rentang. */
export function heroDna(key, k) {
  const c = heroCol(key);
  if (!c || !Number.isSafeInteger(k) || k < 1 || k > c.works) return null;
  const R = ruang(c.theme);
  const v = permute(k - 1, R.n, `axto/heroes/${c.theme}/v1`);
  const idx = decodeRadix(v, R.radix);
  const seed = hash32(`hero:${c.key}:${k}`);
  const score = idx.reduce((a, x, i) => a + R.sifat[i][2][x], 0);
  const [lo, w] = R.pct.range(score);
  const pct = lo + w * ((seed % 1_000_003) / 1_000_003);
  const tier = tierFor(pct);
  const ti = TIERS.findIndex((x) => x.rank === tier.rank);
  const tlo = ti > 0 ? TIERS[ti - 1].upTo : 0;
  const within = Math.min(0.999999, Math.max(0, (pct - tlo) / Math.max(1e-9, Math.min(1, tier.upTo) - tlo)));
  const band = BANDS[tier.rank];
  const t = TEMA[c.theme];
  const r = rng(seed);
  const role = t.roles[Math.floor(r() * t.roles.length)];
  const adj = ADJ[Math.floor(r() * ADJ.length)];
  return {
    key, k, theme: c.theme, themeName: t.name, seed, idx, score, percentile: pct, tier: tier.name, rank: tier.rank,
    priceUsd: band.price[Math.floor(within * band.price.length)], title: `The ${adj} ${role}`,
    traits: R.sifat.map(([nama, opsi], i) => [nama, opsi[idx[i]]]),
    pick: { scene: idx[0], outfit: t.outfits[idx[1]], color: idx[2], scarf: idx[3], head: t.heads[idx[4]], expr: idx[5], beard: idx[6], hair: idx[7], skin: idx[8], prop: t.props[idx[9]], glasses: idx[10], pet: idx[11] },
  };
}

// ------------------------------------------------------------------------------------------------ gambar (SVG beranimasi)
const n1 = (x) => Math.round(x * 10) / 10;
const A = (attr, values, dur, begin = 0) => `<animate attributeName="${attr}" values="${values}" dur="${dur}s" begin="${n1(begin)}s" repeatCount="indefinite"/>`;
const ROT = (values, dur, begin = 0) => `<animateTransform attributeName="transform" type="rotate" values="${values}" dur="${dur}s" begin="${n1(begin)}s" repeatCount="indefinite"/>`;
const MOV = (values, dur, begin = 0) => `<animateTransform attributeName="transform" type="translate" values="${values}" dur="${dur}s" begin="${n1(begin)}s" repeatCount="indefinite"/>`;
const grad = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const shade = (hex, f) => {
  const v = parseInt(hex.slice(1), 16);
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => Math.max(0, Math.min(255, Math.round(f < 0 ? x * (1 + f) : x + (255 - x) * f))));
  return `#${ch.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};

const OUT_SKY = [['#ffc6d9', '#fff0c9', '#ff8fab'], ['#6ec3ff', '#dff3ff', '#ffffff'], ['#ffa94d', '#ffe8a3', '#ffd43b'], ['#ff6b6b', '#ffd166', '#ff9f1c'], ['#4c3d84', '#f29e7b', '#ffd6a5'], ['#0a1a3a', '#28407e', '#fef9c3']];
const IN_WALL = [['#f6dcae', '#e7b877', '#b7791f'], ['#d8edf6', '#a8cde0', '#2b6cb0'], ['#f6d3de', '#dfa1b7', '#97266d'], ['#e5f0d3', '#bcd69c', '#2f855a'], ['#2b1d4d', '#4b2b83', '#f6c453'], ['#fbe6c4', '#f2be86', '#c05621']];
const SPACE = [['#050a1e', '#1c1448', '#8b6cff'], ['#020617', '#0f2b4b', '#38bdf8'], ['#13021f', '#3c0a46', '#f472b6'], ['#000814', '#012046', '#ffd60a'], ['#0b0f1a', '#233142', '#7dd3fc'], ['#190433', '#07143b', '#a3e635']];
const WATER = [['#0ea5b7', '#06364a', '#a5f3fc'], ['#14b8a6', '#063f3a', '#ccfbf1'], ['#0284c7', '#0c2a4d', '#bae6fd'], ['#0891b2', '#11223f', '#fde68a'], ['#1d4ed8', '#0b1437', '#c7d2fe'], ['#0f766e', '#04201f', '#99f6e4']];

function stars(r, n, w = 600, h = 360, tw = 0.3) {
  let s = '';
  for (let i = 0; i < n; i += 1) {
    const x = n1(r() * w); const y = n1(r() * h); const rr = n1(0.6 + r() * 1.8);
    s += r() < tw ? `<circle cx="${x}" cy="${y}" r="${rr}" fill="#fff">${A('opacity', '1;.15;1', n1(2 + r() * 4), r() * 3)}</circle>` : `<circle cx="${x}" cy="${y}" r="${rr}" fill="#fff" opacity="${n1(0.4 + r() * 0.6)}"/>`;
  }
  return s;
}
function clouds(r, n, col = '#fff', op = 0.85) {
  let s = '';
  for (let i = 0; i < n; i += 1) {
    const x = n1(r() * 520); const y = n1(40 + r() * 160); const sc = n1(0.6 + r() * 0.8); const d = n1(40 + r() * 40);
    s += `<g opacity="${op}"><g>${MOV(`${-40 - x} 0;${640 - x} 0`, d, -r() * d)}<g transform="translate(${x} ${y}) scale(${sc})"><ellipse cx="0" cy="0" rx="46" ry="18" fill="${col}"/><ellipse cx="-22" cy="-10" rx="24" ry="18" fill="${col}"/><ellipse cx="16" cy="-16" rx="28" ry="22" fill="${col}"/></g></g></g>`;
  }
  return s;
}
function gearPath(cx, cy, R, teeth) {
  let d = '';
  for (let i = 0; i < teeth * 2; i += 1) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2; const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2; const rr = i % 2 ? R * 0.82 : R;
    d += `${i ? 'L' : 'M'}${n1(cx + rr * Math.cos(a0))} ${n1(cy + rr * Math.sin(a0))}L${n1(cx + rr * Math.cos(a1))} ${n1(cy + rr * Math.sin(a1))}`;
  }
  return `${d}Z`;
}
function sun(x, y, R, c1, c2) {
  return `<circle cx="${x}" cy="${y}" r="${R * 2.2}" fill="${c2}" opacity=".25">${A('r', `${R * 2};${R * 2.4};${R * 2}`, 6)}</circle><circle cx="${x}" cy="${y}" r="${R}" fill="${c1}"/>`;
}

/** Latar per jenis adegan: (v = varian 0..5, r = rng, opt) → { defs, svg }. */
const SCENE = {
  space(v, r, opt) {
    const [a, b, c] = SPACE[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/><g filter="url(#blur)" opacity=".5"><ellipse cx="${n1(120 + r() * 360)}" cy="${n1(80 + r() * 200)}" rx="190" ry="90" fill="${c}"/><ellipse cx="${n1(100 + r() * 400)}" cy="${n1(150 + r() * 200)}" rx="150" ry="70" fill="${shade(c, -0.3)}"/></g>${stars(r, 90, 600, 600, 0.25)}`;
    const px = r() < 0.5 ? 95 : 505; const py = n1(110 + r() * 70); const pc = ['#f59e0b', '#60a5fa', '#f472b6', '#34d399', '#c084fc', '#fb7185'][v];
    s += `<g><circle cx="${px}" cy="${py}" r="52" fill="${pc}"/><circle cx="${px - 14}" cy="${py - 16}" r="52" fill="#fff" opacity=".18" clip-path="url(#pl)"/><ellipse cx="${px}" cy="${py}" rx="92" ry="17" fill="none" stroke="${shade(pc, 0.4)}" stroke-width="7" opacity=".8" transform="rotate(-18 ${px} ${py})"/></g>`;
    s += `<g><line x1="0" y1="0" x2="70" y2="22" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".9"/>${MOV('-120 60;720 300;720 300', 9, r() * 5)}</g>`;
    if (opt === 'guard') s += `<g opacity=".7">${ROT('0 300 260;360 300 260', 80)}<circle cx="300" cy="260" r="250" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="2 14"/></g>`;
    return { defs: `${grad('sky', a, b)}<clipPath id="pl"><circle cx="${px}" cy="${py}" r="52"/></clipPath>`, svg: s };
  },
  sea(v, r, opt) {
    const [a, b, c] = OUT_SKY[v];
    const night = v === 5;
    const sea = ['#3a86c8', '#1677c7', '#2d6fa3', '#7a4f8c', '#3b3f7a', '#0d1d40'][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${night ? stars(r, 50, 600, 330) : clouds(r, 3)}${sun(n1(120 + r() * 360), night ? 110 : 300, night ? 34 : 46, night ? '#fef9c3' : c, c)}`;
    if (opt === 'lighthouse') s += `<g><path d="M70 470 L88 300 L122 300 L140 470Z" fill="#f8fafc"/><path d="M82 360h52v22H80zM78 420h60v22H76z" fill="#dc2626"/><rect x="84" y="276" width="42" height="26" fill="#fde68a"/><path d="M80 276 L105 254 L130 276Z" fill="#991b1b"/><g opacity=".35">${ROT('-35 105 289;35 105 289;-35 105 289', 6)}<path d="M105 289 L600 230 L600 350Z" fill="#fef9c3"/></g></g>`;
    if (opt === 'island') s += `<path d="M380 352 Q470 300 560 352Z" fill="#e9c46a"/><g><path d="M470 336 Q462 280 476 236" stroke="#7c4a1e" stroke-width="7" fill="none"/><g>${ROT('-4 476 236;4 476 236;-4 476 236', 5)}<path d="M476 236 q-40 -8 -62 14 q30 -26 62 -14 q-26 -34 -58 -30 q36 -4 58 30 q22 -34 58 -28 q-34 0 -58 28 q44 0 62 22 q-28 -18 -62 -22z" fill="#2a9d8f"/></g></g>`;
    if (opt === 'harbor') s += `<g fill="${shade(sea, -0.45)}"><rect x="0" y="300" width="160" height="52"/><rect x="20" y="250" width="16" height="60"/><path d="M28 250 L120 262 L120 268 L28 262Z"/><rect x="450" y="318" width="150" height="34"/></g>`;
    s += `<rect y="352" width="600" height="248" fill="url(#sea)"/>`;
    for (let i = 0; i < 4; i += 1) {
      const y = 370 + i * 42;
      s += `<g opacity="${n1(0.35 + i * 0.12)}"><path d="M-80 ${y} q20 -10 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#fff" stroke-width="3"/>${MOV('0 0;80 0', n1(4 + i), r() * 2)}</g>`;
    }
    const bx = n1(380 + r() * 150);
    s += `<g>${MOV('0 0;-6 2;0 0', 5)}<path d="M${bx - 34} 346 h70 l-12 14 h-46z" fill="${shade(sea, -0.5)}"/><path d="M${bx} 344 V280 L${bx + 34} 336Z" fill="#fff"/><path d="M${bx - 4} 340 V292 L${bx - 30} 336Z" fill="#f1f5f9"/></g>`;
    for (let i = 0; i < 3; i += 1) { const gx = n1(r() * 500); const gy = n1(120 + r() * 120); s += `<g>${MOV(`0 0;${n1(30 + r() * 30)} -8;0 0`, n1(6 + r() * 4))}<path d="M${gx} ${gy} q8 -8 14 0 q6 -8 14 0" fill="none" stroke="${night ? '#cbd5e1' : '#334155'}" stroke-width="2.5" stroke-linecap="round"/></g>`; }
    return { defs: `${grad('sky', a, b)}${grad('sea', sea, shade(sea, -0.5))}`, svg: s };
  },
  palace(v, r, opt) {
    const [a, b, c] = IN_WALL[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/><g opacity=".18" fill="${c}">`;
    for (let x = 15; x < 600; x += 60) for (let y = 20; y < 600; y += 60) s += `<path d="M${x + 15} ${y} l15 15 -15 15 -15 -15z"/>`;
    s += `</g><path d="M150 600 V250 Q150 120 300 70 Q450 120 450 250 V600Z" fill="${shade(a, -0.12)}"/><path d="M180 600 V262 Q180 150 300 108 Q420 150 420 262 V600Z" fill="url(#win)"/>`;
    s += `<g fill="${shade(c, -0.2)}" opacity=".55"><path d="M210 420 q0 -60 40 -70 q40 10 40 70z"/><path d="M290 420 q0 -90 55 -105 q55 15 55 105z"/><rect x="262" y="300" width="8" height="120"/></g>${stars(r, 14, 240, 200, 0.5).replace(/<circle cx="(\d+\.?\d*)" cy="(\d+\.?\d*)"/g, (m0, x, y) => `<circle cx="${n1(180 + Number(x))}" cy="${n1(120 + Number(y) * 0.7)}"`)}`;
    for (const x of [70, 530]) s += `<rect x="${x - 22}" y="140" width="44" height="460" fill="${shade(a, -0.22)}"/><rect x="${x - 30}" y="130" width="60" height="18" fill="${c}"/>`;
    for (const [x, d] of [[110, 0], [490, 1.2]]) s += `<g>${ROT(`-6 ${x} 0;6 ${x} 0;-6 ${x} 0`, 4, d)}<line x1="${x}" y1="0" x2="${x}" y2="150" stroke="${c}" stroke-width="2"/><path d="M${x - 16} 150 h32 l-6 40 h-20z" fill="${c}"/><circle cx="${x}" cy="172" r="12" fill="#fff3b0">${A('opacity', '.9;.5;.9', 2.4, d)}</circle></g>`;
    if (opt === 'court') s += `<path d="M0 600 V520 Q300 470 600 520 V600Z" fill="#9b1c1c" opacity=".9"/>`;
    const w = v === 4 ? ['#0b1d3a', '#28407e'] : ['#7ec8ff', '#fff1c9'];
    return { defs: `${grad('sky', a, b)}${grad('win', w[0], w[1])}`, svg: s };
  },
  library(v, r, opt) {
    const wall = opt === 'clinic' ? ['#e6f6f1', '#bfe6da', '#0f766e'] : IN_WALL[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>`;
    const shelf = (x0, x1) => {
      let t = `<rect x="${x0}" y="40" width="${x1 - x0}" height="560" fill="#5b3a22"/>`;
      for (let y = 60; y < 600; y += 92) {
        t += `<rect x="${x0}" y="${y + 76}" width="${x1 - x0}" height="10" fill="#3f2615"/>`;
        for (let x = x0 + 8; x < x1 - 14;) {
          const w = n1(10 + r() * 14); const h = n1(46 + r() * 28);
          t += opt === 'clinic' ? `<rect x="${x}" y="${y + 76 - h * 0.7}" width="${w + 4}" height="${n1(h * 0.7)}" rx="5" fill="${['#a7f3d0', '#fde68a', '#bfdbfe', '#fecaca'][Math.floor(r() * 4)]}" opacity=".9"/>` : `<rect x="${x}" y="${y + 76 - h}" width="${w}" height="${h}" fill="${['#b91c1c', '#1d4ed8', '#047857', '#b45309', '#6d28d9', '#be185d', '#0f766e', '#a16207'][Math.floor(r() * 8)]}"/>`;
          x += w + 2;
        }
      }
      return t;
    };
    if (opt === 'classroom') {
      s += `<rect x="40" y="70" width="520" height="290" rx="10" fill="#7c4a1e"/><rect x="54" y="84" width="492" height="262" fill="#1f4d3a"/><g fill="none" stroke="#e5f2ea" stroke-width="3" stroke-linecap="round" opacity=".85"><path d="M80 140 q20 -30 40 0 t40 0"/><circle cx="470" cy="150" r="30"/><ellipse cx="470" cy="150" rx="52" ry="12"/><path d="M90 300 l30 -60 30 60 M100 280 h40"/><path d="M460 260 v60 M440 290 h40"/></g>`;
    } else s += shelf(0, 170) + shelf(430, 600);
    s += `<g>${ROT('-3 300 0;3 300 0;-3 300 0', 6)}<line x1="300" y1="0" x2="300" y2="60" stroke="#3f2615" stroke-width="3"/><path d="M270 60 h60 l14 28 h-88z" fill="${wall[2]}"/><circle cx="300" cy="96" r="70" fill="#fff4c2" opacity=".25">${A('opacity', '.3;.18;.3', 3)}</circle></g>`;
    return { defs: grad('sky', wall[0], wall[1]), svg: s };
  },
  fields(v0, r, opt) {
    const v = opt === 'night' ? 5 : v0;
    const [a, b, c] = OUT_SKY[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v === 5 ? stars(r, 60, 600, 280) : clouds(r, 3)}${sun(n1(380 + r() * 140), v === 5 ? 90 : 150, 34, v === 5 ? '#fef9c3' : c, c)}`;
    s += `<path d="M0 330 L120 210 L170 250 L250 150 L350 300 L600 260 V600 H0Z" fill="${v === 5 ? '#1e293b' : '#5b7f95'}" opacity=".75"/>`;
    const greens = v === 5 ? ['#14532d', '#166534', '#15803d', '#166534'] : ['#65a30d', '#4d7c0f', '#84cc16', '#3f6212'];
    greens.forEach((g, i) => { const y = 330 + i * 60; s += `<path d="M0 ${y} Q150 ${y - 30} 300 ${y} T600 ${y} V600 H0Z" fill="${g}"/><path d="M0 ${y + 6} Q150 ${y - 24} 300 ${y + 6} T600 ${y + 6}" fill="none" stroke="#d9f99d" stroke-width="2" opacity=".4"/>`; });
    if (v === 5) {
      for (const x of [70, 500]) s += `<path d="M${x - 40} 380 h80 v50 h-80z" fill="#3b2a1a"/><path d="M${x - 50} 382 L${x} 340 L${x + 50} 382Z" fill="#5b3a22"/><rect x="${x - 12}" y="396" width="20" height="18" fill="#fde68a">${A('opacity', '1;.6;1', 3, r() * 2)}</rect>`;
      for (let i = 0; i < 12; i += 1) s += `<circle cx="${n1(r() * 600)}" cy="${n1(330 + r() * 200)}" r="2.5" fill="#fef08a">${A('opacity', '0;1;0', n1(2 + r() * 3), r() * 3)}</circle>`;
    }
    return { defs: grad('sky', a, b), svg: s };
  },
  desert(v, r, opt) {
    const [a, b, c] = OUT_SKY[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v === 5 ? stars(r, 70, 600, 330) : ''}${sun(n1(100 + r() * 400), v === 5 ? 100 : 230, v === 5 ? 30 : 60, v === 5 ? '#fef9c3' : c, c)}`;
    if (opt === 'silk') s += `<path d="M0 320 L80 230 L140 280 L230 180 L330 300 L420 220 L520 290 L600 240 V600 H0Z" fill="#8d6e63" opacity=".6"/><g fill="#6d4c41" opacity=".8"><rect x="430" y="290" width="120" height="40"/><path d="M445 290 v-20 h20 v20 M500 290 v-30 l14 -12 14 12 v30"/></g>`;
    const sand = ['#e9c46a', '#f4a261', '#e76f51', '#d4a373'];
    [[340, 0], [390, 1], [450, 2], [520, 3]].forEach(([y, i]) => { s += `<path d="M0 ${y} Q${n1(140 + r() * 80)} ${y - 50} 320 ${y - 10} T600 ${y - 20} V600 H0Z" fill="${v === 5 ? shade(sand[i], -0.55) : sand[i]}"/>`; });
    s += `<g fill="${v === 5 ? '#0f172a' : '#5c3d2e'}">${MOV('0 0;-120 0', 60)}`;
    for (let i = 0; i < 3; i += 1) { const x = 470 + i * 46; s += `<path d="M${x} 330 q6 -18 18 -14 q6 -12 14 -2 q8 -6 12 6 l-2 10 h-4 v14 h-4 v-12 h-14 v12 h-4 v-14 h-6 l-2 -8 q-6 -2 -8 0z"/>`; }
    s += `</g><path d="M90 470 Q84 400 98 350" stroke="#5c3d2e" stroke-width="7" fill="none"/><g>${ROT('-4 98 350;4 98 350;-4 98 350', 5)}<path d="M98 350 q-40 -8 -62 14 q30 -26 62 -14 q-26 -34 -58 -30 q36 -4 58 30 q22 -34 58 -28 q-34 0 -58 28 q44 0 62 22 q-28 -18 -62 -22z" fill="#2f6f4f"/></g>`;
    return { defs: grad('sky', a, b), svg: s };
  },
  city(v0, r, opt) {
    const v = opt === 'build' ? [0, 1, 2, 3, 1, 2][v0] : [3, 4, 5, 5, 4, 5][v0];
    const [a, b, c] = OUT_SKY[v];
    const night = v >= 4;
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${night ? stars(r, 50, 600, 260) : clouds(r, 2)}${night ? `<circle cx="${n1(80 + r() * 440)}" cy="90" r="30" fill="#fef9c3"/>` : ''}`;
    for (let layer = 0; layer < 2; layer += 1) {
      let x = -10;
      while (x < 600) {
        const w = n1(40 + r() * 50); const h = n1((layer ? 140 : 200) + r() * (layer ? 140 : 160)); const y = 600 - h - (layer ? 0 : 60);
        const fill = layer ? (night ? '#111a33' : '#475569') : (night ? '#1e2a4a' : '#94a3b8');
        s += `<rect x="${n1(x)}" y="${y}" width="${w}" height="${n1(h + 60)}" fill="${fill}"/>`;
        if (layer) for (let wy = y + 12; wy < 600; wy += 22) for (let wx = x + 7; wx < x + w - 10; wx += 14) if (r() < (night ? 0.45 : 0.15)) s += `<rect x="${n1(wx)}" y="${n1(wy)}" width="7" height="10" fill="${night ? '#fde68a' : '#e2e8f0'}">${r() < 0.12 ? A('opacity', '1;.2;1', n1(3 + r() * 5), r() * 4) : ''}</rect>`;
        x += w + 4;
      }
    }
    if (opt === 'build') s += `<g stroke="#f59e0b" stroke-width="6" fill="none"><path d="M470 600 V120 M440 120 H600 M470 140 L560 120 M470 180 L440 120"/><g>${MOV('0 0;-60 0;0 0', 8)}<line x1="560" y1="120" x2="560" y2="230" stroke="#334155" stroke-width="2"/><rect x="545" y="230" width="30" height="20" fill="#334155" stroke="none"/></g></g>`;
    return { defs: grad('sky', a, b), svg: s };
  },
  forest(v, r, opt) {
    const tops = [['#a7f3d0', '#ecfccb'], ['#86efac', '#f0fdf4'], ['#fcd34d', '#fef3c7'], ['#fb923c', '#fde68a'], ['#4c3d84', '#a7f3d0'], ['#052e2b', '#14532d']][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>`;
    for (let i = 0; i < 4; i += 1) s += `<path d="M${n1(r() * 600)} 0 L${n1(r() * 600 - 80)} 600 L${n1(r() * 600 + 40)} 600Z" fill="#fff" opacity=".08">${A('opacity', '.04;.12;.04', n1(6 + r() * 4))}</path>`;
    const g = ['#14532d', '#166534', '#15803d', '#1f6f43'];
    for (let layer = 0; layer < 3; layer += 1) {
      for (let i = 0; i < 6; i += 1) {
        const x = n1(r() * 600); const y = n1(120 + layer * 90 + r() * 60); const R = n1(60 + r() * 50);
        s += `<rect x="${n1(x - 8)}" y="${y}" width="16" height="${600 - y}" fill="#3f2a1a" opacity="${n1(0.6 + layer * 0.15)}"/><circle cx="${x}" cy="${y}" r="${R}" fill="${g[layer]}" opacity="${n1(0.75 + layer * 0.1)}"/><circle cx="${n1(x - R * 0.5)}" cy="${n1(y + 10)}" r="${n1(R * 0.7)}" fill="${g[layer + 1]}" opacity=".85"/>`;
      }
    }
    if (opt === 'rain') for (let i = 0; i < 40; i += 1) { const x = n1(r() * 620); s += `<line x1="${x}" y1="-20" x2="${n1(x - 6)}" y2="0" stroke="#e0f2fe" stroke-width="2" opacity=".6">${MOV('0 -40;-40 640', n1(0.8 + r() * 0.6), r())}</line>`; }
    for (let i = 0; i < 10; i += 1) s += `<circle cx="${n1(r() * 600)}" cy="${n1(250 + r() * 300)}" r="3" fill="#fef08a">${A('opacity', '0;1;0', n1(2 + r() * 3), r() * 3)}${MOV(`0 0;${n1(r() * 30 - 15)} ${n1(-20 - r() * 20)};0 0`, n1(5 + r() * 4))}</circle>`;
    return { defs: grad('sky', tops[0], tops[1]), svg: s };
  },
  snow(v, r, opt) {
    const [a, b] = [['#dbeafe', '#f8fafc'], ['#93c5fd', '#eff6ff'], ['#fbcfe8', '#fff7ed'], ['#fda4af', '#fde68a'], ['#475569', '#c7d2fe'], ['#020617', '#1e3a8a']][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v >= 4 ? stars(r, 50, 600, 300) : ''}`;
    if (opt === 'polar' || v === 5) s += `<g opacity=".55">${A('opacity', '.35;.7;.35', 7)}<path d="M0 120 Q150 40 300 120 T600 100 V170 Q450 120 300 180 T0 170Z" fill="#34d399"/><path d="M0 160 Q170 100 320 170 T600 150 V190 Q440 160 300 210 T0 200Z" fill="#a78bfa" opacity=".7"/></g>`;
    s += `<path d="M0 360 L110 180 L190 300 L290 140 L400 300 L480 210 L600 340 V600 H0Z" fill="#94a3b8"/><path d="M110 180 L140 230 L120 225 L100 240 L85 222Z M290 140 L330 200 L305 192 L285 210 L262 190Z M480 210 L505 250 L485 245 L470 258Z" fill="#fff"/>`;
    s += `<path d="M0 420 Q300 360 600 420 V600 H0Z" fill="#f1f5f9"/>`;
    for (const x of [60, 120, 520]) s += `<path d="M${x} 330 l-26 60 h16 l-22 46 h64 l-22 -46 h16z" fill="#1f4d3a"/><path d="M${x} 330 l-10 24 h20z" fill="#fff"/>`;
    for (let i = 0; i < 45; i += 1) { const x = n1(r() * 600); s += `<circle cx="${x}" cy="-10" r="${n1(1.5 + r() * 2.5)}" fill="#fff" opacity=".9">${MOV(`0 0;${n1(r() * 40 - 20)} 620`, n1(6 + r() * 8), -r() * 10)}</circle>`; }
    return { defs: grad('sky', a, b), svg: s };
  },
  underwater(v, r) {
    const [a, b, c] = WATER[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>`;
    for (let i = 0; i < 5; i += 1) { const x = n1(r() * 600); s += `<path d="M${x} 0 L${n1(x - 70)} 600 L${n1(x + 10)} 600 L${n1(x + 40)} 0Z" fill="${c}" opacity=".1">${A('opacity', '.05;.16;.05', n1(5 + r() * 4), r() * 3)}</path>`; }
    for (let i = 0; i < 7; i += 1) { const x = n1(20 + r() * 560); const h = n1(80 + r() * 120); s += `<path d="M${x} 600 q-20 -${n1(h / 2)} 0 -${h} q20 ${n1(h / 3)} 6 ${h}" fill="#15803d" opacity=".75">${ROT(`-6 ${x} 600;6 ${x} 600;-6 ${x} 600`, n1(4 + r() * 3))}</path>`; }
    for (let i = 0; i < 6; i += 1) { const x = n1(r() * 600); const y = n1(500 + r() * 90); s += `<circle cx="${x}" cy="${y}" r="${n1(16 + r() * 22)}" fill="${['#fb7185', '#f97316', '#facc15', '#c084fc'][Math.floor(r() * 4)]}" opacity=".85"/>`; }
    for (let i = 0; i < 18; i += 1) { const x = n1(r() * 600); s += `<circle cx="${x}" cy="620" r="${n1(3 + r() * 7)}" fill="none" stroke="#e0f2fe" stroke-width="1.5" opacity=".8">${MOV(`0 0;${n1(r() * 30 - 15)} -640`, n1(6 + r() * 8), -r() * 10)}</circle>`; }
    for (let i = 0; i < 4; i += 1) { const y = n1(80 + r() * 260); const col = ['#fbbf24', '#38bdf8', '#f472b6', '#a3e635'][i]; const d = n1(14 + r() * 10); s += `<g>${MOV(`-60 0;660 ${n1(r() * 40 - 20)}`, d, -r() * d)}<path d="M0 ${y} q18 -14 36 0 q-18 14 -36 0z M36 ${y} l12 -10 v20z" fill="${col}"/><circle cx="8" cy="${n1(y - 2)}" r="2" fill="#0f172a"/></g>`; }
    return { defs: grad('sky', a, b), svg: s };
  },
  sky(v, r, opt) {
    const [a, b, c] = OUT_SKY[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v === 5 ? stars(r, 60) : ''}${sun(n1(80 + r() * 440), v === 5 ? 100 : 140, 40, v === 5 ? '#fef9c3' : c, c)}${clouds(r, 5, '#fff', v === 5 ? 0.25 : 0.9)}`;
    if (opt === 'balloon') {
      for (let i = 0; i < 3; i += 1) {
        const x = n1(60 + r() * 480); const y = n1(90 + r() * 200); const sc = n1(0.5 + r() * 0.6); const col = ['#ef4444', '#f59e0b', '#10b981', '#6366f1', '#ec4899'][Math.floor(r() * 5)];
        s += `<g>${MOV(`0 0;0 -18;0 0`, n1(7 + r() * 5), r() * 3)}<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 -60 C40 -60 52 -20 30 14 L12 34 H-12 L-30 14 C-52 -20 -40 -60 0 -60Z" fill="${col}"/><path d="M0 -60 C14 -60 18 -20 10 14 L4 34 H-4 L-10 14 C-18 -20 -14 -60 0 -60Z" fill="#fff" opacity=".35"/><path d="M-10 34 l2 14 h16 l2 -14" stroke="#5c3d2e" stroke-width="2" fill="none"/><rect x="-9" y="46" width="18" height="12" fill="#8b5a2b"/></g></g>`;
      }
    } else s += `<g>${MOV('-200 0;800 -60', 16)}<path d="M0 200 l40 -6 l10 -12 h6 l-4 14 l24 -4 l6 -6 h4 l-2 10 l-82 12z" fill="#f8fafc"/><line x1="-160" y1="214" x2="0" y2="204" stroke="#fff" stroke-width="3" opacity=".6"/></g>`;
    for (let i = 0; i < 4; i += 1) { const gx = n1(r() * 500); const gy = n1(80 + r() * 200); s += `<g>${MOV(`0 0;${n1(40 + r() * 40)} -10;0 0`, n1(6 + r() * 4))}<path d="M${gx} ${gy} q7 -7 13 0 q6 -7 13 0" fill="none" stroke="#334155" stroke-width="2.5" stroke-linecap="round"/></g>`; }
    return { defs: grad('sky', a, b), svg: s };
  },
  garden(v, r, opt) {
    const [a, b] = [['#fde2e4', '#fff1e6'], ['#c7f9cc', '#f1faee'], ['#ffe5b4', '#fff8e7'], ['#ffccd5', '#ffe5ec'], ['#cdb4db', '#ffc8dd'], ['#1d3557', '#457b9d']][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v === 5 ? stars(r, 40, 600, 260) : ''}`;
    if (opt === 'studio') s += `<g><path d="M440 600 L480 260 L520 600 M480 260 L480 600" stroke="#7c4a1e" stroke-width="7" fill="none"/><rect x="420" y="250" width="130" height="150" rx="4" fill="#fffaf0" stroke="#7c4a1e" stroke-width="5"/><circle cx="465" cy="305" r="22" fill="#f59e0b" opacity=".85"/><path d="M432 380 Q470 330 540 370" stroke="#3b82f6" stroke-width="10" fill="none" opacity=".8"/><circle cx="515" cy="290" r="14" fill="#ec4899" opacity=".8"/></g>`;
    else s += `<path d="M40 600 V260 Q40 160 140 160 Q240 160 240 260 V600" fill="none" stroke="#8b5a2b" stroke-width="10" opacity=".55"/>`;
    s += `<path d="M0 470 Q300 430 600 470 V600 H0Z" fill="#65a30d"/>`;
    for (let i = 0; i < 22; i += 1) {
      const x = n1(r() * 600); const y = n1(460 + r() * 130); const col = ['#f43f5e', '#f59e0b', '#a855f7', '#ec4899', '#facc15', '#fb7185'][Math.floor(r() * 6)]; const R = n1(7 + r() * 7);
      s += `<g>${ROT(`-5 ${x} ${y};5 ${x} ${y};-5 ${x} ${y}`, n1(3 + r() * 3))}<line x1="${x}" y1="${y}" x2="${x}" y2="600" stroke="#3f6212" stroke-width="3"/>${[0, 72, 144, 216, 288].map((d) => `<circle cx="${n1(x + R * Math.cos((d * Math.PI) / 180))}" cy="${n1(y + R * Math.sin((d * Math.PI) / 180))}" r="${n1(R * 0.75)}" fill="${col}"/>`).join('')}<circle cx="${x}" cy="${y}" r="${n1(R * 0.55)}" fill="#fde047"/></g>`;
    }
    for (let i = 0; i < 3; i += 1) { const col = ['#f97316', '#3b82f6', '#ec4899'][i]; const d = n1(12 + r() * 6); s += `<g>${MOV(`${n1(r() * 600)} ${n1(150 + r() * 200)};${n1(r() * 600)} ${n1(100 + r() * 250)};${n1(r() * 600)} ${n1(150 + r() * 200)}`, d)}<g><path d="M0 0 q-16 -18 -18 2 q2 12 18 -2 q16 -18 18 2 q-2 12 -18 -2z" fill="${col}"/>${A('opacity', '1;.6;1', 0.4)}</g></g>`; }
    return { defs: grad('sky', a, b), svg: s };
  },
  market(v0, r, opt) {
    const fest = opt === 'festival';
    const v = fest ? 5 : v0;
    const [a, b] = opt === 'kitchen' ? ['#fef3c7', '#fde68a'] : OUT_SKY[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>`;
    if (opt === 'kitchen') {
      s += `<g opacity=".35" fill="none" stroke="#fff" stroke-width="2">`;
      for (let y = 0; y < 600; y += 40) s += `<path d="M0 ${y} H600"/>`;
      for (let x = 0; x < 600; x += 40) s += `<path d="M${x} 0 V600"/>`;
      s += `</g><g fill="#475569">`;
      for (const [x, R] of [[90, 34], [170, 26], [450, 30], [520, 22]]) s += `<g>${ROT(`-4 ${x} 40;4 ${x} 40;-4 ${x} 40`, 3, r())}<line x1="${x}" y1="40" x2="${x}" y2="${100 - R}" stroke="#475569" stroke-width="4"/><circle cx="${x}" cy="${100 + R / 2}" r="${R}"/></g>`;
      s += `</g>`;
      for (let i = 0; i < 3; i += 1) s += `<path d="M${120 + i * 160} 520 q-12 -30 0 -60 q12 -30 0 -60" stroke="#fff" stroke-width="6" fill="none" opacity=".5">${A('opacity', '0;.6;0', 4, i)}${MOV('0 20;0 -30', 4, i)}</path>`;
    } else {
      s += fest ? stars(r, 40, 600, 250) : clouds(r, 2);
      for (const [x, w, col] of [[0, 190, '#ef4444'], [205, 190, '#f59e0b'], [410, 190, '#10b981']]) {
        s += `<rect x="${x + 10}" y="300" width="${w - 20}" height="300" fill="${fest ? '#1e1b4b' : '#7c5a3b'}"/><g>`;
        for (let i = 0; i < 6; i += 1) s += `<path d="M${x + (i * w) / 6} 260 h${n1(w / 6)} v40 q-${n1(w / 12)} 18 -${n1(w / 6)} 0z" fill="${i % 2 ? '#fff' : col}"/>`;
        s += `</g>`;
      }
    }
    s += `<g>${ROT('-2 300 60;2 300 60;-2 300 60', 4)}<path d="M-10 60 Q300 150 610 60" fill="none" stroke="#475569" stroke-width="2"/>`;
    for (let i = 0; i < 12; i += 1) { const x = 20 + i * 50; const y = n1(60 + 90 * (1 - ((x - 300) / 310) ** 2) * 0.95); s += `<path d="M${x - 14} ${n1(y - 6)} h28 l-14 26z" fill="${['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'][i % 6]}"/>`; }
    s += `</g>`;
    if (fest) {
      for (let i = 0; i < 4; i += 1) {
        const x = n1(80 + r() * 440); const y = n1(80 + r() * 140); const col = ['#f472b6', '#facc15', '#60a5fa', '#34d399'][i]; const d = n1(2.5 + r() * 2);
        s += `<g transform="translate(${x} ${y})">${[...Array(12)].map((_, j) => `<line x1="0" y1="0" x2="${n1(40 * Math.cos((j * Math.PI) / 6))}" y2="${n1(40 * Math.sin((j * Math.PI) / 6))}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`).join('')}${A('opacity', '0;1;0;0', d, i * 0.7)}</g>`;
      }
      for (let i = 0; i < 6; i += 1) { const x = n1(r() * 600); s += `<g>${MOV(`0 0;${n1(r() * 30 - 15)} -260`, n1(10 + r() * 8), -r() * 10)}<rect x="${x}" y="560" width="22" height="28" rx="6" fill="#f97316"/><rect x="${n1(x + 6)}" y="566" width="10" height="16" fill="#fde68a"/></g>`; }
    }
    return { defs: grad('sky', a, b), svg: s };
  },
  workshop(v, r) {
    const [a, b, c] = [['#0f3d3e', '#082626', '#5eead4'], ['#1e293b', '#0f172a', '#fbbf24'], ['#3f2a1a', '#1c120a', '#f59e0b'], ['#1e3a8a', '#0b1437', '#93c5fd'], ['#3b0764', '#1e0533', '#e879f9'], ['#14532d', '#052e16', '#86efac']][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/><g stroke="${c}" stroke-width="1" opacity=".18">`;
    for (let x = 0; x <= 600; x += 30) s += `<line x1="${x}" y1="0" x2="${x}" y2="600"/>`;
    for (let y = 0; y <= 600; y += 30) s += `<line x1="0" y1="${y}" x2="600" y2="${y}"/>`;
    s += `</g>`;
    for (const [x, y, R, t, d] of [[90, 120, 70, 12, 16], [190, 210, 40, 8, -10], [510, 150, 80, 14, -20], [460, 290, 44, 9, 12]]) {
      s += `<g opacity=".8"><path d="${gearPath(x, y, R, t)}" fill="${c}" opacity=".55"/><circle cx="${x}" cy="${y}" r="${n1(R * 0.3)}" fill="${a}"/>${ROT(d > 0 ? `0 ${x} ${y};360 ${x} ${y}` : `360 ${x} ${y};0 ${x} ${y}`, Math.abs(d))}</g>`;
    }
    for (let i = 0; i < 8; i += 1) s += `<circle cx="${n1(60 + r() * 480)}" cy="${n1(350 + r() * 100)}" r="2.5" fill="#fde047">${A('opacity', '0;1;0', n1(0.8 + r()), r() * 2)}</circle>`;
    return { defs: grad('sky', a, b), svg: s };
  },
  stadium(v, r, opt) {
    const stage = opt === 'stage';
    const [a, b, c] = stage ? [['#2a0a3d', '#0b0217', '#f0abfc'], ['#3b0a0a', '#120202', '#fca5a5'], ['#0a1a3d', '#020617', '#93c5fd'], ['#3d2a0a', '#120c02', '#fde68a'], ['#0a3d2a', '#02120c', '#86efac'], ['#1f0a3d', '#05020f', '#c4b5fd']][v] : [['#0b1d3a', '#1e3a8a', '#fde68a'], ['#111827', '#374151', '#93c5fd'], ['#1e1b4b', '#4338ca', '#fbcfe8'], ['#0c4a6e', '#0369a1', '#fef08a'], ['#3b0764', '#6d28d9', '#fde68a'], ['#052e16', '#166534', '#fef9c3']][v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>`;
    if (stage) s += `<path d="M0 0 H120 Q90 300 120 600 H0Z M600 0 H480 Q510 300 480 600 H600Z" fill="#991b1b"/><path d="M0 0 H600 V50 Q300 90 0 50Z" fill="#7f1d1d"/>`;
    else for (let row = 0; row < 5; row += 1) { const y = 300 + row * 34; s += `<path d="M0 ${y} Q300 ${y - 40} 600 ${y} V${y + 30} Q300 ${y - 10} 0 ${y + 30}Z" fill="${row % 2 ? '#1f2937' : '#334155'}"/>`; for (let i = 0; i < 20; i += 1) s += `<circle cx="${n1(i * 31 + r() * 10)}" cy="${n1(y + 10 - 30 * (1 - ((i * 31 - 300) / 300) ** 2))}" r="5" fill="${['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#e5e7eb'][Math.floor(r() * 5)]}" opacity=".8"/>`; }
    for (const [x, d] of [[60, 0], [540, 1.5]]) s += `<g opacity=".3">${ROT(`-25 ${x} 0;25 ${x} 0;-25 ${x} 0`, 7, d)}<path d="M${x} 0 L${x - 90} 600 L${x + 90} 600Z" fill="${c}"/></g>`;
    for (let i = 0; i < 26; i += 1) { const x = n1(r() * 600); s += `<rect x="${x}" y="-10" width="6" height="10" fill="${['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#f472b6'][i % 5]}">${MOV(`0 0;${n1(r() * 40 - 20)} 620`, n1(5 + r() * 5), -r() * 8)}</rect>`; }
    if (stage) for (let i = 0; i < 4; i += 1) s += `<text x="${n1(140 + r() * 320)}" y="420" font-size="34" fill="${c}" opacity="0">♪${A('opacity', '0;.9;0', 4, i)}${MOV('0 0;10 -260', 4, i)}</text>`;
    return { defs: grad('sky', a, b), svg: s };
  },
  ruins(v, r) {
    const [a, b, c] = OUT_SKY[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/>${v === 5 ? stars(r, 50, 600, 300) : clouds(r, 2)}${sun(n1(250 + r() * 250), v === 5 ? 100 : 200, 50, v === 5 ? '#fef9c3' : c, c)}`;
    s += `<path d="M0 420 Q300 380 600 420 V600 H0Z" fill="#a8876b"/>`;
    for (const [x, h, broken] of [[40, 300, 0], [120, 220, 1], [470, 260, 1], [550, 330, 0]]) s += `<rect x="${x - 22}" y="${440 - h}" width="44" height="${h}" fill="#d6c7a1"/><g stroke="#b8a77f" stroke-width="3">${[...Array(3)].map((_, i) => `<line x1="${x - 12 + i * 12}" y1="${440 - h}" x2="${x - 12 + i * 12}" y2="440"/>`).join('')}</g>${broken ? `<path d="M${x - 22} ${440 - h} l12 -14 l10 10 l12 -16 l10 20z" fill="#d6c7a1"/>` : `<rect x="${x - 30}" y="${440 - h - 16}" width="60" height="16" fill="#cbbb92"/>`}`;
    s += `<path d="M200 440 V300 Q300 220 400 300 V440 H370 V310 Q300 260 230 310 V440Z" fill="#cbbb92"/>`;
    for (let i = 0; i < 6; i += 1) { const x = n1(r() * 600); s += `<path d="M${x} ${n1(150 + r() * 100)} q10 30 -4 60 q-12 30 4 60" stroke="#4d7c0f" stroke-width="4" fill="none"><animate attributeName="stroke-width" values="4;5;4" dur="5s" repeatCount="indefinite"/></path>`; }
    return { defs: grad('sky', a, b), svg: s };
  },
  observatory(v, r) {
    const [a, b, c] = SPACE[v];
    let s = `<rect width="600" height="600" fill="url(#sky)"/><g opacity=".35" filter="url(#blur)"><path d="M-50 380 Q300 120 650 60 L650 160 Q300 220 -50 460Z" fill="${c}"/></g>${stars(r, 120, 600, 450, 0.25)}`;
    s += `<g><line x1="0" y1="0" x2="60" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>${MOV('-100 40;700 260;700 260', 7, r() * 4)}</g>`;
    s += `<path d="M0 470 Q200 430 600 480 V600 H0Z" fill="#0f172a"/><g fill="#1e293b"><rect x="440" y="380" width="130" height="100"/><path d="M430 384 Q505 300 580 384Z"/></g><rect x="500" y="318" width="12" height="40" fill="#0f172a" transform="rotate(-30 506 338)"/>`;
    return { defs: grad('sky', a, b), svg: s };
  },
};

// ---------------------------------------------------------------------------------------------- tubuh, kepala, benda
function outfit(style, col, acc, k) {
  const dark = shade(col, -0.35);
  const body = (fill) => `<path d="M100 600 C104 484 180 430 300 424 C420 430 496 484 500 600Z" fill="${fill}"/>`;
  switch (style) {
    case 'koko': return `${body(col)}<path d="M262 420 Q300 436 338 420 L340 446 Q300 460 260 446Z" fill="${shade(col, 0.18)}"/><line x1="300" y1="452" x2="300" y2="600" stroke="${dark}" stroke-width="3"/>${[480, 516, 552, 588].map((y) => `<circle cx="300" cy="${y}" r="5" fill="${acc}"/>`).join('')}<path d="M286 456 l14 10 l14 -10" fill="none" stroke="${acc}" stroke-width="2.5"/>`;
    case 'suit': return `${body(col)}<path d="M258 424 L300 520 L342 424Z" fill="#f8fafc"/><path d="M292 440 h16 l7 86 l-15 18 l-15 -18z" fill="${acc}"/><path d="M256 424 L300 522 L236 500 L226 446Z M344 424 L300 522 L364 500 L374 446Z" fill="${dark}"/><circle cx="300" cy="560" r="6" fill="${dark}"/>`;
    case 'space': return `${body('#e8edf5')}<path d="M100 600 C104 520 150 470 200 452 L210 600Z M500 600 C496 520 450 470 400 452 L390 600Z" fill="${col}"/><ellipse cx="300" cy="430" rx="92" ry="26" fill="#cbd5e1" stroke="#94a3b8" stroke-width="5"/><rect x="250" y="490" width="100" height="62" rx="10" fill="#1e293b"/>${[[270, '#22c55e', 1.2], [300, '#f59e0b', 1.8], [330, '#ef4444', 1.5]].map(([x, c, d]) => `<circle cx="${x}" cy="510" r="7" fill="${c}">${A('opacity', '1;.25;1', d)}</circle>`).join('')}<rect x="262" y="528" width="76" height="8" rx="4" fill="${acc}"/>`;
    case 'pilot': return `${body('#7c4a2a')}<path d="M226 430 Q300 470 374 430 L392 470 Q300 520 208 470Z" fill="#f3e2c7"/><line x1="300" y1="490" x2="300" y2="600" stroke="#4a2c18" stroke-width="5"/><rect x="330" y="520" width="44" height="30" rx="4" fill="${col}"/><path d="M336 528 h32" stroke="${acc}" stroke-width="3"/>`;
    case 'captain': return `${body(col)}<path d="M262 422 L300 470 L338 422Z" fill="#f8fafc"/>${[490, 530, 570].map((y) => `<circle cx="270" cy="${y}" r="7" fill="${acc}"/><circle cx="330" cy="${y}" r="7" fill="${acc}"/>`).join('')}<path d="M150 470 q40 -26 84 -20 l-6 24 q-40 -4 -72 14z M450 470 q-40 -26 -84 -20 l6 24 q40 -4 72 14z" fill="${acc}"/>${[160, 176, 192, 408, 424, 440].map((x) => `<line x1="${x}" y1="${x < 300 ? 474 : 474}" x2="${x}" y2="490" stroke="${acc}" stroke-width="3"/>`).join('')}`;
    case 'robe': return `${body(col)}<path d="M240 424 L300 560 L360 424Z" fill="#f8fafc"/><path d="M240 424 L300 560 L360 424" fill="none" stroke="${acc}" stroke-width="12"/><path d="M240 424 L300 560 L360 424" fill="none" stroke="${dark}" stroke-width="3" stroke-dasharray="4 6"/><path d="M160 600 Q170 520 220 480 M440 600 Q430 520 380 480" stroke="${dark}" stroke-width="4" fill="none" opacity=".5"/>`;
    case 'chef': return `${body('#f8fafc')}<path d="M248 430 Q300 470 352 430 L344 466 Q300 490 256 466Z" fill="${col}"/>${[500, 540, 580].map((y) => `<circle cx="276" cy="${y}" r="6" fill="#cbd5e1"/><circle cx="324" cy="${y}" r="6" fill="#cbd5e1"/>`).join('')}`;
    case 'lab': return `${body('#f8fafc')}<path d="M262 424 L300 500 L338 424Z" fill="${col}"/><path d="M256 424 L300 530 L240 600 H226 L226 446Z M344 424 L300 530 L360 600 H374 L374 446Z" fill="#e2e8f0"/><rect x="380" y="500" width="54" height="40" rx="4" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="3"/><line x1="392" y1="492" x2="392" y2="516" stroke="#2563eb" stroke-width="5"/><line x1="404" y1="490" x2="404" y2="516" stroke="${acc}" stroke-width="5"/>`;
    case 'explorer': return `${body('#d6c08f')}<path d="M100 600 C104 500 170 448 236 434 L250 600Z M500 600 C496 500 430 448 364 434 L350 600Z" fill="${col}"/><rect x="190" y="500" width="44" height="40" rx="5" fill="${dark}"/><rect x="366" y="500" width="44" height="40" rx="5" fill="${dark}"/><path d="M220 436 L380 600" stroke="#5c3d2e" stroke-width="12"/>`;
    case 'royal': return `<path d="M70 600 C80 470 170 420 300 418 C430 420 520 470 530 600Z" fill="${col}"/><path d="M70 600 C80 470 170 420 300 418 C430 420 520 470 530 600" fill="none" stroke="${acc}" stroke-width="8"/>${body(shade(col, 0.25))}<path d="M190 446 Q300 500 410 446 Q420 476 400 486 Q300 530 200 486 Q180 476 190 446Z" fill="#f8fafc"/>${[220, 260, 300, 340, 380].map((x) => `<circle cx="${x}" cy="${x === 300 ? 498 : 486}" r="3" fill="#111"/>`).join('')}<circle cx="300" cy="540" r="16" fill="${acc}"/><circle cx="300" cy="540" r="8" fill="#e11d48">${A('opacity', '1;.6;1', 2)}</circle>`;
    case 'jersey': return `${body(col)}<path d="M120 520 Q150 460 210 440 L222 470 Q170 490 146 540Z M480 520 Q450 460 390 440 L378 470 Q430 490 454 540Z" fill="${acc}"/><path d="M262 424 L300 462 L338 424" fill="none" stroke="${acc}" stroke-width="10"/><text x="300" y="560" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="64" text-anchor="middle" fill="${acc}">${(k % 99) + 1}</text>`;
    case 'parka': return `<path d="M170 380 Q170 300 300 300 Q430 300 430 380 L430 440 H170Z" fill="#f3e8d6"/>${body(col)}${[480, 520, 560].map((y) => `<path d="M${n1(110 + (600 - y) * 0.2)} ${y} Q300 ${y + 20} ${n1(490 - (600 - y) * 0.2)} ${y}" fill="none" stroke="${dark}" stroke-width="3" opacity=".6"/>`).join('')}<line x1="300" y1="440" x2="300" y2="600" stroke="${acc}" stroke-width="5"/>`;
    case 'diver': return `${body('#f59e0b')}<path d="M100 600 C104 520 150 470 200 452 L210 600Z M500 600 C496 520 450 470 400 452 L390 600Z" fill="${col}"/><ellipse cx="300" cy="430" rx="94" ry="26" fill="#b45309" stroke="#78350f" stroke-width="5"/>${[220, 260, 340, 380].map((x) => `<circle cx="${x}" cy="432" r="5" fill="#fde68a"/>`).join('')}<rect x="270" y="490" width="60" height="50" rx="8" fill="#334155"/><circle cx="300" cy="515" r="14" fill="#38bdf8">${A('opacity', '1;.5;1', 2)}</circle>`;
    case 'farmer': default: return `${body(col)}<g opacity=".35" stroke="${acc}" stroke-width="5">${[150, 200, 250, 350, 400, 450].map((x) => `<line x1="${x}" y1="440" x2="${x}" y2="600"/>`).join('')}${[480, 530, 580].map((y) => `<line x1="100" y1="${y}" x2="500" y2="${y}"/>`).join('')}</g><path d="M262 424 L300 470 L338 424 L330 416 L300 450 L270 416Z" fill="${shade(col, 0.2)}"/>`;
  }
}

function scarf(sc) {
  const [, a, b, c] = sc;
  return `<path d="M244 408 Q300 448 356 408 L362 436 Q300 478 238 436Z" fill="url(#scf)"/><path d="M256 432 L300 452 L286 572 L246 562Z" fill="url(#scf)"/><g stroke="${b}" stroke-width="3">${[252, 260, 268, 276, 284].map((x, i) => `<line x1="${x - (i ? 0 : 0)}" y1="${564 + i * 2}" x2="${x - 2}" y2="${582 + i * 2}"/>`).join('')}</g><path d="M256 432 L300 452" stroke="${c}" stroke-width="2" opacity=".5"/><pattern id="scf" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><rect width="18" height="18" fill="${a}"/><rect y="2" width="18" height="4" fill="${b}"/><rect y="10" width="18" height="2" fill="${c}"/><rect y="14" width="18" height="2" fill="${b}" opacity=".7"/></pattern>`;
}

function headwear(h, back) {
  // back = digambar di belakang kepala (helm kaca & penutup telinga di depan)
  if (back) return h === 'turban' ? '' : '';
  const peci = (top, rim, extra = '') => `<path d="M194 182 Q300 204 406 182 L396 98 Q300 80 204 98Z" fill="url(#pc)"/><ellipse cx="300" cy="98" rx="96" ry="13" fill="${top}"/><path d="M196 170 Q300 192 404 170" fill="none" stroke="${rim}" stroke-width="6" opacity=".9"/>${extra}<path d="M224 104 Q232 140 228 176" stroke="#fff" stroke-width="5" opacity=".12" fill="none"/><linearGradient id="pc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(top, -0.3)}"/><stop offset=".45" stop-color="${top}"/><stop offset="1" stop-color="${shade(top, -0.45)}"/></linearGradient>`;
  switch (h) {
    case 'pecigold': return peci('#1a1a1a', '#d4a017', `<g fill="#d4a017">${[...Array(9)].map((_, i) => `<path d="M${222 + i * 20} 150 l7 -9 l7 9 l-7 9z"/>`).join('')}</g><path d="M204 128 Q300 146 396 128" stroke="#d4a017" stroke-width="2" fill="none"/>`);
    case 'pecimaroon': return peci('#6b1022', '#3d0a14');
    case 'kufi': return `<path d="M202 182 Q198 96 300 90 Q402 96 398 182 Q300 204 202 182Z" fill="#f8fafc"/><g fill="#e2e8f0">${[...Array(28)].map((_, i) => `<circle cx="${214 + (i % 14) * 13}" cy="${i < 14 ? 140 : 162}" r="3.2"/>`).join('')}</g><path d="M202 182 Q300 204 398 182" stroke="#cbd5e1" stroke-width="4" fill="none"/>`;
    case 'crown': return `${peci('#1a1a1a', '#d4a017')}<path d="M226 96 L236 40 L266 72 L300 26 L334 72 L364 40 L374 96Z" fill="#f5c542" stroke="#b8860b" stroke-width="4"/><circle cx="300" cy="62" r="9" fill="#e11d48">${A('opacity', '1;.6;1', 2)}</circle><circle cx="252" cy="80" r="6" fill="#2563eb"/><circle cx="348" cy="80" r="6" fill="#16a34a"/>`;
    case 'helmet': return `${peci('#1a1a1a', '#333')}<circle cx="300" cy="250" r="182" fill="#bae6fd" opacity=".14" stroke="#e0f2fe" stroke-width="7"/><path d="M180 140 Q220 90 280 80" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".55" fill="none"/>`;
    case 'headphones': return `${peci('#1a1a1a', '#333')}<path d="M186 262 Q176 60 300 56 Q424 60 414 262" fill="none" stroke="#111827" stroke-width="14"/><rect x="166" y="226" width="40" height="70" rx="16" fill="#ef4444"/><rect x="394" y="226" width="40" height="70" rx="16" fill="#ef4444"/>`;
    case 'captain': return `<path d="M200 170 Q196 110 300 100 Q404 110 400 170Z" fill="#f8fafc"/><path d="M186 92 Q300 50 414 92 L404 128 Q300 110 196 128Z" fill="#f8fafc"/><rect x="198" y="150" width="204" height="24" fill="#111827"/><path d="M196 172 Q300 214 404 172 Q300 196 196 172Z" fill="#0f172a"/><circle cx="300" cy="124" r="16" fill="#d4a017"/><path d="M290 124 h20 M300 114 v20" stroke="#7c2d12" stroke-width="3"/>`;
    case 'turban': return `<path d="M190 184 Q170 90 300 70 Q430 90 410 184 Q300 210 190 184Z" fill="#f1f5f9"/>${[0, 1, 2, 3].map((i) => `<path d="M${196 + i * 4} ${172 - i * 22} Q300 ${120 - i * 22} ${404 - i * 4} ${172 - i * 22}" fill="none" stroke="#cbd5e1" stroke-width="5"/>`).join('')}<circle cx="300" cy="126" r="12" fill="#10b981"/><path d="M300 112 q8 -24 2 -40" stroke="#fbbf24" stroke-width="4" fill="none"/>`;
    case 'explorerhat': return `<path d="M130 172 Q300 120 470 172 Q300 210 130 172Z" fill="#a16207"/><path d="M208 168 Q204 92 300 86 Q396 92 392 168Z" fill="#ca8a04"/><path d="M206 150 Q300 168 394 150 L392 166 Q300 184 208 166Z" fill="#5c3d2e"/>`;
    case 'earmuffs': return `${peci('#1a1a1a', '#333')}<path d="M190 250 Q186 90 300 82 Q414 90 410 250" fill="none" stroke="#64748b" stroke-width="10"/><circle cx="192" cy="262" r="30" fill="#f8fafc"/><circle cx="408" cy="262" r="30" fill="#f8fafc"/>`;
    case 'aviator': return `<path d="M196 200 Q186 86 300 80 Q414 86 404 200 Q300 170 196 200Z" fill="#7c4a2a"/><path d="M300 82 v100" stroke="#5c3317" stroke-width="3"/><g><circle cx="256" cy="150" r="26" fill="#7dd3fc" stroke="#a16207" stroke-width="7"/><circle cx="344" cy="150" r="26" fill="#7dd3fc" stroke="#a16207" stroke-width="7"/><rect x="280" y="144" width="40" height="10" fill="#a16207"/><path d="M244 140 l14 -8" stroke="#fff" stroke-width="4" opacity=".7"/></g>`;
    case 'hardhat': return `<path d="M200 170 Q200 86 300 82 Q400 86 400 170Z" fill="#facc15"/><path d="M170 176 Q300 150 430 176 L428 190 Q300 168 172 190Z" fill="#eab308"/><path d="M300 84 V168" stroke="#ca8a04" stroke-width="12"/>`;
    case 'chef': return `<path d="M210 176 V120 Q160 110 176 70 Q190 34 236 50 Q250 14 300 20 Q350 14 364 50 Q410 34 424 70 Q440 110 390 120 V176Z" fill="#f8fafc"/><path d="M210 150 H390" stroke="#e2e8f0" stroke-width="6"/>`;
    case 'flowercrown': return `${peci('#1a1a1a', '#333')}${[...Array(9)].map((_, i) => { const x = 210 + i * 22.5; const y = 176 + Math.sin((i / 8) * Math.PI) * 8; const col = ['#f43f5e', '#f59e0b', '#a855f7', '#ec4899'][i % 4]; return `<circle cx="${n1(x)}" cy="${n1(y)}" r="10" fill="${col}"/><circle cx="${n1(x)}" cy="${n1(y)}" r="4" fill="#fde047"/>`; }).join('')}`;
    case 'peci': default: return peci('#141414', '#000');
  }
}

function face(p, skin, hair, k) {
  const [, sk, skd] = SKIN[p.skin];
  const hc = HAIR[p.hair][1];
  const beardC = shade(hc, -0.15);
  const e = p.expr;
  // rambut bergelombang di belakang & samping kepala
  let s = `<path d="M196 200 C176 240 186 300 206 334 C214 322 210 300 222 290 L378 290 C390 300 386 322 394 334 C414 300 424 240 404 200Z" fill="${hc}"/>`;
  s += `<rect x="262" y="340" width="76" height="90" fill="${skd}"/><path d="M262 400 Q300 420 338 400 V430 H262Z" fill="${shade(skd, -0.12)}"/>`;
  s += `<ellipse cx="202" cy="264" rx="17" ry="27" fill="${skd}"/><ellipse cx="398" cy="264" rx="17" ry="27" fill="${skd}"/><path d="M196 256 q6 -6 10 4" stroke="${shade(skd, -0.2)}" stroke-width="3" fill="none"/>`;
  s += `<path d="M300 132 C366 132 402 184 402 250 C402 318 370 370 300 380 C230 370 198 318 198 250 C198 184 234 132 300 132Z" fill="url(#skin)"/>`;
  // rambut samping (cambang bergelombang)
  s += `<path d="M206 176 C196 206 198 236 210 262 C214 242 212 222 222 206 C218 196 214 186 206 176Z M394 176 C404 206 402 236 390 262 C386 242 388 222 378 206 C382 196 386 186 394 176Z" fill="${hc}"/>`;
  s += `<ellipse cx="240" cy="304" rx="20" ry="11" fill="#ff7a7a" opacity="${e === 5 ? 0.32 : 0.18}"/><ellipse cx="360" cy="304" rx="20" ry="11" fill="#ff7a7a" opacity="${e === 5 ? 0.32 : 0.18}"/>`;
  // alis
  const brow = e === 3 ? ['M230 214 Q258 214 282 228', 'M318 228 Q342 214 370 214'] : e === 4 ? ['M230 206 Q256 190 282 204', 'M318 204 Q344 190 370 206'] : ['M230 220 Q256 206 282 216', 'M318 216 Q344 206 370 220'];
  s += brow.map((d) => `<path d="${d}" stroke="${hc}" stroke-width="9" stroke-linecap="round" fill="none"/>`).join('');
  // mata (berkedip)
  const mata = (cx, side) => {
    if (e === 1 || (e === 2 && side === 1)) return `<path d="M${cx - 16} 258 Q${cx} 242 ${cx + 16} 258" stroke="#2b1a10" stroke-width="5" stroke-linecap="round" fill="none"/>`;
    const ry = e === 4 ? 15 : e === 3 ? 10 : 12; const rx = e === 4 ? 15 : 17; const dy = e === 5 ? -4 : 0; const dx = e === 5 ? 3 : 0;
    return `<g><ellipse cx="${cx}" cy="256" rx="${rx}" ry="${ry}" fill="#fff"/><circle cx="${cx + dx}" cy="${257 + dy}" r="9.5" fill="#4a2c18"/><circle cx="${cx + dx}" cy="${257 + dy}" r="4.6" fill="#0b0705"/><circle cx="${cx + dx + 3.5}" cy="${253 + dy}" r="3" fill="#fff"/><clipPath id="mk${side}"><ellipse cx="${cx}" cy="256" rx="${rx + 1}" ry="${ry + 1}"/></clipPath><rect x="${cx - rx - 2}" y="${256 - ry - 2}" width="${2 * rx + 4}" height="0" fill="${sk}" clip-path="url(#mk${side})">${A('height', `0;0;${2 * ry + 4};0`, n1(4.5 + (k % 7) * 0.3))}</rect><path d="M${cx - rx} ${256 - ry + 2} Q${cx} ${256 - ry - 6} ${cx + rx} ${256 - ry + 2}" stroke="#2b1a10" stroke-width="3" fill="none"/></g>`;
  };
  s += mata(256, 0) + mata(344, 1);
  // hidung
  s += `<path d="M300 262 Q290 294 298 304 Q308 308 316 298" stroke="${shade(skd, -0.25)}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  // mulut
  const mouth = e === 1 ? `<path d="M266 326 Q300 372 334 326 Q300 338 266 326Z" fill="#7f1d1d"/><path d="M272 328 Q300 338 328 328 L326 336 Q300 344 274 336Z" fill="#fff"/>`
    : e === 4 ? `<ellipse cx="300" cy="338" rx="11" ry="14" fill="#7f1d1d"/>`
      : e === 3 ? `<path d="M276 334 Q304 346 328 328" stroke="#7f1d1d" stroke-width="5" stroke-linecap="round" fill="none"/>`
        : `<path d="M272 328 Q300 350 328 328" stroke="#7f1d1d" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M286 340 Q300 346 314 340" stroke="${shade(sk, -0.15)}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  s += mouth;
  // kumis tipis & janggut kambing (ciri pemilik)
  const kumis = `<path d="M266 320 Q284 308 300 314 Q316 308 334 320 Q316 316 300 320 Q284 316 266 320Z" fill="${beardC}"/>`;
  const jang = [
    `<path d="M284 356 Q300 350 316 356 Q318 378 300 388 Q282 378 284 356Z" fill="${beardC}"/>`,
    `<path d="M280 354 Q300 346 320 354 Q324 382 300 394 Q276 382 280 354Z" fill="${beardC}"/>`,
    `<path d="M214 300 Q222 360 300 384 Q378 360 386 300 Q380 352 340 360 Q300 372 260 360 Q220 352 214 300Z" fill="${beardC}" opacity=".9"/><path d="M282 354 Q300 348 318 354 Q320 380 300 390 Q280 380 282 354Z" fill="${beardC}"/>`,
    `<path d="M284 354 Q300 348 316 354 Q320 392 300 418 Q280 392 284 354Z" fill="${beardC}"/>`,
  ][p.beard];
  s += (p.beard === 0 ? kumis.replace('fill=', 'opacity=".75" fill=') : kumis) + jang;
  return { s, defs: `<radialGradient id="skin" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${shade(sk, 0.12)}"/><stop offset=".75" stop-color="${sk}"/><stop offset="1" stop-color="${skd}"/></radialGradient>` };
}

function glasses(g) {
  switch (g) {
    case 1: return `<g fill="none" stroke="#c8a040" stroke-width="4"><circle cx="256" cy="256" r="24"/><circle cx="344" cy="256" r="24"/><path d="M280 254 Q300 244 320 254 M232 250 L204 244 M368 250 L396 244"/></g>`;
    case 2: return `<g fill="none" stroke="#111827" stroke-width="8"><rect x="226" y="234" width="60" height="44" rx="8"/><rect x="314" y="234" width="60" height="44" rx="8"/><path d="M286 252 h28 M226 248 L204 242 M374 248 L396 242"/></g>`;
    case 3: return `<g><path d="M224 240 h66 q-2 40 -34 40 q-32 0 -32 -40z M310 240 h66 q0 40 -32 40 q-32 0 -34 -40z" fill="#0f172a" opacity=".92"/><path d="M290 246 h20 M224 244 L204 240 M376 244 L396 240" stroke="#0f172a" stroke-width="5"/><path d="M236 250 l18 -4 M322 250 l18 -4" stroke="#fff" stroke-width="3" opacity=".6"/></g>`;
    case 4: return `<g fill="none" stroke="#d4a017" stroke-width="4"><circle cx="344" cy="256" r="25"/><path d="M366 268 Q380 320 372 380" stroke-width="2"/></g>`;
    case 5: return `<g fill="#f472b6" fill-opacity=".35" stroke="#db2777" stroke-width="4">${[256, 344].map((x) => `<path d="M${x} 228 l8 18 l20 2 l-15 13 l5 20 l-18 -10 l-18 10 l5 -20 l-15 -13 l20 -2z"/>`).join('')}<path d="M276 254 h48" fill="none"/></g>`;
    default: return '';
  }
}

function prop(pr, acc) {
  const P = {
    book: `<path d="M-46 -6 L0 6 L46 -6 L46 40 L0 52 L-46 40Z" fill="#1d4ed8"/><path d="M-40 -8 L0 2 L40 -8 L40 34 L0 44 L-40 34Z" fill="#fffbeb"/><path d="M0 2 V44" stroke="#cbd5e1" stroke-width="2"/><g stroke="#94a3b8" stroke-width="2">${[6, 14, 22].map((y) => `<line x1="-32" y1="${y}" x2="-8" y2="${y + 5}"/><line x1="8" y1="${y + 5}" x2="32" y2="${y}"/>`).join('')}</g>`,
    scroll: `<rect x="-34" y="-30" width="68" height="70" fill="#fdf2d0"/><rect x="-40" y="-38" width="80" height="12" rx="6" fill="#a16207"/><rect x="-40" y="36" width="80" height="12" rx="6" fill="#a16207"/><g stroke="#a8956b" stroke-width="2">${[-16, -6, 4, 14, 24].map((y) => `<line x1="-24" y1="${y}" x2="24" y2="${y}"/>`).join('')}</g>`,
    lantern: `<path d="M-6 -56 h12 v8 h-12z" fill="#7c2d12"/><path d="M-26 -48 h52 l-8 80 h-36z" fill="#b45309"/><path d="M-18 -40 h36 l-6 64 h-24z" fill="#fde68a">${A('opacity', '1;.55;1', 1.6)}</path><circle cx="0" cy="-8" r="46" fill="#fde68a" opacity=".22">${A('r', '40;52;40', 2)}</circle>`,
    globe: `<circle cx="0" cy="-6" r="40" fill="#38bdf8"/><path d="M-26 -26 q14 -6 20 6 q6 14 -10 18 q-12 4 -10 -24z M10 -36 q20 4 22 22 q-12 0 -16 -8 q-10 -4 -6 -14z M0 12 q14 -6 20 6 q-8 12 -20 -6z" fill="#22c55e"/><ellipse cx="0" cy="-6" rx="16" ry="40" fill="none" stroke="#e0f2fe" stroke-width="2" opacity=".7">${A('rx', '4;40;4', 6)}</ellipse><path d="M-46 -6 a46 46 0 0 0 92 0" fill="none" stroke="#a16207" stroke-width="5"/><rect x="-4" y="38" width="8" height="18" fill="#a16207"/>`,
    trophy: `<path d="M-30 -50 h60 v20 q0 36 -30 40 q-30 -4 -30 -40z" fill="#f5c542"/><path d="M-30 -42 q-24 0 -20 20 q4 14 22 12 M30 -42 q24 0 20 20 q-4 14 -22 12" fill="none" stroke="#f5c542" stroke-width="7"/><rect x="-8" y="10" width="16" height="20" fill="#d4a017"/><rect x="-26" y="30" width="52" height="14" rx="3" fill="#8b5a2b"/><path d="M-12 -40 v30" stroke="#fff" stroke-width="5" opacity=".5"/>`,
    star: `<line x1="0" y1="50" x2="0" y2="-10" stroke="#a16207" stroke-width="6"/><g>${ROT('0 0 -30;360 0 -30', 8)}<path d="M0 -62 l9 20 l22 3 l-16 15 l4 22 l-19 -11 l-19 11 l4 -22 l-16 -15 l22 -3z" fill="#fde047" stroke="#f59e0b" stroke-width="3"/></g><circle cx="0" cy="-30" r="44" fill="#fde047" opacity=".2">${A('opacity', '.1;.35;.1', 2)}</circle>`,
    rocket: `<g>${MOV('0 0;0 -6;0 0', 1.2)}<path d="M0 -64 Q22 -40 20 10 H-20 Q-22 -40 0 -64Z" fill="#f8fafc"/><circle cx="0" cy="-24" r="9" fill="#38bdf8" stroke="#64748b" stroke-width="3"/><path d="M-20 -6 L-36 18 H-20Z M20 -6 L36 18 H20Z" fill="#ef4444"/><path d="M-12 12 L0 44 L12 12Z" fill="#f59e0b">${A('opacity', '1;.5;1', 0.3)}</path></g>`,
    tablet: `<rect x="-38" y="-52" width="76" height="100" rx="10" fill="#111827"/><rect x="-32" y="-44" width="64" height="84" rx="4" fill="#0ea5e9">${A('opacity', '1;.7;1', 2.5)}</rect><path d="M-22 20 l12 -16 l10 10 l16 -26" stroke="#fff" stroke-width="4" fill="none"/>`,
    telescope: `<g transform="rotate(-35)"><rect x="-60" y="-12" width="96" height="24" rx="6" fill="#a16207"/><rect x="30" y="-16" width="26" height="32" rx="6" fill="#d4a017"/><rect x="-74" y="-8" width="18" height="16" rx="3" fill="#78350f"/></g>`,
    compass: `<circle cx="0" cy="-6" r="40" fill="#d4a017"/><circle cx="0" cy="-6" r="32" fill="#fffbeb"/><g stroke="#a8956b" stroke-width="2">${[0, 90, 180, 270].map((d) => `<line x1="0" y1="-36" x2="0" y2="-30" transform="rotate(${d} 0 -6)"/>`).join('')}</g><g>${ROT('-25 0 -6;25 0 -6;-25 0 -6', 3)}<path d="M0 -32 L6 -6 L0 20 L-6 -6Z" fill="#ef4444"/><path d="M0 20 L6 -6 L-6 -6Z" fill="#334155"/></g>`,
    fish: `<g>${ROT('-8 0 0;8 0 0;-8 0 0', 1.6)}<path d="M-44 0 Q-10 -34 30 0 Q-10 34 -44 0Z" fill="#f5c542"/><path d="M28 0 L52 -20 V20Z" fill="#f59e0b"/><circle cx="-26" cy="-4" r="4" fill="#111"/><path d="M-6 -16 q8 16 0 32" stroke="#d4a017" stroke-width="3" fill="none"/></g>`,
    quill: `<path d="M-10 50 Q0 0 40 -60 Q20 -10 -2 50Z" fill="#f8fafc"/><path d="M-10 50 Q14 -6 40 -60" stroke="#cbd5e1" stroke-width="2" fill="none"/><path d="M-12 52 l-4 14" stroke="#111827" stroke-width="4"/>`,
    seedling: `<path d="M-30 10 h60 l-8 40 h-44z" fill="#b45309"/><g>${ROT('-6 0 10;6 0 10;-6 0 10', 3)}<path d="M0 10 V-30" stroke="#16a34a" stroke-width="5"/><path d="M0 -24 Q-30 -40 -34 -14 Q-12 -6 0 -24Z M0 -30 Q26 -54 36 -26 Q14 -14 0 -30Z" fill="#22c55e"/></g>`,
    coffee: `<path d="M-30 -20 h50 v40 q0 18 -18 18 h-14 q-18 0 -18 -18z" fill="#f8fafc"/><path d="M20 -10 q20 0 18 14 q-2 12 -18 10" fill="none" stroke="#f8fafc" stroke-width="6"/><rect x="-30" y="-20" width="50" height="8" fill="${acc}"/>${[-16, 0].map((x, i) => `<path d="M${x} -26 q-8 -12 0 -24 q8 -12 0 -24" stroke="#e2e8f0" stroke-width="4" fill="none" opacity="0">${A('opacity', '0;.8;0', 3, i)}${MOV('0 6;0 -10', 3, i)}</path>`).join('')}`,
    kite: `<g>${ROT('-8 0 40;8 0 40;-8 0 40', 3)}<path d="M0 -70 L36 -20 L0 24 L-36 -20Z" fill="#ef4444"/><path d="M0 -70 L0 24 M-36 -20 H36" stroke="#fde68a" stroke-width="3"/><path d="M0 24 q10 12 0 24 q-10 12 0 24" stroke="${acc}" stroke-width="3" fill="none"/></g>`,
    mic: `<rect x="-8" y="0" width="16" height="50" rx="6" fill="#111827"/><circle cx="0" cy="-14" r="22" fill="#94a3b8"/><g stroke="#64748b" stroke-width="2">${[-24, -16, -8, 0].map((y) => `<line x1="-20" y1="${y}" x2="20" y2="${y}"/>`).join('')}</g>`,
    camera: `<rect x="-44" y="-26" width="88" height="56" rx="10" fill="#1f2937"/><rect x="-20" y="-36" width="34" height="14" rx="4" fill="#1f2937"/><circle cx="0" cy="2" r="20" fill="#0ea5e9" stroke="#94a3b8" stroke-width="5"/><circle cx="32" cy="-16" r="5" fill="#fde047">${A('opacity', '1;.1;1', 3)}</circle>`,
    wrench: `<g transform="rotate(30)"><rect x="-8" y="-40" width="16" height="90" rx="6" fill="#94a3b8"/><path d="M-22 -60 a24 24 0 1 0 44 0 l-10 0 v14 h-24 v-14z" fill="#94a3b8"/></g>`,
    brush: `<ellipse cx="-8" cy="10" rx="46" ry="32" fill="#e7c697"/><circle cx="16" cy="22" r="9" fill="#e7c697" stroke="#d6b07a" stroke-width="2"/>${[['#ef4444', -36, 0], ['#3b82f6', -20, -14], ['#facc15', 0, -16], ['#22c55e', -30, 20]].map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/>`).join('')}<path d="M10 -10 L44 -60" stroke="#7c4a1e" stroke-width="6"/><path d="M40 -56 l10 -14 l4 4 l-8 14z" fill="${acc}"/>`,
    oud: `<g transform="rotate(-25)"><ellipse cx="0" cy="10" rx="34" ry="42" fill="#a16207"/><ellipse cx="0" cy="10" rx="10" ry="10" fill="#3f2a1a"/><rect x="-6" y="-80" width="12" height="60" fill="#78350f"/><path d="M-6 -80 l-6 -10 h24 l-6 10z" fill="#5c3d2e"/>${[-3, 0, 3].map((x) => `<line x1="${x}" y1="-80" x2="${x}" y2="40" stroke="#fde68a" stroke-width="1"/>`).join('')}</g>`,
  };
  return P[pr] ?? '';
}

function companion(c, k) {
  switch (c) {
    case 1: return `<g transform="translate(120 520)"><path d="M-40 80 Q-44 10 0 6 Q44 10 40 80Z" fill="#f59e0b"/><path d="M-30 -10 L-36 -44 L-12 -24Z M30 -10 L36 -44 L12 -24Z" fill="#f59e0b"/><circle cx="0" cy="0" r="34" fill="#f59e0b"/><ellipse cx="-12" cy="-2" rx="6" ry="8" fill="#14532d"/><ellipse cx="12" cy="-2" rx="6" ry="8" fill="#14532d"/><rect x="-20" y="-12" width="40" height="0" fill="#f59e0b">${A('height', '0;0;18;0', 5.5)}</rect><path d="M-4 10 l4 4 l4 -4" stroke="#7c2d12" stroke-width="2" fill="none"/><path d="M-30 8 h-16 M30 8 h16" stroke="#7c2d12" stroke-width="2"/><g stroke="#d97706" stroke-width="4">${[-16, 0, 16].map((x) => `<line x1="${x}" y1="-30" x2="${x}" y2="-20"/>`).join('')}</g></g>`;
    case 2: return `<g transform="translate(410 412)">${MOV('0 0;0 -4;0 0', 1.4)}<ellipse cx="0" cy="0" rx="22" ry="18" fill="#38bdf8"/><circle cx="14" cy="-12" r="13" fill="#38bdf8"/><circle cx="18" cy="-14" r="3.5" fill="#111"/><path d="M26 -10 l10 3 l-10 3z" fill="#f59e0b"/><path d="M-6 -2 q-14 -14 -24 0 q12 6 24 0z" fill="#0284c7">${A('opacity', '1;.5;1', 0.6)}</path><path d="M-20 6 l-14 8" stroke="#0284c7" stroke-width="5"/></g>`;
    case 3: return `<g transform="translate(118 530)">${MOV('0 0;0 -6;0 0', 2)}<rect x="-34" y="-30" width="68" height="56" rx="14" fill="#cbd5e1"/><rect x="-24" y="-18" width="48" height="26" rx="8" fill="#0f172a"/><circle cx="-10" cy="-5" r="5" fill="#22d3ee">${A('opacity', '1;.3;1', 2)}</circle><circle cx="10" cy="-5" r="5" fill="#22d3ee">${A('opacity', '1;.3;1', 2)}</circle><line x1="0" y1="-30" x2="0" y2="-48" stroke="#94a3b8" stroke-width="4"/><circle cx="0" cy="-52" r="7" fill="#ef4444">${A('opacity', '1;.2;1', 1)}</circle><rect x="-26" y="26" width="52" height="40" rx="10" fill="#94a3b8"/></g>`;
    case 4: return `<g transform="translate(120 560)">${MOV('0 0;6 0;0 0', 4)}<ellipse cx="0" cy="0" rx="46" ry="28" fill="#15803d"/><path d="M-30 -8 Q0 -30 30 -8 M-20 6 Q0 -10 20 6" stroke="#166534" stroke-width="4" fill="none"/><circle cx="50" cy="-6" r="16" fill="#4ade80"/><circle cx="55" cy="-10" r="3" fill="#111"/><ellipse cx="-30" cy="24" rx="10" ry="8" fill="#4ade80"/><ellipse cx="28" cy="24" rx="10" ry="8" fill="#4ade80"/></g>`;
    case 5: return `<g>${MOV(`0 0;${10 + (k % 5)} -16;0 0`, 4)}<circle cx="130" cy="430" r="30" fill="#fde68a" opacity=".3">${A('r', '26;38;26', 3)}</circle><circle cx="130" cy="430" r="14" fill="#fffbeb"/><circle cx="130" cy="430" r="7" fill="#fde047"/></g>`;
    default: return '';
  }
}

function bingkai(rank) {
  if (rank === 0) return '';
  if (rank === 1) return `<rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="#e2e8f0" stroke-width="6" opacity=".9"/>`;
  if (rank === 2) return `<rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="#a855f7" stroke-width="8"/>${[[26, 26], [574, 26], [26, 574], [574, 574]].map(([x, y]) => `<path d="M${x} ${y - 12} l12 12 l-12 12 l-12 -12z" fill="#e9d5ff"/>`).join('')}`;
  if (rank === 3) return `<rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="url(#gold)" stroke-width="12"/><rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="#fff7cc" stroke-width="2" opacity=".8">${A('opacity', '.2;.9;.2', 3)}</rect>`;
  return `<rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="url(#gold)" stroke-width="14"/><rect x="10" y="10" width="580" height="580" rx="22" fill="none" stroke="#fffbe6" stroke-width="5" stroke-dasharray="40 120">${A('stroke-dashoffset', '0;-640', 4)}</rect>`;
}

/** SVG karakter AXTO Heroes (animasi SMIL: berkedip, bernapas, latar bergerak). */
export function heroSvg(key, k) {
  const d = heroDna(key, k);
  if (!d) return null;
  const t = TEMA[d.theme];
  const p = d.pick;
  const r = rng(d.seed ^ 0x9e3779b9);
  const sc = SCENE[t.scene](p.scene, r, t.opt);
  const [, col, acc] = OUTFIT_COLORS[p.color];
  const f = face(p, SKIN[p.skin], HAIR[p.hair], k);
  const aura = d.rank >= 3 ? `<circle cx="300" cy="330" r="250" fill="url(#aura)">${A('opacity', '.55;1;.55', 4)}</circle>` : '';
  const sparkle = d.rank === 4 ? [...Array(8)].map((_, i) => { const a = (i / 8) * Math.PI * 2; return `<path d="M${n1(300 + 230 * Math.cos(a))} ${n1(300 + 230 * Math.sin(a) - 10)} l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#fff7cc">${A('opacity', '0;1;0', 2, i * 0.25)}</path>`; }).join('') : '';
  const helm = p.head === 'helmet' || p.head === 'earmuffs' || p.head === 'headphones';
  const hw = headwear(p.head, false);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="1000" height="1000"><defs>${sc.defs}${f.defs}<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#d4a017"/><stop offset="1" stop-color="#fff1a8"/></linearGradient><radialGradient id="aura"><stop offset="0" stop-color="#fff7cc" stop-opacity=".75"/><stop offset="1" stop-color="#fff7cc" stop-opacity="0"/></radialGradient></defs>`
    + `<clipPath id="all"><rect width="600" height="600" rx="24"/></clipPath><g clip-path="url(#all)">${sc.svg}${aura}${sparkle}`
    + `<g>${MOV('0 0;0 -5;0 0', 4.2)}${outfit(p.outfit, col, acc, k)}${scarf(SCARVES[p.scarf])}${f.s}${glasses(p.glasses)}${helm ? '' : hw}${helm ? hw : ''}</g>`
    + `<g transform="translate(450 470)"><path d="M10 130 Q-8 80 -10 46 L26 40 Q34 80 44 130Z" fill="${p.outfit === 'space' ? '#e8edf5' : col}"/><circle cx="8" cy="42" r="22" fill="${SKIN[p.skin][1]}"/><g transform="translate(6 -14)">${prop(p.prop, acc)}</g><path d="M-8 34 q14 -10 30 0" stroke="${SKIN[p.skin][2]}" stroke-width="4" fill="none"/></g>`
    + `${companion(p.pet, k)}${bingkai(d.rank)}</g></svg>`;
}

/**
 * Halaman pemutar (animation_url): SVG layar penuh, TERSEMAT — tanpa alamat luar, supaya OpenSea menyalinnya ke CDN-nya
 * dan pemutar tetap tampil walau axto.io atau GitHub mati (pemilik 1 Des 2026: „pindahkan semua ke CDN biar putus dengan
 * axto.io“). `base` tidak dipakai lagi; parameter dipertahankan untuk pemanggil lama.
 */
// eslint-disable-next-line no-unused-vars
export function heroPlayerHtml(key, k, base = 'https://axto.io') {
  const d = heroDna(key, k);
  if (!d) return null;
  const svg = heroSvg(key, k).replace(/^<\?xml[^>]*>/, '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${d.title} · AXTO Heroes</title><style>html,body{margin:0;height:100%;background:#0b0b12;display:grid;place-items:center}#h,#h>svg{display:block;width:min(100vw,100vh);height:min(100vw,100vh)}</style></head><body><div id="h" role="img" aria-label="${d.title}">${svg}</div></body></html>`;
}

/** Metadata token (tokenURI) — OpenSea. */
export function heroMetadata(key, k, base = 'https://axto.io') {
  const d = heroDna(key, k);
  if (!d) return null;
  const c = heroCol(key);
  return {
    name: `${d.title} · Hero #${k.toLocaleString('en-US')}`,
    description: `${d.title} — an original AXTO Heroes character from ${c.name}. Every hero carries the AXTO creator's own look: the black kopiah, a thin goatee, wavy hair and a striped woven scarf, drawn entirely by code and alive with motion (blinking, breathing, a moving world behind). One of one: no other hero in all ${HEROES_TOTAL.toLocaleString('en-US')} AXTO Heroes is the same. Rarity ${d.tier}, fixed price $${d.priceUsd.toLocaleString('en-US')}. Creator fee 2.5% on every resale.`,
    image: `${base}/heroes/${key}/${k}.svg`,
    // pemutar mandiri (SVG tersemat, tanpa alamat luar) — OpenSea menyalinnya ke CDN-nya, jadi tetap tampil walau axto.io
    // mati. GitHub Pages tidak dipakai (pemilik 1 Des 2026: NFT harus lepas dari axto.io DAN GitHub Pages).
    animation_url: `${base}/heroes/${key}/${k}`,
    // halaman detail + cara beli di axto.io (pemilik, 2 Des 2026: „mana detilsnya dan gimana cara belinya“)
    external_url: `${base}/en/heroes/${HERO_COLS.indexOf(c) + 1}/${k}`,
    attributes: [
      { trait_type: 'Series', value: d.themeName },
      ...d.traits.map(([trait_type, value]) => ({ trait_type, value })),
      { trait_type: 'Rarity', value: d.tier },
      { trait_type: 'Price (USD)', value: d.priceUsd, display_type: 'number' },
      { trait_type: 'Edition', value: '1/1' },
    ],
  };
}

/** Metadata koleksi (contractURI). */
export function heroContractMetadata(key, base = 'https://axto.io') {
  const c = heroCol(key);
  if (!c) return null;
  return {
    name: c.name,
    description: `${c.works.toLocaleString('en-US')} one-of-one animated cartoon heroes in the "${TEMA[c.theme].name}" series of AXTO Heroes — ${HERO_COLS.length} themed collections, ${HEROES_TOTAL.toLocaleString('en-US')} heroes in all, each modelled on the AXTO creator (kopiah, thin goatee, wavy hair, striped woven scarf). Drawn by code, never repeated. Fixed prices from $1,000 to $100,000 by rarity. Creator fee 2.5% on every resale.`,
    image: `${base}/heroes/${key}/1.svg`,
    external_link: `${base}/en/opensea`,
    seller_fee_basis_points: 250,
    fee_recipient: '0xDC39C04E704b1fec2BE648c49c842B2B17AfEBDA',
  };
}

/** Untuk mesin listing: info token (sama bentuknya dengan opensea.js tokenInfo). */
export function heroTokenInfo(key, tokenId) {
  const d = heroDna(key, Number(tokenId));
  if (!d) return null;
  return { key, base: 'heroes', g: false, one: true, heroes: true, work: d.k, edition: 1, supply: 1, priceUsd: d.priceUsd, tier: d.tier, rank: d.rank };
}
