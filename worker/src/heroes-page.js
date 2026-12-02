/**
 * Galeri AXTO Heroes di axto.io — pemilik, 1 Des 2026: „10JT NFT karya tadi tampilin di axto.io sambil nunggu tampil di
 * opensea“. 34 koleksi (33 × 300.000 + 1 × 100.000 = 10.000.000 karya 1/1) di jaringan Base. Gambar & pemutar dibuat
 * engine/src/heroes.js (tercache di edge); halaman ini hanya HTML: daftar koleksi dan kisi 48 karya per halaman.
 * Tanpa tulis penyimpanan per permintaan (biaya nol); alamat kontrak dibaca dari cfg/heroes-8453.json.
 */
import { HERO_COLS, HEROES_TOTAL, heroDna, heroMetadata } from '../../engine/src/heroes.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const angka = (n, lang) => Number(n).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
const usd = (n, lang) => `$${angka(n, lang)}`;
export const PER_HAL = 48;

const GAYA = `<style>
.hg{max-width:1200px;margin:0 auto;padding:24px 16px 64px}
.hg h1{font-size:clamp(1.6rem,3.4vw,2.6rem);line-height:1.15;margin:.2em 0 .4em}
.hg .lead{max-width:780px;opacity:.85;font-size:1.05rem;line-height:1.6}
.hg .pita{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 22px}
.hg .pita span{border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:999px;padding:5px 12px;font-size:.85rem}
.hg .kisi{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
.hg .kisi.besar{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.hg .kartu{display:block;border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;background:color-mix(in srgb,currentColor 3%,transparent);transition:transform .15s,box-shadow .15s}
.hg .kartu:hover{transform:translateY(-3px);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.hg .kartu img{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:#0b1020}
.hg .isi{padding:10px 12px 12px}
.hg .isi b{display:block;font-size:.95rem;line-height:1.3}
.hg .isi small{display:block;opacity:.7;margin-top:3px;font-size:.8rem}
.hg .tier{display:inline-block;margin-top:6px;font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:2px 8px;border-radius:6px;background:color-mix(in srgb,currentColor 10%,transparent)}
.hg .t0{color:#e6b422}.hg .t1{color:#c084fc}.hg .t2{color:#60a5fa}.hg .t3{color:#34d399}
.hg .navhal{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:22px 0}
.hg .navhal a,.hg .navhal button{border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:10px;padding:7px 12px;text-decoration:none;color:inherit;background:none;font:inherit;cursor:pointer}
.hg .navhal input{width:120px;padding:7px 10px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:none;color:inherit;font:inherit}
.hg .info{font-size:.9rem;opacity:.85;margin:6px 0 0}
.hg .info a{color:inherit}
.hg .remah{font-size:.85rem;opacity:.75}.hg .remah a{color:inherit}
</style>`;

const T = {
  id: {
    judul: 'AXTO Heroes — 10.000.000 NFT kartun 1/1 di jaringan Base',
    desk: `AXTO Heroes: ${angka(HEROES_TOTAL, 'id')} karakter kartun animasi 1/1 dalam ${HERO_COLS.length} koleksi bertema di jaringan Base. Lihat semua karya, kelangkaan dan harganya di sini sambil OpenSea menyelesaikan pengindeksan.`,
    lead: `${angka(HEROES_TOTAL, 'id')} karakter kartun animasi, masing-masing satu-satunya (1/1), dalam ${HERO_COLS.length} koleksi bertema. Semua sudah tercetak di jaringan Base. OpenSea masih mengindeks koleksinya satu per satu — sementara itu setiap karya bisa dilihat di sini, lengkap dengan kelangkaan dan harganya.`,
    karya: 'karya', koleksi: 'koleksi', lihat: 'Lihat koleksi', hal: 'Halaman', dari: 'dari', awal: '« Awal', sebelum: '‹ Sebelumnya', sesudah: 'Berikutnya ›', akhir: 'Akhir »', cari: 'Nomor karya', pergi: 'Buka',
    kontrak: 'Kontrak di Base', os: 'Lihat di OpenSea', status: 'Status OpenSea: sedang diindeks', rantai: 'Jaringan Base', semua: 'Semua koleksi Heroes', beranda: 'Beranda',
  },
  en: {
    judul: 'AXTO Heroes — 10,000,000 one-of-one cartoon NFTs on Base',
    desk: `AXTO Heroes: ${angka(HEROES_TOTAL, 'en')} animated one-of-one cartoon characters in ${HERO_COLS.length} themed collections on Base. Browse every hero, its rarity and price here while OpenSea finishes indexing.`,
    lead: `${angka(HEROES_TOTAL, 'en')} animated cartoon characters, each one of a kind (1/1), in ${HERO_COLS.length} themed collections. All are minted on Base. OpenSea is still indexing the collections one by one — meanwhile every hero can be viewed here, with its rarity and price.`,
    karya: 'works', koleksi: 'collections', lihat: 'View collection', hal: 'Page', dari: 'of', awal: '« First', sebelum: '‹ Previous', sesudah: 'Next ›', akhir: 'Last »', cari: 'Hero number', pergi: 'Open',
    kontrak: 'Contract on Base', os: 'View on OpenSea', status: 'OpenSea status: indexing', rantai: 'Base network', semua: 'All Heroes collections', beranda: 'Home',
  },
};
const kelasTier = (rank) => `t${Math.min(3, Math.max(0, Number(rank) || 0))}`;

