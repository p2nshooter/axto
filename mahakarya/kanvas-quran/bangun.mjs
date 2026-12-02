/**
 * Merakit folder kanvas „Al-Qur'an" (galeri Mahakarya) yang siap diunggah ke IPFS (pemilik, 2 Des 2026: „30 Juz dalam 1
 * canvas, dan setiap juz dalam 1 canvas … simpan di CDN atau IPFS“). Satu folder melayani semua edisi:
 *   index.html            → 30 juz dalam satu kanvas
 *   juz-N.html            → kanvas juz N (1–30; sama dengan index.html?juz=N)
 *   index.html?sampul=1   → gambar sampul NFT (dipotret oleh foto.mjs)
 * Isi: kode kanvas (folder ini) + teks mushaf KFGQPC Hafs per halaman, 17 terjemah/tafsir (14 bahasa) per juz, daftar
 * qari dunia (alamat CDN saja — rekaman tidak di IPFS), 30 latar per juz, font Amiri Quran (OFL). Tanpa server, tanpa worker:
 * semua jalur relatif.
 *
 *   node mahakarya/kanvas-quran/bangun.mjs <folder-keluar>
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url));
const PUB = join(SINI, '..', '..', 'worker', 'public');

export const BERKAS = [
  [join(SINI, 'index.html'), 'index.html'],
  [join(SINI, 'gaya.css'), 'gaya.css'],
  [join(SINI, 'app.js'), 'app.js'],
  [join(PUB, 'quran', 'h'), 'h'],
  [join(PUB, 'quran', 'meta.json'), 'meta.json'],
  [join(PUB, 'quran', 'SUMBER.txt'), 'SUMBER-MUSHAF.txt'],
  [join(PUB, 'quran30', 'tr'), 'tr'],
  [join(PUB, 'quran30', 'bahasa.json'), 'bahasa.json'],
  [join(SINI, 'qari.json'), 'qari.json'],
  [join(PUB, 'quran30', 'SUMBER.txt'), 'SUMBER-TERJEMAH.txt'],
  [join(PUB, 'quran30', 'latar'), 'latar'],
  [join(PUB, 'fonts', 'amiri-quran-arabic.woff2'), 'amiri-quran.woff2'],
  [join(PUB, 'fonts', 'AMIRI-OFL.txt'), 'AMIRI-OFL.txt'],
];

const ukuran = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((n, f) => n + ukuran(join(p, f)), 0) : statSync(p).size);

export function rakit(keluar) {
  mkdirSync(keluar, { recursive: true });
  for (const [dari, ke] of BERKAS) cpSync(dari, join(keluar, ke), { recursive: true, force: true });
  // satu berkas masuk per juz (juz-1.html … juz-30.html): animation_url NFT tanpa query string
  const induk = readFileSync(join(SINI, 'index.html'), 'utf8');
  for (let j = 1; j <= 30; j += 1) writeFileSync(join(keluar, `juz-${j}.html`), induk.replace('<html lang="en">', `<html lang="en" data-juz="${j}">`).replace('<title>Al-Qur\'an</title>', `<title>Al-Qur'an · Juz ${j}</title>`));
  return ukuran(keluar);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const keluar = process.argv[2];
  if (!keluar) { console.error('pakai: node bangun.mjs <folder-keluar>'); process.exit(2); }
  console.log(`kanvas Al-Qur'an dirakit di ${keluar}: ${(rakit(keluar) / 1e6).toFixed(1)} MB`);
}
