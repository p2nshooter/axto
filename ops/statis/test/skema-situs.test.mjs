// The generator and the structured-data check agree: every page of a small built site passes periksaHtml, offers carry
// priceSpecification, a page with no picture of its own shares the brand banner, a withdrawn work stays plain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';
import { blokLd, periksaHtml } from '../skema.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });
const semuaHtml = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? semuaHtml(join(dir, n)) : n.endsWith('.html') ? [join(dir, n)] : []));

test('built pages pass the structured-data check; offers are complete; the share picture is the work\'s or the banner', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-skema-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1', nama: 'Flagship', simbol: 'AXF', total: 50, karya: [1, 2, 3, 4, 6].map((i) => karya('flagship-odyssey', i)) },
      { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map((i) => karya('cosmos', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    const halaman = semuaHtml(KELUAR);
    assert.ok(halaman.length > 10, `only ${halaman.length} pages built`);
    for (const p of halaman) assert.deepEqual(periksaHtml(readFileSync(p, 'utf8')), [], p);

    const karyaLd = JSON.parse(blokLd(baca('works/cosmos/45/index.html')).find((b) => b.includes('"offers"')));
    const tawar = [].concat(karyaLd['@graph'].find((n) => n.offers).offers)[0];
    assert.equal(tawar.price, 1000000);
    assert.equal(tawar.priceCurrency, 'USD');
    assert.deepEqual(tawar.priceSpecification, { '@type': 'UnitPriceSpecification', price: 1000000, priceCurrency: 'USD' });
    assert.match(tawar.availability, /^https:\/\/schema\.org\//);

    assert.match(baca('works/cosmos/45/index.html'), /og:image" content="https:\/\/axto\.io\/media\/cosmos\/img\/45\.webp"/);
    assert.match(baca('guide/index.html'), /og:image" content="https:\/\/axto\.io\/brand\/banner\.jpg"/);
    assert.match(baca('en/guide/index.html'), /twitter:image" content="https:\/\/axto\.io\/brand\/banner\.jpg"/);
    assert.doesNotMatch(baca('works/flagship-odyssey/21/index.html'), /og:image/, 'a withdrawn work stays plain');
    assert.doesNotMatch(baca('404.html'), /og:image/, 'noindex pages carry no share picture');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