/** Halaman daftar 34 koleksi. */
export function heroesIndex(lang, alamat = {}, base = 'https://axto.io') {
  const t = T[lang] ?? T.en;
  const kartu = HERO_COLS.map((c, i) => `<a class="kartu" href="/${lang}/heroes/${i + 1}"><img src="/heroes/${c.key}/1.svg" alt="${esc(c.name)}" width="300" height="300" loading="${i < 8 ? 'eager' : 'lazy'}" decoding="async"><span class="isi"><b>${esc(c.name)}</b><small>${angka(c.works, lang)} ${t.karya} · ${alamat[c.key] ? t.rantai : '—'}</small></span></a>`).join('');
  const body = `${GAYA}<main class="hg"><p class="remah"><a href="/${lang}">${t.beranda}</a> › Heroes</p><h1>${esc(t.judul)}</h1><p class="lead">${esc(t.lead)}</p><div class="pita"><span>${angka(HEROES_TOTAL, lang)} ${t.karya}</span><span>${HERO_COLS.length} ${t.koleksi}</span><span>1/1</span><span>${t.rantai}</span><span>${t.status}</span></div><div class="kisi besar">${kartu}</div></main>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.judul, description: t.desk, url: `${base}/${lang}/heroes`, mainEntity: { '@type': 'ItemList', numberOfItems: HERO_COLS.length, itemListElement: HERO_COLS.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/${lang}/heroes/${i + 1}`, name: c.name })) } }];
  return { title: t.judul, desc: t.desk, body, jsonld, image: `${base}/heroes/heroes-1/1.svg` };
}

