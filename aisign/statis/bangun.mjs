/**
 * aisign.my.id — a static, bilingual curated journal of the AXTO Museum. Every day it opens the museum at random and writes
 * a short curator's note for each chosen work, with links to axto.io where the works are seen and bought. No server code:
 * the pages are rebuilt once a day and published as files. Indonesian at the root, English under /en/.
 *
 *   node aisign/statis/bangun.mjs          → dist-aisign/
 *   TANGGAL=2026-12-24 node …              → build as of another day (tests)
 */
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { catatan, pembukaHari, paragraf, BUYBACK, acak } from './narasi.mjs';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = join(AKAR, process.env.KELUAR || 'dist-aisign');
const SITUS = 'https://aisign.my.id';
const AXTO = process.env.AXTO_ASAL || 'https://axto.io';
const LUAJA = 'https://luaja.com';
const MULAI = '2026-12-07';
const HARI = process.env.TANGGAL || new Date().toISOString().slice(0, 10);
const BAHASA = ['id', 'en'];

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const awalan = (b) => (b === 'id' ? '' : 'en/');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const L = (b, id, en) => (b === 'id' ? id : en);
const angka = (b, n) => Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US');
const usd = (b, n) => '$' + Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US', { maximumFractionDigits: 0 });
const persen = (b, n) => String(n).replace('.', b === 'id' ? ',' : '.') + '%';
const persenBuyback = (p) => (p >= 500000 ? 65 : p >= 250000 ? 60 : p >= 100000 ? 55 : 50);
const bersih = (p) => persenBuyback(p) - 3.5;
const tanggal = (b, t) => new Date(`${t}T00:00:00Z`).toLocaleDateString(b === 'id' ? 'id-ID' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const tanggalPendek = (b, t) => new Date(`${t}T00:00:00Z`).toLocaleDateString(b === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const atribut = (w, nama) => (w.atribut || w.attributes || []).find((a) => a.trait_type === nama)?.value;
const axto = (b, jalur = '') => `${AXTO}/${awalan(b)}${jalur}`;
const kocok = (r, a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
function hariHari(dari, sampai) {
  const out = [];
  for (let d = new Date(`${dari}T00:00:00Z`); d.toISOString().slice(0, 10) <= sampai; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}
async function ambil(url, wajib = true) {
  for (let i = 1; i <= 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'aisign-statis/1' }, signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
      if (r.status === 404 && !wajib) return null;
    } catch {}
    await new Promise((ok) => setTimeout(ok, 3000 * i));
  }
  if (wajib) throw new Error(`could not read ${url}`);
  return null;
}

// ── data: the museum's own public catalogue, its living galleries and the works listed on OpenSea ──────────────────────
const katalog = await ambil(`${AXTO}/katalog.json`);
const pasar = (await ambil(`${AXTO}/opensea/semua.json`, false)) || { item: [] };
rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(KELUAR, { recursive: true });
const esbuild = createRequire(join(AKAR, 'worker', 'package.json'))('esbuild');
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'penampil.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'penampil.js'), logLevel: 'warning' });
await esbuild.build({ entryPoints: [join(AKAR, 'aisign', 'statis', 'klien.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'aisign.js'), logLevel: 'warning' });
const { daftar, meta, harga } = await import(pathToFileURL(join(KELUAR, 'penampil.js')).href);
const { galeri, GRUP } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'situs.mjs')).href);
const { hargaTeks } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'opensea.mjs')).href);
const DATA_GALERI = JSON.parse(readFileSync(join(AKAR, 'ops', 'statis', 'galeri.json'), 'utf8'));

const AULA = { 'art-nature': ['I — Seni & Alam', 'I — Art & Nature'], vehicles: ['II — Kendaraan', 'II — Vehicles'], 'wild-earth': ['III — Bumi Liar', 'III — Wild Earth'], 'ocean-worlds': ['IV — Dunia Samudra', 'IV — Ocean Worlds'], cosmos: ['V — Kosmos', 'V — Cosmos'], 'flagship-odyssey': ['VI — Unggulan & Odisei', 'VI — Flagship & Odyssey'] };
const aula = (b, c) => (AULA[c.slug] ? AULA[c.slug][b === 'id' ? 0 : 1] : c.judul);
const MAHAKARYA = katalog.koleksi.flatMap((c) => c.karya.map((w) => ({ ...w, c })));
const TERSEDIA = MAHAKARYA.filter((w) => w.tersedia);
// the exclusive editions are left out: this journal introduces the museum's collector works
const GALERI = daftar().map((c) => galeri(c, DATA_GALERI)).filter((g) => g.grup !== 'eksklusif');
const BOBOT = { utama: 3, satu: 2, heroes: 2, reserve: 1 };
const totalKarya = MAHAKARYA.length + GALERI.reduce((a, g) => a + g.karya, 0);
console.log(`catalogue: ${MAHAKARYA.length} masterpieces (${TERSEDIA.length} available), ${GALERI.length} living galleries, ${angka('en', totalKarya)} works; ${pasar.item?.length || 0} listed on OpenSea`);

/** A masterpiece in a curator's words. */
function mk(b, w, benih) {
  const tiles = atribut(w, 'Tiles'), keluarga = atribut(w, 'Family'), suara = atribut(w, 'Sound');
  const cad = L(b, `Kanvas fotorealistik hidup berisi ${angka(b, tiles || 100000)} ubin dari aula ${aula('id', w.c)}${keluarga ? ` — keluarga ${keluarga}` : ''}. Dari kejauhan ubin-ubinnya menyatu menjadi satu gambar utuh; mendekatlah, dan setiap ubin bergerak${suara ? `, diiringi suara ${String(suara).toLowerCase()}` : ''}.`, '');
  return { jenis: 'm', nama: w.nama, harga: w.c.harga, gambar: `${AXTO}${w.kecil || w.gambar}`, url: axto(b, `works/${w.c.slug}/${w.id}/`), lokal: `/${awalan(b)}karya/${w.c.slug}/${w.id}/`, label: aula(b, w.c), ...catatan({ nama: w.nama, desk: w.desk, b, benih, cadangan: cad }) };
}
/** A living work (drawn in the browser) in a curator's words. */
function gk(b, g, id, benih) {
  const m = meta(g.key, id);
  const p = Number(harga(m)) || null;
  const nama = String(m?.name || `${g.nama[1]} Nº ${id}`).replace(/^(OS|AC)-\d+ · /, '');
  const tier = atribut(m, 'Tier') || atribut(m, 'Rarity');
  const kitab = String(atribut(m, 'Kitab') || '').split('·')[0].trim();
  const cad = L(b, g.kind === 'hadith' ? `Kaligrafi hadits yang bergerak${kitab ? ` dari ${kitab}` : ''}, dengan teks Arab yang disalin tanpa perubahan dan dapat diperdengarkan; terjemahannya mengikuti bahasa Anda.`
    : g.grup === 'heroes' ? `${nama} adalah tokoh orisinal ${g.nama[0]} — hidup bergerak, berkedip dan bernapas, dengan dunianya sendiri di belakangnya. Satu-satunya: tidak ada pahlawan AXTO lain yang sama.`
    : `${g.desk[0]}${tier ? ` Tingkat kelangkaan: ${tier}.` : ''}`, `${g.desk[1]}${tier ? ` Rarity: ${tier}.` : ''}`);
  return { jenis: 'g', k: g.key, id, nama, harga: p, url: axto(b, `galleries/${g.key}/token/?id=${id}`), label: g.nama[b === 'id' ? 0 : 1], galeri: `/${awalan(b)}galeri/${g.key}/`, ...catatan({ nama, desk: m?.description, b, benih, cadangan: cad }) };
}

