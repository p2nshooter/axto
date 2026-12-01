/**
 * Penjualan Koin AXTO di OpenSea (jaringan Base) — pemilik, 1 Des 2026: „Jual langsung 50jt coinaxto di opensea … tetap
 * jelaskan supply nya 100jt … jika ingin di jual sebelum masuk dex, di potong 50% … bisa di swap dengan NFT milik saya di
 * opensea dan diskon 20% … setiap yg berhasil di swap ke NFT langsung di burn … Tolong di sesuaikan seluruh promosi di
 * axto.io dengan penjualan ini … begitu juga SEO nya“.
 * Kontrak voucher ERC-1155 `AxtoCoinVoucher` (contracts/src): id 1 = 1 AXTO, 50.000.000 dijual di OpenSea; koin ERC-20
 * AXTO 0x94b1…46ac (suplai 100.000.000). Alamat voucher dibaca dari cfg/koin-opensea-8453.json setelah dideploy.
 */
export const AXTO_ERC20 = '0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac';
export const BAKAR = '0x289632A9be37336EF9Cce7e5958bC6BB5382d5fA';
export const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
export const HARGA_USD = 10;
export const DIJUAL = 50_000_000;
export const SUPLAI = 100_000_000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x, lang) => Number(x).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');

const T = {
  id: {
    judul: 'Koin AXTO — beli di OpenSea, jaringan Base',
    desk: `Koin AXTO dijual langsung di OpenSea (jaringan Base): ${n(DIJUAL, 'id')} dari total suplai ${n(SUPLAI, 'id')} koin, harga presale $${HARGA_USD}. Tukar koin dengan NFT AXTO diskon 20% (koin langsung dibakar). Jual kembali sebelum DEX dipotong 50%.`,
    lead: `Koin AXTO kini dijual langsung di OpenSea sebagai voucher di jaringan Base — biaya transaksi paling murah. Satu voucher = satu koin AXTO. Beli berapa pun jumlahnya; penukaran ke bursa (DEX) menyusul saat koin masuk DEX.`,
    fakta: [['Total suplai', `${n(SUPLAI, 'id')} AXTO`], ['Dijual di OpenSea', `${n(DIJUAL, 'id')} AXTO (50%)`], ['Harga presale', `$${HARGA_USD} per AXTO`], ['Jaringan', 'Base (hanya Base)'], ['Jual kembali sebelum DEX', 'dipotong 50%'], ['Tukar dengan NFT AXTO', 'diskon 20%, koin dibakar']],
    langkah: [['Beli di OpenSea', 'Buka koleksi AXTO Coin di OpenSea, pilih jumlah koin, bayar dengan ETH di jaringan Base. Koin langsung masuk ke wallet Anda.'], ['Simpan sampai DEX', 'Sebelum koin masuk DEX, voucher tidak bisa dijual antarpengguna. Setelah DEX dibuka, voucher bisa ditebus 1:1 menjadi koin AXTO (ERC-20) dan diperdagangkan bebas.'], ['Tukar dengan NFT', 'Pakai koin untuk membeli NFT AXTO dengan diskon 20% dari harganya. Koin yang dipakai langsung dikirim ke alamat bakar dan tidak beredar lagi.'], ['Jual kembali (sebelum DEX)', 'Bila ingin menjual sebelum DEX, kembalikan voucher ke axto.io: dibayar 50% dari harga presale ke wallet yang sama.']],
    risiko: 'Koin AXTO bukan produk investasi dan tidak ada janji keuntungan maupun jaminan harga; nilainya bisa turun sampai nol. Belum ada likuiditas DEX dan tanggal masuk DEX belum ditetapkan. Jual kembali sebelum DEX hanya dibayar 50% harga presale. Pastikan pembelian aset kripto diizinkan di negara Anda dan belilah hanya sebesar yang siap Anda tanggung risikonya.',
    beli: 'Beli Koin AXTO di OpenSea', segera: 'Penjualan di OpenSea segera dibuka — alamat kontrak tampil di sini begitu terbit.', kontrak: 'Kontrak', fakTitel: 'Pertanyaan umum',
    faq: [['Kenapa koin dijual sebagai voucher di OpenSea?', 'OpenSea memperdagangkan NFT; koin biasa baru bisa diperdagangkan bila sudah ada likuiditas DEX. Voucher ERC-1155 membuat koin bisa dibeli di OpenSea sekarang, lalu ditebus 1:1 menjadi koin AXTO saat DEX dibuka.'], ['Berapa suplainya?', `Total ${n(SUPLAI, 'id')} AXTO. ${n(DIJUAL, 'id')} dijual di OpenSea; sisanya dipegang pemilik untuk likuiditas DEX dan cadangan.`], ['Bagaimana menukar koin dengan NFT?', 'Pilih NFT AXTO, harga koin dihitung dengan diskon 20%, lalu fungsi tukarNft di kontrak mengirim koin ke alamat bakar dan NFT dikirim ke wallet Anda.'], ['Bisa dijual sebelum DEX?', 'Bisa, hanya ke axto.io lewat fungsi jualKembali, dibayar 50% harga presale ke wallet asal. Jual-beli antarpengguna baru bisa setelah DEX dibuka.']],
  },
  en: {
    judul: 'AXTO Coin — buy on OpenSea, Base network',
    desk: `AXTO Coin is sold directly on OpenSea (Base network): ${n(DIJUAL, 'en')} of a total supply of ${n(SUPLAI, 'en')} coins at the $${HARGA_USD} presale price. Swap coins for AXTO NFTs at 20% off (coins are burned). Selling back before the DEX listing returns 50%.`,
    lead: 'AXTO Coin is now sold directly on OpenSea as a voucher on the Base network — the lowest transaction fees. One voucher = one AXTO coin. Buy any amount; exchange trading follows when the coin is listed on a DEX.',
    fakta: [['Total supply', `${n(SUPLAI, 'en')} AXTO`], ['Sold on OpenSea', `${n(DIJUAL, 'en')} AXTO (50%)`], ['Presale price', `$${HARGA_USD} per AXTO`], ['Network', 'Base (Base only)'], ['Selling back before DEX', '50% deduction'], ['Swap for AXTO NFTs', '20% off, coins burned']],
    langkah: [['Buy on OpenSea', 'Open the AXTO Coin collection on OpenSea, choose how many coins, pay in ETH on Base. The coins arrive in your wallet at once.'], ['Hold until the DEX', 'Before the DEX listing the vouchers cannot be sold between users. Once the DEX opens, vouchers redeem 1:1 for AXTO (ERC-20) and trade freely.'], ['Swap for NFTs', 'Use coins to buy AXTO NFTs at 20% off their price. Coins used are sent to the burn address and leave circulation for good.'], ['Sell back (before DEX)', 'To sell before the DEX listing, return the vouchers to axto.io: 50% of the presale price is paid to the same wallet.']],
    risiko: 'AXTO Coin is not an investment product: no profit and no price is promised, and its value can fall to zero. There is no DEX liquidity yet and no DEX listing date has been set. Selling back before the DEX listing pays only 50% of the presale price. Make sure buying crypto assets is allowed where you live and only buy what you can afford to lose.',
    beli: 'Buy AXTO Coin on OpenSea', segera: 'The OpenSea sale opens shortly — the contract address appears here once it is live.', kontrak: 'Contract', fakTitel: 'FAQ',
    faq: [['Why is the coin sold as a voucher on OpenSea?', 'OpenSea trades NFTs; a regular coin can only trade once DEX liquidity exists. An ERC-1155 voucher lets the coin be bought on OpenSea now and redeemed 1:1 for AXTO when the DEX opens.'], ['What is the supply?', `${n(SUPLAI, 'en')} AXTO in total. ${n(DIJUAL, 'en')} are sold on OpenSea; the rest is held by the owner for DEX liquidity and reserves.`], ['How do I swap coins for an NFT?', 'Pick an AXTO NFT; its coin price is calculated with a 20% discount, the contract function tukarNft sends the coins to the burn address and the NFT is sent to your wallet.'], ['Can I sell before the DEX?', 'Yes, only back to axto.io through jualKembali, paid at 50% of the presale price to the original wallet. Trading between users starts once the DEX opens.']],
  },
};

