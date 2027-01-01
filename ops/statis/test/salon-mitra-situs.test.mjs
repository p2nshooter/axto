// The NFT Partner gallery on axto.io (owner, 16 Dec 2026: „NFT partner yg 4 itu blm di cetak ya“, „Menu partner blm ada“): the
// four works the Salon engine made once are shown in a gallery of their own, reached from the main menu; each page names its
// own contract (address fixed in advance) and shows no purchase box until that contract is live; a title that only repeats a
// slot's name is replaced; the token metadata the contracts were prepared with is served; and a work of $10M or more is never
// shown at the size of its master („Hanya bisa di unduh oleh buyer, tidak bisa yg lain“).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';
import { jawab } from '../fungsi.mjs';
import { SLOT_MITRA, JUDUL_SLOT } from '../../studio/mitra.mjs';

const SHARP_DIR = process.env.SHARP_DIR || '/tmp/sharp';
const adaSharp = existsSync(join(SHARP_DIR, 'node_modules', 'sharp'));
const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));

function semuaHtml(akar) {
  const out = [];
  const jalan = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) jalan(p); else if (e.name.endsWith('.html')) out.push(p); } };
  jalan(akar);
  return out;
}

const karya = (n, aula, harga, extra = {}) => ({
  n, aula, harga, status: 'pajang', pelukis: 3, dibuat: '2026-12-16T12:13:00.000Z', listing: { axto: '2026-12-16' }, lebar: 1920, tinggi: 1312,
  judul: [`Karya ${n}`, `Work ${n}`], desk: [`Deskripsi karya ${n}.`, `Description of work ${n}.`], narasi: [`Narasi karya ${n}.`, `The narrative of work ${n}.`],
  sifat: [['Hall', aula], ['Medium', 'oil on canvas'], ['Mood', 'serene']], ...extra,
});

