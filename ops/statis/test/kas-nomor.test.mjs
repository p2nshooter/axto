// Token numbers of the Kas halls (ops/statis/kas-nomor.mjs), the catalogue the build writes (ops/statis/kas-katalog.mjs),
// the token metadata the site serves and the buy button on Atelier, Hadith and Instrument pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  BLOK_ATELIER, BLOK_INSTRUMEN, HADITS_EDISI, INSTRUMEN_EDISI, INSTRUMEN_GAYA, MAKS, PER_BLOK,
  SIMBOL_AULA, bacaToken, dasarHadits, dasarInstrumen, metaEdisi, metaInstrumen, nomorAtelier, posterInstrumen,
} from '../kas-nomor.mjs';
import { katalogKas } from '../kas-katalog.mjs';
import { ALAT_SUCI, INSTRUMEN } from '../instrumen-suci.mjs';
import { KITAB_HADITS } from '../kitab-hadits.mjs';

const baca = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ATELIER = new URL('../../../mahakarya/atelier/', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, ATELIER), 'utf8'));

/** every Atelier gallery as the build reads it (ops/statis/atelier.mjs): slug and number of works */
function galeriAtelier() {
  const krayon = json('krayon.json'), potret = json('potret.json');
  const foto = readdirSync(ATELIER).filter((f) => f.endsWith('.json') && f !== 'krayon.json' && f !== 'potret.json').sort().map((f) => json(f));
  return [krayon, ...foto, ...potret.galeri].map((g) => ({ slug: g.slug, karya: g.karya.length, supply: g.supply ?? potret.supply ?? 1 }));
}

test('every Atelier gallery and every instrument has its own block; numbers fit the hall contracts', () => {
  const g = galeriAtelier();
  for (const x of g) {
    assert.ok(BLOK_ATELIER[x.slug], `${x.slug}: add a block to BLOK_ATELIER in ops/statis/kas-nomor.mjs (the next free one, never a used one)`);
    assert.ok(x.karya < PER_BLOK, `${x.slug}: at most ${PER_BLOK - 1} works per block`);
    assert.equal(Number(x.supply), 1, `${x.slug}: Atelier works are one of one`);
  }
  const blok = Object.values(BLOK_ATELIER);
  assert.equal(new Set(blok).size, blok.length);
  assert.ok(blok.every((b) => Number.isInteger(b) && b >= 1 && (b + 1) * PER_BLOK - 1 <= MAKS));
  assert.deepEqual(Object.keys(BLOK_INSTRUMEN).sort(), ALAT_SUCI.map((a) => a.k).sort());
  assert.equal(new Set(Object.values(BLOK_INSTRUMEN)).size, ALAT_SUCI.length);
  assert.equal(HADITS_EDISI, KITAB_HADITS.edisi);
  assert.equal(INSTRUMEN_EDISI, INSTRUMEN.supply);
  assert.equal(INSTRUMEN_GAYA, INSTRUMEN.gaya);
  // the numbers already in use never move (a token, once sold, must keep pointing at the same work)
  assert.equal(nomorAtelier('kidung-krayon', 1), 1001);
  assert.equal(nomorAtelier('subuh-di-pematang', 39), 2039);
  assert.equal(dasarHadits(1), 0);
  assert.equal(dasarHadits(52), 510000);
  assert.equal(dasarInstrumen('jam', 1), 0);
  assert.equal(dasarInstrumen('tasbih', 100), 5990);
  assert.ok(dasarHadits(52) + HADITS_EDISI <= MAKS && dasarInstrumen('tasbih', 100) + INSTRUMEN_EDISI <= MAKS);
});

