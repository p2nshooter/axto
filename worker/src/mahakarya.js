/**
 * MAHAKARYA di axto.io — enam seri (DAFTAR_SERI), semua teks karya berbahasa Inggris (pemilik, 1 Des 2026: „Untuk mahakarya gunakan
 * bahasa Inggris semua nya, yg konsisten dan seragam kaya yg sudah ada di karya2 yg biasa“ · „kenapa mahakarya yg di axto.io
 * ga ada detil nya? Tolong bikinin biar seragam semuanya, biar kotak detilnya sama“). Halaman karya memakai susunan yang
 * sama dengan halaman NFT biasa: panggung, judul, kotak harga, Traits, tautan, deskripsi. Karya, pratinjau & status
 * penerbitan dibaca dari R2 (ditulis mahakarya/foto.mjs dan market/mahakarya-terbit.mjs); pemutar ber-sandbox sendiri.
 */
import { berkasNft } from './ipfs-berkas.js';
import { JUMLAH, PETAK, TEMA, KELUARGA2, SUBJEK2, SERI, DAFTAR_SERI, hargaSeri, seriDariSlug, mahakarya, nomor, pemainHtml, PEMAIN_CSP, PEMAIN_FOTO_CSP, metadataMahakarya, koleksiMahakarya, jalurSeri, LIST_HARI } from '../../engine/src/mahakarya.js';
import { KELUARGA_BARU } from '../../engine/src/mahakarya-seri.js';
import { readJSON } from './r2.js';
import { esc } from './html.js';

export { JUMLAH, mahakarya, DAFTAR_SERI, seriDariSlug, hargaSeri, jalurSeri };
export const karyaOf = (env, n, seri = 1) => readJSON(env.STORE, `${jalurSeri(seri)}/karya/${nomor(n)}.json`).catch(() => null);
export const indeksOf = async (env, seri = 1) => (await readJSON(env.STORE, `${jalurSeri(seri)}/indeks.json`).catch(() => null))?.karya ?? {};
export const cfgOf = async (env, seri = 1) => (await readJSON(env.STORE, `cfg/${jalurSeri(seri)}-8453.json`).catch(() => null)) ?? {};
/** Indeks & status penerbitan semua seri sekaligus: { [seri]: { indeks, cfg } }. */
export async function semuaSeri(env) {
  const r = await Promise.all(DAFTAR_SERI.map(async (s) => [s, { indeks: await indeksOf(env, s), cfg: await cfgOf(env, s) }]));
  return Object.fromEntries(r);
}
export const osUrl = (cfg, n) => (cfg?.address ? `https://opensea.io/item/base/${cfg.address}/${n}` : null);
const fmt = (n, lang) => Number(n).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
export const SLUG = { id: 'mahakarya', en: 'masterpieces' };
const path = (lang, n, seri = 1) => `/${lang}/${SLUG[lang]}${SERI[seri]?.slug[lang] ? `/${SERI[seri].slug[lang]}` : ''}${n ? `/${n}` : ''}`;
/** Jalur URL publik seri: /mahakarya, /mahakarya2 … /mahakarya5. */
export const seriDariJalur = (j) => DAFTAR_SERI.find((s) => jalurSeri(s) === j) ?? null;

