/**
 * Beranda AXTO MUSEUM (pemilik, 1 Des 2026: „Axto.io jadiin Museum Galery NFT milik nya sendiri di opensea. Bikin yg bagus,
 * indah, menarik CSS nya … tetep design yg indah dengan axtocoin dengan promosi2nya, design nya yg bagus, yg interaktif“).
 * HTML ringan: ruang-ruang museum diisi di peramban oleh /museum.js dari /api/museum/<ruang> (NFT nyata dari OpenSea,
 * gambar dari CDN OpenSea). Bundle paket dibatalkan (pemilik, 1 Des 2026).
 */
import { esc } from './html.js';
import { kasirHtml } from './kasir-html.js';
import { RUANG } from './museum.js';
import { SERI, hargaSeri, DAFTAR_SERI, JUMLAH } from '../../engine/src/mahakarya.js';

const T = {
  id: {
    kicker: 'AXTO MUSEUM', h1: 'Museum NFT hidup milik AXTO',
    lead: 'Setiap karya di museum ini hidup di OpenSea dan dimiliki langsung oleh pembelinya. Jelajahi ruang demi ruang — mahakarya foto nyata 1/1, kaligrafi Al-Qur\'an & hadits, jam hidup, prangko semesta dan figur — lalu koleksi dengan satu klik di OpenSea.',
    masuk: 'Masuk ke museum', koin: 'Koin AXTO', peta: 'Peta museum', lagi: 'Tampilkan karya lain', buka: 'Buka ruang ini di OpenSea',
    muat: 'Memuat karya dari OpenSea…', kosong: 'Ruang ini sedang disiapkan — karyanya segera tampil di OpenSea.', galat: 'OpenSea sedang lambat; muat ulang sebentar lagi.',
    stat: [['Mahakarya 1/1', String(DAFTAR_SERI.length * JUMLAH)], ['Ruang koleksi', String(RUANG.length)], ['Harga karya', '$1K – $1M'], ['Jaringan', 'Base · OpenSea']],
    mh: 'Mahakarya', kol: 'Koleksi',
    koinH: 'Koin AXTO — kunci museum', koinP: 'Koin AXTO adalah token komunitas museum di jaringan Base. Beli dan jual kembali langsung di kasir ini — $10 per koin, semua aturan dijalankan smart contract.',
    koinLi: ['$10 per koin — harga oracle Chainlink', 'Disimpan di wallet Anda sendiri', 'Jual kembali sebelum DEX: 50% dari yang dibayar', 'Jaringan Base: biaya transaksi hampir nol'],
    koinCta: 'Beli koin AXTO', koinCta2: 'Pelajari koin',
    cara: 'Cara mengoleksi', caraLi: [['Pilih karya', 'Jelajahi ruang museum dan buka karya yang Anda sukai.'], ['Beli di OpenSea', 'Harga tetap, langsung „Buy now“ — dibayar ETH di jaringan Base.'], ['Milik Anda', 'Karya masuk ke wallet Anda; bisa dipajang, dihadiahkan atau dijual lagi.']],
  },
  en: {
    kicker: 'AXTO MUSEUM', h1: 'The living NFT museum of AXTO',
    lead: 'Every artwork in this museum lives on OpenSea and is owned outright by its collector. Walk from room to room — photoreal 1/1 masterpieces, Qur\'an & hadith calligraphy, living clocks, a universe of stamps and figures — and collect any of them in one click on OpenSea.',
    masuk: 'Enter the museum', koin: 'AXTO Coin', peta: 'Museum map', lagi: 'Show more works', buka: 'Open this room on OpenSea',
    muat: 'Loading works from OpenSea…', kosong: 'This room is being prepared — its works appear on OpenSea soon.', galat: 'OpenSea is slow right now; reload in a moment.',
    stat: [['1/1 masterpieces', String(DAFTAR_SERI.length * JUMLAH)], ['Collection rooms', String(RUANG.length)], ['Artwork prices', '$1K – $1M'], ['Network', 'Base · OpenSea']],
    mh: 'Masterpieces', kol: 'Collections',
    koinH: 'AXTO Coin — the key to the museum', koinP: 'AXTO Coin is the museum community token on the Base network. Buy and sell it back right here in the cashier — $10 per coin, every rule enforced by the smart contract.',
    koinLi: ['$10 per coin — Chainlink oracle price', 'Held in your own wallet', 'Sell back before the DEX: 50% of what you paid', 'Base network: near-zero fees'],
    koinCta: 'Buy AXTO Coin', koinCta2: 'Learn about the coin',
    cara: 'How to collect', caraLi: [['Choose a work', 'Walk through the museum rooms and open any work you love.'], ['Buy on OpenSea', 'Fixed price, straight “Buy now” — paid in ETH on Base.'], ['It is yours', 'The work lands in your wallet; display it, gift it or resell it.']],
  },
};

