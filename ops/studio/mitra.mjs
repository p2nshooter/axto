/**
 * NFT Partner (owner, 16 Dec 2026): one gallery of four one-of-one works that the Salon engine makes ONCE, on a single
 * night, and never again — three at $500,000,000 and one at $1,000,000,000. Each work has its own contract on Base:
 * its address is fixed in advance (deterministic deployment), and the contract goes live when the gallery opens, so
 * until then the page says "prepared" and nothing can be bought. Every other Salon work stays below HARGA_PUNCAK.
 * Public here: names, prices, contract addresses and the benefits that come with each work.
 */

export const HARGA_PUNCAK = 100_000_000; // owner, 16 Dec 2026: the engine only makes works below $100M

export const AULA_MITRA = Object.freeze({
  slug: 'nft-partner',
  nama: ['NFT Partner', 'NFT Partner'],
  tema: [
    'Galeri tersendiri berisi empat karya puncak Salon AXTO: tiga Partner dan satu Grand Partner, masing-masing satu-satunya, dengan kontrak sendiri di jaringan Base.',
    'A gallery of its own holding the four summit works of the AXTO Salon: three Partners and one Grand Partner, each the only one of its kind, each with its own contract on Base.',
  ],
  arah: 'the crown of a great museum: a monumental allegorical oil painting of supreme mastery; noble invented figures and symbolic objects, regal architecture, gilded light, deep jewel tones, layered glazes and visible brushwork; timeless, dignified and serene',
  ukuran: [1312, 1920], ukuranKecil: [832, 1216],
  harga: [500_000_000, 1_000_000_000],
});

// contract: the address each work's own contract will have on Base (AxtoMitra721, one token, deterministic deployment)
export const SLOT_MITRA = Object.freeze([
  { slot: 1, nama: ['Partner I', 'Partner I'], harga: 500_000_000, kontrak: '0xe0136CaAFBA101abAE1f0734f3cDe9d013e2777A', simbol: 'AXTOP1', ukuran: [1312, 1920],
    tema: 'TRUST — a promise kept across generations; an invented guardian entrusting a sealed golden casket to a young heir in a vast hall of light' },
  { slot: 2, nama: ['Partner II', 'Partner II'], harga: 500_000_000, kontrak: '0xfb3234aFA07BEa51C8deCa3d9AFd3feeC394a614', simbol: 'AXTOP2', ukuran: [1312, 1920],
    tema: 'COVENANT — two invented envoys from distant lands joining hands over a table of maps and seals, the bond that outlasts empires' },
  { slot: 3, nama: ['Partner III', 'Partner III'], harga: 500_000_000, kontrak: '0xCf572f915B8B6a7E86f2444c02BE0F5024E6710D', simbol: 'AXTOP3', ukuran: [1312, 1920],
    tema: 'STEWARDSHIP — an invented keeper tending a great library-garden at dawn, guarding what is precious for those who come after' },
  { slot: 4, nama: ['Grand Partner', 'Grand Partner'], harga: 1_000_000_000, kontrak: '0x99a90a0B926A77B15D9E13d8e3F5F2570367977e', simbol: 'AXTOGP', ukuran: [1920, 1312], utama: true,
    tema: 'THE GRAND CONCORD — the summit of the collection: a sweeping panorama of invented peoples and crafts gathered beneath a radiant dome, every figure carrying a gift, united in one harmonious composition' },
]);

// what comes with each work (non-financial); shown on the pages and in the token traits
export const MANFAAT = Object.freeze([
  ['Cetak di atas kanvas lukis, gratis', 'Printed on painter’s canvas, free'],
  ['Unduh master resolusi tertinggi di Portal Member', 'Highest-resolution master download in the Member Portal'],
  ['Sertifikat kepemilikan', 'Certificate of ownership'],
]);
export const MANFAAT_UTAMA = Object.freeze([['Sertifikat NFT tersendiri', 'Its own NFT certificate']]);

// the gallery opens with the Kas and each contract live; until then: "prepared", no purchase
export const DIBUKA = false;
export const TERBIT = Object.freeze({ 1: true, 2: true, 3: true, 4: true }); // all four on Base since 17 Dec 2026

// a title that only repeats a slot's name is not a title (owner, 16 Dec 2026: two works came out named "Partner I" and
// "Partner III"): such a work takes its slot's own title, drawn from the theme the work was painted from
export const JUDUL_SLOT = Object.freeze({
  1: ['Peti Janji yang Terjaga', 'The Casket of the Kept Promise'],
  2: ['Perjanjian Dua Pesisir Jauh', 'The Covenant of Distant Shores'],
  3: ['Penjaga Perpustakaan Fajar', 'The Keeper of the Dawn Library'],
  4: ['Kerukunan Agung', 'The Grand Concord'],
});
const NAMA_SLOT = new RegExp(`^\\s*(?:nft\\s+)?(?:${SLOT_MITRA.map((s) => s.nama[1].replace(/\s+/g, '\\s+')).join('|')}|partner(?:\\s+[ivx0-9]+)?)\\s*$`, 'i');
export const judulKosong = (j) => !String(j ?? '').trim() || NAMA_SLOT.test(String(j));
/** the work's title [id, en]: its own; its slot's when the English title is only a slot name; the English one in both
 *  languages when only the Indonesian title is */
export const judulMitra = (k) => {
  const [id, en] = k?.judul ?? ['', ''];
  if (judulKosong(en)) return [...(JUDUL_SLOT[k?.slot] ?? [id, en])];
  return judulKosong(id) ? [en, en] : [id, en];
};

// the token address each contract was prepared with (fixed inside the contract: changing it changes the address)
export const uriToken = (slot) => `https://axto.io/api/nft-partner/${slot}/1`;
export const uriKontrak = (slot) => `https://axto.io/api/nft-partner/${slot}/contract`;
export const NOMOR_TOKEN = 1; // one token per contract

export const cariSlot = (n) => SLOT_MITRA.find((s) => s.slot === Number(n));
export const benefitsFor = (s) => [...MANFAAT, ...(s?.utama ? MANFAAT_UTAMA : [])];