/** Metadata ERC-1155 (uri {id}) & contractURI untuk OpenSea. */
export function koinMeta(base = 'https://axto.io') {
  return {
    name: 'AXTO Coin',
    description: `One AXTO Coin voucher = 1 AXTO (ERC-20 ${AXTO_ERC20}, total supply ${SUPLAI.toLocaleString('en-US')}). ${DIJUAL.toLocaleString('en-US')} vouchers are sold on OpenSea at the $${HARGA_USD} presale price on Base. Before the DEX listing vouchers cannot be traded between users; selling back to axto.io pays 50% of the presale price. Swap for AXTO NFTs at 20% off — coins used are burned. Not an investment product; no profit or price is promised.`,
    image: `${base}/brand/axto-coin-512.png`,
    external_url: `${base}/en/coin`,
    attributes: [
      { trait_type: 'Total supply', value: SUPLAI, display_type: 'number' },
      { trait_type: 'Sold on OpenSea', value: DIJUAL, display_type: 'number' },
      { trait_type: 'Presale price (USD)', value: HARGA_USD, display_type: 'number' },
      { trait_type: 'Network', value: 'Base' },
      { trait_type: 'Sell back before DEX', value: '50%' },
      { trait_type: 'NFT swap discount', value: '20%' },
    ],
  };
}
export function koinKontrak(base = 'https://axto.io') {
  return { name: 'AXTO Coin', description: koinMeta(base).description, image: `${base}/brand/axto-coin-512.png`, external_link: `${base}/en/coin`, seller_fee_basis_points: 250, fee_recipient: ADMIN };
}

