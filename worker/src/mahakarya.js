/**
 * MAHAKARYA di axto.io (pemilik, 30 Nov 2026: „NFT MAHAKARYA Pisahkan menu nya husus dan Tampilkan di homepage utama“ ·
 * „Bikin jg 50 mahakarya untuk di axto.io, harga sama dengan yg di opensea“). Karya, pratinjau & status penerbitan dibaca
 * dari R2 (ditulis mesin mahakarya/produksi.mjs dan market/mahakarya-terbit.mjs); halaman dirender server, pemutar berjalan
 * di halaman ber-sandbox sendiri.
 */
import { JUMLAH, HARGA_USD, PETAK, TEMA, mahakarya, nomor, pemainHtml, PEMAIN_CSP, metadataMahakarya, koleksiMahakarya } from '../../engine/src/mahakarya.js';
import { readJSON } from './r2.js';
import { esc } from './html.js';

export { JUMLAH, mahakarya };
export const karyaOf = (env, n) => readJSON(env.STORE, `mahakarya/karya/${nomor(n)}.json`).catch(() => null);
export const indeksOf = async (env) => (await readJSON(env.STORE, 'mahakarya/indeks.json').catch(() => null))?.karya ?? {};
export const cfgOf = async (env) => (await readJSON(env.STORE, 'cfg/mahakarya-8453.json').catch(() => null)) ?? {};
export const osUrl = (cfg, n) => (cfg?.address ? `https://opensea.io/item/base/${cfg.address}/${n}` : null);
const fmt = (n, lang) => Number(n).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
export const SLUG = { id: 'mahakarya', en: 'masterpieces' };
const path = (lang, n) => `/${lang}/${SLUG[lang]}${n ? `/${n}` : ''}`;