const DESK = {
  mh: (s) => `${SERI[s].judul} · 50 × 1/1 · $${hargaSeri(s).toLocaleString('en-US')}`,
};

export function museumHome(lang, { coinHref, faq = [], tg = null }) {
  const x = T[lang];
  const tgNft = tg?.nft?.url && /^https:\/\/t\.me\/[A-Za-z0-9_]{4,40}$/.test(tg.nft.url) ? tg.nft.url : null;
  const tgKoin = tg?.koin?.url && /^https:\/\/t\.me\/[A-Za-z0-9_]{4,40}$/.test(tg.koin.url) ? tg.koin.url : null;
  const ruang = RUANG.map(([k, en, id, jenis], i) => {
    const nama = lang === 'id' ? id : en;
    const sub = jenis === 'mahakarya' ? DESK.mh(Number(k.slice(2))) : (lang === 'id' ? 'Edisi 1–10 · $1.000 – $100.000 menurut kelangkaan' : '1–10 editions · $1,000 – $100,000 by rarity');
    return `<section class="mu-ruang${jenis === 'mahakarya' ? ' mu-mh' : ''}" id="r-${esc(k)}" data-ruang="${esc(k)}" style="--i:${i}">
  <header class="mu-label"><p class="mu-no">${jenis === 'mahakarya' ? esc(x.mh) : esc(x.kol)} · ${String(i + 1).padStart(2, '0')}</p><h2>${esc(nama)}</h2><p class="meta">${esc(sub)}</p><a class="link mu-os" data-os href="https://opensea.io" target="_blank" rel="noopener" hidden>${esc(x.buka)} ↗</a></header>
  <div class="mu-dinding" role="list" aria-busy="true">${'<span class="mu-bingkai mu-hantu" aria-hidden="true"></span>'.repeat(6)}</div>
  <p class="mu-status meta" role="status">${esc(x.muat)}</p>
  <button class="btn ghost mu-lagi" type="button" hidden>${esc(x.lagi)}</button>
</section>`;
  }).join('\n');
  const peta = `<nav class="mu-peta" aria-label="${esc(x.peta)}">${RUANG.map(([k, en, id]) => `<a href="#r-${esc(k)}">${esc(lang === 'id' ? id : en)}</a>`).join('')}</nav>`;
  const body = `
<section class="mu-hero">
  <canvas id="mu-langit" aria-hidden="true"></canvas>
  <div class="mu-hero-copy">
    <p class="kicker">${esc(x.kicker)}</p>
    <h1>${esc(x.h1)}</h1>
    <p class="lead">${esc(x.lead)}</p>
    <p class="cta"><a class="btn gold big" href="#ruang">${esc(x.masuk)} ↓</a> <a class="btn ghost" href="#kasir">◎ ${esc(x.koin)}</a>${tgNft ? ` <a class="btn ghost tg" href="${esc(tgNft)}" target="_blank" rel="noopener">✈ ${lang === 'id' ? 'Channel Telegram NFT' : 'NFT Telegram channel'}</a>` : ''}</p>
    <dl class="counters mu-stat">${x.stat.map(([dt, dd]) => `<div><dt>${esc(dt)}</dt><dd>${esc(dd)}</dd></div>`).join('')}</dl>
  </div>
</section>
<aside class="mu-koin-pita"><span class="mu-koin-ikon" aria-hidden="true">◎</span><p><b>${esc(x.koinH)}</b> — ${esc(x.koinLi[0])}</p><a class="btn gold" href="#kasir">${esc(x.koinCta)} →</a></aside>
<div id="ruang" class="mu-ruang-wrap">${peta}
${ruang}
</div>
<section class="mu-koin ada-kasir">
  <div><p class="kicker">AXTO COIN</p><h2>${esc(x.koinH)}</h2><p class="lead">${esc(x.koinP)}</p>
  <ul class="mu-koin-li">${x.koinLi.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>
  <p class="cta"><a class="btn ghost" href="${esc(coinHref)}#tentang">${esc(x.koinCta2)}</a>${tgKoin ? ` <a class="btn ghost tg" href="${esc(tgKoin)}" target="_blank" rel="noopener">✈ ${lang === 'id' ? 'Channel Telegram koin AXTO' : 'AXTO Coin Telegram channel'}</a>` : ''}</p></div>
  <div class="mu-koin-kasir">${kasirHtml(lang, { mode: 'publik' })}</div>
</section>
<section class="how"><h2>${esc(x.cara)}</h2><ol>${x.caraLi.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ol></section>
${faq.length ? `<section class="faq"><h2>FAQ</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>` : ''}
<script type="application/json" id="mu-i18n">${JSON.stringify({ kosong: x.kosong, galat: x.galat, muat: x.muat, lang }).replace(/</g, '\\u003c')}</script>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'Museum', name: 'AXTO Museum', url: 'https://axto.io/', description: x.lead }];
  if (faq.length) jsonld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  return { body, jsonld };
}
