// The founder's photo albums in the Atelier (mahakarya/atelier/<slug>.json + <slug>/): the album file is complete and
// consistent, and a photo work and a video work each get the right page (zoomable picture, or the film with its poster).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const DIR = new URL('../../../mahakarya/atelier/', import.meta.url).pathname;
const albums = readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'krayon.json' && f !== 'potret.json');

test('every photo album is complete: files present, two languages, unique texts, a price and an edition', () => {
  assert.ok(albums.includes('subuh-di-pematang.json'));
  for (const f of albums) {
    const a = JSON.parse(readFileSync(join(DIR, f), 'utf8'));
    assert.equal(`${a.slug}.json`, f, `${f}: slug matches the file name`);
    assert.equal(a.jenis, 'foto');
    assert.ok(a.nama.length === 2 && a.desk.length === 2 && a.nama.every(Boolean) && a.desk.every(Boolean), `${f}: name and description in id + en`);
    assert.ok(Number.isInteger(a.harga) && a.harga > 0 && Number.isInteger(a.supply) && a.supply >= 1, `${f}: price and edition`);
    for (const lang of [0, 1]) {
      assert.equal(new Set(a.karya.map((k) => k.judul[lang])).size, a.karya.length, `${f}: titles unique (${lang})`);
      assert.equal(new Set(a.karya.map((k) => k.narasi[lang])).size, a.karya.length, `${f}: stories unique (${lang})`);
    }
    for (const k of a.karya) {
      assert.match(k.berkas, /^[0-9a-f]{8}$/);
      assert.ok(existsSync(join(DIR, a.slug, `${k.berkas}.jpg`)), `${f}: ${k.berkas}.jpg`);
      assert.ok(k.judul.every(Boolean) && k.narasi.every(Boolean), `${f}: ${k.berkas} has a title and a story in both languages`);
      if (k.video) {
        assert.ok(existsSync(join(DIR, a.slug, `${k.berkas}.mp4`)), `${f}: ${k.berkas}.mp4`);
        assert.ok(k.durasi > 0 && k.resolusi?.length === 2, `${f}: ${k.berkas} carries its length and size`);
        if (k.unggah) assert.match(k.unggah, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/, `${f}: ${k.berkas} upload date with its time zone`);
      } else assert.ok(!existsSync(join(DIR, a.slug, `${k.berkas}.mp4`)), `${f}: ${k.berkas} is a photo, not a film`);
    }
    const ada = new Set(a.karya.flatMap((k) => [`${k.berkas}.jpg`, ...(k.video ? [`${k.berkas}.mp4`] : [])]));
    assert.deepEqual(readdirSync(join(DIR, a.slug)).filter((x) => !ada.has(x)), [], `${f}: no stray file in ${a.slug}/`);
  }
  const senja = JSON.parse(readFileSync(join(DIR, 'subuh-di-pematang.json'), 'utf8'));
  assert.equal(senja.karya.length, 50);
  assert.equal(senja.karya.filter((k) => k.video).length, 4);
  assert.equal(senja.harga, 20000);
  assert.equal(senja.supply, 1);
  const foto = JSON.parse(readFileSync(join(DIR, 'sawah-desa-foto.json'), 'utf8'));
  const video = JSON.parse(readFileSync(join(DIR, 'sawah-desa-video.json'), 'utf8'));
  assert.equal(foto.karya.length, 31);
  assert.ok(foto.karya.every((k) => !k.video), 'the photo gallery holds photographs only');
  assert.equal(video.karya.length, 67);
  assert.ok(video.karya.every((k) => k.video && k.unggah), 'the video gallery holds films only, each with its upload date');
});

test('a photo work gets the zoomable picture, a video work the film with its poster, length and schema', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-foto-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const m = (n) => `/media/atelier/senja/${String(n).padStart(3, '0')}`;
    const galeri = [{ slug: 'senja', jenis: 'foto', harga: 20000, supply: 1, nama: ['Senja', 'Dusk'], desk: ['Deskripsi galeri senja.', 'A dusk gallery.'],
      karya: [
        { n: 1, judul: ['Pematang', 'Dyke'], narasi: ['Cerita foto.', 'A photo story.'], catatan: null, besar: `${m(1)}.webp`, sedang: `${m(1)}-s.webp`, kecil: `${m(1)}-k.webp`, lebar: 3840, tinggi: 2880 },
        { n: 2, judul: ['Menyapu', 'Sweep'], narasi: ['Cerita video.', 'A video story.'], catatan: null, durasi: 48, resolusi: [1120, 624], asli: 'senja/0a1b2c3d', video: `${m(2)}.mp4`, besar: `${m(2)}.webp`, sedang: `${m(2)}-s.webp`, kecil: `${m(2)}-k.webp`, lebar: 2240, tinggi: 1248 },
      ] }];
    await bangun({ katalog: { koleksi: [] }, gen: daftar(), GALERI: JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8')), KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    const foto = baca('atelier/senja/1/index.html');
    assert.match(foto, /data-zoom="\/media\/atelier\/senja\/001\.webp"/);
    assert.match(foto, /Fotografi asli/);
    assert.doesNotMatch(foto, /<video/);

    for (const [p, medium, detik] of [['atelier/senja/2/index.html', 'Video asli', '48 detik'], ['en/atelier/senja/2/index.html', 'Original video', '48 seconds']]) {
      const v = baca(p);
      assert.match(v, /<video class="atelier-video" controls playsinline preload="metadata" poster="\/media\/atelier\/senja\/002-s\.webp"/, p);
      assert.match(v, /<source src="\/media\/atelier\/senja\/002\.mp4" type="video\/mp4">/, p);
      assert.ok(v.includes(medium) && v.includes(detik) && v.includes('1.120 × 624 px') !== v.includes('1,120 × 624 px'), `${p}: medium, length and the film's own size`);
      assert.match(v, /"@type":"VideoObject"[^}]*"contentUrl":"https:\/\/axto\.io\/media\/atelier\/senja\/002\.mp4"[^}]*"duration":"PT48S"/, p);
      assert.match(v, /"uploadDate":"2026-12-21T00:00:00\+07:00"/, `${p}: the upload date carries its time zone`);
      assert.doesNotMatch(v, /data-zoom=/, `${p}: a film is not zoomed like a picture`);
      assert.match(v, /<div class="pigura-alat" data-unduh-video="senja\/0a1b2c3d"/, `${p}: the owner's download of the original film`);
    }

    // the frame's mat (.pigura:before) covers anything not raised above it: the film must be raised like a picture
    assert.match(baca('axto.css'), /\.atelier-video\{position:relative;z-index:1;/);
    const indeks = baca('atelier/senja/index.html');
    assert.match(indeks, /Nº 002 · ▶ Video 48 dtk/);
    assert.match(baca('atelier/index.html'), /data-g="foto"/);
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