test('a token reads back as the work and edition it was made for, and no two works share a token', () => {
  const dipakai = new Set();
  for (const g of galeriAtelier()) {
    for (let n = 1; n <= g.karya; n += 1) {
      const t = nomorAtelier(g.slug, n);
      assert.ok(t > 0 && !dipakai.has(t));
      dipakai.add(t);
      assert.deepEqual(bacaToken('atelier', t), { slug: g.slug, n });
    }
  }
  for (let j = 1; j <= 52; j += 1) for (const e of [1, 2, 5000, HADITS_EDISI]) assert.deepEqual(bacaToken('hadits', dasarHadits(j) + e), { jilid: j, edisi: e });
  const semua = new Set();
  for (const a of ALAT_SUCI) {
    for (let g = 1; g <= INSTRUMEN_GAYA; g += 1) {
      for (let e = 1; e <= INSTRUMEN_EDISI; e += 1) {
        const t = dasarInstrumen(a.k, g) + e;
        assert.ok(!semua.has(t));
        semua.add(t);
        assert.deepEqual(bacaToken('instrumen', t), { k: a.k, gaya: g, edisi: e });
      }
    }
  }
  assert.equal(semua.size, ALAT_SUCI.length * INSTRUMEN_GAYA * INSTRUMEN_EDISI);
  for (const [aula, t] of [['atelier', 1000], ['atelier', 99001], ['instrumen', 6001], ['hadits', 0], ['hadits', MAKS + 1], ['salon', 5], ['atelier', 1.5]]) assert.equal(bacaToken(aula, t), null, `${aula} ${t}`);
  assert.equal(nomorAtelier('galeri-tanpa-blok', 1), 0);
  assert.equal(nomorAtelier('kidung-krayon', 1000), 0);
  assert.equal(dasarHadits(0), -1);
  assert.equal(dasarInstrumen('jam', 101), -1);
  assert.equal(dasarInstrumen('lain', 1), -1);
});

test('token metadata: an Instrument edition computed with its poster, a Hadith edition on top of its volume', () => {
  const m = metaInstrumen(dasarInstrumen('kiblat', 7) + 3);
  assert.equal(m.name, `${ALAT_SUCI.find((a) => a.k === 'kiblat').koleksi[1]} Nº 007 · Edition 3 of 10`);
  assert.equal(m.image, 'https://axto.io/api/instrumen-suci/poster/kiblat-7.svg');
  assert.equal(m.animation_url, 'https://axto.io/instrumen/main/?alat=kiblat&gaya=7&bahasa=en');
  assert.equal(m.external_url, 'https://axto.io/en/instrumen-suci/kiblat/7/');
  assert.deepEqual(m.attributes.find((x) => x.trait_type === 'Edition'), { trait_type: 'Edition', display_type: 'number', value: 3, max_value: 10 });
  assert.equal(m.attributes.find((x) => x.trait_type === 'Style').value, 7);
  assert.equal(metaInstrumen(0), null);
  assert.equal(metaInstrumen(6001), null);
  for (const a of ALAT_SUCI) {
    for (const g of [1, 37, 100]) {
      const svg = posterInstrumen(a.k, g);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*>[\s\S]*<\/svg>$/);
      assert.match(svg, new RegExp(`Nº ${String(g).padStart(3, '0')}`));
      assert.doesNotMatch(svg, /undefined|NaN|<script/i);
    }
  }
  assert.equal(posterInstrumen('jam', 0), null);
  assert.equal(posterInstrumen('<x>', 1), null);
  const v = metaEdisi({ name: 'Sahih Muslim II', attributes: [{ trait_type: 'Hall', value: 'The Hadith Masterpieces' }] }, 7, HADITS_EDISI);
  assert.equal(v.name, 'Sahih Muslim II · Edition 7 of 10,000');
  assert.equal(metaEdisi({ name: 'Forty Hadith' }, 10000, HADITS_EDISI).name, 'Forty Hadith · Edition 10,000 of 10,000');
  assert.deepEqual(v.attributes.map((x) => x.trait_type), ['Hall', 'Edition']);
});

