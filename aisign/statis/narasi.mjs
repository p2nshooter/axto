/**
 * Narratives for aisign.my.id: short, elegant texts about AXTO works, composed from each work's own facts (name, gallery,
 * description, rarity, price). Deterministic per work and per day, so a page reads the same until its next rebuild.
 * Public facts only: the works, their prices and the published buyback programme terms.
 */
export function acak(benih) {
  let h = 1779033703 ^ String(benih).length;
  for (const ch of String(benih)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const pilih = (r, xs) => xs[Math.floor(r() * xs.length)];

/** Language of a paragraph by its common words (the works carry English and, mostly, Indonesian paragraphs). */
const KATA_ID = /\b(yang|dan|dari|dengan|untuk|karya|setiap|tiap|ini|di|ke|pilih|menampilkan|bukan|atas)\b/gi;
const KATA_EN = /\b(the|and|of|with|every|this|its|your|from|into|not|any|choose|shows)\b/gi;
const bahasaPara = (t) => ((t.match(KATA_ID) || []).length > (t.match(KATA_EN) || []).length ? 'id' : 'en');
const BUANG = /^(Gallery|Galeri|Reference|Rujukan|Exclusive edition|Edisi eksklusif):|^©|Certificate:|Fixed price|One canvas of|With sound/i;
// sale terms inside the engine text are left out: the price and buyback appear beside the note
const rapikan = (t) => t.replace(/\s*Rarity [A-Za-z]+, fixed price \$[\d,]+\.?/g, '').replace(/\s*Creator fee [\d.]+% on every resale\.?/g, '').replace(/\s*Resale royalty \d+%\.?/g, '').replace(/\s*drawn entirely by code and\s*/g, ' ').trim();

/** The whole paragraph of a description in one language, or `cadangan`. */
export function paragraf(desk, b, cadangan = '') {
  const para = String(desk || '').split(/\n\s*\n/).map((x) => rapikan(x.trim())).filter((x) => x && !BUANG.test(x));
  return para.find((x) => bahasaPara(x) === b) || cadangan || '';
}

/** First sentences of a description in one language; `cadangan` when the work has no paragraph in that language. */
export function ringkas(desk, b, cadangan = '') {
  const t = paragraf(desk, b, cadangan);
  const kal = t.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  return kal.length > 320 ? kal.slice(0, 317).replace(/\s+\S*$/, '') + '…' : kal;
}

const BUKA = {
  id: [
    (n) => `Ada karya yang langsung menahan langkah. ${n} adalah salah satunya.`,
    (n) => `Di antara jutaan karya di Museum AXTO, ${n} memancarkan ketenangan yang jarang.`,
    (n) => `${n} lahir untuk dipandang lama — semakin diperhatikan, semakin banyak yang terungkap.`,
    (n) => `Kurator kami memilih ${n} hari ini karena satu alasan sederhana: ia tidak mudah dilupakan.`,
    (n) => `Bayangkan ${n} menghiasi layar di ruang kerja Anda — hidup, berkilau, dan sepenuhnya milik Anda.`,
  ],
  en: [
    (n) => `Some works stop you mid-step. ${n} is one of them.`,
    (n) => `Among millions of works in the AXTO Museum, ${n} carries a rare kind of calm.`,
    (n) => `${n} was made to be looked at slowly — the longer you watch, the more it reveals.`,
    (n) => `Our curators chose ${n} today for one simple reason: it stays with you.`,
    (n) => `Picture ${n} on the screen in your study — alive, luminous, and entirely yours.`,
  ],
};
const TUTUP = {
  id: [
    'Kepemilikannya tercatat abadi di jaringan Base dan dapat diperiksa siapa saja.',
    'Setiap pembelian di axto.io dikirim langsung ke dompet Anda, tanpa perantara.',
    'Karya ini dilindungi program buyback AXTO sesuai ketentuan yang berlaku.',
    'Harga tetap dan transparan — tanpa lelang, tanpa kejutan.',
  ],
  en: [
    'Its ownership is recorded forever on the Base network, open for anyone to verify.',
    'Every purchase at axto.io goes straight to your wallet, with no middleman.',
    'The work is covered by the AXTO buyback programme under its published terms.',
    'A fixed, transparent price — no auction, no surprises.',
  ],
};

/** A short curator's note for one work: { buka, isi, tutup }. */
export function catatan({ nama, desk, b, benih, cadangan }) {
  const r = acak(`${benih}|${nama}|${b}`);
  return { buka: pilih(r, BUKA[b])(nama), isi: ringkas(desk, b, cadangan), tutup: pilih(r, TUTUP[b]) };
}

/** The opening paragraph of a day's curation. */
export function pembukaHari(tgl, b, n) {
  const r = acak(`hari|${tgl}|${b}`);
  const id = [
    `Kurasi hari ini menghadirkan ${n} karya dari Museum AXTO — dipilih secara acak dari seluruh stok, lalu dibaca satu per satu oleh mata kurator.`,
    `${n} karya pilihan hari ini: dari aula mahakarya hingga galeri karya hidup, masing-masing dengan cerita dan harganya sendiri.`,
    `Setiap hari kami membuka pintu museum secara acak. Hari ini ${n} karya menunggu untuk Anda temui.`,
  ];
  const en = [
    `Today's curation brings ${n} works from the AXTO Museum — drawn at random from the whole stock, then read one by one through a curator's eye.`,
    `${n} works chosen today: from the masterpiece halls to the galleries of living works, each with its own story and price.`,
    `Every day we open the museum doors at random. Today ${n} works are waiting for you.`,
  ];
  return pilih(r, b === 'id' ? id : en);
}

/** Public buyback terms exactly as published by axto.io. */
export const BUYBACK = {
  id: 'Program buyback AXTO mengacu pada harga perdana karya (Address ke-1): 50% dikurangi 1% layanan platform dan 2,5% royalti kreator — 46,5% bersih. Hak buyback mengikuti karya hingga Address ke-3 dan gugur bila karya berpindah ke Address ke-4. Promosi pembukaan berlaku untuk karya dengan harga perdana tertentu.',
  en: "The AXTO buyback programme refers to the work's first price (the first address): 50% less a 1% platform fee and a 2.5% creator royalty — 46.5% net. The right follows the work up to the third address and lapses when it passes to a fourth. An opening promotion applies to works with certain first prices.",
};
