/**
 * The Hadith Masterpieces — one living canvas per volume of the twelve great hadith collections (52 volumes). Each canvas
 * is an illuminated book: the Arabic page on the right, its translation on the left (Indonesian and English, human
 * translations only), read aloud by the device's own voice with a pointer that follows the reading.
 *
 * The volumes are cut at book boundaries so that every volume holds a balanced share of its collection; collections
 * without books are cut by hadith number. The canvas app lives in mahakarya/kanvas-hadits and reads the hadith text that
 * the site already serves at /hadith/<collection>/<block>.json (100 hadith per block).
 */
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const KITAB_HADITS = { slug: 'kitab-hadits', nama: 'The Hadith Masterpieces', edisi: 10000, harga: 100 };

// number of volumes per collection: the usual printed sets (Bukhari 9, Muslim 7, Abu Dawud 5, Tirmidhi 6, Nasa'i 6,
// Ibn Majah 5), Malik in two, the selections of Ahmad and ad-Darimi in five and four, the forty-hadith books in one
const JILID = { bukhari: 9, muslim: 7, abudawud: 5, tirmidhi: 6, nasai: 6, ibnmajah: 5, malik: 2, ahmad: 5, darimi: 4, nawawi: 1, qudsi: 1, dehlawi: 1 };
const SLUG = { bukhari: 'sahih-al-bukhari', muslim: 'sahih-muslim', abudawud: 'sunan-abi-dawud', tirmidhi: 'jami-at-tirmidhi', nasai: 'sunan-an-nasai', ibnmajah: 'sunan-ibn-majah', malik: 'muwatta-malik', ahmad: 'musnad-ahmad', darimi: 'sunan-ad-darimi', nawawi: 'forty-hadith-an-nawawi', qudsi: 'forty-hadith-qudsi', dehlawi: 'forty-hadith-ad-dehlawi' };
const NAMA_EN = { tirmidhi: "Jami' at-Tirmidhi" };
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const URUT_AR = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

// must match the canvas app: atmosphere k = (id - 1) % 30 → palette k % 10, variant floor(k / 10)
const PALET = ['Emerald', 'Lapis Lazuli', 'Rose Dawn', 'Sapphire Night', 'Turquoise', 'Amethyst', 'Ivory Marble', 'Golden Sand', 'Pomegranate', 'Midnight Teal'];
const PALET_ID = ['Zamrud', 'Lapis Lazuli', 'Fajar Mawar', 'Malam Safir', 'Pirus', 'Kecubung', 'Marmer Gading', 'Pasir Emas', 'Delima', 'Teal Tengah Malam'];
const ADEGAN = ['Fireflies', 'Starry Night', 'Rose Petals', 'Galaxy', 'Ocean Light', 'Aurora', 'Mihrab Light', 'Sunrise', 'Lanterns', 'Rain of Light'];
const ADEGAN_ID = ['Kunang-kunang', 'Malam Berbintang', 'Kelopak Mawar', 'Galaksi', 'Cahaya Samudra', 'Aurora', 'Cahaya Mihrab', 'Matahari Terbit', 'Lentera', 'Hujan Cahaya'];
// [sky, sky 2, deep, paper, gold] for the gallery cards — the same jewels as the canvas
export const WARNA = [
  ['#04241d', '#0b4a3a', '#0f3b2c', '#fbf6e6', '#d9b45f'], ['#081a3d', '#173d82', '#1c2b5c', '#f8f3e3', '#e0bd6a'],
  ['#34101f', '#7a2e4a', '#b5585c', '#fff5ec', '#e8c07a'], ['#060a1d', '#1b2a5a', '#2d1b4e', '#f6f1e2', '#dcb862'],
  ['#043a3d', '#0e6b6a', '#2a8a7e', '#f9f7ea', '#e2c06c'], ['#1c0a31', '#4a1d6b', '#6b2f7a', '#fbf4ec', '#e4bf74'],
  ['#26200f', '#6b5a3a', '#a08454', '#fffdf6', '#e9cd86'], ['#382410', '#7a5320', '#b88a3e', '#fdf6e3', '#f0d08a'],
  ['#27060e', '#5e1222', '#8c2b2b', '#fbf3e7', '#e6bf72'], ['#03121f', '#0b2c3d', '#123e48', '#f5f1e4', '#d8b764'],
];
export function suasana(id) {
  const k = (id - 1) % 30, p = k % 10, v = Math.floor(k / 10);
  return { k, mood: [PALET_ID[p], PALET[p]], scene: [ADEGAN_ID[(p + v * 3) % 10], ADEGAN[(p + v * 3) % 10]], warna: WARNA[p] };
}

const angka = (n, b) => Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US');

/** Every hadith of a collection in order: [{n, b}] (number, book) — read from the block files the site serves. */
function hadits(PUB, key) {
  const dir = join(PUB, 'hadith', key);
  const n = readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).length;
  const out = [];
  for (let i = 0; i < n; i += 1) for (const h of JSON.parse(readFileSync(join(dir, `${i}.json`), 'utf8'))) out.push({ n: h.n, id: Boolean(h.id), en: Boolean(h.en) });
  return out;
}

/** Book of every hadith, by number: the sections table walked in order, ignoring starts that jump backwards. */
function babPer(semua, sections) {
  if (!sections.length) return semua.map(() => -1);
  const mulai = [];
  sections.forEach(([, , a], s) => { const prev = mulai[s - 1]; mulai.push(s && a < prev ? sections[s - 1][3] + 1 : a); });
  let s = 0;
  return semua.map(({ n }) => { while (s + 1 < sections.length && n >= mulai[s + 1]) s += 1; return s; });
}