/** The works of one day: three masterpieces and six living works, drawn at random from the whole stock. */
function kurasi(tgl) {
  const r = acak(`kurasi|${tgl}`);
  const m = kocok(r, TERSEDIA).slice(0, 3);
  const grup = Object.entries(BOBOT).flatMap(([g, n]) => Array(n).fill(g));
  const g = [];
  while (g.length < 6) {
    const pilihGrup = grup[Math.floor(r() * grup.length)];
    const isi = GALERI.filter((x) => x.grup === pilihGrup);
    const gal = isi[Math.floor(r() * isi.length)];
    if (g.some((x) => x.gal.key === gal.key)) continue;
    g.push({ gal, id: 1 + Math.floor(r() * gal.karya) });
  }
  return { tgl, m, g };
}
const susun = (b, k) => [...k.m.map((w) => mk(b, w, k.tgl)), ...k.g.map((x) => gk(b, x.gal, x.id, k.tgl))];
const HARI_HARI = hariHari(MULAI, HARI).reverse();

// ── page frame ──────────────────────────────────────────────────────────────────────────────────────────────────────
const MENU = [['', ['Beranda', 'Home']], ['kurasi/', ['Kurasi Harian', 'Daily Curation']], ['mahakarya/', ['Mahakarya', 'Masterpieces']], ['galeri/', ['Galeri', 'Galleries']], ['tentang/', ['Tentang', 'About']]];
const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8bd73"/><stop offset=".5" stop-color="#a8832a"/><stop offset="1" stop-color="#e6cf8d"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="none" stroke="url(#lg)" stroke-width="2"/><path d="M19 47 32 15l13 32M24 36h16" fill="none" stroke="url(#lg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function halaman({ b, jalur, judul, desk, isi, gambar, ld = [], noindex = false, jenis = 'website' }) {
  const kanon = `${SITUS}/${awalan(b)}${jalur}`;
  const lain = b === 'id' ? 'en' : 'id';
  const og = gambar || `${AXTO}${TERSEDIA[0]?.kecil || '/logo-512.png'}`;
  return `<!doctype html>
<html lang="${b}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)}</title>
<meta name="description" content="${esc(desk)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${kanon}">${BAHASA.map((x) => `<link rel="alternate" hreflang="${x}" href="${SITUS}/${awalan(x)}${jalur}">`).join('')}<link rel="alternate" hreflang="x-default" href="${SITUS}/${jalur}">`}
<meta property="og:type" content="${jenis}"><meta property="og:site_name" content="AISIGN"><meta property="og:title" content="${esc(judul)}"><meta property="og:description" content="${esc(desk)}"><meta property="og:url" content="${kanon}"><meta property="og:image" content="${esc(og)}"><meta property="og:locale" content="${b === 'id' ? 'id_ID' : 'en_GB'}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(judul)}"><meta name="twitter:description" content="${esc(desk)}"><meta name="twitter:image" content="${esc(og)}">
<meta name="theme-color" content="#faf7f0"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="alternate" type="application/rss+xml" title="AISIGN" href="/${awalan(b)}feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@300;400;500&display=swap">
<link rel="preconnect" href="${AXTO}"><link rel="stylesheet" href="/aisign.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
</head>
<body>
<header><div class="lebar kepala"><a class="logo" href="/${awalan(b)}">${LOGO}<span>AISIGN</span></a>
<nav aria-label="${L(b, 'Menu utama', 'Main menu')}">${MENU.map(([j, n]) => `<a href="/${awalan(b)}${j}"${j === jalur || (j && jalur.startsWith(j)) ? ' aria-current="page"' : ''}>${n[b === 'id' ? 0 : 1]}</a>`).join('')}<a class="ke-axto" href="${axto(b)}">axto.io ↗</a></nav>
<a class="bahasa" href="/${awalan(lain)}${jalur}" hreflang="${lain}" lang="${lain}">${lain.toUpperCase()}</a></div></header>
${isi}
<footer><div class="lebar kaki">
<div><a class="logo" href="/${awalan(b)}">${LOGO}<span>AISIGN</span></a><p>${L(b, 'Jurnal kurasi karya seni digital. Setiap hari, pilihan acak dari Museum AXTO — dibaca dengan mata kurator.', 'A curated journal of digital art. Every day, a random selection from the AXTO Museum — read through a curator’s eye.')}</p></div>
<div><h3>${L(b, 'Museum', 'Museum')}</h3><a href="${axto(b)}">axto.io</a><a href="${axto(b, 'collections/')}">${L(b, 'Aula Mahakarya', 'Masterpiece Halls')}</a><a href="${axto(b, 'galleries/')}">${L(b, 'Galeri Karya Hidup', 'Living Galleries')}</a><a href="${axto(b, 'opensea/')}">${L(b, 'Di OpenSea', 'On OpenSea')}</a></div>
<div><h3>AISIGN</h3>${MENU.slice(1).map(([j, n]) => `<a href="/${awalan(b)}${j}">${n[b === 'id' ? 0 : 1]}</a>`).join('')}<a href="/${awalan(b)}feed.xml">RSS</a></div>
<div><h3>${L(b, 'Juga dari kami', 'Also from us')}</h3><a href="${axto(b)}">AXTO — ${L(b, 'Museum NFT Hidup', 'The Living NFT Museum')}</a><a href="${LUAJA}">LUAJA — ${L(b, 'Kursus bahasa Jerman, Inggris & Jepang', 'German, English & Japanese courses')}</a></div>
</div><p class="lebar catatan-kaki">${L(b, 'NFT adalah aset digital; harga di pasar sekunder dapat naik maupun turun dan tidak ada janji keuntungan. Periksa alamat kontrak dan harga sebelum menyetujui transaksi.', 'NFTs are digital assets; secondary-market prices can rise or fall and no profit is promised. Check the contract address and the price before approving a transaction.')} © ${HARI.slice(0, 4)} AISIGN · AXTO</p></footer>
<script type="module" src="/aisign.js"></script>
</body>
</html>
`;
}
function tulis(b, jalur, html) {
  const dir = join(KELUAR, awalan(b), jalur);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}
const kepala = (kecil, judul, sub, h = 'h2') => `<div class="judul-bagian muncul">${kecil ? `<p class="ornamen">${esc(kecil)}</p>` : ''}<${h}>${judul}</${h}>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
const remah = (b, xs) => `<nav class="remah lebar" aria-label="breadcrumb"><a href="/${awalan(b)}">AISIGN</a>${xs.map(([n, j]) => (j ? ` · <a href="/${awalan(b)}${j}">${esc(n)}</a>` : ` · <span>${esc(n)}</span>`)).join('')}</nav>`;
const ldRemah = (b, xs) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['AISIGN', ''], ...xs].map(([n, j], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITUS}/${awalan(b)}${j}` })) });

// ── cards ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const bingkai = (x) => (x.jenis === 'm'
  ? `<img src="${esc(x.gambar)}" alt="${esc(x.nama)}" loading="lazy" decoding="async" width="600" height="600">`
  : `<div class="lukis" data-k="${esc(x.k)}" data-id="${x.id}" data-alt="${esc(x.nama)}" role="img" aria-label="${esc(x.nama)}"></div>`);
function kartuCatatan(b, x, i) {
  return `<article class="catatan muncul${i % 2 ? ' balik' : ''}">
<a class="bingkai" href="${esc(x.url)}" rel="noopener">${bingkai(x)}</a>
<div class="teks"><p class="label">${esc(x.label)}</p><h3><a href="${esc(x.lokal || x.url)}">${esc(x.nama)}</a></h3>
<p class="buka">${esc(x.buka)}</p>${x.isi ? `<p>${esc(x.isi)}</p>` : ''}<p class="tutup">${esc(x.tutup)}</p>
<div class="beli">${x.harga ? `<span class="harga">${usd(b, x.harga)}</span>` : ''}<a class="tombol isi" href="${esc(x.url)}" rel="noopener">${L(b, 'Lihat di axto.io', 'View at axto.io')}</a>${x.galeri ? `<a class="tautan" href="${x.galeri}">${L(b, 'Tentang galeri ini', 'About this gallery')}</a>` : x.lokal ? `<a class="tautan" href="${x.lokal}">${L(b, 'Catatan lengkap', 'Full note')}</a>` : ''}</div></div>
</article>`;
}
const kartuKecil = (b, x) => `<a class="kartu muncul" href="${esc(x.lokal || x.url)}"><span class="bingkai">${bingkai(x)}</span><span class="nama">${esc(x.nama)}</span><span class="info"><span>${esc(x.label)}</span>${x.harga ? `<b>${usd(b, x.harga)}</b>` : ''}</span></a>`;

// ── blocks shared by the home page and the day pages ──────────────────────────────────────────────────────────────
function blokKurasi(b, k, h = 'h2') {
  const xs = susun(b, k);
  return `<section class="lebar kurasi">${kepala(tanggal(b, k.tgl), L(b, 'Kurasi Hari Ini', "Today's Curation").replace(/^/, k.tgl === HARI ? '' : '').replace(k.tgl === HARI ? /^$/ : /.*/, k.tgl === HARI ? '' : L(b, 'Kurasi ', 'Curation of ') + tanggalPendek(b, k.tgl)) || L(b, 'Kurasi Hari Ini', "Today's Curation"), esc(pembukaHari(k.tgl, b, xs.length)), h)}
${xs.map((x, i) => kartuCatatan(b, x, i)).join('\n')}</section>`;
}
const blokBuyback = (b) => `<section class="buyback lebar muncul"><p class="ornamen">${L(b, 'Program Buyback', 'Buyback Programme')}</p><h2>${L(b, 'Karya yang dijaga nilainya', 'Works whose value is looked after')}</h2><p>${esc(BUYBACK[b])}</p><a class="tombol" href="${axto(b, 'about/')}">${L(b, 'Baca ketentuannya di axto.io', 'Read the terms at axto.io')}</a></section>`;
const LANGKAH = [
  [['Pilih karya', 'Choose a work'], ['Jelajahi aula mahakarya dan galeri karya hidup di axto.io, atau mulai dari kurasi harian di sini.', 'Explore the masterpiece halls and living galleries at axto.io, or start from the daily curation here.']],
  [['Hubungkan dompet', 'Connect a wallet'], ['Gunakan dompet kripto di jaringan Base. Kunci pribadi Anda tidak pernah diminta.', 'Use a crypto wallet on the Base network. Your private key is never asked for.']],
  [['Periksa & setujui', 'Check & approve'], ['Cocokkan nama karya, alamat kontrak dan harga tetapnya, lalu setujui transaksi di dompet Anda.', 'Match the work’s name, contract address and fixed price, then approve the transaction in your wallet.']],
  [['Milik Anda', 'Yours'], ['Karya dikirim langsung ke dompet Anda dan kepemilikannya tercatat di jaringan Base.', 'The work goes straight to your wallet and its ownership is recorded on the Base network.']],
];
const blokLangkah = (b) => `<section class="lebar langkah">${kepala(L(b, 'Panduan', 'Guide'), L(b, 'Cara mengoleksi', 'How to collect'), '')}<ol>${LANGKAH.map(([j, t], i) => `<li class="muncul"><span>${i + 1}</span><h3>${j[b === 'id' ? 0 : 1]}</h3><p>${t[b === 'id' ? 0 : 1]}</p></li>`).join('')}</ol></section>`;
const blokJuga = (b) => `<section class="lebar juga">${kepala(L(b, 'Juga dari kami', 'Also from us'), L(b, 'Dua rumah, satu semangat', 'Two houses, one spirit'), '')}<div class="dua">
<a class="rumah muncul" href="${axto(b)}"><p class="ornamen">axto.io</p><h3>${L(b, 'AXTO — Museum NFT Hidup', 'AXTO — The Living NFT Museum')}</h3><p>${L(b, `Lebih dari ${angka(b, Math.floor(totalKarya / 1e6))} juta karya: mahakarya kanvas hidup, jam, prangko, kaligrafi Al-Qur'an dan hadits, hingga AXTO Heroes — dengan harga tetap dan program buyback.`, `More than ${angka(b, Math.floor(totalKarya / 1e6))} million works: living-canvas masterpieces, timepieces, stamps, Qur'an and hadith calligraphy and AXTO Heroes — at fixed prices, with a buyback programme.`)}</p><span class="tautan">${L(b, 'Kunjungi museum', 'Visit the museum')} →</span></a>
<a class="rumah muncul" href="${LUAJA}"><p class="ornamen">luaja.com</p><h3>${L(b, 'LUAJA — Belajar Bahasa Dunia', 'LUAJA — Learn the World’s Languages')}</h3><p>${L(b, 'Kursus online bahasa Jerman, Inggris dan Jepang dari nol sampai mahir: pelajaran interaktif berpenjelasan Indonesia, audio berlogat asli, dan latihan format Goethe, Cambridge, TOEFL, IELTS serta JLPT.', 'Online German, English and Japanese courses from zero to fluent: interactive lessons explained in Indonesian, native-accent audio and practice in the Goethe, Cambridge, TOEFL, IELTS and JLPT formats.')}</p><span class="tautan">${L(b, 'Mulai belajar', 'Start learning')} →</span></a>
</div></section>`;
function blokPasar(b) {
  const it = pasar.item || [];
  if (!it.length) return '';
  const r = acak(`pasar|${HARI}`);
  const xs = kocok(r, it).slice(0, 6).map((x) => {
    const umum = { nama: x.n || `${x.s} #${x.t}`, url: axto(b, `opensea/${x.s}/`), label: hargaTeks(x.v, x.d, x.c) };
    if (x.g) return { ...umum, jenis: 'm', gambar: `${AXTO}${x.g.startsWith('/') ? '' : '/'}${x.g}` };
    if (x.k) return { ...umum, jenis: 'g', k: x.k, id: x.i };
    return null;
  }).filter(Boolean);
  if (!xs.length) return '';
  return `<section class="lebar pasar">${kepala('OpenSea', L(b, 'Sedang terlisting di OpenSea', 'Listed on OpenSea now'), L(b, `${angka(b, it.length)} karya AXTO menunggu pemilik barunya di OpenSea — semuanya dapat dibeli langsung dari halaman OpenSea di axto.io.`, `${angka(b, it.length)} AXTO works are waiting for a new owner on OpenSea — every one can be bought from the OpenSea pages of axto.io.`))}
<div class="grid">${xs.map((x) => kartuKecil(b, x)).join('')}</div><p class="tengah"><a class="tombol" href="${axto(b, 'opensea/')}">${L(b, 'Semua karya di OpenSea', 'Every work on OpenSea')}</a></p></section>`;
}
function blokLemari(b) {
  const data = GALERI.map((g) => ({ k: g.key, n: g.nama[b === 'id' ? 0 : 1], m: g.karya }));
  return `<section class="lebar lemari" id="lemari">${kepala(L(b, 'Lemari Acak', 'The Random Cabinet'), L(b, 'Buka satu laci, temukan karya baru', 'Open a drawer, find a new work'), L(b, `Setiap kali tombol ditekan, enam karya dipilih acak dari ${angka(b, GALERI.reduce((a, g) => a + g.karya, 0))} karya hidup di ${GALERI.length} galeri.`, `Every press draws six works at random from ${angka(b, GALERI.reduce((a, g) => a + g.karya, 0))} living works in ${GALERI.length} galleries.`))}
<div class="grid" id="laci"></div><p class="tengah"><button class="tombol isi" id="buka-laci" type="button">${L(b, 'Buka laci lain', 'Open another drawer')}</button></p>
<script type="application/json" id="data-lemari">${json({ g: data, awal: axto(b), b })}</script></section>`;
}

