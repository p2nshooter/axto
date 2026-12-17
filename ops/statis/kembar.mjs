/**
 * axto.my.id — the museum's second home (owner, 16 Dec 2026): the same static build as axto.io, served from its own
 * Cloudflare Pages project, so it stays up when axto.io is down. Only the domain changes: every axto.io in the text, links
 * and SEO (title, canonical, hreflang, og, JSON-LD, sitemap, robots) reads axto.my.id there, and every axto.my.id (the
 * link to the other home) reads axto.io — a swap, so each home names itself and links to the other. The site's data is
 * shared: both projects are bound to the same private bucket (the portal), so what is entered on one shows on both.
 *
 * The copies of the works themselves (media/, thumb/, potret/, instrumen/, koleksi/, every kanvas/) stay byte for byte.
 *
 *   node ops/statis/kembar.mjs dist-museum dist-kembar axto.my.id
 *   (HASH_INDUK = the hash of the axto.io build → GITHUB_OUTPUT hash=…, so an unchanged twin is not published again)
 */
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ASAL = 'axto.io';
const TEKS = /\.(html?|xml|json|txt|js|mjs|css|webmanifest|svg|md)$/i;
const NAMA_TEKS = new Set(['_redirects', '_headers']);
const KARYA = new Set(['media', 'thumb', 'potret', 'instrumen', 'koleksi']);

const huruf = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const kapital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** axto.io ⇄ tujuan in one pass (lower, UPPER and Capitalised), never inside a longer name (maxto.io, axto.iox, axto-io). */
export function penukar(tujuan, asal = ASAL) {
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(tujuan) || tujuan === asal) throw new Error(`domain tujuan tidak sah: ${tujuan}`);
  const peta = new Map();
  for (const [a, b] of [[asal, tujuan], [asal.toUpperCase(), tujuan.toUpperCase()], [kapital(asal), kapital(tujuan)]]) {
    peta.set(a, b);
    peta.set(b, a);
  }
  const pola = new RegExp(`(?<![A-Za-z0-9-])(?:${[...peta.keys()].sort((x, y) => y.length - x.length).map(huruf).join('|')})(?![A-Za-z0-9-])`, 'g');
  return (teks) => teks.replace(pola, (m) => peta.get(m));
}

/** Files whose text follows the domain; the works keep every byte. */
export function diubah(rel) {
  const bagian = rel.split(/[\\/]/);
  if (KARYA.has(bagian[0]) || bagian.includes('kanvas')) return false;
  const nama = bagian[bagian.length - 1];
  return TEKS.test(nama) || NAMA_TEKS.has(nama);
}

export function kembar(sumber, keluar, tujuan) {
  if (!existsSync(join(sumber, 'index.html'))) throw new Error(`${sumber}/index.html tidak ada — bangun axto.io dulu`);
  const tukar = penukar(tujuan);
  rmSync(keluar, { recursive: true, force: true });
  cpSync(sumber, keluar, { recursive: true });
  let berkas = 0;
  const jalan = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { jalan(p); continue; }
      const rel = relative(keluar, p).split(sep).join('/');
      if (!diubah(rel)) continue;
      const lama = readFileSync(p, 'utf8');
      const baru = tukar(lama);
      if (baru === lama) continue;
      writeFileSync(p, baru);
      berkas += 1;
    }
  };
  jalan(keluar);
  // the home page must name its own domain in the canonical address, never the other home
  const beranda = readFileSync(join(keluar, 'index.html'), 'utf8');
  const kanonik = /<link rel="canonical" href="https:\/\/([^/"]+)/.exec(beranda)?.[1];
  if (kanonik !== tujuan) throw new Error(`canonical beranda ${kanonik ?? '-'} ≠ ${tujuan}`);
  return { berkas };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [sumber = 'dist-museum', keluar = 'dist-kembar', tujuan = 'axto.my.id'] = process.argv.slice(2);
  const { berkas } = kembar(sumber, keluar, tujuan);
  const hash = createHash('sha256').update(`${process.env.HASH_INDUK || ''}|${tujuan}|`).update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 16);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${hash}\n`);
  console.log(`kembar ${tujuan}: ${berkas} berkas teks mengikuti domain → ${keluar} · hash ${hash}`);
}
