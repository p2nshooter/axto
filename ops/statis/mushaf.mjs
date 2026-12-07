/**
 * Al-Qur'an Al-Karim — The Living Illuminated Mushaf: 31 living canvases (one per juz, and one holding all 30 juz) shown in
 * the museum with their newest design (mahakarya/kanvas-quran), served from this site. The token facts (name, cover) come
 * from the collection's own contract on Base; the canvases are assembled at build time.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MUSHAF = { slug: 'al-quran', alamat: '0x62e6e2c44a4b3e7c68d44626c7b80b6e243e1549', nama: "Al-Qur'an Al-Karim — The Living Illuminated Mushaf", kanvas: 31 };

// must match the canvas app: palette = (juz-1) % 10, variant = floor((juz-1)/10), scene = (palette + variant*3) % 10, border = (palette + variant) % 3
const PALET = ['Emerald', 'Lapis Lazuli', 'Rose Dawn', 'Sapphire Night', 'Turquoise', 'Amethyst', 'Ivory Marble', 'Golden Sand', 'Pomegranate', 'Midnight Teal'];
const PALET_ID = ['Zamrud', 'Lapis Lazuli', 'Fajar Mawar', 'Malam Safir', 'Pirus', 'Kecubung', 'Marmer Gading', 'Pasir Emas', 'Delima', 'Teal Tengah Malam'];
const ADEGAN = ['Fireflies', 'Starry Night', 'Rose Petals', 'Galaxy', 'Ocean Light', 'Aurora', 'Mihrab Light', 'Sunrise', 'Lanterns', 'Rain of Light'];
const ADEGAN_ID = ['Kunang-kunang', 'Malam Berbintang', 'Kelopak Mawar', 'Galaksi', 'Cahaya Samudra', 'Aurora', 'Cahaya Mihrab', 'Matahari Terbit', 'Lentera', 'Hujan Cahaya'];
const BINGKAI = ['Pearl Band', 'Gilded Chain', 'Double Pearl Band'];
const BINGKAI_ID = ['Pita Mutiara', 'Rantai Emas', 'Pita Mutiara Ganda'];
export function suasana(j) {
  const k = j - 1, p = k % 10, v = Math.floor(k / 10);
  return { mood: [PALET_ID[p], PALET[p]], scene: [ADEGAN_ID[(p + v * 3) % 10], ADEGAN[(p + v * 3) % 10]], border: [BINGKAI_ID[(p + v) % 3], BINGKAI[(p + v) % 3]] };
}

/** One juz from the mushaf index (worker/public/quran/meta.json): verse range, surahs, pages, number of verses. */
export function ringkasJuz(meta, j) {
  const kum = [];
  let n = 0;
  for (const s of meta.surah) { kum.push(n); n += s.ayat; }
  const global = (key) => { const [s, a] = key.split(':').map(Number); return kum[s - 1] + a; };
  const awal = meta.juz[j - 1].mulai;
  const [as, aa] = awal.split(':').map(Number);
  let akhir;
  if (j === 30) akhir = '114:6';
  else { const [s, a] = meta.juz[j].mulai.split(':').map(Number); akhir = a > 1 ? `${s}:${a - 1}` : `${s - 1}:${meta.surah[s - 2].ayat}`; }
  const [es, ea] = akhir.split(':').map(Number);
  const halAwal = meta.juz[j - 1].hal;
  const halAkhir = j < 30 ? meta.juz[j].hal - 1 : 604;
  const surah = [];
  for (let s = as; s <= es; s += 1) surah.push(meta.surah[s - 1]);
  return { awal, akhir, as, aa, es, ea, surah, halAwal, halAkhir, halaman: halAkhir - halAwal + 1, ayat: global(akhir) - global(awal) + 1 };
}