// ── home ────────────────────────────────────────────────────────────────────────────────────────────────────────────
function beranda(b) {
  const k = kurasi(HARI);
  const panggung = k.m.map((w) => `<img src="${AXTO}${esc(w.kecil || w.gambar)}" alt="${esc(w.nama)}" width="600" height="600">`).join('');
  const isi = `<main>
<section class="hero"><div class="lebar hero-isi">
<div class="hero-teks"><p class="ornamen">${L(b, 'Jurnal Kurasi · Museum AXTO', 'A Curated Journal · AXTO Museum')}</p>
<h1>${L(b, 'Setiap hari, satu pintu museum terbuka.', 'Every day, one museum door opens.')}</h1>
<p class="tagline">${L(b, `AISIGN memilih karya secara acak dari lebih dari ${angka(b, Math.floor(totalKarya / 1e6))} juta karya Museum AXTO, lalu menuliskan kisahnya — agar Anda bertemu karya yang tak akan Anda temukan sendiri.`, `AISIGN draws works at random from more than ${angka(b, Math.floor(totalKarya / 1e6))} million works of the AXTO Museum and writes their story — so you meet works you would never have found alone.`)}</p>
<p><a class="tombol isi" href="#kurasi">${L(b, 'Baca kurasi hari ini', "Read today's curation")}</a><a class="tombol" href="${axto(b)}">${L(b, 'Masuk ke axto.io', 'Enter axto.io')}</a></p>
<dl class="angka"><div><dt>${L(b, 'Karya', 'Works')}</dt><dd data-hitung="${totalKarya}">${angka(b, totalKarya)}</dd></div><div><dt>${L(b, 'Galeri', 'Galleries')}</dt><dd>${GALERI.length + katalog.koleksi.length}</dd></div><div><dt>${L(b, 'Kurasi', 'Curations')}</dt><dd>${HARI_HARI.length}</dd></div></dl></div>
<div class="panggung" aria-hidden="true">${panggung}</div>
</div></section>
<div id="kurasi">${blokKurasi(b, k)}</div>
${blokLemari(b)}
${blokPasar(b)}
<section class="lebar galeri-ringkas">${kepala(L(b, 'Peta Museum', 'Museum Map'), L(b, 'Galeri yang bisa Anda jelajahi', 'Galleries to explore'), '')}
<div class="grid tiga">${katalog.koleksi.map((c) => `<a class="ubin muncul" href="/${awalan(b)}mahakarya/#${c.slug}"><img src="${AXTO}${esc(c.karya[0]?.kecil)}" alt="" loading="lazy" width="400" height="400"><span><small>${L(b, 'Aula Mahakarya', 'Masterpiece Hall')}</small>${esc(aula(b, c))}<em>${angka(b, c.karya.length)} ${L(b, 'karya', 'works')} · ${usd(b, c.harga)}</em></span></a>`).join('')}</div>
<p class="tengah"><a class="tombol" href="/${awalan(b)}galeri/">${L(b, `Lihat ${GALERI.length} galeri karya hidup`, `See ${GALERI.length} living galleries`)}</a></p></section>
${blokBuyback(b)}
${blokLangkah(b)}
${blokJuga(b)}
<section class="lebar arsip-ringkas">${kepala(L(b, 'Arsip', 'Archive'), L(b, 'Kurasi sebelumnya', 'Earlier curations'), '')}<ul class="arsip">${HARI_HARI.slice(1, 8).map((t) => `<li><a href="/${awalan(b)}kurasi/${t}/">${tanggal(b, t)}</a></li>`).join('') || `<li>${L(b, 'Arsip akan tumbuh setiap hari.', 'The archive grows every day.')}</li>`}</ul></section>
</main>`;
  tulis(b, '', halaman({
    b, jalur: '', judul: L(b, 'AISIGN — Kurasi Harian Karya Seni Digital & NFT Museum AXTO', 'AISIGN — Daily Curation of Digital Art & NFTs from the AXTO Museum'),
    desk: L(b, 'Jurnal kurasi harian: karya pilihan acak dari Museum AXTO — mahakarya kanvas hidup, kaligrafi Al-Qur’an & hadits, jam, prangko dan AXTO Heroes — lengkap dengan kisah, harga dan program buyback.', 'A daily curated journal: works drawn at random from the AXTO Museum — living-canvas masterpieces, Qur’an & hadith calligraphy, timepieces, stamps and AXTO Heroes — with their story, price and buyback programme.'),
    gambar: `${AXTO}${k.m[0]?.kecil || ''}`, isi,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'AISIGN', url: `${SITUS}/${awalan(b)}`, inLanguage: b, description: L(b, 'Jurnal kurasi harian karya seni digital Museum AXTO.', 'A daily curated journal of digital art from the AXTO Museum.'), publisher: { '@type': 'Organization', name: 'AISIGN', url: SITUS, logo: `${SITUS}/favicon.svg` } },
      { '@context': 'https://schema.org', '@type': 'ItemList', name: L(b, 'Kurasi hari ini', "Today's curation"), itemListElement: susun(b, k).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.nama, url: x.url })) }],
  }));
}