test('the NFT Partner gallery: menu, four slots, own contracts, no purchase box, real titles, metadata, reduced pictures', { skip: !adaSharp && 'sharp not installed' }, async () => {
  const sharp = createRequire(join(SHARP_DIR, 'x.js'))('sharp');
  const AKAR = mkdtempSync(join(tmpdir(), 'axto-mitra-'));
  const LOKAL = join(AKAR, 'gudang'), KELUAR = join(AKAR, 'keluar'), SIMPAN = join(AKAR, 'simpan');
  const lama = process.env.SALON_LOKAL;
  try {
    const katalog = { karya: [
      karya(41, 'nft-partner', 500_000_000, { slot: 1, judul: ['Partner I', 'Partner I'], lebar: 1312, tinggi: 1920 }),
      karya(42, 'nft-partner', 500_000_000, { slot: 2, judul: ['Partner III', 'Partner III'], lebar: 1312, tinggi: 1920 }),
      karya(43, 'nft-partner', 500_000_000, { slot: 3, judul: ['Penjaga Benih', 'The Vigil of the Sower'], lebar: 1312, tinggi: 1920 }),
      karya(44, 'nft-partner', 1_000_000_000, { slot: 4, judul: ['Kerukunan Agung', 'The Grand Concord'] }),
      karya(45, 'fine-art-klasik', 1_450_000),
      karya(48, 'archeon', 68_500_000),
    ] };
    for (const k of katalog.karya) {
      const d = join(LOKAL, 'karya', String(k.n));
      mkdirSync(d, { recursive: true });
      const [w, h] = [k.lebar, k.tinggi];
      const raw = randomBytes(64 * 64 * 3);
      const besar = await sharp(raw, { raw: { width: 64, height: 64, channels: 3 } }).resize(w, h, { fit: 'fill' }).webp({ quality: 80 }).toBuffer();
      writeFileSync(join(d, 'besar.webp'), besar);
      writeFileSync(join(d, 'sedang.webp'), await sharp(besar).resize(1000).webp().toBuffer());
      writeFileSync(join(d, 'kecil.webp'), await sharp(besar).resize(480).webp().toBuffer());
    }
    writeFileSync(join(LOKAL, 'katalog.json'), JSON.stringify(katalog));
    process.env.SALON_LOKAL = LOKAL;
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const { siapkanSalon, SISI_TAMPIL } = await import('../salon.mjs');
    const salon = await siapkanSalon({ KELUAR, SIMPAN, tulisBerkas });

    // pictures: a work of $10M or more is shown reduced, below its master; a work under $10M keeps its picture
    for (const n of [41, 44, 48]) {
      const m = await sharp(readFileSync(join(KELUAR, 'media', 'salon', `${n}-besar.webp`))).metadata();
      assert.ok(Math.max(m.width, m.height) <= SISI_TAMPIL, `Nº ${n} shown at ${m.width}×${m.height}`);
    }
    const m45 = await sharp(readFileSync(join(KELUAR, 'media', 'salon', '45-besar.webp'))).metadata();
    assert.equal(m45.width, 1920);

    // the gallery data: four slots in order, titles that are not slot names, each work on its own contract
    assert.deepEqual(salon.mitra.karya.map((k) => k.slot), [1, 2, 3, 4]);
    assert.deepEqual(salon.mitra.karya[0].judul, JUDUL_SLOT[1]);
    assert.deepEqual(salon.mitra.karya[1].judul, JUDUL_SLOT[2]);
    assert.deepEqual(salon.mitra.karya[2].judul, ['Penjaga Benih', 'The Vigil of the Sower']);
    assert.ok(!salon.aula.some((g) => g.karya.some((k) => k.aula === 'nft-partner')), 'partner works stay out of the daily halls');

    // token metadata at the addresses fixed inside each contract, with the reduced picture and the corrected title
    const t1 = JSON.parse(readFileSync(join(KELUAR, 'api', 'nft-partner', '1', '1.json'), 'utf8'));
    assert.equal(t1.name, JUDUL_SLOT[1][1]);
    assert.equal(t1.image, 'https://axto.io/media/salon/41-besar.webp');
    assert.ok(t1.attributes.some((a) => a.trait_type === 'Style' && a.value === 'oil on canvas'));
    assert.ok(!t1.attributes.some((a) => a.trait_type === 'Medium'), 'a digital work is not described as oil on canvas');
    assert.ok(t1.attributes.filter((a) => a.trait_type === 'Benefit').length >= 3);
    const c4 = JSON.parse(readFileSync(join(KELUAR, 'api', 'nft-partner', '4', 'contract.json'), 'utf8'));
    assert.equal(c4.name, 'AXTO Grand Partner');
    assert.equal(c4.seller_fee_basis_points, 250);
    assert.ok(!existsSync(join(KELUAR, 'api', 'salon', '41.json')), 'a partner work is not a Salon-contract token');
    const env = { ASSETS: { fetch: async (r) => { const f = join(KELUAR, new URL(r.url).pathname); return existsSync(f) ? new Response(readFileSync(f)) : new Response('nf', { status: 404 }); } } };
    const r = await jawab(new Request('https://axto.io/api/nft-partner/2/1'), env);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).name, JUDUL_SLOT[2][1]);
    assert.equal((await jawab(new Request('https://axto.io/api/nft-partner/3/contract'), env)).status, 200);
    assert.equal((await jawab(new Request('https://axto.io/api/nft-partner/5/1'), env)), null);

    // the pages
    await bangun({ katalog: { koleksi: [] }, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, salon, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');
    for (const [p, pre] of [['index.html', ''], ['en/index.html', 'en/']]) assert.match(baca(p), new RegExp(`<a href="/${pre}salon/nft-partner/">NFT Partner</a>`), `menu on ${p}`);
    const galeri = baca('salon/nft-partner/index.html');
    for (const s of SLOT_MITRA) assert.ok(galeri.includes(s.kontrak), `${s.nama[1]} contract on the gallery page`);
    for (const n of [41, 42, 43, 44]) assert.match(galeri, new RegExp(`href="/salon/nft-partner/${n}/"`));
    assert.ok(galeri.includes(JUDUL_SLOT[1][0]) && galeri.includes(JUDUL_SLOT[2][0]));
    assert.doesNotMatch(galeri, />Partner III<\/h3>|"Partner I"/);
    const k41 = baca('salon/nft-partner/41/index.html');
    assert.ok(k41.includes(SLOT_MITRA[0].kontrak) || k41.includes(SLOT_MITRA[0].kontrak.slice(0, 6)), 'the work page names its contract');
    assert.match(k41, /Kontrak sudah terbit di Base/);
    assert.ok(k41.includes(`https://basescan.org/address/${SLOT_MITRA[0].kontrak}`), 'the deployed contract links to BaseScan');
    assert.doesNotMatch(k41, /Disiapkan/);
    assert.match(k41, /Cetak di atas kanvas lukis/);
    assert.match(baca('en/salon/nft-partner/44/index.html'), /Its own NFT certificate/);
    assert.doesNotMatch(k41, /oil on canvas<\/b><\/div>.*Medium|>Medium</);
    const salonIndex = baca('salon/index.html');
    assert.match(salonIndex, /Empat Aula Karya Satu-satunya/);
    assert.match(salonIndex, /href="\/salon\/nft-partner\/"/);
    // no purchase box, no reservation, no "ordering opens" promise anywhere in the Salon or the gallery
    const html = semuaHtml(KELUAR).filter((f) => /[\\/]salon[\\/]/.test(f));
    const sisa = html.filter((f) => /beli-os|data-pesan|dipesan melalui Portal Member|reserved through the Member Portal|pemesanan dibuka|ordering opens|segera dibuka|opens soon/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(KELUAR.length));
    assert.deepEqual(sisa, []);
    // nothing financial about the partners on any page
    // (the footer's "no promise of profit" notice is not about the partners: only the page's own content is read)
    const isiUtama = (f) => /<main>([\s\S]*)<\/main>/.exec(readFileSync(f, 'utf8'))?.[1] ?? '';
    // only the published programme figures may appear as a percentage: the 1% platform service, the creator fee and the public buyback tiers
    const BOLEH = new Set(['1', '2,5', '2.5', ...[50, 55, 60, 65].flatMap((g) => [String(g), String(g - 3.5), String(g - 3.5).replace('.', ',')])]);
    const asing = (f) => [...isiUtama(f).matchAll(/(\d+(?:[.,]\d+)?)\s?%/g)].map((m) => m[1]).filter((v) => !BOLEH.has(v));
    assert.deepEqual(html.flatMap((f) => asing(f).map((v) => `${f.slice(KELUAR.length)}: ${v}%`)), []);
    assert.deepEqual(html.filter((f) => /royalt|bagi hasil|keuntungan|profit|revenue/i.test(isiUtama(f))).map((f) => f.slice(KELUAR.length)), []);
  } finally {
    if (lama === undefined) delete process.env.SALON_LOKAL; else process.env.SALON_LOKAL = lama;
    rmSync(AKAR, { recursive: true, force: true });
  }
});