/** Kisi satu koleksi: 48 karya per halaman, navigasi halaman & lompat ke nomor karya. */
export function heroesKoleksi(lang, n, hal, alamat = {}, base = 'https://axto.io') {
  const c = HERO_COLS[n - 1];
  if (!c) return null;
  const t = T[lang] ?? T.en;
  const total = Math.ceil(c.works / PER_HAL);
  const h = Math.min(total, Math.max(1, Number(hal) || 1));
  const dari = (h - 1) * PER_HAL + 1;
  const sampai = Math.min(c.works, h * PER_HAL);
  const addr = alamat[c.key];
  const item = [];
  for (let k = dari; k <= sampai; k += 1) {
    const d = heroDna(c.key, k);
    item.push(`<a class="kartu" href="/${lang}/heroes/${n}/${k}"><img src="/heroes/${c.key}/${k}.svg" alt="${esc(`${d.title} #${k}`)}" width="300" height="300" loading="lazy" decoding="async"><span class="isi"><b>${esc(d.title)}</b><small>#${angka(k, lang)} · ${usd(d.priceUsd, lang)}</small><span class="tier ${kelasTier(d.rank)}">${esc(d.tier)}</span></span></a>`);
  }
  const u = (x) => `/${lang}/heroes/${n}?hal=${x}`;
  const nav = `<nav class="navhal" aria-label="${t.hal}">${h > 1 ? `<a href="${u(1)}">${t.awal}</a><a href="${u(h - 1)}" rel="prev">${t.sebelum}</a>` : ''}<span>${t.hal} ${angka(h, lang)} ${t.dari} ${angka(total, lang)}</span>${h < total ? `<a href="${u(h + 1)}" rel="next">${t.sesudah}</a><a href="${u(total)}">${t.akhir}</a>` : ''}<form method="get" action="/${lang}/heroes/${n}" style="display:flex;gap:6px"><input type="number" name="no" min="1" max="${c.works}" placeholder="${t.cari}" aria-label="${t.cari}"><button>${t.pergi}</button></form></nav>`;
  const info = `<p class="info">${angka(c.works, lang)} ${t.karya} · 1/1 · ${t.rantai}${addr ? ` · ${t.kontrak}: <a href="https://basescan.org/token/${addr}" rel="noopener" target="_blank">${addr.slice(0, 6)}…${addr.slice(-4)}</a> · <a href="https://opensea.io/assets/base/${addr}/${dari}" rel="noopener" target="_blank">${t.os}</a>` : ''}</p>`;
  const body = `${GAYA}<main class="hg"><p class="remah"><a href="/${lang}">${t.beranda}</a> › <a href="/${lang}/heroes">Heroes</a> › ${esc(c.name)}</p><h1>${esc(c.name)}</h1>${info}${nav}<div class="kisi">${item.join('')}</div>${nav}<p class="info"><a href="/${lang}/heroes">${t.semua}</a></p></main>`;
  const judul = `${c.name}${h > 1 ? ` — ${t.hal} ${angka(h, lang)}` : ''}`;
  const desk = lang === 'id' ? `${c.name}: ${angka(c.works, 'id')} karakter kartun animasi 1/1 di jaringan Base. Karya #${angka(dari, 'id')}–#${angka(sampai, 'id')} dengan kelangkaan dan harga.` : `${c.name}: ${angka(c.works, 'en')} animated one-of-one cartoon characters on Base. Heroes #${angka(dari, 'en')}–#${angka(sampai, 'en')} with rarity and price.`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: judul, description: desk, url: `${base}${u(h)}`, mainEntity: { '@type': 'ItemList', numberOfItems: sampai - dari + 1, itemListElement: Array.from({ length: Math.min(12, sampai - dari + 1) }, (_, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/heroes/${c.key}/${dari + i}`, image: `${base}/heroes/${c.key}/${dari + i}.svg` })) } }];
  return { title: judul, desc: desk, body, jsonld, image: `${base}/heroes/${c.key}/${dari}.svg`, noindex: h > 1 };
}

/** Halaman tempat sebuah nomor karya berada (form „lompat ke nomor“). */
export const halamanUntuk = (no) => Math.max(1, Math.ceil(Number(no) / PER_HAL));

/** Memuat tombol „Beli di axto.io“ (public/beli.js). */
export const SKRIP_BELI = "const x=document.createElement('script');x.type='module';x.src='/beli.js?v=1';document.head.append(x);";
/** Koleksi Heroes yang sudah terbaca OpenSea (bisa dibeli di sana). Bawaan: XXXIV (89.991 token terbaca, 2 Des 2026). */
export const TERINDEKS_BAWAAN = ['heroes-34'];
const TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const TD = {
  id: {
    karyaNo: 'Hero', koleksi: 'Koleksi', langka: 'Kelangkaan', seri: 'Seri', harga: 'Harga tetap', satu: '1/1 · satu-satunya',
    bayar: 'dibayar ETH di jaringan Base', beliOs: 'Beli di OpenSea', siapkan: 'Beli langsung — segera',
    belumOs: 'Koleksi ini sudah tercetak di Base tetapi belum terbaca OpenSea. Pembelian langsung di blockchain (ETH/USDC Base, NFT langsung masuk wallet Anda, gas dibayar pembeli) sedang disiapkan di halaman ini.',
    sudahOs: 'Dijual oleh wallet toko AXTO. Pembayaran & pengiriman NFT terjadi di blockchain lewat OpenSea.',
    kolLain: 'Koleksi yang sudah bisa dibeli sekarang', sifat: 'Sifat', detail: 'Detail', kontrak: 'Kontrak', token: 'Token ID',
    standar: 'Standar', rantai: 'Jaringan', pemegang: 'Dicetak ke', royalti: 'Royalti jual ulang', layar: 'Buka layar penuh',
    basescan: 'Lihat di BaseScan', os: 'Lihat di OpenSea', sebelum: '‹ Sebelumnya', sesudah: 'Berikutnya ›', kembali: 'Kembali ke koleksi',
  },
  en: {
    karyaNo: 'Hero', koleksi: 'Collection', langka: 'Rarity', seri: 'Series', harga: 'Fixed price', satu: '1/1 · one of one',
    bayar: 'paid in ETH on Base', beliOs: 'Buy on OpenSea', siapkan: 'Buy directly — coming soon',
    belumOs: 'This collection is minted on Base but not yet indexed by OpenSea. Direct on-chain checkout (ETH/USDC on Base, the NFT goes straight to your wallet, buyer pays gas) is being prepared on this page.',
    sudahOs: 'Sold by the AXTO store wallet. Payment and NFT delivery happen on-chain through OpenSea.',
    kolLain: 'Collections you can buy right now', sifat: 'Traits', detail: 'Details', kontrak: 'Contract', token: 'Token ID',
    standar: 'Standard', rantai: 'Network', pemegang: 'Minted to', royalti: 'Resale royalty', layar: 'Open full screen',
    basescan: 'View on BaseScan', os: 'View on OpenSea', sebelum: '‹ Previous', sesudah: 'Next ›', kembali: 'Back to collection',
  },
};

/** Halaman detail satu Hero: karya, sifat, detail kontrak dan cara membeli (pemilik, 2 Des 2026: „mana detilsnya dan gimana cara belinya“). */
export function heroesDetail(lang, n, k, alamat = {}, base = 'https://axto.io', terindeks = TERINDEKS_BAWAAN, disentuh = {}) {
  const c = HERO_COLS[n - 1];
  if (!c || !Number.isSafeInteger(k) || k < 1 || k > c.works) return null;
  const d = heroDna(c.key, k);
  const meta = heroMetadata(c.key, k, base);
  if (!d || !meta) return null;
  const t = T[lang] ?? T.en;
  const x = TD[lang] ?? TD.en;
  const addr = alamat[c.key];
  // terbaca OpenSea: seluruh koleksi (XXXIV) atau token #1..n yang sudah „disentuh“ wallet toko (cfg/heroes-opensea.json)
  const osOk = Boolean(addr) && (terindeks.includes(c.key) || k <= Number(disentuh?.[c.key] ?? 0));
  const osUrl = addr ? `https://opensea.io/item/base/${addr}/${k}` : '';
  const pendek = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const crumbs = `<nav class="crumbs" aria-label="breadcrumb"><a href="/${lang}">${t.beranda}</a> › <a href="/${lang}/heroes">Heroes</a> › <a href="/${lang}/heroes/${n}?hal=${halamanUntuk(k)}">${esc(c.name)}</a> › <span aria-current="page">#${angka(k, lang)}</span></nav>`;
  const lain = HERO_COLS.map((h, i) => [h, i + 1]).filter(([h]) => alamat[h.key] && terindeks.includes(h.key) && h.key !== c.key);
  // beli di axto.io (src/beli-os.js + public/beli.js); tanpa JavaScript tetap ada tautan OpenSea
  const beli = osOk
    ? `<div class="beli-os" data-kontrak="${esc(addr)}" data-id="${k}" data-lang="${lang}"><a class="btn gold big" href="${esc(osUrl)}" target="_blank" rel="noopener">${esc(x.beliOs)} ↗</a></div><p class="meta">${esc(x.sudahOs)} <a class="link" href="${esc(osUrl)}" target="_blank" rel="noopener">${esc(x.os)} ↗</a></p>`
    : `<span class="btn ghost big" aria-disabled="true">${esc(x.siapkan)}</span><p class="meta">${esc(x.belumOs)}</p>${lain.length ? `<p class="meta">${esc(x.kolLain)}: ${lain.map(([h, i]) => `<a class="link" href="/${lang}/heroes/${i}">${esc(h.name)}</a>`).join(' · ')}</p>` : ''}`;
  const sifat = meta.attributes.map((a) => `<div><dt>${esc(a.trait_type)}</dt><dd>${esc(a.trait_type === 'Price (USD)' ? usd(a.value, lang) : a.value)}</dd></div>`).join('');
  const detail = [
    [x.koleksi, `<a class="link" href="/${lang}/heroes/${n}">${esc(c.name)}</a>`],
    [x.token, `#${angka(k, lang)}`],
    ...(addr ? [[x.kontrak, `<a class="link" href="https://basescan.org/nft/${addr}/${k}" target="_blank" rel="noopener">${pendek(addr)} ↗</a>`]] : []),
    [x.standar, 'ERC-721 (1/1)'],
    [x.rantai, 'Base'],
    [x.pemegang, `${lang === 'id' ? 'Wallet toko AXTO' : 'AXTO store wallet'} ${pendek(TOKO)}`],
    [x.royalti, '2,5%'],
  ].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${b}</dd></div>`).join('');
  const nav = `<p class="meta">${k > 1 ? `<a class="link" href="/${lang}/heroes/${n}/${k - 1}" rel="prev">${x.sebelum}</a> · ` : ''}<a class="link" href="/${lang}/heroes/${n}?hal=${halamanUntuk(k)}">${x.kembali}</a>${k < c.works ? ` · <a class="link" href="/${lang}/heroes/${n}/${k + 1}" rel="next">${x.sesudah}</a>` : ''}</p>`;
  const body = `<section class="nft">
  <div class="stage"><iframe src="/heroes/${c.key}/${k}" title="${esc(meta.name)}" loading="eager" sandbox="allow-scripts"></iframe></div>
  <div class="info">
    ${crumbs}
    <p class="kindline"><span class="badge">AXTO Heroes · ${esc(c.name)} · 1/1</span></p>
    <h1>${esc(d.title)}</h1>
    <p class="meta">${esc(x.karyaNo)} #${angka(k, lang)} · ${esc(x.langka)}: <b>${esc(d.tier)}</b> · ${esc(x.seri)}: ${esc(d.themeName)}</p>
    <div class="buybox"><p class="price"><span>${esc(x.harga)}</span><b>${usd(d.priceUsd, lang)}</b><small>${esc(x.satu)} · ${esc(x.bayar)}</small></p>${beli}</div>
    <h2>${esc(x.sifat)}</h2>
    <dl class="traits">${sifat}</dl>
    <h2>${esc(x.detail)}</h2>
    <dl class="traits">${detail}</dl>
    <p><a class="link" href="/heroes/${c.key}/${k}?penuh=1" target="_blank" rel="noopener">${esc(x.layar)} ↗</a>${addr ? ` · <a class="link" href="https://basescan.org/nft/${addr}/${k}" target="_blank" rel="noopener">${esc(x.basescan)} ↗</a>${osOk ? ` · <a class="link" href="${esc(osUrl)}" target="_blank" rel="noopener">${esc(x.os)} ↗</a>` : ''}` : ''}</p>
    ${nav}
    <p class="desc">${esc(meta.description)}</p>
  </div></section>`;
  const judul = `${d.title} · Hero #${angka(k, lang)} — ${c.name}`;
  const desk = (lang === 'id'
    ? `${d.title}, Hero #${angka(k, 'id')} dari ${c.name}: kartun animasi 1/1 di jaringan Base, kelangkaan ${d.tier}, harga ${usd(d.priceUsd, 'id')}.`
    : `${d.title}, Hero #${angka(k, 'en')} from ${c.name}: a one-of-one animated cartoon on Base, ${d.tier} rarity, ${usd(d.priceUsd, 'en')}.`).slice(0, 160);
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'Product', name: judul, description: desk, image: `${base}/heroes/${c.key}/${k}.svg`, url: `${base}/${lang}/heroes/${n}/${k}`, brand: { '@type': 'Brand', name: 'AXTO' }, offers: { '@type': 'Offer', price: d.priceUsd, priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: `${base}/${lang}/heroes/${n}/${k}` } }];
  return { title: judul, desc: desk, body, jsonld, image: `${base}/heroes/${c.key}/${k}.svg`, ...(osOk ? { script: SKRIP_BELI } : {}) };
}