/** The 52 volumes with their bilingual facts. */
export async function jilidHadits(AKAR) {
  const PUB = join(AKAR, 'worker', 'public');
  const { HADITH_KITAB } = await import(pathToFileURL(join(AKAR, 'engine', 'src', 'catalog', 'hadith-meta.js')).href);
  const out = [];
  for (const k of HADITH_KITAB) {
    const semua = hadits(PUB, k.key);
    const bab = babPer(semua, k.sections);
    // runs of the same book are the units a volume is cut along; without books every hadith is a unit
    const unit = [];
    semua.forEach((h, i) => { const u = unit[unit.length - 1]; if (bab[i] >= 0 && u && u.s === bab[i]) u.i1 = i; else unit.push({ s: bab[i], i0: i, i1: i }); });
    const V = JILID[k.key] ?? 1, total = semua.length;
    const potong = [];
    let acc = 0, v = 1;
    unit.forEach((u, ui) => {
      const sebelum = acc;
      acc += u.i1 - u.i0 + 1;
      while (v < V && acc >= (total * v) / V) { const t = (total * v) / V; potong.push(Math.abs(acc - t) <= Math.abs(sebelum - t) || ui === 0 ? ui : ui - 1); v += 1; }
    });
    let s = 0;
    const kelompok = [];
    for (const c of [...potong, unit.length - 1]) { if (c >= s) kelompok.push(unit.slice(s, c + 1)); s = c + 1; }
    const namaEn = NAMA_EN[k.key] ?? k.nameEn;
    kelompok.forEach((g, j) => {
      const i0 = g[0].i0, i1 = g[g.length - 1].i1;
      const isi = semua.slice(i0, i1 + 1);
      const babIsi = [];
      for (let i = i0; i <= i1; i += 1) if (bab[i] >= 0 && (i === i0 || bab[i] !== bab[i - 1])) babIsi.push([k.sections[bab[i]][0], k.sections[bab[i]][1], i]);
      const id = out.length + 1;
      const satu = kelompok.length === 1;
      const n0 = isi[0].n, n1 = isi[isi.length - 1].n;
      const ada = { id: isi.some((h) => h.id), en: isi.some((h) => h.en) };
      const sx = suasana(id);
      // numbers with gaps (the selections of Ahmad and ad-Darimi): the canvas needs the list to find a hadith by number
      const nums = n1 - n0 + 1 === isi.length ? null : isi.map((h, x) => (x ? h.n - isi[x - 1].n : h.n).toString(36)).join(',');
      const jud = satu ? namaEn : `${namaEn} · Volume ${ROMAWI[j]}`;
      const judId = satu ? k.nameId : `${k.nameId} · Jilid ${ROMAWI[j]}`;
      const babTeks = babIsi.length ? `${babIsi.length}` : '';
      const tr = [ada.id && 'Indonesia', ada.en && 'Inggris'].filter(Boolean).join(' & ');
      const trEn = [ada.id && 'Indonesian', ada.en && 'English'].filter(Boolean).join(' and ');
      out.push({
        id, key: k.key, koleksi: SLUG[k.key], slug: satu ? SLUG[k.key] : `${SLUG[k.key]}-${j + 1}`, jilid: j + 1, dari: kelompok.length, romawi: ROMAWI[j],
        kitab: [k.nameId, namaEn], ar: k.nameAr, jilidAr: satu ? '' : `الجزء ${URUT_AR[j]}`, penyusun: k.author,
        nama: [judId, jud], i0, i1, n0, n1, jumlah: isi.length, nums, bab: babIsi, bahasa: ada, suasana: sx,
        desk: [
          `${judId}: ${angka(isi.length, 'id')} hadits (nomor ${angka(n0, 'id')}–${angka(n1, 'id')})${babTeks ? ` dalam ${babTeks} kitab` : ''}, sebagai kitab beriluminasi yang hidup — teks Arab di halaman kanan, terjemah ${tr} di halaman kiri, dibacakan dengan penunjuk teks. Suasana ${sx.mood[0]} dengan latar hidup ${sx.scene[0]}. ${angka(KITAB_HADITS.edisi, 'id')} eksemplar, hanya di axto.io.`,
          `${jud}: ${angka(isi.length, 'en')} hadith (numbers ${angka(n0, 'en')}–${angka(n1, 'en')})${babTeks ? ` across ${babTeks} books` : ''}, as a living illuminated book — the Arabic on the right-hand page, the ${trEn} translation on the left, read aloud with a pointer that follows the text. Mood: ${sx.mood[1]}, with a living ${sx.scene[1].toLowerCase()} scene. ${angka(KITAB_HADITS.edisi, 'en')} editions, only at axto.io.`,
        ],
      });
    });
  }
  return out;
}

/** Copies the canvas into the site at /kitab-hadits/kanvas/ with the volume index it reads. */
export function rakitKanvasHadits(AKAR, KELUAR, jilid) {
  const dir = join(KELUAR, 'kitab-hadits', 'kanvas');
  mkdirSync(dir, { recursive: true });
  for (const f of ['index.html', 'gaya.css', 'app.js']) cpSync(join(AKAR, 'mahakarya', 'kanvas-hadits', f), join(dir, f));
  const ringkas = jilid.map((j) => ({ id: j.id, key: j.key, jilid: j.jilid, dari: j.dari, romawi: j.romawi, kitab: j.kitab, ar: j.ar, jilidAr: j.jilidAr, penyusun: j.penyusun, i0: j.i0, i1: j.i1, n0: j.n0, n1: j.n1, jumlah: j.jumlah, ...(j.nums ? { nums: j.nums } : {}), bab: j.bab, bahasa: j.bahasa, k: j.suasana.k }));
  writeFileSync(join(dir, 'jilid.json'), JSON.stringify(ringkas));
  return { kanvas: jilid.length, berkas: 4 };
}