// ── daily curation: archive and one page per day ─────────────────────────────────────────────────────────────────────
function halamanKurasi(b) {
  for (const t of HARI_HARI) {
    const k = kurasi(t);
    const xs = susun(b, k);
    const judul = L(b, `Kurasi ${tanggal(b, t)} — ${xs[0].nama} & ${xs.length - 1} karya lain | AISIGN`, `Curation of ${tanggal(b, t)} — ${xs[0].nama} & ${xs.length - 1} more works | AISIGN`);
    const jalur = `kurasi/${t}/`;
    const i = HARI_HARI.indexOf(t);
    const nav = `<nav class="lebar antar">${HARI_HARI[i + 1] ? `<a href="/${awalan(b)}kurasi/${HARI_HARI[i + 1]}/">← ${tanggalPendek(b, HARI_HARI[i + 1])}</a>` : '<span></span>'}<a href="/${awalan(b)}kurasi/">${L(b, 'Semua kurasi', 'All curations')}</a>${HARI_HARI[i - 1] ? `<a href="/${awalan(b)}kurasi/${HARI_HARI[i - 1]}/">${tanggalPendek(b, HARI_HARI[i - 1])} →</a>` : '<span></span>'}</nav>`;
    tulis(b, jalur, halaman({
      b, jalur, judul, jenis: 'article', gambar: xs[0].gambar,
      desk: pembukaHari(t, b, xs.length) + ' ' + xs.slice(0, 4).map((x) => x.nama).join(' · '),
      isi: `<main>${remah(b, [[L(b, 'Kurasi Harian', 'Daily Curation'), 'kurasi/'], [tanggalPendek(b, t), '']])}${blokKurasi(b, k, 'h1')}${nav}${blokBuyback(b)}${blokJuga(b)}</main>`,
      ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: judul.replace(/ \| AISIGN$/, '').slice(0, 110), datePublished: `${t}T00:00:00Z`, dateModified: `${t}T00:00:00Z`, inLanguage: b, image: xs.filter((x) => x.gambar).map((x) => x.gambar), author: { '@type': 'Organization', name: 'AISIGN', url: SITUS }, publisher: { '@type': 'Organization', name: 'AISIGN', logo: { '@type': 'ImageObject', url: `${SITUS}/favicon.svg` } }, mainEntityOfPage: `${SITUS}/${awalan(b)}${jalur}`, about: xs.map((x) => ({ '@type': 'VisualArtwork', name: x.nama, url: x.url })) }, ldRemah(b, [[L(b, 'Kurasi Harian', 'Daily Curation'), 'kurasi/'], [t, jalur]])],
    }));
  }
  const isi = `<main>${remah(b, [[L(b, 'Kurasi Harian', 'Daily Curation'), '']])}<section class="lebar">${kepala(L(b, 'Arsip', 'Archive'), L(b, 'Kurasi Harian', 'Daily Curation'), L(b, 'Setiap hari sembilan karya dipilih acak dari seluruh stok Museum AXTO. Inilah semua kurasi yang pernah terbit.', 'Every day nine works are drawn at random from the whole stock of the AXTO Museum. Here is every curation published so far.'), 'h1')}
<div class="grid tiga">${HARI_HARI.map((t) => { const k = kurasi(t); const w = k.m[0]; return `<a class="ubin muncul" href="/${awalan(b)}kurasi/${t}/"><img src="${AXTO}${esc(w.kecil || w.gambar)}" alt="${esc(w.nama)}" loading="lazy" width="400" height="400"><span><small>${tanggal(b, t)}</small>${esc(w.nama)}<em>${L(b, '+ 8 karya lain', '+ 8 more works')}</em></span></a>`; }).join('')}</div></section></main>`;
  tulis(b, 'kurasi/', halaman({ b, jalur: 'kurasi/', judul: L(b, 'Arsip Kurasi Harian — AISIGN', 'Daily Curation Archive — AISIGN'), desk: L(b, 'Semua kurasi harian AISIGN: karya pilihan acak dari Museum AXTO beserta kisah dan harganya.', 'Every AISIGN daily curation: works drawn at random from the AXTO Museum with their story and price.'), isi, ld: [ldRemah(b, [[L(b, 'Kurasi Harian', 'Daily Curation'), 'kurasi/']])] }));
}

