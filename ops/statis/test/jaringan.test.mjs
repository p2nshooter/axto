// The AXTO network on every page (owner, 16 Dec 2026): both homes and every branch website in the phone menu and the
// footer; a branch website is linked only once it answers, so no visitor meets a dead page and nothing is promised "soon".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { CABANG, INDUK, barisJaringan, hidup, kartuJaringan, periksaJaringan } from '../jaringan.mjs';
import { penukar } from '../kembar.mjs';
import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));

test('a website is live when its home page answers with a page or a redirect', async () => {
  const jawab = (status) => async () => ({ status });
  assert.equal(await hidup('nfts.my.id', { ambil: jawab(200) }), true);
  assert.equal(await hidup('nfts.my.id', { ambil: jawab(301) }), true);
  assert.equal(await hidup('nfts.my.id', { ambil: jawab(404) }), false);
  assert.equal(await hidup('nfts.my.id', { ambil: jawab(522) }), false);
  assert.equal(await hidup('nfts.my.id', { ambil: async () => { throw new Error('dns'); } }), false);
  const diminta = [];
  const semua = await periksaJaringan({ ambil: async (u) => { diminta.push(u); return { status: u.includes('nfts') ? 200 : 0 }; } });
  assert.deepEqual(Object.keys(semua), CABANG);
  assert.equal(semua['nfts.my.id'], true);
  assert.equal(semua['1th.my.id'], false);
  assert.equal(diminta.length, CABANG.length, 'the homes are never asked: they are always linked');
});

test('every domain is listed; only live branch websites are links', () => {
  const k = kartuJaringan({ situs: 'axto.io', aktif: { 'nfts.my.id': true } });
  for (const d of INDUK) assert.match(k, new RegExp(`<a class="j-induk" href="https://${d.replace(/\./g, '\\.')}/"`));
  assert.match(k, /href="https:\/\/axto\.io\/" aria-current="page"/);
  assert.match(k, /<a href="https:\/\/nfts\.my\.id\/" rel="noopener">nfts<small>\.my\.id<\/small><\/a>/);
  for (const d of CABANG.filter((x) => x !== 'nfts.my.id')) {
    assert.ok(k.includes(`>${d.replace('.my.id', '')}<small>.my.id</small></span>`), `${d} is listed, in preparation`);
    assert.ok(!k.includes(`href="https://${d}/"`), `${d} is not linked yet`);
  }
  const b = barisJaringan({ situs: 'axto.io', aktif: { 'nfts.my.id': true }, L: (id, en) => en });
  assert.match(b, /Two homes, one museum: <b>axto\.io<\/b> · <a href="https:\/\/axto\.my\.id\/">axto\.my\.id<\/a>/);
  assert.match(b, /Branch websites: <a href="https:\/\/nfts\.my\.id\/" rel="noopener">nfts\.my\.id<\/a> · <span class="persiapan">1th\.my\.id · .*acquisition\.my\.id — in preparation<\/span>/);
  // on the twin the homes trade places and each names itself
  const kembar = penukar('axto.my.id')(b);
  assert.match(kembar, /Two homes, one museum: <b>axto\.my\.id<\/b> · <a href="https:\/\/axto\.io\/">axto\.io<\/a>/);
});

test('the museum menu and footer carry the two homes and no branch website (owner, 22 Dec 2026)', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-jaringan-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const karya = (id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/cosmos/img/${id}.webp`, kecil: `/thumb/cosmos/${id}.webp` });
    const katalog = { koleksi: [{ slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map(karya) }] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {}, jaringan: { 'nfts.my.id': true } });

    for (const halaman of ['index.html', 'en/index.html']) {
      const html = readFileSync(join(KELUAR, halaman), 'utf8');
      const nav = /<header>[\s\S]*?<nav>([\s\S]*?)<\/nav>/.exec(html)[1];
      assert.match(nav, /<div class="jaringan"[^>]*>.*href="https:\/\/axto\.my\.id\/"/s, `${halaman}: both homes in the phone menu`);
      for (const d of CABANG) assert.ok(!nav.includes(d), `${halaman}: ${d} is not in the menu`);
      const kaki = /<footer>([\s\S]*?)<\/footer>/.exec(html)[1];
      assert.match(kaki, /<p class="induk">.*axto\.my\.id/s, `${halaman}: the footer names the second home`);
      for (const d of CABANG) assert.ok(!kaki.includes(d), `${halaman}: ${d} is not in the footer`);
    }
    const css = readFileSync(join(KELUAR, 'axto.css'), 'utf8');
    assert.equal(css.split('{').length, css.split('}').length, 'the stylesheet has balanced braces');
    assert.match(css, /header nav \.jaringan\{display:none\}/, 'never in the wide header bar');
    assert.match(css, /body\.menu-terbuka header nav \.jaringan\{display:grid;grid-column:1\/-1;/, 'a sheet of small cards under the menu on a phone');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