test('the catalogue: Salon kept, Atelier one of one, Hadith and Instrument editions, metadata beside it', () => {
  const galeri = [{ kunci: 'atelier', alamat: `0x${'a1'.repeat(20)}` }, { kunci: 'salon', alamat: `0x${'a2'.repeat(20)}` }, { kunci: 'hadits', alamat: `0x${'a3'.repeat(20)}` }, { kunci: 'instrumen', alamat: `0x${'a4'.repeat(20)}` }];
  const atelier = { galeri: [
    { slug: 'kidung-krayon', nama: ['Kidung Krayon', 'Crayon Song'], desk: ['d', 'D'], harga: 50000, supply: 1, karya: [{ n: 1, judul: ['a', 'A'], narasi: ['x', 'X'], besar: '/media/atelier/kidung-krayon/001.webp' }, { n: 3, judul: ['c', 'C'], narasi: null, besar: '/media/atelier/kidung-krayon/003.webp', video: '/media/atelier/kidung-krayon/003.mp4' }] },
    { slug: 'galeri-baru', nama: ['Baru', 'New'], desk: ['', ''], harga: 50000, supply: 1, karya: [{ n: 1, judul: ['b', 'B'], besar: '/b.webp' }] },
  ] };
  const kitabHadits = { harga: 100, karya: [{ id: 2, slug: 'sahih-al-bukhari-2', nama: ['Shahih Bukhari II', 'Sahih al-Bukhari II'], desk: ['i', 'E'], suasana: { k: 4 }, kitab: ['Shahih Bukhari', 'Sahih al-Bukhari'], penyusun: 'Imam al-Bukhari', dari: 9, romawi: 'II', jumlah: 800 }] };
  const salonJual = { 'salon/aurora/7': [`0x${'a2'.repeat(20)}`, 7, 250000] };
  const { jual, berkas, hitung } = katalogKas({ salonJual, atelier, kitabHadits, kas: `0x${'22'.repeat(20)}`, galeri });
  assert.equal(jual.kas, `0x${'22'.repeat(20)}`);
  assert.deepEqual(jual.karya['salon/aurora/7'], salonJual['salon/aurora/7']);
  assert.deepEqual(jual.karya['atelier/kidung-krayon/3'], [`0x${'a1'.repeat(20)}`, 1003, 50000]);
  assert.equal(jual.karya['atelier/galeri-baru/1'], undefined);
  assert.deepEqual(hitung.tanpaNomor, ['galeri-baru']);
  assert.deepEqual(jual.karya['kitab-hadits/sahih-al-bukhari-2'], [`0x${'a3'.repeat(20)}`, 10000, 100, 10000]);
  assert.deepEqual(jual.karya['instrumen-suci/jam/1'], [`0x${'a4'.repeat(20)}`, 0, 10000, 10]);
  assert.deepEqual(jual.karya['instrumen-suci/tasbih/100'], [`0x${'a4'.repeat(20)}`, 5990, 10000, 10]);
  assert.deepEqual([hitung.salon, hitung.atelier, hitung.hadits, hitung.instrumen], [1, 2, 1, 600]);
  const b = Object.fromEntries(berkas);
  assert.deepEqual(b['api/atelier/1003.json'].attributes.map((x) => x.trait_type), ['Hall', 'Gallery', 'Work', 'Edition']);
  assert.equal(b['api/atelier/1003.json'].animation_url, 'https://axto.io/media/atelier/kidung-krayon/003.mp4');
  assert.equal(b['api/atelier/1003.json'].description, 'D');
  assert.equal(b['api/atelier/1001.json'].image, 'https://axto.io/media/atelier/kidung-krayon/001.webp');
  assert.equal(b['api/kitab-hadits/jilid/2.json'].animation_url, 'https://axto.io/kitab-hadits/kanvas/?j=2&ui=en');
  assert.equal(b['api/kitab-hadits/jilid/2.json'].image, 'https://axto.io/al-quran/kanvas/latar/5.webp');
  for (const h of ['atelier', 'kitab-hadits', 'instrumen-suci']) assert.equal(b[`api/${h}/contract.json`].seller_fee_basis_points, 250);
  // a hall without a contract yet: metadata still written, nothing quoted
  const tanpa = katalogKas({ atelier, kitabHadits, kas: `0x${'22'.repeat(20)}`, galeri: [] });
  assert.deepEqual(tanpa.jual.karya, {});
  assert.ok(tanpa.berkas.length === berkas.length);
});

