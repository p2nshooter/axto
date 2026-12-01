/**
 * Data kanvas „AXTO Mahakarya — Al-Qur'an 30 Juz" (pemilik, 1 Des 2026): terjemah & tafsir banyak bahasa per juz dan daftar
 * qari. Teks mushaf (KFGQPC Hafs, per halaman) sudah ada di worker/public/quran (lihat SUMBER.txt). Sumber tambahan:
 * api.alquran.cloud (terjemah/tafsir, satu permintaan per edisi) dan everyayah.com (rekaman per ayat).
 * Keluaran: worker/public/quran30/tr/<kode>/<juz>.json ({"s:a": teks}), worker/public/quran30/qari.json, bahasa.json.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'worker', 'public');
const OUT = join(ROOT, 'quran30');
export const EDISI = [
  ['id', 'id.indonesian', 'Indonesia — Terjemah Kemenag'],
  ['id-jalalayn', 'id.jalalayn', 'Indonesia — Tafsir Jalalayn'],
  ['id-shihab', 'id.muntakhab', 'Indonesia — Tafsir Quraish Shihab'],
  ['en', 'en.sahih', 'English — Saheeh International'],
  ['ar-muyassar', 'ar.muyassar', 'العربية — التفسير الميسر'],
  ['ar-jalalayn', 'ar.jalalayn', 'العربية — تفسير الجلالين'],
  ['ur', 'ur.jalandhry', 'اردو — جالندہری'],
  ['tr', 'tr.diyanet', 'Türkçe — Diyanet'],
  ['fr', 'fr.hamidullah', 'Français — Hamidullah'],
  ['de', 'de.bubenheim', 'Deutsch — Bubenheim & Elyas'],
  ['es', 'es.cortes', 'Español — Cortés'],
  ['ru', 'ru.kuliev', 'Русский — Кулиев'],
  ['bn', 'bn.bengali', 'বাংলা — মুহিউদ্দীন খান'],
  ['ms', 'ms.basmeih', 'Melayu — Basmeih'],
  ['zh', 'zh.jian', '中文 — 马坚'],
  ['hi', 'hi.hindi', 'हिन्दी — फ़ारूक़ ख़ान & नदवी'],
  ['fa', 'fa.makarem', 'فارسی — مکارم شیرازی'],
];
const ambil = async (u) => { for (let i = 0; i < 4; i += 1) { const r = await fetch(u).catch(() => null); if (r?.ok) return r.json(); await new Promise((s) => setTimeout(s, 2000 * (i + 1))); } throw new Error(`gagal ${u}`); };

mkdirSync(OUT, { recursive: true });
const bahasa = [];
for (const [kode, ed, label] of EDISI) {
  const j = await ambil(`https://api.alquran.cloud/v1/quran/${ed}`);
  const perJuz = {};
  let n = 0;
  for (const s of j.data.surahs) for (const a of s.ayahs) { (perJuz[a.juz] ??= {})[`${s.number}:${a.numberInSurah}`] = a.text; n += 1; }
  mkdirSync(join(OUT, 'tr', kode), { recursive: true });
  for (const [juz, isi] of Object.entries(perJuz)) writeFileSync(join(OUT, 'tr', kode, `${juz}.json`), JSON.stringify(isi));
  bahasa.push({ kode, label, sumber: `${j.data.edition.englishName} (${ed}, api.alquran.cloud)`, rtl: ['ar', 'ur', 'fa'].includes(j.data.edition.language), ayat: n });
  console.log(`${kode}: ${n} ayat`);
}
writeFileSync(join(OUT, 'bahasa.json'), JSON.stringify(bahasa));
// qari: everyayah.com (rekaman per ayat) — satu entri per nama, bitrate tertinggi
const rec = await ambil('https://everyayah.com/data/recitations.js');
const per = new Map();
for (const [k, v] of Object.entries(rec)) {
  if (k === 'ayahCount' || !v?.subfolder) continue;
  const br = parseInt(v.bitrate, 10) || 0;
  const lama = per.get(v.name);
  if (!lama || br > lama.br) per.set(v.name, { nama: v.name, folder: v.subfolder, br });
}
const qari = [...per.values()].sort((a, b) => a.nama.localeCompare(b.nama));
writeFileSync(join(OUT, 'qari.json'), JSON.stringify(qari));
writeFileSync(join(OUT, 'SUMBER.txt'), `Kanvas AXTO Mahakarya — Al-Qur'an 30 Juz.\nTeks mushaf: lihat /quran/SUMBER.txt (KFGQPC Uthmanic Hafs, CC BY 4.0).\nTerjemah & tafsir: api.alquran.cloud — ${bahasa.map((b) => b.sumber).join('; ')}.\nRekaman qari (${qari.length}): everyayah.com, diputar langsung dari sumbernya.\n`);
console.log(`qari: ${qari.length} · bahasa: ${bahasa.length} · meta juz: ${JSON.parse(readFileSync(join(ROOT, 'quran', 'meta.json'), 'utf8')).juz?.length}`);
