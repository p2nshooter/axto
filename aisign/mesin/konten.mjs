/**
 * Kata-kata promosi aisign.my.id: elegan, hangat, jujur, sesuai karya — tanpa membuka rahasia perusahaan dan TANPA satu
 * kata pun tentang koin (pemilik 29 Nov 2026: „axto.io focus penjualan NFT … jgn ada satu pun kata promosi axtocoin“).
 * Setiap posting membawa 6 tagar: #AXTO, 2 tagar topik seri, 3 tagar kolektor NFT bergilir; setiap teks unik per karya.
 */
export const AKUN = ['axtodigital', 'KPinisi', 'Flagship_2026'];
export const POSTING_PER_HARI = 17; // pemilik 30 Nov 2026: „Bikin 17 postingan ke setiap akun setiap hari“
export const JEDA_MENIT = Math.floor((24 * 60) / POSTING_PER_HARI); // ±84 menit

/** BIO elegan per akun (≤160 karakter). */
export const BIO = {
  axtodigital: 'AXTO Digital — a living museum of animated, one-of-a-kind digital art on Base. Timepieces, stamps, calligraphy & more. Collect at axto.io ✦',
  KPinisi: 'Curating living digital art for collectors. Daily picks of animated, original NFTs from axto.io & OpenSea — crafted on Base. ⛵',
  Flagship_2026: 'Flagship finds for NFT collectors: animated, original artworks on Base. New pieces every day from axto.io & OpenSea.',
};

/** Tagar kolektor NFT terkuat (rotasi). */
export const TAGAR = ['#NFT', '#NFTs', '#NFTCommunity', '#NFTCollector', '#NFTArt', '#DigitalArt', '#CryptoArt', '#OpenSea', '#Base', '#Web3', '#NFTCollectors', '#ArtCollector'];
/** Tagar merek (selalu ada) & tagar topik per seri (pemilik, 1 Des 2026: „Pastikan kasih hastag autopost di media social“). */
export const TAGAR_MEREK = '#AXTO';
export const TAGAR_TOPIK = {
  time: ['#DigitalClock', '#GenerativeArt'], stamp: ['#Philately', '#StampArt'], quran: ['#IslamicArt', '#Calligraphy'], model: ['#3DArt', '#CharacterArt'], hadith: ['#IslamicArt', '#ArabicCalligraphy'],
  mahakarya: ['#Masterpiece', '#FineArt'],
};
const topik = (col) => TAGAR_TOPIK[String(col ?? '').replace(/^ex-|^g-/, '').replace(/^mahakarya\d?$/, 'mahakarya')] ?? ['#GenerativeArt', '#ArtCollector'];

const NAMA_SERI = {
  time: 'Living Timepieces', stamp: 'Postage Stamps of Imaginary Realms', quran: "Qur'an Calligraphy", model: 'Living Figures', hadith: 'Hadith Calligraphy',
  'ex-time': 'Exclusive Timepieces', 'ex-stamp': 'Exclusive Stamps', 'ex-quran': "Exclusive Qur'an Calligraphy", 'ex-model': 'Exclusive Figures', 'ex-hadith': 'Exclusive Hadith Calligraphy',
};

const PEMBUKA = [
  'A living work, made to be kept.',
  'Quietly animated. Entirely original.',
  'Some art is meant to move — gently.',
  'Collected once, admired every day.',
  'Crafted in motion, signed on-chain.',
  'A small masterpiece that never stands still.',
  'For collectors who notice the details.',
  'Art that breathes, on Base.',
  'One piece, one story, forever on-chain.',
  'Rare by design, alive by nature.',
  'Today’s curated pick for true collectors.',
  'Elegance in motion — from the AXTO museum.',
];

const PENUTUP = [
  'Fixed price, no auctions, no surprises.',
  'Each edition is numbered; once gone, it is gone.',
  'Original design — no two works are alike.',
  'Listed at a fixed price on axto.io and OpenSea.',
  'A thoughtful gift, a lasting collection.',
];

/** Kata yang tidak boleh muncul (koin & rahasia perusahaan). */
export const TERLARANG = /\b(coin|koin|axtocoin|token sale|presale|airdrop|staking|stake|buyback|indodax|treasury|wallet toko|deployer)\b/i;

/** Angka semu-acak stabil dari teks (agar pilihan kata berulang sama untuk karya yang sama, beda antar karya). */
export function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Judul bersih dari og:title axto.io: buang „— $1 · AXTO“, label koin, dan merek ganda. */
export function bersihkanJudul(t) {
  return String(t ?? '')
    .replace(/\s*·\s*AXTO\s*$/i, '')
    .replace(/\s*—\s*\$[\d.,]+\s*$/, '')
    .replace(new RegExp(TERLARANG.source, 'gi'), '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 110);
}

/**
 * Teks satu posting (≤280 karakter; URL dihitung 23 oleh X).
 * nft = { col, id, judul, harga (USD, opsional), edisi (opsional), url }
 */
/**
 * Mode hemat kredit X (uji nyata 30 Nov 2026: API X bayar per pemakaian; posting bertautan jauh lebih mahal daripada posting
 * biasa): bawaan TANPA tautan — ajakan „link in bio“, karya dikenali dari judul & gambar. `tautan: true` menyertakan URL.
 */
export function tulisPosting(nft, akun, urutan = 0, { tautan = false } = {}) {
  const h = hash(`${akun}|${nft.col}|${nft.id}|${urutan}`);
  const seri = NAMA_SERI[nft.col] ?? 'AXTO Collection';
  const judul = bersihkanJudul(nft.judul) || `${seri} #${nft.id}`;
  const harga = nft.harga ? ` · $${Number(nft.harga).toLocaleString('en-US')}` : '';
  const edisi = nft.edisi ? ` · ${nft.edisi} edition${nft.edisi > 1 ? 's' : ''}` : '';
  // 6 tagar: merek + 2 topik seri + 3 kolektor NFT bergilir (tetap ≤ 280 karakter)
  const tagar = [TAGAR_MEREK, ...topik(nft.col)];
  for (let i = 0; tagar.length < 6; i += 1) { const t = TAGAR[(h + i * 7) % TAGAR.length]; if (!tagar.includes(t)) tagar.push(t); }
  const susun = (pakaiPenutup) => [
    PEMBUKA[h % PEMBUKA.length],
    '',
    `${judul}`,
    `${seri}${edisi}${harga}`,
    pakaiPenutup ? PENUTUP[(h >>> 8) % PENUTUP.length] : null,
    '',
    tautan ? nft.url : 'Collect it on OpenSea — link in bio ✦',
    '',
    tagar.join(' '),
  ].filter((x) => x !== null).join('\n');
  const panjang = (t) => t.replace(nft.url, 'x'.repeat(23)).length;
  let teks = susun(true);
  if (panjang(teks) > 280) teks = susun(false);
  if (panjang(teks) > 280) teks = teks.replace(judul, judul.slice(0, Math.max(20, judul.length - (panjang(teks) - 280) - 1)));
  if (TERLARANG.test(teks.replace(nft.url, ''))) throw new Error('teks memuat kata terlarang');
  return teks;
}
