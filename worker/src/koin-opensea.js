/**
 * Penjualan Koin AXTO di OpenSea (jaringan Base) — aturan pemilik 1 Des 2026: „coinaxto wajib bisa di beli dengan coin apapun
 * yg di dukung opensea, penjualan sebelum dex potongan 50%, gas d tanggung pembeli, jika menjual sebelum dex, gas tetep di
 * tanggung oleh dia juga + potongan 50%“ · „Koin axto tidak bisa di pakai untuk beli NFT di opensea“ · „coinaxto jgn di
 * kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“.
 * Semua aturan dijalankan kontrak voucher ERC-1155 `AxtoCoinVoucher` (contracts/src) dan metadatanya di IPFS; halaman ini
 * hanya informasi + tautan OpenSea. Alamat voucher dibaca dari cfg/koin-opensea-8453.json setelah dideploy.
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
    desk: `Koin AXTO dijual langsung di OpenSea (jaringan Base): ${n(DIJUAL, 'id')} dari total suplai ${n(SUPLAI, 'id')} koin, harga presale $${HARGA_USD}. Beli di OpenSea atau langsung dari wallet. Menjual kembali sebelum DEX menerima 50% dari yang dibayar, dalam koin yang sama — dijalankan kontrak.`,
    lead: 'Koin AXTO dijual langsung di OpenSea sebagai voucher di jaringan Base. Satu voucher = satu koin AXTO. Semua aturan dijalankan smart contract — tanpa server, tanpa perantara.',
    fakta: [['Total suplai', `${n(SUPLAI, 'id')} AXTO`], ['Dijual di OpenSea', `${n(DIJUAL, 'id')} AXTO (50%)`], ['Harga presale', `$${HARGA_USD} per AXTO`], ['Jaringan', 'Base (hanya Base)'], ['Bayar dengan', 'koin yang diterima OpenSea atau kontrak'], ['Jual kembali sebelum DEX', '50% dari yang dibayar, koin yang sama']],
    langkah: [['Beli di OpenSea', 'Buka koleksi AXTO Coin di OpenSea, pilih jumlah koin, bayar dengan koin apa pun yang diterima OpenSea. Gas pembelian ditanggung pembeli. Koin langsung masuk ke wallet Anda.'], ['Atau beli dari wallet', 'Panggil fungsi beli di kontrak (ETH) atau beliDenganToken (koin yang terdaftar): $10 per koin menurut oracle Chainlink, gas ditanggung pembeli.'], ['Jual kembali sebelum DEX', 'Panggil jualKembali untuk lot pembelian Anda: Anda menerima 50% dari yang Anda bayar, dalam koin yang sama (beli pakai ETH → terima ETH). Dananya sudah dititipkan di kontrak sejak Anda membeli. Sebelum DEX, voucher tidak bisa dipindah antarpengguna.'], ['Setelah DEX', 'Voucher ditebus 1:1 menjadi koin AXTO (ERC-20) langsung di kontrak dan bebas diperdagangkan.'], ['Bukan alat bayar NFT', 'Koin AXTO tidak dipakai untuk membeli NFT di OpenSea.']],
    risiko: 'Koin AXTO bukan produk investasi dan tidak ada janji keuntungan maupun jaminan harga; nilainya bisa turun sampai nol. Belum ada likuiditas DEX dan tanggal masuk DEX belum ditetapkan. Menjual kembali sebelum DEX hanya menerima 50% dari yang dibayar. Pastikan pembelian aset kripto diizinkan di negara Anda dan belilah hanya sebesar yang siap Anda tanggung risikonya.',
    beli: 'Beli Koin AXTO di OpenSea', segera: 'Penjualan di OpenSea segera dibuka — alamat kontrak tampil di sini begitu terbit.', kontrak: 'Kontrak', fakTitel: 'Pertanyaan umum',
    faq: [['Kenapa koin dijual sebagai voucher di OpenSea?', 'OpenSea memperdagangkan NFT; koin biasa baru bisa diperdagangkan bila sudah ada likuiditas DEX. Voucher ERC-1155 membuat koin bisa dibeli di OpenSea sekarang, lalu ditebus 1:1 menjadi koin AXTO saat DEX dibuka.'], ['Berapa suplainya?', `Total ${n(SUPLAI, 'id')} AXTO. ${n(DIJUAL, 'id')} dijual di OpenSea; sisanya dipegang pemilik untuk likuiditas DEX dan cadangan.`], ['Bayar pakai apa?', 'Di OpenSea dengan koin yang diterima OpenSea (OpenSea menukarnya ke ETH). Langsung di kontrak dengan ETH atau koin Base yang terdaftar dan punya oracle Chainlink. Gas ditanggung pembeli.'], ['Bisa dijual sebelum DEX?', 'Bisa, hanya lewat jualKembali oleh pembeli lot itu: menerima 50% dari yang dibayar, dalam koin yang sama, langsung dari titipan di kontrak. Voucher tanpa pembelian sah tidak bisa dijual kembali.'], ['Bisa dipakai membeli NFT?', 'Tidak. Koin AXTO tidak dipakai untuk membeli NFT di OpenSea.']],
  },
  en: {
    judul: 'AXTO Coin — buy on OpenSea, Base network',
    desk: `AXTO Coin is sold directly on OpenSea (Base network): ${n(DIJUAL, 'en')} of a total supply of ${n(SUPLAI, 'en')} coins at the $${HARGA_USD} presale price. Buy on OpenSea or straight from your wallet. Selling back before the DEX listing returns 50% of what you paid, in the same coin — enforced by the contract.`,
    lead: 'AXTO Coin is sold directly on OpenSea as a voucher on the Base network. One voucher = one AXTO coin. Every rule runs in the smart contract — no server, no middleman.',
    fakta: [['Total supply', `${n(SUPLAI, 'en')} AXTO`], ['Sold on OpenSea', `${n(DIJUAL, 'en')} AXTO (50%)`], ['Presale price', `$${HARGA_USD} per AXTO`], ['Network', 'Base (Base only)'], ['Pay with', 'coins accepted by OpenSea or the contract'], ['Selling back before DEX', '50% of what you paid, same coin']],
    langkah: [['Buy on OpenSea', 'Open the AXTO Coin collection on OpenSea, choose how many coins and pay with any coin OpenSea accepts. The buyer pays the gas. The coins arrive in your wallet at once.'], ['Or buy from your wallet', 'Call beli on the contract (ETH) or beliDenganToken (a listed coin): $10 per coin by the Chainlink oracle, the buyer pays gas.'], ['Selling back before the DEX', 'Call jualKembali for your purchase lot: you receive 50% of what you paid, in the same coin (paid in ETH → receive ETH). The funds have been held in the contract since you bought. Before the DEX, vouchers cannot move between users.'], ['After the DEX', 'Vouchers redeem 1:1 for AXTO (ERC-20) directly in the contract and trade freely.'], ['Not for buying NFTs', 'AXTO Coin is not used to buy NFTs on OpenSea.']],
    risiko: 'AXTO Coin is not an investment product: no profit and no price is promised, and its value can fall to zero. There is no DEX liquidity yet and no DEX listing date has been set. Selling back before the DEX listing returns only 50% of what you paid. Make sure buying crypto assets is allowed where you live and only buy what you can afford to lose.',
    beli: 'Buy AXTO Coin on OpenSea', segera: 'The OpenSea sale opens shortly — the contract address appears here once it is live.', kontrak: 'Contract', fakTitel: 'FAQ',
    faq: [['Why is the coin sold as a voucher on OpenSea?', 'OpenSea trades NFTs; a regular coin can only trade once DEX liquidity exists. An ERC-1155 voucher lets the coin be bought on OpenSea now and redeemed 1:1 for AXTO when the DEX opens.'], ['What is the supply?', `${n(SUPLAI, 'en')} AXTO in total. ${n(DIJUAL, 'en')} are sold on OpenSea; the rest is held by the owner for DEX liquidity and reserves.`], ['What can I pay with?', 'On OpenSea with any coin OpenSea accepts (OpenSea converts it to ETH). Directly in the contract with ETH or a listed Base coin that has a Chainlink oracle. The buyer pays gas.'], ['Can I sell before the DEX?', 'Yes, only through jualKembali by the buyer of that lot: you receive 50% of what you paid, in the same coin, straight from the funds held in the contract. Vouchers without a valid purchase cannot be sold back.'], ['Can it buy NFTs?', 'No. AXTO Coin is not used to buy NFTs on OpenSea.']],
  },
};

/** Metadata ERC-1155 (uri {id}) & contractURI untuk OpenSea. */
export function koinMeta(base = 'https://axto.io') {
  return {
    name: 'AXTO Coin',
    description: `One AXTO Coin voucher = 1 AXTO (ERC-20 ${AXTO_ERC20}, total supply ${SUPLAI.toLocaleString('en-US')}). ${DIJUAL.toLocaleString('en-US')} vouchers are sold at the $${HARGA_USD} presale price on Base — on OpenSea or straight from your wallet through the contract. Every rule runs in the smart contract: each valid purchase is a lot with 50% of the payment held in the contract in the same coin; before the DEX listing only the buyer of a lot can sell it back through jualKembali and receives 50% of what was paid, in the same coin; vouchers cannot move between users before the DEX; after the DEX vouchers redeem 1:1 for AXTO. Not used to buy NFTs. Not an investment product; no profit or price is promised.`,
    image: `${base}/brand/axto-coin-512.png`,
    external_url: `${base}/en/coin`,
    attributes: [
      { trait_type: 'Total supply', value: SUPLAI, display_type: 'number' },
      { trait_type: 'Sold on OpenSea', value: DIJUAL, display_type: 'number' },
      { trait_type: 'Presale price (USD)', value: HARGA_USD, display_type: 'number' },
      { trait_type: 'Network', value: 'Base' },
      { trait_type: 'Selling back before DEX', value: '50% of paid, same coin' },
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