/** Halaman /id/koin · /en/coin (menggantikan seluruh info koin lama). */
export function halamanKoin(lang, { alamat = '', opensea = '' } = {}, base = 'https://axto.io') {
  const t = T[lang] ?? T.en;
  const tombol = alamat ? `<a class="kn-beli" href="${esc(opensea || `https://opensea.io/assets/base/${alamat}/1`)}" rel="noopener" target="_blank">${t.beli}</a>` : `<p class="kn-segera">${t.segera}</p>`;
  const body = `<style>
.kn{max-width:1000px;margin:0 auto;padding:28px 16px 64px}.kn h1{font-size:clamp(1.7rem,3.6vw,2.7rem);margin:.2em 0 .4em;line-height:1.15}
.kn .lead{font-size:1.08rem;line-height:1.65;opacity:.88;max-width:760px}.kn .fakta{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:24px 0}
.kn .fakta div{border:1px solid color-mix(in srgb,currentColor 16%,transparent);border-radius:14px;padding:14px 16px}.kn .fakta small{display:block;opacity:.7;font-size:.8rem}.kn .fakta b{font-size:1.15rem}
.kn-beli{display:inline-block;margin:10px 0 22px;padding:14px 22px;border-radius:12px;background:#2081e2;color:#fff;font-weight:700;text-decoration:none}.kn-segera{padding:12px 16px;border-radius:12px;background:color-mix(in srgb,currentColor 7%,transparent)}
.kn ol{padding-left:1.2em;line-height:1.6}.kn li{margin:.6em 0}.kn .risiko{margin-top:26px;padding:14px 16px;border-left:4px solid #e0a100;background:color-mix(in srgb,#e0a100 10%,transparent);border-radius:8px;font-size:.92rem;line-height:1.6}
.kn details{border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent);padding:12px 0}.kn summary{cursor:pointer;font-weight:600}.kn code{font-size:.85rem;word-break:break-all}
</style><main class="kn"><h1>${esc(t.judul)}</h1><p class="lead">${esc(t.lead)}</p>${tombol}
<div class="fakta">${t.fakta.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>
<ol>${t.langkah.map(([k, v]) => `<li><b>${esc(k)}.</b> ${esc(v)}</li>`).join('')}</ol>
<p>${t.kontrak}: ${alamat ? `voucher <a href="https://basescan.org/token/${esc(alamat)}" rel="noopener" target="_blank"><code>${esc(alamat)}</code></a> · ` : ''}AXTO ERC-20 <a href="https://basescan.org/token/${AXTO_ERC20}" rel="noopener" target="_blank"><code>${AXTO_ERC20}</code></a> · burn <code>${BAKAR}</code></p>
<p class="risiko">${esc(t.risiko)}</p>
<h2>${t.fakTitel}</h2>${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</main>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  return { title: t.judul, desc: t.desk, body, jsonld, image: `${base}/brand/axto-coin-512.png` };
}
export const teksKoin = (lang) => (T[lang] ?? T.en);
