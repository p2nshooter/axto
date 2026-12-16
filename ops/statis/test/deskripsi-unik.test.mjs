// No two indexed pages of one language carry the same meta description: when a template gives the same text to many pages
// (a series of works with one shared description), the second and later pages get their own title in front of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'One description shared by every work of the series.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });
const semuaHtml = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? semuaHtml(join(dir, n)) : n.endsWith('.html') ? [join(dir, n)] : []));
const deskripsi = (h) => (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] ?? '';
const noindex = (h) => /<meta name="robots" content="noindex/.test(h);

test('indexed pages of one language never share a description; the first page keeps its own text', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-desk-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1', nama: 'Flagship', simbol: 'AXF', total: 50, karya: [1, 2, 3, 4, 6].map((i) => karya('flagship-odyssey', i)) },
      { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map((i) => karya('cosmos', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });

    const dipakai = new Map();
    for (const p of semuaHtml(KELUAR)) {
      const h = readFileSync(p, 'utf8');
      if (noindex(h)) continue;
      const d = deskripsi(h);
      if (!d) continue;
      const k = `${/<html lang="(\w+)"/.exec(h)[1]}|${d}`;
      assert.ok(!dipakai.has(k), `${p} and ${dipakai.get(k)} share the description ${JSON.stringify(d.slice(0, 70))}`);
      dipakai.set(k, p);
    }

    const baca = (p) => deskripsi(readFileSync(join(KELUAR, p), 'utf8'));
    const polos = 'One description shared by every work of the series.';
    for (const awalan of ['', 'en/']) {
      const seri = [1, 2, 3].map((i) => baca(`${awalan}works/flagship-odyssey/${i}/index.html`));
      assert.equal(new Set(seri).size, 3, `${awalan || 'id/'}: three works with one shared description get three descriptions`);
      assert.equal(seri.filter((d) => d === polos).length, 1, `${awalan || 'id/'}: the first one keeps the plain text`);
      assert.equal(seri.filter((d) => d.endsWith(`: ${polos}`)).length, 2, `${awalan || 'id/'}: the others start with their own title`);
    }
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