test('wiring: the routes, the buy button on Atelier, Hadith and Instrument pages, live hall contracts', () => {
  const f = baca('fungsi.mjs');
  assert.match(f, /\/\^\\\/api\\\/\(salon\|atelier\)\\\/\(\\d\{1,7\}\|contract\)\$\//);
  assert.match(f, /bacaToken\('hadits', Number\(m\[1\]\)\)/);
  assert.match(f, /metaEdisi\(await r\.json\(\), t\.edisi, HADITS_EDISI\)/);
  assert.match(f, /metaInstrumen\(Number\(m\[1\]\), BASE\)/);
  assert.match(f, /'content-type': 'image\/svg\+xml; charset=utf-8'/);
  const s = baca('situs.mjs');
  assert.match(s, /tombolKas\(`atelier\/\$\{g\.slug\}\/\$\{k\.n\}`, 'atelier', nomorAtelier\(g\.slug, k\.n\)\)/);
  assert.match(s, /tombolKas\(`kitab-hadits\/\$\{j\.slug\}`, 'hadits', dasarHadits\(j\.id\) \+ HADITS_EDISI, HADITS_EDISI\)/);
  assert.match(s, /tombolKas\(`instrumen-suci\/\$\{a\.k\}\/\$\{g\}`, 'instrumen', dasarInstrumen\(a\.k, g\) \+ INSTRUMEN_EDISI, INSTRUMEN_EDISI\)/);
  assert.match(s, /KASIR_BUKA && galeri && nomor > 0 \? `<div class="beli-kas" data-karya=/);
  const k = baca('beli-kas-klien.mjs');
  assert.match(k, /if \(el\.dataset\.edisi\) return BigInt\(ada\) === 1n \? 'habis' : 'buka';/);
  assert.match(k, /if \(a === 'terjual' && el\.dataset\.edisi\) \{ status\(t\.edisiLaku\); return; \}/);
  // the four halls are registered in the Kas, each contract's metadata lives where its tokenURI points
  const kas = JSON.parse(baca('kas.json'));
  assert.deepEqual(kas.galeri.map((g) => g.kunci).sort(), ['atelier', 'hadits', 'instrumen', 'salon']);
  assert.ok(kas.galeri.every((g) => /^0x[0-9a-fA-F]{40}$/.test(g.alamat)));
});

test('the pages carry the buy button: an Atelier work, a Hadith volume (10,000 editions), an Instrument style (10 editions)', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { dirname, join } = await import('node:path');
  const { bangun } = await import('../situs.mjs');
  const { daftar, meta, harga } = await import('../penampil.mjs');
  const { WARNA } = await import('../kitab-hadits.mjs');
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-kas-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const m = (s, n) => `/media/atelier/${s}/${String(n).padStart(3, '0')}`;
    const karyaA = (s, n) => ({ n, judul: ['Judul', 'Title'], narasi: ['Cerita.', 'Story.'], catatan: null, besar: `${m(s, n)}.webp`, sedang: `${m(s, n)}-s.webp`, kecil: `${m(s, n)}-k.webp`, lebar: 3840, tinggi: 2880 });
    const atelier = { galeri: [
      { slug: 'subuh-di-pematang', jenis: 'foto', harga: 20000, supply: 1, nama: ['Senja di Pematang', 'Dusk on the Dyke'], desk: ['Galeri.', 'Gallery.'], karya: [karyaA('subuh-di-pematang', 1), karyaA('subuh-di-pematang', 2), { ...karyaA('subuh-di-pematang', 3), video: `${m('subuh-di-pematang', 3)}.mp4`, durasi: 12, resolusi: [1280, 720], asli: 'subuh-di-pematang/0a1b2c3d' }] },
      { slug: 'galeri-tanpa-blok', jenis: 'foto', harga: 20000, supply: 1, nama: ['Baru', 'New'], desk: ['Galeri.', 'Gallery.'], karya: [karyaA('galeri-tanpa-blok', 1)] },
    ] };
    const jilid = { id: 2, key: 'bukhari', koleksi: 'sahih-al-bukhari', slug: 'sahih-al-bukhari-2', jilid: 2, dari: 2, romawi: 'II', kitab: ['Shahih Bukhari', 'Sahih al-Bukhari'], ar: 'صحيح البخاري', jilidAr: 'الجزء الثاني', penyusun: 'Imam Al-Bukhari',
      nama: ['Shahih Bukhari · Jilid II', 'Sahih al-Bukhari · Volume II'], i0: 500, i1: 899, n0: 501, n1: 900, jumlah: 400, nums: null, bab: [], bahasa: { id: true, en: true },
      suasana: { k: 1, mood: ['Zamrud', 'Emerald'], scene: ['Kunang-kunang', 'Fireflies'], warna: WARNA[1] }, desk: ['Shahih Bukhari: 400 hadits.', 'Sahih al-Bukhari: 400 hadith.'] };
    await bangun({ katalog: { koleksi: [] }, gen: daftar(), GALERI: JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8')), KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null,
      kitabHadits: { slug: 'kitab-hadits', nama: 'The Hadith Masterpieces', edisi: 10000, harga: 100, karya: [jilid] }, atelier, salon: { aula: [] }, kontrak: {} });
    const lihat = (rel) => readFileSync(join(KELUAR, rel), 'utf8');
    const kas = JSON.parse(baca('kas.json')), aula = (k) => kas.galeri.find((g) => g.kunci === k).alamat;
    const tombol = (html) => [...html.matchAll(/<div class="beli-kas"([^>]*)><\/div>/g)].map((x) => Object.fromEntries([...x[1].matchAll(/data-([a-z]+)="([^"]*)"/g)].map((y) => [y[1], y[2]])));
    for (const [rel, b] of [['atelier/subuh-di-pematang/2/index.html', 'id'], ['en/atelier/subuh-di-pematang/2/index.html', 'en']]) {
      assert.deepEqual(tombol(lihat(rel)), [{ karya: 'atelier/subuh-di-pematang/2', kas: kas.kas, galeri: aula('atelier'), nomor: '2002', lang: b }], rel);
    }
    assert.deepEqual(tombol(lihat('atelier/galeri-tanpa-blok/1/index.html')), []);
    // the owner download of a film: its token and the key of its original file, never a picture
    assert.deepEqual(JSON.parse(lihat('unduh.json'))['/atelier/subuh-di-pematang/3/'], { k: aula('atelier'), n: '2003', v: 'subuh-di-pematang/0a1b2c3d' });
    assert.deepEqual(tombol(lihat('kitab-hadits/sahih-al-bukhari-2/index.html')), [{ karya: 'kitab-hadits/sahih-al-bukhari-2', kas: kas.kas, galeri: aula('hadits'), nomor: '20000', edisi: '10000', lang: 'id' }]);
    assert.deepEqual(tombol(lihat('en/instrumen-suci/kiblat/7/index.html')), [{ karya: 'instrumen-suci/kiblat/7', kas: kas.kas, galeri: aula('instrumen'), nomor: String(dasarInstrumen('kiblat', 7) + 10), edisi: '10', lang: 'en' }]);
    assert.equal(tombol(lihat('instrumen-suci/tasbih/100/index.html'))[0].nomor, '6000');
    // Data Blockchain: the hall contract with its symbol and the token number, a range for editions
    const ada = (rel, ...isi) => { const h = lihat(rel); for (const x of isi) assert.ok(h.includes(x), `${rel}: ${x}`); return h; };
    ada('atelier/subuh-di-pematang/2/index.html', `href="https://basescan.org/address/${aula('atelier')}"`, `href="https://basescan.org/token/${aula('atelier')}?a=2002"`, 'AXATELIER', 'Tercetak di Base · pindah ke kolektor saat dibeli');
    const tanpa = ada('atelier/galeri-tanpa-blok/1/index.html', 'Diumumkan saat kontraknya terbit');
    assert.ok(!tanpa.includes('basescan.org/address/'));
    ada('kitab-hadits/sahih-al-bukhari-2/index.html', `href="https://basescan.org/address/${aula('hadits')}"`, '10001–20000', 'AXHADITS', 'Dicetak saat dibeli');
    const d = dasarInstrumen('kiblat', 7);
    ada('en/instrumen-suci/kiblat/7/index.html', `href="https://basescan.org/address/${aula('instrumen')}"`, `${d + 1}–${d + 10}`, 'AXINSTRUMEN', 'Minted when bought');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});

test('every Kas hall has the symbol its contract reads on Base', () => {
  const kas = JSON.parse(baca('kas.json'));
  assert.deepEqual(kas.galeri.map((g) => g.kunci).sort(), Object.keys(SIMBOL_AULA).sort());
  for (const s of Object.values(SIMBOL_AULA)) assert.match(s, /^AX[A-Z]+$/);
});