/** Pemutar (animation_url OpenSea): asal buram sandbox, tanpa jaringan selain foto axto.io, boleh di-frame. */
export async function pemutar(env, n, seri = 1) {
  const k = await karyaOf(env, n, seri);
  if (!k) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
  return new Response(pemainHtml({ ...k, seri }, env.BASE_URL || 'https://axto.io'), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': k.foto?.utama ? PEMAIN_FOTO_CSP : PEMAIN_CSP, 'cache-control': 'public, max-age=3600, s-maxage=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
}

export async function gambar(env, n, seri = 1) {
  const o = await berkasNft(env, `${jalurSeri(seri)}/karya/${nomor(n)}.png`); // R2 → IPFS (berkas NFT tidak disimpan di CF)
  if (!o) return new Response('not found', { status: 404 });
  return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType ?? 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=604800', 'x-content-type-options': 'nosniff' } });
}

export async function metadataJson(env, n, base, seri = 1) {
  const k = await karyaOf(env, n, seri);
  return metadataMahakarya(n, k, base, seri);
}
export const koleksiJson = (base, seri = 1) => koleksiMahakarya(base, seri);

const STATUS = {
  id: { lahir: 'Sedang dicipta', siap: 'Segera di OpenSea', list: 'Tersedia di OpenSea', jual: 'Telah dikoleksi' },
  en: { lahir: 'Being created', siap: 'Coming to OpenSea', list: 'Available on OpenSea', jual: 'Collected' },
};
function status(n, indeks, cfg) {
  if (cfg?.terjual?.[n]) return 'jual';
  if (cfg?.listing?.[n]) return 'list';
  return indeks[n] ? 'siap' : 'lahir';
}
const harga = (lang, seri = 1) => `$${fmt(hargaSeri(seri), lang)}`;

function kartu(lang, n, indeks, cfg, seri = 1) {
  const m = mahakarya(n, seri);
  const J = jalurSeri(seri);
  const st = status(n, indeks, cfg);
  const img = indeks[n] ? `<img src="/${J}/img/${n}.png?v=${esc(String(indeks[n].versi ?? 1))}" alt="${esc(m.en)}" loading="lazy" width="800" height="500">` : `<span class="mh-ph" style="--h:${(n * 37 + seri * 71) % 360}" aria-hidden="true"></span>`;
  return `<article class="mh-card st-${st}"><a class="mh-art" href="${path(lang, n, seri)}">${img}<span class="mh-no">${m.kode}</span></a>
  <h3><a href="${path(lang, n, seri)}">${esc(m.en)}</a></h3><p class="meta">${esc(m.tema.en)} · 1/1 · ${fmt(PETAK, lang)} living tiles</p>
  <p class="mh-row"><strong>${harga(lang, seri)}</strong><span class="mh-st">${esc(STATUS[lang][st])}</span></p></article>`;
}

const TEKS = {
  id: {
    kicker: 'Mahakarya AXTO', h1: `${DAFTAR_SERI.length * JUMLAH} Mahakarya — 100.000 karya hidup dalam satu kanvas`,
    lead: `${['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh'][DAFTAR_SERI.length] ?? DAFTAR_SERI.length} seri mahakarya 1/1.` + ' Setiap mahakarya adalah satu kanvas raksasa berisi seratus ribu petak hidup: dari jauh membentuk satu gambar besar, dari dekat setiap petak adalah foto/karya mini yang bergerak sendiri. Kamera menjelajah otomatis — Anda bisa berhenti, memperbesar, menggeser, dan menyalakan suaranya. Hanya satu edisi untuk setiap mahakarya, dijual di OpenSea (jaringan Base).',
    lahir: 'Mahakarya lahir', list: 'Tersedia di OpenSea', harga: 'Harga', cara: 'Cara menikmati',
    caraLi: ['Ketuk sekali untuk berhenti atau melanjutkan tur otomatis.', 'Ketuk dua kali pada petak mana pun untuk menyelaminya.', 'Seret untuk menggeser; cubit atau gulir untuk memperbesar.', 'Tombol ⤢ mengembalikan seluruh kanvas; tombol speaker memutar/menghentikan suara.'],
    beliOs: 'Beli di OpenSea', layar: 'Layar penuh', semua: 'Lihat semua mahakarya', kembali: 'Semua mahakarya', traits: 'Sifat',
    belum: 'Mahakarya ini sedang dicipta oleh mesin kami dan diuji mutunya. Halaman ini menampilkan karyanya begitu lolos.',
    fee: 'Fee kreator 2,5% sampai pembeli ke-10, sesudahnya 0%.', jaringan: 'dibayar ETH di jaringan Base · listing 180 hari',
  },
  en: {
    kicker: 'AXTO Masterpieces', h1: `${DAFTAR_SERI.length * JUMLAH} Masterpieces — 100,000 living artworks in one canvas`,
    lead: `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][DAFTAR_SERI.length] ?? DAFTAR_SERI.length} series of one-of-one masterpieces.` + ' Each is one vast canvas of one hundred thousand living tiles: from afar they form a single great picture, up close every tile is a moving miniature of its own. The camera tours on its own — pause, zoom, pan and switch the sound on. One edition only for each masterpiece, sold on OpenSea (Base network).',
    lahir: 'Masterpieces born', list: 'Available on OpenSea', harga: 'Price', cara: 'How to enjoy it',
    caraLi: ['Tap once to pause or resume the automatic tour.', 'Double-tap any tile to dive into it.', 'Drag to pan; pinch or scroll to zoom.', 'The ⤢ button returns to the whole canvas; the speaker button plays or stops the sound.'],
    beliOs: 'Buy on OpenSea', layar: 'Full screen', semua: 'See all masterpieces', kembali: 'All masterpieces', traits: 'Traits',
    belum: 'This masterpiece is being created by our engine and quality-tested. Its artwork appears here as soon as it passes.',
    fee: 'Creator fee 2.5% until the 10th buyer, then 0%.', jaringan: 'paid in ETH on Base · listed for 180 days',
  },
};

/** Kelompok karya per seri: [[nama keluarga, [nomor…]], …]. */
function kelompok(seri) {
  if (seri === 1) return TEMA.map((t, i) => [t.en, [1, 2, 3, 4, 5].map((j) => i * 5 + j)]);
  if (seri === 2) return [...new Set(SUBJEK2.map((x) => x[2]))].map((kk) => [KELUARGA2[kk].en, SUBJEK2.map((x, i) => [x, i + 1]).filter(([x]) => x[2] === kk).map(([, n]) => n)]);
  return KELUARGA_BARU[seri].map((f, i) => [f.en, Array.from({ length: 10 }, (_, j) => i * 10 + j + 1)]);
}

/** Daftar semua seri: semua = { [seri]: { indeks, cfg } }. */
export function halamanDaftar(lang, semua) {
  const x = TEKS[lang];
  const lahir = DAFTAR_SERI.reduce((a, s) => a + Object.keys(semua[s]?.indeks ?? {}).length, 0);
  const list = DAFTAR_SERI.reduce((a, s) => a + Object.keys(semua[s]?.cfg?.listing ?? {}).length, 0);
  const nav = `<nav class="mh-serinav" aria-label="series">${DAFTAR_SERI.map((s) => `<a href="#seri-${s}"><b>${esc(SERI[s].judul)}</b><span>${harga(lang, s)}</span></a>`).join('')}</nav>`;
  const isi = DAFTAR_SERI.map((s) => `<h2 class="mh-seri" id="seri-${s}">${esc(SERI[s].judul)} <small>${harga(lang, s)} · 50 × 1/1</small></h2>${kelompok(s).map(([nama, ns]) => `<section class="mh-tema"><h3>${esc(nama)}</h3><div class="mh-grid">${ns.map((n) => kartu(lang, n, semua[s]?.indeks ?? {}, semua[s]?.cfg ?? {}, s)).join('')}</div></section>`).join('')}`).join('');
  return `<section class="page mh"><nav class="crumbs"><a href="/${lang}">${lang === 'id' ? 'Beranda' : 'Home'}</a> › <span aria-current="page">${esc(x.kicker)}</span></nav>
  <header class="mh-hero"><p class="kicker">${esc(x.kicker)}</p><h1>${esc(x.h1)}</h1><p class="lead">${esc(x.lead)}</p>
  <dl class="counters"><div><dt>${esc(x.lahir)}</dt><dd>${lahir} / ${JUMLAH * DAFTAR_SERI.length}</dd></div><div><dt>${esc(x.list)}</dt><dd>${list}</dd></div><div><dt>${esc(x.harga)}</dt><dd>$25K – $1M</dd></div></dl></header>
  ${nav}${isi}</section>`;
}

/** Halaman satu mahakarya — susunan sama dengan halaman NFT biasa (panggung · info · kotak harga · Traits · deskripsi). */
export function halamanKarya(lang, n, k, cfg, seri = 1, base = 'https://axto.io') {
  const x = TEKS[lang];
  const m = mahakarya(n, seri);
  const J = jalurSeri(seri);
  const os = cfg?.listing?.[n] || cfg?.terjual?.[n] ? osUrl(cfg, n) : null;
  const md = metadataMahakarya(n, k, base, seri);
  const st = status(n, k ? { [n]: 1 } : {}, cfg);
  const prev = n > 1 ? `<a class="btn ghost" href="${path(lang, n - 1, seri)}">← ${mahakarya(n - 1, seri).kode}</a>` : '';
  const next = n < JUMLAH ? `<a class="btn ghost" href="${path(lang, n + 1, seri)}">${mahakarya(n + 1, seri).kode} →</a>` : '';
  const crumbs = `<nav class="crumbs" aria-label="breadcrumb"><a href="/${lang}">${lang === 'id' ? 'Beranda' : 'Home'}</a> › <a href="${path(lang)}">${esc(x.kicker)}</a> › <a href="${path(lang)}#seri-${seri}">${esc(SERI[seri].judul)}</a> › <span aria-current="page">${m.kode}</span></nav>`;
  const stage = k ? `<div class="stage mh-stage"><iframe src="/${J}/play/${n}" title="${esc(m.en)}" sandbox="allow-scripts" allow="fullscreen" loading="lazy"></iframe></div>` : `<div class="stage mh-stage"><span class="mh-ph big" style="--h:${(n * 37 + seri * 71) % 360}" aria-hidden="true"></span></div>`;
  const rantai = [
    { trait_type: 'Collection', value: SERI[seri].nama },
    { trait_type: 'Token ID', value: String(n) },
    { trait_type: 'Chain', value: 'Base' },
    { trait_type: 'Token standard', value: 'ERC-721 (1 of 1)' },
    ...(cfg?.address ? [{ trait_type: 'Contract', value: cfg.address }] : []),
    { trait_type: 'Creator fee', value: '2.5% until the 10th buyer' },
  ];
  const traits = [...(md?.attributes ?? []).filter((a) => a.trait_type !== 'Masterpiece No.'), ...rantai];
  return `<section class="nft mh-nft">
  ${stage}
  <div class="info">
    ${crumbs}
    <p class="kindline"><span class="badge gold">Masterpiece · 1/1</span> <span class="mh-badge">${m.kode}</span></p>
    <h1>${esc(m.en)}</h1>
    <p class="meta">${esc(m.tema.en)} · 1 of 1 · ${fmt(PETAK, lang)} living tiles · ${lang === 'id' ? 'Koleksi' : 'Collection'}: <a class="link" href="${path(lang)}#seri-${seri}">${esc(SERI[seri].nama)}</a></p>
    <div class="buybox"><p class="price"><span>${esc(x.harga)}</span><b>${harga(lang, seri)}</b><small>${esc(x.jaringan)} · ${esc(STATUS[lang][st])}</small></p>
    ${os ? `<a class="btn gold big" href="${esc(os)}" target="_blank" rel="noopener">${esc(x.beliOs)} ↗</a>` : `<span class="btn ghost big" aria-disabled="true">${esc(STATUS[lang][st])}</span>`}${k ? ` <a class="btn ghost" href="/${J}/play/${n}" target="_blank" rel="noopener">${esc(x.layar)} ↗</a>` : ''}
    <p class="meta">${esc(x.fee)}</p></div>
    <h2>${esc(x.traits)}</h2>
    <dl class="traits">${traits.map((a) => `<div><dt>${esc(a.trait_type)}</dt><dd>${esc(typeof a.value === 'number' ? fmt(a.value, 'en') : a.value)}</dd></div>`).join('')}</dl>
    <p>${k ? `<a class="link" href="/${J}/play/${n}" target="_blank" rel="noopener">${esc(x.layar)} ↗</a> · ` : ''}<a class="link" href="/api/${J}/${n}" target="_blank" rel="noopener">Metadata ↗</a>${os ? ` · <a class="link" href="${esc(os)}" target="_blank" rel="noopener">OpenSea ↗</a>` : ''}</p>
    <p class="desc">${esc(k?.deskripsi_en ?? x.belum).replace(/\n/g, '<br>')}</p>
    <h2>${esc(x.cara)}</h2><ul class="mh-cara">${x.caraLi.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>
    <p class="mh-nav">${prev} <a class="btn" href="${path(lang)}">${esc(x.kembali)}</a> ${next}</p>
  </div></section>`;
}

/** Potongan beranda: satu karya dari tiap seri + ajakan ke menu khusus. */
export function bagianBeranda(lang, semua) {
  const x = TEKS[lang];
  const lahir = DAFTAR_SERI.reduce((a, s) => a + Object.keys(semua[s]?.indeks ?? {}).length, 0);
  const pilih = DAFTAR_SERI.map((s) => {
    const ada = Object.keys(semua[s]?.indeks ?? {}).map(Number).sort((a, b) => a - b);
    return [s, ada[0] ?? 1];
  });
  return `<section class="mh-home"><div class="mh-home-copy"><p class="kicker">${esc(x.kicker)}</p><h2>${esc(x.h1)}</h2><p>${esc(x.lead.split('. ').slice(0, 2).join('. '))}.</p>
  <p><a class="btn gold" href="${path(lang)}">${esc(x.semua)} →</a> <span class="meta">${lahir}/${JUMLAH * DAFTAR_SERI.length} · $25K – $1M</span></p></div>
  <div class="mh-grid mh-grid-home">${pilih.map(([s, n]) => kartu(lang, n, semua[s]?.indeks ?? {}, semua[s]?.cfg ?? {}, s)).join('')}</div></section>`;
}

export function productLd(base, lang, n, k, cfg, seri = 1) {
  const m = mahakarya(n, seri);
  return { '@context': 'https://schema.org', '@type': 'Product', name: m.en, image: k ? `${base}/${jalurSeri(seri)}/img/${n}.png` : undefined, description: (k?.deskripsi_en ?? `${SERI[seri].nama} ${n}/${JUMLAH}`).slice(0, 500), sku: `${jalurSeri(seri)}-${n}`, brand: { '@type': 'Brand', name: 'AXTO' }, offers: { '@type': 'Offer', priceCurrency: 'USD', price: hargaSeri(seri), availability: cfg?.terjual?.[n] ? 'https://schema.org/SoldOut' : cfg?.listing?.[n] ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder', url: osUrl(cfg, n) ?? `${base}${path(lang, n, seri)}` } };
}
export const LIST_HARI_MH = LIST_HARI;

// ------------------------------------------------------------------------------------------- MAHAKARYA FOTO NYATA (v2)
// Pemilik, 30 Nov 2026: „rubah semua gambar mahakaryanya yg di opensea biar lebih nyata dan hidup begitu jg mahakarya yg di
// axto dan yg sedang d kerjakan“. Gambar dilukis AI fotorealistik FLUX (Workers AI, binding env.AI) lewat endpoint internal
// ber-HMAC; berkas di R2 `foto/<jalur>/<nn>-<jenis><i>.<ext>` dan disajikan publik dengan CORS (dibaca kanvas pemutar).
const MODEL_FOTO = '@cf/black-forest-labs/flux-2-klein-4b';
const MODEL_FOTO_CADANGAN = '@cf/black-forest-labs/flux-1-schnell';
export const jatahHabis = (m) => /\b4006\b|daily free allocation|neurons/i.test(String(m));
const jenisBerkas = (b) => (b[0] === 0x89 && b[1] === 0x50 ? ['image/png', 'png'] : b[0] === 0x52 && b[1] === 0x49 ? ['image/webp', 'webp'] : ['image/jpeg', 'jpg']);

export async function lukisFoto(env, { seri = 1, n, jenis = 'utama', i = 0, prompt, seed, w = 1344, h = 832 }) {
  if (env.AI_MATI === '1') throw new Error('ai_mati'); // Workers AI dimatikan pemilik (berbayar)
  const m = mahakarya(Number(n), Number(seri));
  if (!m || !/^(utama|lembar)$/.test(jenis) || !(Number(i) >= 0 && Number(i) < 24) || typeof prompt !== 'string' || prompt.length > 2000) throw new Error('input');
  let bytes = null; let model = MODEL_FOTO; let catatan = '';
  try {
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', String(w));
    form.append('height', String(h));
    if (Number.isSafeInteger(seed)) form.append('seed', String(seed));
    const fr = new Response(form);
    const out = await env.AI.run(MODEL_FOTO, { multipart: { body: fr.body, contentType: fr.headers.get('content-type') } });
    const b = Uint8Array.from(atob(String(out?.image ?? '')), (c) => c.charCodeAt(0));
    if (b.byteLength >= 20_000) bytes = b; else catatan = 'gambar kosong';
  } catch (e) { catatan = String(e?.message ?? e).slice(0, 200); if (jatahHabis(catatan)) throw e; }
  if (!bytes) {
    model = MODEL_FOTO_CADANGAN;
    const out = await env.AI.run(MODEL_FOTO_CADANGAN, { prompt, steps: 8, ...(Number.isSafeInteger(seed) ? { seed } : {}) });
    bytes = Uint8Array.from(atob(String(out?.image ?? '')), (c) => c.charCodeAt(0));
    if (bytes.byteLength < 20_000) throw new Error('gambar kosong');
  }
  const [type, ext] = jenisBerkas(bytes);
  const key = `foto/${jalurSeri(Number(seri))}/${nomor(Number(n))}-${jenis}${Number(i)}.${ext}`;
  await env.STORE.put(key, bytes, { httpMetadata: { contentType: type }, customMetadata: { model, prompt: prompt.slice(0, 900) } });
  return { ok: true, key, type, model, bytes: bytes.byteLength, catatan };
}

/** Berkas foto publik: /mahakarya/foto/01-utama0.jpg (CORS: dibaca kanvas pemutar ber-sandbox). */
export async function fotoPublik(env, seri, berkas) {
  if (!/^\d{2}-(utama0|lembar\d{1,2})\.(jpg|png|webp)$/.test(berkas)) return new Response('not found', { status: 404 });
  const o = await berkasNft(env, `foto/${jalurSeri(seri)}/${berkas}`); // R2 → IPFS
  if (!o) return new Response('not found', { status: 404, headers: { 'access-control-allow-origin': '*' } });
  return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType ?? 'image/jpeg', 'cache-control': 'public, max-age=86400, s-maxage=604800', 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin', 'x-content-type-options': 'nosniff' } });
}
