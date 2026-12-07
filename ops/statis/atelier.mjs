/**
 * The Founder's Atelier: the founder's own works (crayon album and portrait series), each a single page with a deep-zoom
 * viewer. Sources live in mahakarya/atelier/ (krayon/ and potret/<gallery>/), and every picture is enlarged twice
 * (Lanczos 3 + gentle sharpening) so it stays crisp under zoom. Finished pictures are kept in the build cache, so later runs only copy them.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const VERSI = 'v1'; // bump to re-render every picture
const PANJANG = 3840; // longest side after enlarging

async function paralel(xs, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => { while (i < xs.length) { const x = xs[i++]; await fn(x); } }));
}

/** Prepares every atelier picture in KELUAR/media/atelier/ and returns the galleries for the pages. */
export async function siapkanAtelier({ AKAR, KELUAR, SIMPAN, tulisBerkas }) {
  const sharp = createRequire(join(AKAR, 'worker', 'package.json'))('sharp');
  const DIR = join(AKAR, 'mahakarya', 'atelier');
  const krayon = JSON.parse(readFileSync(join(DIR, 'krayon.json'), 'utf8'));
  const potret = JSON.parse(readFileSync(join(DIR, 'potret.json'), 'utf8'));
  const CACHE = join(SIMPAN, 'atelier');
  mkdirSync(CACHE, { recursive: true });

  const galeri = [
    { slug: krayon.slug, nama: krayon.nama, desk: krayon.desk, harga: krayon.harga, supply: krayon.supply, jenis: 'krayon',
      karya: krayon.karya.map((k, n) => ({ n: n + 1, judul: k.judul, narasi: k.narasi, catatan: null, sumber: { berkas: join(DIR, 'krayon', `${k.berkas}.jpg`) } })) },
    ...potret.galeri.map((g) => ({ slug: g.slug, nama: g.nama, desk: g.desk, harga: g.harga ?? potret.harga, supply: g.supply ?? potret.supply, jenis: 'potret',
      karya: g.karya.map((k, n) => ({ n: n + 1, judul: k.judul, narasi: k.narasi, catatan: k.catatan, sumber: { berkas: join(DIR, 'potret', g.slug, `${k.berkas}.webp`) } })) })),
  ];

  const kerja = galeri.flatMap((g) => g.karya.map((k) => [g, k]));
  let baru = 0, gagal = 0;
  await paralel(kerja, 4, async ([g, k]) => {
    try {
      const asli = readFileSync(k.sumber.berkas);
      const kunci = createHash('sha256').update(`${VERSI}:`).update(asli).digest('hex').slice(0, 20);
      const cb = join(CACHE, `${kunci}-b.webp`), cs = join(CACHE, `${kunci}-s.webp`), ck = join(CACHE, `${kunci}-k.webp`), cm = join(CACHE, `${kunci}.json`);
      if (![cb, cs, ck, cm].every(existsSync)) {
        const m = await sharp(asli).metadata();
        const skala = Math.min(2, PANJANG / Math.max(m.width, m.height));
        const lebar = Math.round(m.width * skala), tinggi = Math.round(m.height * skala);
        const besar = await sharp(asli).rotate().resize({ width: lebar, height: tinggi, kernel: 'lanczos3' }).sharpen({ sigma: 0.8, m1: 0.6, m2: 1.4 }).webp({ quality: 88, effort: 5, smartSubsample: true }).toBuffer();
        const sedang = await sharp(asli).rotate().resize({ width: Math.min(1400, lebar), kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).webp({ quality: 84 }).toBuffer();
        const kecil = await sharp(asli).rotate().resize({ width: 720, withoutEnlargement: false, kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).webp({ quality: 80 }).toBuffer();
        writeFileSync(cb, besar); writeFileSync(cs, sedang); writeFileSync(ck, kecil); writeFileSync(cm, JSON.stringify({ lebar, tinggi }));
        baru += 1;
      }
      const { lebar, tinggi } = JSON.parse(readFileSync(cm, 'utf8'));
      const dasar = `media/atelier/${g.slug}/${String(k.n).padStart(3, '0')}`;
      tulisBerkas(`${dasar}.webp`, readFileSync(cb));
      tulisBerkas(`${dasar}-s.webp`, readFileSync(cs));
      tulisBerkas(`${dasar}-k.webp`, readFileSync(ck));
      Object.assign(k, { besar: `/${dasar}.webp`, sedang: `/${dasar}-s.webp`, kecil: `/${dasar}-k.webp`, lebar, tinggi });
    } catch (e) {
      gagal += 1;
      console.log(`::warning::atelier ${g.slug} #${k.n}: ${String(e?.message || e).slice(0, 80)}`);
    }
    delete k.sumber;
  });
  for (const g of galeri) g.karya = g.karya.filter((k) => k.besar);
  const siap = galeri.filter((g) => g.karya.length);
  console.log(`atelier: ${siap.length} galleries, ${siap.reduce((a, g) => a + g.karya.length, 0)} works (${baru} rendered now, ${gagal} not ready)`);
  return { galeri: siap, baru };
}
