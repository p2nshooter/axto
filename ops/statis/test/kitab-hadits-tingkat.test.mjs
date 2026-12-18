// The Hadith hall in three tiers (owner, 8 Dec 2026; plan 14 Dec §D): one cover for the whole set ("كتب الحديث"), then the
// compilers, then the volumes of one compiler. The first volume of Bukhari is no longer the face of the hall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';
import { WARNA } from '../kitab-hadits.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));

const jilid = (id, key, koleksi, ar, kitab, penyusun, j, dari, n0, n1) => ({
  id, key, koleksi, slug: dari > 1 ? `${koleksi}-${j}` : koleksi, jilid: j, dari, romawi: ['I', 'II', 'III'][j - 1], kitab, ar,
  jilidAr: dari > 1 ? `الجزء ${['الأول', 'الثاني', 'الثالث'][j - 1]}` : '', penyusun,
  nama: dari > 1 ? [`${kitab[0]} · Jilid ${['I', 'II', 'III'][j - 1]}`, `${kitab[1]} · Volume ${['I', 'II', 'III'][j - 1]}`] : kitab,
  i0: n0 - 1, i1: n1 - 1, n0, n1, jumlah: n1 - n0 + 1, nums: null, bab: [], bahasa: { id: true, en: true },
  suasana: { k: id - 1, mood: ['Zamrud', 'Emerald'], scene: ['Kunang-kunang', 'Fireflies'], warna: WARNA[(id - 1) % 10] },
  desk: [`${kitab[0]}: ${n1 - n0 + 1} hadits.`, `${kitab[1]}: ${n1 - n0 + 1} hadith.`],
});

const KARYA = [
  jilid(1, 'bukhari', 'sahih-al-bukhari', 'صحيح البخاري', ['Shahih Bukhari', 'Sahih al-Bukhari'], 'Imam Al-Bukhari', 1, 2, 1, 500),
  jilid(2, 'bukhari', 'sahih-al-bukhari', 'صحيح البخاري', ['Shahih Bukhari', 'Sahih al-Bukhari'], 'Imam Al-Bukhari', 2, 2, 501, 900),
  jilid(3, 'qudsi', 'forty-hadith-qudsi', 'الأحاديث القدسية', ['Hadits Qudsi', 'Forty Hadith Qudsi'], '—', 1, 1, 1, 40),
];

async function bangunSitus() {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-hadits-'));
  const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
  const karya = (id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/cosmos/img/${id}.webp`, kecil: `/thumb/cosmos/${id}.webp` });
  const katalog = { koleksi: [{ slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map(karya) }] };
  await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null,
    kitabHadits: { ...{ slug: 'kitab-hadits', nama: 'The Hadith Masterpieces', edisi: 10000, harga: 100 }, karya: KARYA }, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
  return { KELUAR, baca: (rel) => readFileSync(join(KELUAR, rel), 'utf8'), bersih: () => rmSync(KELUAR, { recursive: true, force: true }) };
}

const sampulSemua = (html) => [...html.matchAll(/<b class="sh-ar"[^>]*>(.*?)<\/b>/g)].map((m) => m[1]);

test('the cover of the hall is "كتب الحديث" on the home page, the Muslim hub and the hall — never a volume of Bukhari', async () => {
  const s = await bangunSitus();
  try {
    for (const rel of ['index.html', 'muslim/index.html', 'en/muslim/index.html', 'kitab-hadits/index.html']) {
      const sampul = sampulSemua(s.baca(rel));
      assert.ok(sampul.includes('كتب الحديث'), `${rel}: cover of the hall`);
      assert.doesNotMatch(s.baca(rel), /sh-lt">[^<]*(Jilid|Volume) I</, `${rel}: no volume cover standing for the hall`);
    }
  } finally { s.bersih(); }
});

test('the hall lists the compilers (tier 2) and sends each to its own page; the volumes are not all on it', async () => {
  const s = await bangunSitus();
  try {
    for (const [b, pre] of [['id', ''], ['en', 'en/']]) {
      const aula = s.baca(`${pre}kitab-hadits/index.html`);
      const kitab = [...aula.matchAll(/href="\/(?:en\/)?kitab-hadits\/pengarang\/([a-z-]+)\/"/g)].map((m) => m[1]);
      assert.deepEqual([...new Set(kitab)].sort(), ['forty-hadith-qudsi', 'sahih-al-bukhari'], `${b}: one card per compiler`);
      assert.equal(kitab.length, 2, `${b}: each compiler once`);
      assert.doesNotMatch(aula, /href="\/(?:en\/)?kitab-hadits\/sahih-al-bukhari-[12]\/"/, `${b}: the volumes are one tier lower`);
    }
    assert.match(s.baca('kitab-hadits/index.html'), /Imam Al-Bukhari/);
    assert.match(s.baca('kitab-hadits/index.html'), /Kumpulan hadits/, 'Hadits Qudsi has no compiler: it says it is a collection');
  } finally { s.bersih(); }
});

test('a compiler page lists its volumes (tier 3), each volume page leads back to it, and the breadcrumb has the extra step', async () => {
  const s = await bangunSitus();
  try {
    const bukhari = s.baca('kitab-hadits/pengarang/sahih-al-bukhari/index.html');
    assert.match(bukhari, /<title>Shahih Bukhari — Imam Al-Bukhari — The Hadith Masterpieces — AXTO<\/title>/);
    assert.match(bukhari, /href="\/kitab-hadits\/sahih-al-bukhari-1\/"/);
    assert.match(bukhari, /href="\/kitab-hadits\/sahih-al-bukhari-2\/"/);
    assert.doesNotMatch(bukhari, /forty-hadith-qudsi/, 'only its own volumes');
    assert.match(s.baca('kitab-hadits/pengarang/forty-hadith-qudsi/index.html'), /href="\/kitab-hadits\/forty-hadith-qudsi\/"/);

    const volume = s.baca('kitab-hadits/sahih-al-bukhari-1/index.html');
    assert.match(volume, /<a href="\/kitab-hadits\/pengarang\/sahih-al-bukhari\/">Shahih Bukhari<\/a>/, 'trail back to the compiler');
    const ld = JSON.parse(volume.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    const remah = ld['@graph'].find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((x) => x.name);
    assert.deepEqual(remah, ['AXTO', 'NFT Muslim', 'The Hadith Masterpieces', 'Shahih Bukhari', 'Shahih Bukhari · Jilid I']);
  } finally { s.bersih(); }
});

test('the compiler pages are in the sitemap and every description is its own', async () => {
  const s = await bangunSitus();
  try {
    const peta = s.baca('sitemap.xml');
    assert.match(peta, /kitab-hadits\/pengarang\/sahih-al-bukhari\//);
    assert.match(peta, /kitab-hadits\/pengarang\/forty-hadith-qudsi\//);
    const desk = ['kitab-hadits/index.html', 'kitab-hadits/pengarang/sahih-al-bukhari/index.html', 'kitab-hadits/pengarang/forty-hadith-qudsi/index.html']
      .map((f) => s.baca(f).match(/<meta name="description" content="([^"]*)"/)[1]);
    assert.equal(new Set(desk).size, desk.length);
  } finally { s.bersih(); }
});
