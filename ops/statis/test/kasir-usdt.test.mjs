// The ways to pay (owner, 18 Dec 2026: add USDT, with every sentence worded like the USDC and ETH ones): the Cashier page
// shows three currencies in a fixed order (USDC, USDT, ETH) in both languages, and no page still says "two".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });
const semuaHtml = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? semuaHtml(p) : n.endsWith('.html') ? [p] : []; });

test('the Cashier page offers USDC, USDT and ETH in that order, in Indonesian and English; no page still says two', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-usdt-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map((i) => karya('cosmos', i)) },
    ] };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    const id = baca('kasir/index.html');
    assert.match(id, /Tiga Mata Uang, Satu Janji/);
    assert.match(id, /axto\.io hanya menerima tiga cara bayar, semuanya di jaringan Base/);
    assert.match(id, /<span class="koin usdt">USDT<\/span><h3>Dibeli dengan USDT, kembali sebagai USDT<\/h3>/);
    assert.match(id, /dalam USDT, dan terkunci dalam USDT sejak hari pertama/);
    assert.match(id, /Harga dalam USDC, USDT atau ETH tertera jelas sebelum Anda menyetujui pembelian\. Biaya jaringan \(gas\) di Base selalu dibayar dengan sedikit ETH\./);
    const urut = ['Dibeli dengan USDC, kembali sebagai USDC', 'Dibeli dengan USDT, kembali sebagai USDT', 'Dibeli dengan ETH, kembali sebagai ETH'].map((t) => id.indexOf(t));
    assert.ok(urut.every((n) => n > 0) && urut[0] < urut[1] && urut[1] < urut[2], 'USDC, USDT, ETH in that order');
    assert.equal((id.match(/<div class="dua-mata[^"]*">(.*?)<\/div>/s)?.[1].match(/<article>/g) || []).length, 3, 'three cards');

    const en = baca('en/kasir/index.html');
    assert.match(en, /Three Currencies, One Promise/);
    assert.match(en, /accepts only three ways to pay, all on the Base network/);
    assert.match(en, /Bought with USDT, returned in USDT/);
    assert.match(en, /first price you paid in USDT, and locked in USDT from the first day/);
    assert.match(en, /The price in USDC, USDT or ETH is shown clearly before you approve a purchase/);

    const karyaHal = baca('works/cosmos/45/index.html');
    assert.match(karyaHal, /<span class="koin">USDC<\/span><span class="koin usdt">USDT<\/span><span class="koin eth">ETH<\/span>/);
    assert.match(karyaHal, /Bayar dengan USDC, USDT atau ETH di jaringan Base/);

    const lama = /dua cara bayar|Hanya dua:|Dua Mata Uang|two ways to pay|Only two:|Two Currencies|USDC atau ETH|USDC or ETH/;
    const salah = semuaHtml(KELUAR).filter((f) => lama.test(readFileSync(f, 'utf8'))).map((f) => f.slice(KELUAR.length));
    assert.deepEqual(salah, [], 'pages that still say two currencies');
  } finally { rmSync(KELUAR, { recursive: true, force: true }); }
});

test('the site assistant names USDT too', () => {
  const k = readFileSync(new URL('../klien.mjs', import.meta.url), 'utf8');
  assert.match(k, /usdc\|usdt\|eth/);
  assert.match(k, /USDC, USDT, dan ETH di jaringan Base/);
  assert.match(k, /USDC, USDT and ETH on Base/);
  assert.doesNotMatch(k, /dua cara bayar|two ways to pay/);
});