/** The 31 canvases with their bilingual facts; token N = juz N (1–30), token 31 = the complete mushaf. */
export function kanvasMushaf(meta) {
  const out = [];
  for (let j = 1; j <= 30; j += 1) {
    const r = ringkasJuz(meta, j);
    const s = suasana(j);
    const rentang = `${meta.surah[r.as - 1].lt} ${r.aa} – ${meta.surah[r.es - 1].lt} ${r.ea}`;
    out.push({
      id: j, juz: j, halaman: `juz-${j}.html`, rentang, surah: r.surah.map((x) => x.lt), ayat: r.ayat, hal: r.halaman, halAwal: r.halAwal, halAkhir: r.halAkhir, suasana: s,
      nama: [`Al-Qur'an — Juz ${j} · ${rentang}`, `Al-Qur'an — Juz ${j} · ${rentang}`],
      desk: [
        `Juz ${j} Al-Qur'an dalam mushaf beriluminasi yang hidup: ${rentang}, ${r.ayat} ayat pada ${r.halaman} halaman berbingkai emas (halaman ${r.halAwal}–${r.halAkhir} mushaf Madinah 15 baris), dibuka dengan halaman pembuka beriluminasi. Suasana ${s.mood[0]}, latar hidup ${s.scene[0].toLowerCase()} dan bingkai ${s.border[0].toLowerCase()}. Setiap ayat dapat didengar dari 149 qari dunia, ayat demi ayat, dengan 17 terjemah dan tafsir dalam 14 bahasa, penunjuk ayat yang mengikuti bacaan, dan pencarian surah atau ayat.`,
        `Juz ${j} of the Holy Qur'an as a living illuminated mushaf: ${rentang}, ${r.ayat} verses on ${r.halaman} gilded pages (pages ${r.halAwal}–${r.halAkhir} of the 15-line Madinah mushaf), opening with an illuminated frontispiece. Mood: ${s.mood[1]}, with a living ${s.scene[1].toLowerCase()} background and a ${s.border[1].toLowerCase()} border. Every verse can be heard from 149 reciters of the world, verse by verse, with 17 translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by surah or verse.`,
      ],
    });
  }
  out.push({
    id: 31, juz: 0, halaman: 'index.html', rentang: 'Al-Fatihah 1 – An-Nas 6', surah: meta.surah.map((x) => x.lt), ayat: 6236, hal: 604, halAwal: 1, halAkhir: 604, suasana: null,
    nama: ["Al-Qur'an — Mushaf Lengkap (30 Juz)", "Al-Qur'an — The Complete Mushaf (30 Juz)"],
    desk: [
      "Al-Qur'an lengkap dalam satu kanvas hidup: 30 juz, 114 surah, 6.236 ayat pada 604 halaman berbingkai emas mushaf Madinah 15 baris, dibuka dengan halaman pembuka beriluminasi dan daftar 30 juz. Warna, bingkai, pola girih dan latar hidupnya berganti di setiap juz saat halaman dibalik. Setiap ayat dapat didengar dari 149 qari dunia, dengan 17 terjemah dan tafsir dalam 14 bahasa, penunjuk ayat, dan pencarian juz, surah atau ayat.",
      "The complete Holy Qur'an in one living canvas: all 30 juz, 114 surahs, 6,236 verses on 604 gilded pages of the 15-line Madinah mushaf, opening with an illuminated frontispiece and an index of the 30 juz. The jewel colours, borders, girih patterns and living backgrounds change with every juz as you turn the pages. Every verse can be heard from 149 reciters of the world, with 17 translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by juz, surah or verse.",
    ],
  });
  return out;
}

/** Copies the newest canvas (all 31 pages and their data) into the site at /al-quran/kanvas/. */
export async function rakitKanvas(AKAR, KELUAR) {
  const { rakit } = await import(pathToFileURL(join(AKAR, 'mahakarya', 'kanvas-quran', 'bangun.mjs')).href);
  const dir = join(KELUAR, 'al-quran', 'kanvas');
  const hasil = rakit(dir);
  // the site copy: drop the header note and the gateway-only helper (on axto.io it always returns null anyway)
  const app = join(dir, 'app.js');
  let js = readFileSync(app, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, '');
  js = js.replace(/function alamatBersuara\(\) \{[\s\S]*?\n  \}\n/, 'function alamatBersuara() { return null; }\n');
  writeFileSync(app, js);
  return hasil;
}
