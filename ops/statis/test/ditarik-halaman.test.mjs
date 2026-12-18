// The pages of withdrawn masterpieces (ops/statis/ditarik.mjs): a plain "being renewed" page in both languages, never
// indexed, never in the sitemap, without the old title or picture; works still on view keep their own page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });

test('withdrawn works get a plain, unindexed page; works on view keep theirs', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-ditarik-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1', nama: 'Flagship', simbol: 'AXF', total: 50, karya: [1, 2, 3, 4, 6].map((i) => karya('flagship-odyssey', i)) },
      { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map((i) => karya('cosmos', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    const id21 = baca('works/flagship-odyssey/21/index.html');
    assert.match(id21, /Sedang Diperbarui/);
    assert.match(id21, /noindex,follow/);
    assert.doesNotMatch(id21, /og:image/);
    assert.match(baca('en/works/flagship-odyssey/21/index.html'), /Being Renewed/);
    assert.match(baca('works/flagship-odyssey/5/index.html'), /Sedang Diperbarui/);
    assert.match(baca('works/cosmos/46/index.html'), /Sedang Diperbarui/);
    for (const id of [44, 48]) assert.match(baca(`works/cosmos/${id}/index.html`), /Sedang Diperbarui/, `cosmos #${id}`);

    assert.doesNotMatch(baca('works/cosmos/45/index.html'), /Sedang Diperbarui/);
    assert.match(baca('works/flagship-odyssey/1/index.html'), /Work 1/);
    assert.equal(existsSync(join(KELUAR, 'works/vehicles/3/index.html')), false, 'only the halls being built get pages');

    const peta = baca('sitemap.xml');
    assert.ok(peta.includes('works/flagship-odyssey/1/'));
    assert.ok(!peta.includes('works/flagship-odyssey/21/') && !peta.includes('works/cosmos/46/'), 'placeholders stay out of the sitemap');
    assert.ok(!peta.includes('works/cosmos/44/') && !peta.includes('works/cosmos/48/'), 'the audit additions stay out of the sitemap too');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
