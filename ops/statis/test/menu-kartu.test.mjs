// The phone menu: a sheet of cards (a grid) that fits on a tall, narrow screen with large text, with its header pinned to
// the top and the concierge button out of the way. Source of the rule: the old list of 14 full-width rows did not fit,
// and the header (pushed down by the Bismillah strip) landed in the middle of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));

test('the mobile menu is a grid of cards with a pinned header, and every link is still in the nav', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-menu-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const karya = (id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/cosmos/img/${id}.webp`, kecil: `/thumb/cosmos/${id}.webp` });
    const katalog = { koleksi: [{ slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map(karya) }] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });

    const css = readFileSync(join(KELUAR, 'axto.css'), 'utf8');
    assert.equal(css.split('{').length, css.split('}').length, 'the stylesheet has balanced braces');
    const mulai = css.indexOf('@media(max-width:820px){\n#menu-buka');
    assert.ok(mulai > 0, 'the mobile menu block is there');
    const blok = css.slice(mulai, css.indexOf('/* member portal', mulai));

    assert.match(blok, /body\.menu-terbuka header\{position:fixed;top:0;left:0;right:0;z-index:90;/, 'the header stays at the top while the menu is open, above the concierge button');
    assert.match(blok, /body\.menu-terbuka #cb\{display:none\}/, 'the concierge button leaves the menu alone');
    // a fixed number of columns (owner, 17 Dec 2026: the menus of axto.io and axto.my.id must look the same), so a browser
    // zoom saved for one site never turns two columns into three
    assert.match(blok, /body\.menu-terbuka header nav\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'the links form a grid: two columns on a phone');
    assert.match(blok, /body\.menu-terbuka header nav \.jaringan\{display:grid;[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/, 'four network cards a row on a phone');
    assert.match(css, /@media\(min-width:600px\) and \(max-width:820px\)\{body\.menu-terbuka header nav\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}body\.menu-terbuka header nav \.jaringan\{grid-template-columns:repeat\(6,minmax\(0,1fr\)\)\}\}/, 'three columns and six network cards a row on a wider screen');
    assert.doesNotMatch(css, /grid-template-columns:repeat\(auto-fi(t|ll),minmax\((min\(132px,100%\)|72px),1fr\)\)/, 'no zoom-dependent column count is left in the menu');
    assert.match(blok, /align-content:center;align-content:safe center/, 'centred when it fits, scrolling from the top when it does not');
    assert.match(blok, /body\.menu-terbuka header nav a\{display:flex;[^}]*min-height:clamp\(52px,8vh,72px\)[^}]*border-radius:16px/, 'each link is a card');
    assert.match(blok, /nav a\.masuk-link\{grid-column:1\/-1;/, 'the sign-in button takes the whole row');
    assert.match(blok, /nav a\.bahasa\{grid-column:1\/-1;/, 'the language switch takes the whole row');
    assert.match(blok, /@media\(max-height:640px\)\{body\.menu-terbuka header nav\{gap:8px;/, 'a short screen gets tighter cards');
    assert.doesNotMatch(blok, /a:first-child\{margin-top:auto\}/, 'the old column centring is gone');

    // the cards hold every link of the menu
    const html = readFileSync(join(KELUAR, 'index.html'), 'utf8');
    const nav = /<nav>([\s\S]*?)<\/nav>/.exec(html)[1];
    const tautan = [...nav.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    for (const p of ['/collections/', '/opensea/', '/galleries/', '/muslim/', '/instrumen-suci/', '/buyback/', '/kasir/', '/guide/', '/about/', '/akun/']) assert.ok(tautan.includes(p), `${p} is in the menu`);
    assert.ok(tautan.some((t) => t === '/en/' || t === '/en'), 'and the language switch');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});