// ── masterpieces: index and one page per work ────────────────────────────────────────────────────────────────────────
function halamanMahakarya(b) {
  const isi = `<main>${remah(b, [[L(b, 'Mahakarya', 'Masterpieces'), '']])}<section class="lebar">${kepala(L(b, 'Aula Mahakarya', 'Masterpiece Halls'), L(b, 'Mahakarya Museum AXTO', 'Masterpieces of the AXTO Museum'), L(b, `${angka(b, MAHAKARYA.length)} kanvas hidup satu-satunya, masing-masing berisi 100.000 ubin fotografis yang bergerak.`, `${angka(b, MAHAKARYA.length)} one-of-one living canvases, each made of 100,000 moving photographic tiles.`), 'h1')}
${katalog.koleksi.map((c) => `<h2 class="aula" id="${esc(c.slug)}">${esc(aula(b, c))} <small>${usd(b, c.harga)}</small></h2><div class="grid">${c.karya.map((w) => kartuKecil(b, { ...mk(b, { ...w, c }, 'indeks'), label: w.tersedia ? aula(b, c) : L(b, 'Sudah berpemilik', 'Collected') })).join('')}</div>`).join('\n')}</section></main>`;
  tulis(b, 'mahakarya/', halaman({ b, jalur: 'mahakarya/', judul: L(b, `${MAHAKARYA.length} Mahakarya Kanvas Hidup — Museum AXTO | AISIGN`, `${MAHAKARYA.length} Living-Canvas Masterpieces — AXTO Museum | AISIGN`), desk: L(b, 'Semua mahakarya Museum AXTO dalam enam aula: Seni & Alam, Kendaraan, Bumi Liar, Dunia Samudra, Kosmos, Unggulan & Odisei — satu-satunya, harga tetap.', 'Every masterpiece of the AXTO Museum in six halls: Art & Nature, Vehicles, Wild Earth, Ocean Worlds, Cosmos, Flagship & Odyssey — one of one, fixed price.'), isi, ld: [ldRemah(b, [[L(b, 'Mahakarya', 'Masterpieces'), 'mahakarya/']])] }));

  for (const w of MAHAKARYA) {
    const jalur = `karya/${w.c.slug}/${w.id}/`;
    const x = mk(b, w, 'karya');
    const p = w.c.harga;
    const cad = x.isi;
    const panjang = paragraf(w.desk, b, '') || cad;
    const fakta = (w.atribut || []).filter((a) => !/^(Price|Masterpiece No|Technique)/i.test(a.trait_type)).map((a) => `<div><small>${esc(a.trait_type)}</small>${esc(typeof a.value === 'number' ? angka(b, a.value) : a.value)}</div>`).join('');
    const lain = kocok(acak(`lain|${w.c.slug}|${w.id}`), w.c.karya.filter((y) => y.id !== w.id && y.tersedia)).slice(0, 4).map((y) => kartuKecil(b, mk(b, { ...y, c: w.c }, 'indeks'))).join('');
    const isi = `<main>${remah(b, [[L(b, 'Mahakarya', 'Masterpieces'), 'mahakarya/'], [aula(b, w.c), `mahakarya/#${w.c.slug}`], [w.nama, '']])}
<article class="lebar karya"><div class="bingkai-besar"><img src="${AXTO}${esc(w.gambar)}" alt="${esc(w.nama)}" width="1200" height="1200" fetchpriority="high"></div>
<div class="teks"><p class="ornamen">${esc(aula(b, w.c))}</p><h1>${esc(w.nama)}</h1><p class="buka">${esc(x.buka)}</p><p>${esc(panjang)}</p><p class="tutup">${esc(x.tutup)}</p>
<div class="beli"><span class="harga">${usd(b, p)}</span>${w.tersedia ? `<a class="tombol isi" href="${x.url}" rel="noopener">${L(b, 'Saksikan & beli di axto.io', 'See it alive & buy at axto.io')}</a>` : `<span class="lencana">${L(b, 'Sudah berpemilik', 'Collected')}</span><a class="tombol" href="${x.url}" rel="noopener">${L(b, 'Saksikan di axto.io', 'See it at axto.io')}</a>`}</div>
<p class="kecil">${L(b, `Program buyback: ${persen(b, bersih(p))} bersih dari harga perdana (≈ ${usd(b, (p * bersih(p)) / 100)}), sesuai ketentuan axto.io.`, `Buyback programme: ${persen(b, bersih(p))} net of the first price (≈ ${usd(b, (p * bersih(p)) / 100)}), under the axto.io terms.`)}</p>
<div class="fakta">${fakta}</div></div></article>
${lain ? `<section class="lebar">${kepala('', L(b, 'Dari aula yang sama', 'From the same hall'), '')}<div class="grid">${lain}</div></section>` : ''}${blokJuga(b)}</main>`;
    tulis(b, jalur, halaman({
      b, jalur, jenis: 'article', gambar: `${AXTO}${w.gambar}`, isi,
      judul: L(b, `${w.nama} — Mahakarya ${aula(b, w.c)} | AISIGN`, `${w.nama} — ${aula(b, w.c)} Masterpiece | AISIGN`),
      desk: `${x.buka} ${String(panjang).slice(0, 150)}`.slice(0, 300),
      ld: [{ '@context': 'https://schema.org', '@type': 'VisualArtwork', name: w.nama, description: panjang, image: `${AXTO}${w.gambar}`, url: x.url, artform: L(b, 'Seni digital', 'Digital art'), artMedium: 'Photoreal living canvas', creator: { '@type': 'Organization', name: 'AXTO', url: AXTO }, offers: { '@type': 'Offer', price: p, priceCurrency: 'USD', url: x.url, availability: w.tersedia ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut' } }, ldRemah(b, [[L(b, 'Mahakarya', 'Masterpieces'), 'mahakarya/'], [w.nama, jalur]])],
    }));
  }
}

// ── living galleries: index and one page per gallery ─────────────────────────────────────────────────────────────────
function halamanGaleri(b) {
  const grup = GRUP.filter((g) => GALERI.some((x) => x.grup === g.id));
  const isi = `<main>${remah(b, [[L(b, 'Galeri', 'Galleries'), '']])}<section class="lebar">${kepala(L(b, 'Galeri Karya Hidup', 'Living Galleries'), L(b, `${GALERI.length} galeri, ${angka(b, GALERI.reduce((a, g) => a + g.karya, 0))} karya`, `${GALERI.length} galleries, ${angka(b, GALERI.reduce((a, g) => a + g.karya, 0))} works`), L(b, 'Jam hidup, prangko dunia, kaligrafi Al-Qur’an dan hadits, potret, hingga AXTO Heroes — setiap karya tampil hidup dan bergerak.', 'Living timepieces, world stamps, Qur’an and hadith calligraphy, portraits and AXTO Heroes — every work alive and in motion.'), 'h1')}
${grup.map((g) => `<h2 class="aula">${esc(g.nama[b === 'id' ? 0 : 1])}</h2><p class="sub kiri">${esc(g.desk[b === 'id' ? 0 : 1])}</p><div class="grid">${GALERI.filter((x) => x.grup === g.id).map((x) => `<a class="kartu muncul" href="/${awalan(b)}galeri/${x.key}/"><span class="bingkai"><span class="lukis" data-k="${x.key}" data-id="${1 + Math.floor(acak(`sampul|${x.key}`)() * x.karya)}" data-alt=""></span></span><span class="nama">${esc(x.nama[b === 'id' ? 0 : 1])}</span><span class="info"><span>${angka(b, x.karya)} ${L(b, 'karya', 'works')}</span><b>${usd(b, x.harga[0])}${x.harga[1] !== x.harga[0] ? ` – ${usd(b, x.harga[1])}` : ''}</b></span></a>`).join('')}</div>`).join('\n')}</section></main>`;
  tulis(b, 'galeri/', halaman({ b, jalur: 'galeri/', judul: L(b, 'Galeri Karya Hidup Museum AXTO — Kaligrafi, Jam, Prangko & AXTO Heroes | AISIGN', 'Living Galleries of the AXTO Museum — Calligraphy, Timepieces, Stamps & AXTO Heroes | AISIGN'), desk: L(b, `${GALERI.length} galeri karya hidup Museum AXTO dengan harga tetap: kaligrafi Al-Qur’an dan hadits, jam hidup, prangko dunia, potret dan AXTO Heroes.`, `${GALERI.length} living galleries of the AXTO Museum at fixed prices: Qur’an and hadith calligraphy, living timepieces, world stamps, portraits and AXTO Heroes.`), isi, ld: [ldRemah(b, [[L(b, 'Galeri', 'Galleries'), 'galeri/']])] }));

  for (const g of GALERI) {
    const jalur = `galeri/${g.key}/`;
    const r = acak(`galeri|${g.key}`);
    const id = new Set();
    while (id.size < Math.min(12, g.karya)) id.add(1 + Math.floor(r() * g.karya));
    const xs = [...id].map((n) => gk(b, g, n, `galeri|${g.key}`));
    const nama = g.nama[b === 'id' ? 0 : 1];
    const isi = `<main>${remah(b, [[L(b, 'Galeri', 'Galleries'), 'galeri/'], [nama, '']])}<section class="lebar">${kepala(GRUP.find((x) => x.id === g.grup)?.nama[b === 'id' ? 0 : 1] || '', esc(nama), esc(g.desk[b === 'id' ? 0 : 1]), 'h1')}
<dl class="angka tengah"><div><dt>${L(b, 'Karya', 'Works')}</dt><dd>${angka(b, g.karya)}</dd></div><div><dt>${L(b, 'Edisi per karya', 'Editions per work')}</dt><dd>${g.edisi[0] === g.edisi[1] ? g.edisi[0] : `${g.edisi[0]}–${g.edisi[1]}`}</dd></div><div><dt>${L(b, 'Harga', 'Price')}</dt><dd>${usd(b, g.harga[0])}${g.harga[1] !== g.harga[0] ? ` – ${usd(b, g.harga[1])}` : ''}</dd></div></dl>
<p class="tengah"><a class="tombol isi" href="${axto(b, `galleries/${g.key}/`)}" rel="noopener">${L(b, 'Jelajahi galeri di axto.io', 'Explore the gallery at axto.io')}</a></p>
${kepala('', L(b, 'Pilihan kurator', "Curator's picks"), '')}${xs.slice(0, 4).map((x, i) => kartuCatatan(b, x, i)).join('\n')}
<div class="grid">${xs.slice(4).map((x) => kartuKecil(b, x)).join('')}</div></section>${blokBuyback(b)}</main>`;
    tulis(b, jalur, halaman({
      b, jalur, isi,
      judul: L(b, `${nama} — ${angka(b, g.karya)} karya, mulai ${usd(b, g.harga[0])} | AISIGN`, `${nama} — ${angka(b, g.karya)} works from ${usd(b, g.harga[0])} | AISIGN`),
      desk: `${g.desk[b === 'id' ? 0 : 1]} ${xs.slice(0, 3).map((x) => x.nama).join(' · ')}`.slice(0, 300),
      ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: nama, url: `${SITUS}/${awalan(b)}${jalur}`, description: g.desk[b === 'id' ? 0 : 1], hasPart: xs.map((x) => ({ '@type': 'VisualArtwork', name: x.nama, url: x.url, ...(x.harga ? { offers: { '@type': 'Offer', price: x.harga, priceCurrency: 'USD', url: x.url } } : {}) })) }, ldRemah(b, [[L(b, 'Galeri', 'Galleries'), 'galeri/'], [nama, jalur]])],
    }));
  }
}

// ── about ───────────────────────────────────────────────────────────────────────────────────────────────────────────
function tentang(b) {
  const isi = `<main>${remah(b, [[L(b, 'Tentang', 'About'), '']])}<section class="lebar sempit">${kepala('AISIGN', L(b, 'Tentang AISIGN', 'About AISIGN'), '', 'h1')}
<p class="buka">${L(b, 'AISIGN adalah jurnal kurasi karya seni digital.', 'AISIGN is a curated journal of digital art.')}</p>
<p>${L(b, `Museum AXTO menyimpan lebih dari ${angka(b, Math.floor(totalKarya / 1e6))} juta karya — terlalu banyak untuk dijelajahi satu per satu. Karena itu, setiap hari AISIGN membuka pintu museum secara acak: tiga mahakarya kanvas hidup dan enam karya dari galeri yang berbeda, masing-masing disertai catatan kurator, harga tetap, dan tautan langsung ke halamannya di axto.io.`, `The AXTO Museum holds more than ${angka(b, Math.floor(totalKarya / 1e6))} million works — far too many to explore one by one. So every day AISIGN opens the museum at random: three living-canvas masterpieces and six works from different galleries, each with a curator's note, its fixed price and a direct link to its page at axto.io.`)}</p>
<p>${L(b, 'Kami tidak menjual apa pun di sini. Setiap karya dilihat, diperiksa, dan dibeli di axto.io, lalu dikirim langsung ke dompet pembeli di jaringan Base.', 'Nothing is sold here. Every work is seen, checked and bought at axto.io, then delivered straight to the buyer’s wallet on the Base network.')}</p>
<h2>${L(b, 'Yang kami kurasi', 'What we curate')}</h2>
<ul class="daftar"><li>${L(b, 'Mahakarya kanvas hidup — 100.000 ubin fotografis dalam satu karya, di enam aula.', 'Living-canvas masterpieces — 100,000 photographic tiles in one work, across six halls.')}</li><li>${L(b, 'Kaligrafi Al-Qur’an dan hadits yang bergerak, dengan bacaan dan terjemahan.', 'Qur’an and hadith calligraphy in motion, with recitation and translation.')}</li><li>${L(b, 'Jam hidup, prangko dari negeri imajiner, dan potret beranimasi.', 'Living timepieces, stamps from imaginary realms and animated portraits.')}</li><li>${L(b, 'AXTO Heroes — tiga puluh empat seri figur pahlawan, setiap figur satu-satunya.', 'AXTO Heroes — thirty-four series of hero figures, every figure one of one.')}</li></ul>
</section>${blokBuyback(b)}${blokLangkah(b)}${blokJuga(b)}</main>`;
  tulis(b, 'tentang/', halaman({ b, jalur: 'tentang/', judul: L(b, 'Tentang AISIGN — Jurnal Kurasi Museum AXTO', 'About AISIGN — The AXTO Museum’s Curated Journal'), desk: L(b, 'AISIGN membuka Museum AXTO secara acak setiap hari dan menuliskan kisah karya-karyanya, dengan tautan langsung ke axto.io.', 'AISIGN opens the AXTO Museum at random every day and writes the story of its works, with direct links to axto.io.'), isi, ld: [ldRemah(b, [[L(b, 'Tentang', 'About'), 'tentang/']])] }));
}

// ── build ───────────────────────────────────────────────────────────────────────────────────────────────────────────
for (const b of BAHASA) { beranda(b); halamanKurasi(b); halamanMahakarya(b); halamanGaleri(b); tentang(b); }

const peta = [['', '1.0', HARI], ['kurasi/', '0.9', HARI], ...HARI_HARI.map((t) => [`kurasi/${t}/`, '0.7', t]), ['mahakarya/', '0.8', HARI], ...MAHAKARYA.map((w) => [`karya/${w.c.slug}/${w.id}/`, '0.6', HARI]), ['galeri/', '0.8', HARI], ...GALERI.map((g) => [`galeri/${g.key}/`, '0.6', HARI]), ['tentang/', '0.4', HARI]];
writeFileSync(join(KELUAR, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${peta.flatMap(([j, p, t]) => BAHASA.map((b) => `<url><loc>${SITUS}/${awalan(b)}${j}</loc><lastmod>${t}</lastmod><priority>${p}</priority>${BAHASA.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${SITUS}/${awalan(x)}${j}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${SITUS}/${j}"/></url>`)).join('\n')}\n</urlset>\n`);
writeFileSync(join(KELUAR, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /masuk\nDisallow: /portal\nDisallow: /api/\nDisallow: /oauth/\n\nSitemap: ${SITUS}/sitemap.xml\n`);
for (const b of BAHASA) {
  const item = HARI_HARI.slice(0, 30).map((t) => {
    const xs = susun(b, kurasi(t));
    return `<item><title>${esc(L(b, `Kurasi ${tanggal(b, t)}`, `Curation of ${tanggal(b, t)}`))}</title><link>${SITUS}/${awalan(b)}kurasi/${t}/</link><guid isPermaLink="true">${SITUS}/${awalan(b)}kurasi/${t}/</guid><pubDate>${new Date(`${t}T00:00:00Z`).toUTCString()}</pubDate><description>${esc(`${pembukaHari(t, b, xs.length)} ${xs.map((x) => x.nama).join(' · ')}`)}</description></item>`;
  }).join('\n');
  mkdirSync(join(KELUAR, awalan(b)), { recursive: true });
  writeFileSync(join(KELUAR, awalan(b), 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>AISIGN</title><link>${SITUS}/${awalan(b)}</link><description>${esc(L(b, 'Kurasi harian karya seni digital Museum AXTO', 'Daily curation of digital art from the AXTO Museum'))}</description><language>${b}</language>\n${item}\n</channel></rss>\n`);
}
writeFileSync(join(KELUAR, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#faf7f0"/>${LOGO.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`);
writeFileSync(join(KELUAR, '404.html'), halaman({ b: 'id', jalur: '', noindex: true, judul: 'AISIGN — 404', desk: 'Halaman tidak ditemukan · Page not found', isi: `<main class="lebar tengah" style="min-height:55vh;padding-top:80px">${kepala('404', 'Pintu ini belum terbuka · This door is not open yet', 'Halaman yang Anda cari tidak ada. · The page you are looking for does not exist.', 'h1')}<a class="tombol isi" href="/">Beranda</a><a class="tombol" href="/en/">Home</a></main>` }));
writeFileSync(join(KELUAR, 'aisign.css'), readFileSync(join(AKAR, 'aisign', 'statis', 'gaya.css'), 'utf8'));
writeFileSync(join(KELUAR, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n/*.html\n  Cache-Control: public, max-age=600\n/aisign.css\n  Cache-Control: public, max-age=3600\n/aisign.js\n  Cache-Control: public, max-age=3600\n/penampil.js\n  Cache-Control: public, max-age=3600\n`);
writeFileSync(join(KELUAR, '_redirects'), '/index.html / 301\n/en /en/ 301\n');
console.log(`aisign: ${peta.length * 2} pages in ${KELUAR} (as of ${HARI})`);
