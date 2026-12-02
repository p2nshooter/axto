// Kanvas galeri Al-Qur'an (docs/BLUEPRINT.md no. 58): folder IPFS lengkap, 31 pintu masuk, tanpa merek/tanda air di dalam
// karya, dan suara qari hanya dari CDN publik (tidak pernah dari IPFS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rakit } from '../kanvas-quran/bangun.mjs';

const KANVAS = join(dirname(fileURLToPath(import.meta.url)), '..', 'kanvas-quran');
const baca = (f) => readFileSync(join(KANVAS, f), 'utf8');

test('folder kanvas lengkap: 30 juz dalam satu kanvas + 30 kanvas per juz, data mushaf/terjemah/qari/latar/font', () => {
  const d = mkdtempSync(join(tmpdir(), 'kanvas-quran-'));
  try {
    const ukuran = rakit(d);
    assert.ok(ukuran > 20e6 && ukuran < 60e6, `ukuran ${ukuran}`);
    for (const f of ['index.html', 'app.js', 'gaya.css', 'meta.json', 'qari.json', 'bahasa.json', 'h/1.json', 'h/604.json', 'tr/en/1.json', 'tr/id/30.json', 'latar/1.webp', 'latar/30.webp', 'amiri-quran.woff2', 'AMIRI-OFL.txt']) assert.ok(existsSync(join(d, f)), f);
    for (let j = 1; j <= 30; j += 1) {
      const h = readFileSync(join(d, `juz-${j}.html`), 'utf8');
      assert.match(h, new RegExp(`<html lang="en" data-juz="${j}">`));
      assert.match(h, /<script src="app\.js" defer><\/script>/);
    }
    assert.doesNotMatch(readFileSync(join(d, 'index.html'), 'utf8'), /data-juz=/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('tanpa teks merek & tanpa tanda air di dalam karya (pemilik: „Jgn ada text axto mahakarya di dalam NFT“)', () => {
  assert.doesNotMatch(baca('index.html'), /axto|mahakarya|watermark/i);
  assert.doesNotMatch(baca('app.js'), /axto|mahakarya/i);
  assert.doesNotMatch(baca('gaya.css').replace(/\/\*[\s\S]*?\*\//g, ''), /axto|mahakarya/i);
});

test('suara qari dari CDN publik saja, per ayat (pemilik: „Audio make CDN aja biar ga jadi beban ipfs“)', () => {
  const k = JSON.parse(baca('qari.json'));
  assert.equal(k.v, 2);
  assert.ok(k.qari.length >= 100, `qari ${k.qari.length}`);
  assert.ok(k.qari.some((q) => q.id === k.bawaan));
  const HOST = new Set(['mirrors.quranicaudio.com', 'everyayah.com', 'verses.quran.com', 'cdn.islamic.network', 'cdn.mp3quran.net', 'www.mp3quran.net']);
  const ids = new Set();
  for (const q of k.qari) {
    assert.ok(!ids.has(q.id), `id ganda ${q.id}`); ids.add(q.id);
    assert.ok(q.nama && !/_|kbps/i.test(q.nama), `nama ${q.nama}`);
    const alamat = q.jenis === 'ayat' ? q.url : [q.surah, q.waktu];
    assert.ok(alamat.length >= 1, q.id);
    for (const u of alamat) {
      const url = new URL(u.replace(/\{\w+\}/g, '1'));
      assert.equal(url.protocol, 'https:', u);
      assert.ok(HOST.has(url.hostname), `host ${url.hostname}`);
    }
    if (q.jenis === 'ayat') for (const u of q.url) assert.match(u, /\{sss\}\{aaa\}\.mp3$|\{n\}\.mp3$/);
    else { assert.equal(q.jenis, 'waktu'); assert.match(q.surah, /\{sss\}\.mp3$/); assert.match(q.waktu, /surah=\{s\}&read=\d+$/); }
  }
  // riwayat Warsh tidak cocok dengan teks Hafs kanvas
  assert.ok(!k.qari.some((q) => /warsh/i.test(JSON.stringify(q))));
});

test('pintu filter tersedia: juz, surah, ayat, halaman, pencarian cepat & alamat ?ayat=', () => {
  const h = baca('index.html');
  for (const id of ['pilJuz', 'pilSurat', 'pilAyat', 'pilHal', 'cariTeks', 'formCari']) assert.match(h, new RegExp(`id="${id}"`));
  const a = baca('app.js');
  assert.match(a, /q\.get\('ayat'\)/);
  assert.match(a, /function tandaiDicari/);
});