/** Pemutar (animation_url OpenSea): asal buram sandbox, tanpa jaringan, boleh di-frame. */
export async function pemutar(env, n) {
  const k = await karyaOf(env, n);
  if (!k) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
  return new Response(pemainHtml(k), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': PEMAIN_CSP, 'cache-control': 'public, max-age=3600, s-maxage=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
}

export async function gambar(env, n) {
  const o = await env.STORE.get(`mahakarya/karya/${nomor(n)}.png`);
  if (!o) return new Response('not found', { status: 404 });
  return new Response(o.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=604800', 'x-content-type-options': 'nosniff' } });
}

export async function metadataJson(env, n, base) {
  const k = await karyaOf(env, n);
  return metadataMahakarya(n, k, base);
}
export const koleksiJson = (base) => koleksiMahakarya(base);

const STATUS = {
  id: { lahir: 'Sedang dicipta', siap: 'Segera di OpenSea', list: 'Tersedia di OpenSea', jual: 'Telah dikoleksi' },
  en: { lahir: 'Being created', siap: 'Coming to OpenSea', list: 'Available on OpenSea', jual: 'Collected' },
};
function status(n, indeks, cfg) {
  if (cfg?.terjual?.[n]) return 'jual';
  if (cfg?.listing?.[n]) return 'list';
  return indeks[n] ? 'siap' : 'lahir';
}
const harga = (lang) => `$${fmt(HARGA_USD, lang)}`;

function kartu(lang, n, indeks, cfg) {
  const m = mahakarya(n);
  const st = status(n, indeks, cfg);
  const judul = lang === 'id' ? m.id : m.en;
  const img = indeks[n] ? `<img src="/mahakarya/img/${n}.png" alt="${esc(judul)}" loading="lazy" width="800" height="500">` : `<span class="mh-ph" style="--h:${(n * 37) % 360}" aria-hidden="true"></span>`;
  return `<article class="mh-card st-${st}"><a class="mh-art" href="${path(lang, n)}">${img}<span class="mh-no">${m.kode}</span></a>
  <h3><a href="${path(lang, n)}">${esc(judul)}</a></h3><p class="meta">${esc(lang === 'id' ? m.tema.id : m.tema.en)} · 1/1 · ${fmt(PETAK, lang)} ${lang === 'id' ? 'petak hidup' : 'living tiles'}</p>
  <p class="mh-row"><strong>${harga(lang)}</strong><span class="mh-st">${esc(STATUS[lang][st])}</span></p></article>`;
}

const TEKS = {
  id: {
    kicker: 'Mahakarya AXTO', h1: '50 Mahakarya — 100.000 karya hidup dalam satu kanvas',
    lead: 'Setiap mahakarya adalah satu kanvas raksasa berisi seratus ribu petak beranimasi. Dari jauh petak-petak itu membentuk satu lukisan besar; dari dekat setiap petak adalah karya mini yang hidup sendiri. Kamera menyelam berurutan dari petak ke petak — Anda bisa menghentikan, memperbesar, menggeser, dan menjelajah sendiri. Hanya satu edisi untuk setiap mahakarya.',
    lahir: 'Mahakarya lahir', list: 'Tersedia di OpenSea', harga: 'Harga tiap mahakarya', jaringan: 'Jaringan Base · edisi tunggal 1/1',
    cara: 'Cara menikmati', caraLi: ['Ketuk sekali untuk berhenti atau melanjutkan tur otomatis.', 'Ketuk dua kali pada petak mana pun untuk menyelaminya.', 'Seret untuk menggeser; cubit atau gulir untuk memperbesar.', 'Tombol ⤢ mengembalikan seluruh kanvas.'],
    beliOs: 'Beli di OpenSea', layar: 'Buka layar penuh', semua: 'Lihat 50 Mahakarya', kembali: 'Semua mahakarya', tema: 'Tema', petak: 'Petak beranimasi', edisi: 'Edisi', no: 'Nomor', teknik: 'Teknik',
    belum: 'Mahakarya ini sedang dicipta oleh mesin kami dan diuji mutunya. Halaman ini akan menampilkan karyanya begitu lolos.',
    beliAxto: 'Pembelian langsung di axto.io dengan harga yang sama sedang disiapkan; untuk saat ini transaksi dilakukan di OpenSea.',
  },
  en: {
    kicker: 'AXTO Masterpieces', h1: '50 Masterpieces — 100,000 living artworks in one canvas',
    lead: 'Each masterpiece is one vast canvas of one hundred thousand animated tiles. From afar the tiles form a single great painting; up close every tile is a miniature with a life of its own. The camera dives from tile to tile in sequence — pause, zoom, pan and explore it yourself. One edition only for each masterpiece.',
    lahir: 'Masterpieces born', list: 'Available on OpenSea', harga: 'Price per masterpiece', jaringan: 'Base network · single 1/1 edition',
    cara: 'How to enjoy it', caraLi: ['Tap once to pause or resume the automatic tour.', 'Double-tap any tile to dive into it.', 'Drag to pan; pinch or scroll to zoom.', 'The ⤢ button returns to the whole canvas.'],
    beliOs: 'Buy on OpenSea', layar: 'Open full screen', semua: 'See all 50 Masterpieces', kembali: 'All masterpieces', tema: 'Theme', petak: 'Animated tiles', edisi: 'Edition', no: 'Number', teknik: 'Technique',
    belum: 'This masterpiece is being created by our engine and quality-tested. Its artwork appears here as soon as it passes.',
    beliAxto: 'Direct purchase on axto.io at the same price is being prepared; for now the sale takes place on OpenSea.',
  },
};

export function halamanDaftar(lang, indeks, cfg) {
  const x = TEKS[lang];
  const lahir = Object.keys(indeks).length;
  const list = Object.keys(cfg?.listing ?? {}).length;
  const grup = TEMA.map((t, i) => `<section class="mh-tema"><h2>${esc(lang === 'id' ? t.id : t.en)}</h2><div class="mh-grid">${[1, 2, 3, 4, 5].map((j) => kartu(lang, i * 5 + j, indeks, cfg)).join('')}</div></section>`).join('');
  return `<section class="page mh"><nav class="crumbs"><a href="/${lang}">${lang === 'id' ? 'Beranda' : 'Home'}</a> › <span aria-current="page">${esc(x.kicker)}</span></nav>
  <header class="mh-hero"><p class="kicker">${esc(x.kicker)}</p><h1>${esc(x.h1)}</h1><p class="lead">${esc(x.lead)}</p>
  <dl class="counters"><div><dt>${esc(x.lahir)}</dt><dd>${lahir} / ${JUMLAH}</dd></div><div><dt>${esc(x.list)}</dt><dd>${list}</dd></div><div><dt>${esc(x.harga)}</dt><dd>${harga(lang)}</dd></div><div><dt>${esc(x.jaringan.split(' · ')[0])}</dt><dd>1/1</dd></div></dl></header>
  ${grup}</section>`;
}

export function halamanKarya(lang, n, k, cfg) {
  const x = TEKS[lang];
  const m = mahakarya(n);
  const judul = lang === 'id' ? m.id : m.en;
  const os = cfg?.listing?.[n] ? osUrl(cfg, n) : null;
  const desk = k ? (lang === 'id' ? k.deskripsi_id : k.deskripsi_en) : x.belum;
  const prev = n > 1 ? `<a class="btn ghost" href="${path(lang, n - 1)}">← ${mahakarya(n - 1).kode}</a>` : '';
  const next = n < JUMLAH ? `<a class="btn ghost" href="${path(lang, n + 1)}">${mahakarya(n + 1).kode} →</a>` : '';
  return `<section class="page mh"><nav class="crumbs"><a href="/${lang}">${lang === 'id' ? 'Beranda' : 'Home'}</a> › <a href="${path(lang)}">${esc(x.kicker)}</a> › <span aria-current="page">${m.kode}</span></nav>
  <h1>${esc(judul)}</h1><p class="kindline"><span class="mh-badge">${m.kode} · 1/1</span> ${esc(lang === 'id' ? m.tema.id : m.tema.en)}${lang === 'id' ? ` · <em>${esc(m.en)}</em>` : ` · <em>${esc(m.id)}</em>`}</p>
  ${k ? `<div class="mh-frame"><iframe src="/mahakarya/play/${n}" title="${esc(judul)}" sandbox="allow-scripts" allow="fullscreen" loading="lazy"></iframe></div>` : `<div class="mh-frame"><span class="mh-ph big" style="--h:${(n * 37) % 360}" aria-hidden="true"></span></div>`}
  <div class="mh-buy"><p class="mh-price">${harga(lang)}</p>${os ? `<a class="btn gold big" href="${esc(os)}" rel="noopener" target="_blank">${esc(x.beliOs)}</a>` : `<span class="btn" aria-disabled="true">${esc(STATUS[lang][status(n, k ? { [n]: 1 } : {}, cfg)])}</span>`}${k ? ` <a class="btn ghost" href="/mahakarya/play/${n}" target="_blank" rel="noopener">${esc(x.layar)}</a>` : ''}</div>
  <p class="lead">${esc(desk)}</p>
  <table class="split"><tbody><tr><th>${esc(x.no)}</th><td>${n} / ${JUMLAH}</td></tr><tr><th>${esc(x.tema)}</th><td>${esc(lang === 'id' ? m.tema.id : m.tema.en)}</td></tr><tr><th>${esc(x.petak)}</th><td>${fmt(PETAK, lang)}</td></tr><tr><th>${esc(x.edisi)}</th><td>1/1 · ${esc(x.jaringan.split(' · ')[0])}</td></tr>${k?.teknik ? `<tr><th>${esc(x.teknik)}</th><td>${esc(k.teknik)}</td></tr>` : ''}</tbody></table>
  <h2>${esc(x.cara)}</h2><ul class="mh-cara">${x.caraLi.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>
  <p class="meta">${esc(x.beliAxto)}</p>
  <p class="mh-nav">${prev} <a class="btn" href="${path(lang)}">${esc(x.kembali)}</a> ${next}</p></section>`;
}

/** Potongan beranda: 6 mahakarya + ajakan ke menu khusus. */
export function bagianBeranda(lang, indeks, cfg) {
  const x = TEKS[lang];
  const lahir = Object.keys(indeks).map(Number).sort((a, b) => a - b);
  const pilih = (lahir.length >= 6 ? lahir : [...lahir, ...Array.from({ length: JUMLAH }, (_, i) => i + 1).filter((n) => !indeks[n])]).slice(0, 6);
  return `<section class="mh-home"><div class="mh-home-copy"><p class="kicker">${esc(x.kicker)}</p><h2>${esc(x.h1)}</h2><p>${esc(x.lead.split('. ').slice(0, 2).join('. '))}.</p>
  <p><a class="btn gold" href="${path(lang)}">${esc(x.semua)} →</a> <span class="meta">${Object.keys(indeks).length}/${JUMLAH} · ${harga(lang)}</span></p></div>
  <div class="mh-grid mh-grid-home">${pilih.map((n) => kartu(lang, n, indeks, cfg)).join('')}</div></section>`;
}

export function productLd(base, lang, n, k, cfg) {
  const m = mahakarya(n);
  return { '@context': 'https://schema.org', '@type': 'Product', name: m.en, alternateName: m.id, image: k ? `${base}/mahakarya/img/${n}.png` : undefined, description: (k ? k.deskripsi_en : `AXTO Mahakarya ${n}/${JUMLAH}`).slice(0, 500), sku: `mahakarya-${n}`, brand: { '@type': 'Brand', name: 'AXTO' }, offers: { '@type': 'Offer', priceCurrency: 'USD', price: HARGA_USD, availability: cfg?.terjual?.[n] ? 'https://schema.org/SoldOut' : cfg?.listing?.[n] ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder', url: osUrl(cfg, n) ?? `${base}${path(lang, n)}` } };
}
