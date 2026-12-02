/**
 * Galeri kanvas Mahakarya (kontrak edisi ERC-1155 `AxtoKanvas`) — definisi token, edisi, harga & metadata OpenSea (bahasa
 * Inggris, tanpa teks merek di dalam karya). Pemilik, 2 Des 2026: „total Galery Mahakarya Alquran ada 31 Canvas, 1 Canvas
 * berisi 30 Juz, 30 canvas lainya berisi setiap juz“ · „bisa di filter per ayat, perjuz dll“ (di OpenSea: trait Juz & Surah;
 * di dalam kanvas: cari juz → surah → ayat).
 *
 * VERSI 2 (pemilik, 2 Des 2026: „Alquranul karim harganya rubah dar, klo bisa supply nya rubah, supply nya 10 semua,
 * harganya $100k-$250k, harga mengikuti warna premium, yg 30 Juz Supply 5 harga $500k, semuanya bisa di tawar“ · „Ga apa2
 * pake gas baru klo saldonya cukup“). Kontrak v1 (0x62e6…1549: edisi 1–10, $10k–$250k menurut edisi) sudah tercetak dan
 * suplainya tidak bisa diubah (AxtoKanvas.mintBatch hanya sekali per id) → kontrak v2 baru: 10 eksemplar per juz dan 5
 * eksemplar kanvas 30 juz; listing v1 dibatalkan lebih dulu agar harga lama tidak bisa dibeli lagi.
 *
 * Galeri Al-Qur'an: token 1–30 = kanvas Juz 1–30 (`juz-N.html`), token 31 = kanvas 30 juz (`index.html`).
 */
export const PEMILIK = '0xc619ed31ee18543431479895ff0c137b1934a94b';
export const VERSI = 2;
export const EDISI_JUZ = 10; // „supply nya 10 semua“
export const KANVAS_LENGKAP = { id: 31, edisi: 5, usd: 500_000 }; // „yg 30 Juz Supply 5 harga $500k“
// harus sama dengan app.js kanvas: palet = (juz-1) % 10, varian = floor((juz-1)/10), adegan = (palet + varian*3) % 10,
// bingkai = (palet + varian) % 3
const PALET = ['Emerald', 'Lapis Lazuli', 'Rose Dawn', 'Sapphire Night', 'Turquoise', 'Amethyst', 'Ivory Marble', 'Golden Sand', 'Pomegranate', 'Midnight Teal'];
const ADEGAN = ['Fireflies', 'Starry Night', 'Rose Petals', 'Galaxy', 'Ocean Light', 'Aurora', 'Mihrab Light', 'Sunrise', 'Lanterns', 'Rain of Light'];
const BINGKAI = ['Pearl Band', 'Gilded Chain', 'Double Pearl Band'];
export const suasana = (j) => { const k = j - 1; const p = k % 10; const v = Math.floor(k / 10); return { mood: PALET[p], scene: ADEGAN[(p + v * 3) % 10], border: BINGKAI[(p + v) % 3] }; };
// „harga mengikuti warna premium“ ($100k–$250k per eksemplar): urutan pigmen termahal iluminasi mushaf klasik — emas,
// lapis lazuli (ultramarin), lalu batu permata (zamrud, nilam, delima, kecubung, pirus), lalu warna lembut.
export const HARGA_WARNA = {
  'Golden Sand': 250_000,
  'Lapis Lazuli': 225_000,
  Emerald: 200_000,
  'Sapphire Night': 185_000,
  Pomegranate: 170_000,
  Amethyst: 155_000,
  Turquoise: 140_000,
  'Midnight Teal': 125_000,
  'Ivory Marble': 110_000,
  'Rose Dawn': 100_000,
};
export const hargaJuz = (j) => HARGA_WARNA[suasana(j).mood];

export const GALERI = {
  quran: {
    nama: "Al-Qur'an Al-Karim — The Living Illuminated Mushaf",
    simbol: 'QURAN',
    folder: 'kanvas-quran',
    deskripsi: "Thirty-one living canvases of the Holy Qur'an: one canvas holding all 30 juz and one canvas for each juz. Every page of the 15-line Madinah mushaf (Hafs 'an 'Asim, King Fahd Complex text) is set in a gilded, illuminated frame whose jewel colours, borders, girih patterns and living backgrounds change with every juz — fireflies, falling stars, rose petals, aurora, lanterns and light. Every verse can be heard from 149 reciters of the world, verse by verse, streamed from public Qur'an audio CDNs; 17 translations and tafsir in 14 languages; a verse pointer that follows the recitation; search and filter by juz, surah or verse. No watermark and no branding inside the artwork. Editions of 10 for every juz and 5 for the complete mushaf, priced by the jewel colour of each canvas; creator fee 2.5%. Open to offers.",
  },
};

/** Ringkasan juz dari meta mushaf (worker/public/quran/meta.json): rentang ayat, surah, halaman, jumlah ayat. */
export function ringkasJuz(meta, j) {
  const kum = [];
  let n = 0;
  for (const s of meta.surah) { kum.push(n); n += s.ayat; }
  const global = (key) => { const [s, a] = key.split(':').map(Number); return kum[s - 1] + a; };
  const awal = meta.juz[j - 1].mulai;
  const [as, aa] = awal.split(':').map(Number);
  let akhir;
  if (j === 30) akhir = '114:6';
  else { const [s, a] = meta.juz[j].mulai.split(':').map(Number); akhir = a > 1 ? `${s}:${a - 1}` : `${s - 1}:${meta.surah[s - 2].ayat}`; }
  const [es, ea] = akhir.split(':').map(Number);
  const halAwal = meta.juz[j - 1].hal;
  const halAkhir = j < 30 ? meta.juz[j].hal - 1 : 604;
  const surah = [];
  for (let s = as; s <= es; s += 1) surah.push(meta.surah[s - 1]);
  return { awal, akhir, as, aa, es, ea, surah, halAwal, halAkhir, halaman: halAkhir - halAwal + 1, ayat: global(akhir) - global(awal) + 1 };
}

/**
 * Naik versi kontrak galeri (cfg R2 `cfg/galeri-<nama>.json`): kontrak lama dicatat di cfg.lama (alamat, token, listing —
 * penerbit membatalkan listing lamanya lebih dulu) lalu medan kontrak dikosongkan → penerbit men-deploy kontrak baru.
 * Media IPFS (kanvas & sampul) dipakai ulang; metadata dibuat ulang. Mengembalikan true bila versi naik.
 */
export function naikVersi(cfg, versi = VERSI, at = new Date().toISOString()) {
  if ((cfg.versi ?? 1) >= versi) return false;
  if (cfg.address) cfg.lama = [...(cfg.lama ?? []), { versi: cfg.versi ?? 1, address: cfg.address, cidMeta: cfg.cidMeta ?? null, token: cfg.token ?? [], listing: cfg.listing ?? {}, at }];
  for (const k of ['address', 'deployTx', 'calonAddress', 'deployedAt', 'minted', 'listing', 'menungguIndeks', 'cidMeta', 'sidikMeta']) delete cfg[k];
  cfg.versi = versi;
  return true;
}

/** Daftar token galeri Al-Qur'an: { id, juz (0 = lengkap), edisi, usd, halaman: berkas kanvas, sampul } */
export function tokenQuran() {
  const t = [];
  for (let j = 1; j <= 30; j += 1) t.push({ id: j, juz: j, edisi: EDISI_JUZ, usd: hargaJuz(j), halaman: `juz-${j}.html`, sampul: `sampul/${j}.jpg`, render: `juz-${j}.html?sampul=1` });
  t.push({ ...KANVAS_LENGKAP, juz: 0, halaman: 'index.html', sampul: `sampul/${KANVAS_LENGKAP.id}.jpg`, render: 'index.html?sampul=1' });
  return t;
}

const num = (trait_type, value) => ({ display_type: 'number', trait_type, value });
/** Metadata OpenSea satu token (bahasa Inggris). cidMedia = folder kanvas+sampul di IPFS. */
export function metadataQuran(meta, t, cidMedia, jumlahQari = 149, jumlahTerjemah = 17) {
  const dasar = `ipfs://${cidMedia}/`;
  const bersama = [num('Reciters', jumlahQari), num('Translations', jumlahTerjemah), num('Edition Size', t.edisi)];
  if (!t.juz) {
    return {
      name: "Al-Qur'an — The Complete Mushaf (30 Juz)",
      description: `The complete Holy Qur'an in one living canvas: all 30 juz, 114 surahs, 6,236 verses on 604 gilded pages of the 15-line Madinah mushaf, opening with an illuminated frontispiece and an index of the 30 juz. The jewel colours, borders, girih patterns and living backgrounds change with every juz as you turn the pages. Every verse can be heard from ${jumlahQari} reciters of the world, verse by verse, with ${jumlahTerjemah} translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by juz, surah or verse. Edition of ${t.edisi}. Creator fee 2.5%. Open to offers.`,
      image: `${dasar}${t.sampul}`,
      animation_url: `${dasar}${t.halaman}`,
      attributes: [
        { trait_type: 'Gallery', value: "Al-Qur'an" },
        { trait_type: 'Canvas', value: 'Complete Mushaf' },
        { trait_type: 'Juz', value: 'All 30 Juz' },
        { trait_type: 'Mood', value: 'All 30 Moods' },
        num('Surahs', 114), num('Pages', 604), num('Verses', 6236),
        ...bersama,
      ],
    };
  }
  const r = ringkasJuz(meta, t.juz);
  const s = suasana(t.juz);
  const rentang = `${meta.surah[r.as - 1].lt} ${r.aa} – ${meta.surah[r.es - 1].lt} ${r.ea}`;
  return {
    name: `Al-Qur'an — Juz ${t.juz} · ${rentang}`,
    description: `Juz ${t.juz} of the Holy Qur'an as a living illuminated mushaf: ${rentang}, ${r.ayat} verses on ${r.halaman} gilded pages (pages ${r.halAwal}–${r.halAkhir} of the 15-line Madinah mushaf), opening with an illuminated frontispiece. Mood: ${s.mood}, with a living ${s.scene.toLowerCase()} background and a ${s.border.toLowerCase()} border. Every verse can be heard from ${jumlahQari} reciters of the world, verse by verse, with ${jumlahTerjemah} translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by surah or verse. Edition of ${t.edisi}. Creator fee 2.5%. Open to offers.`,
    image: `${dasar}${t.sampul}`,
    animation_url: `${dasar}${t.halaman}`,
    attributes: [
      { trait_type: 'Gallery', value: "Al-Qur'an" },
      { trait_type: 'Canvas', value: 'Juz' },
      { trait_type: 'Juz', value: `Juz ${String(t.juz).padStart(2, '0')}` },
      ...r.surah.map((x) => ({ trait_type: 'Surah', value: `${String(x.n).padStart(3, '0')} ${x.lt}` })),
      { trait_type: 'Mood', value: s.mood },
      { trait_type: 'Living Scene', value: s.scene },
      { trait_type: 'Border', value: s.border },
      num('Surahs', r.surah.length), num('Pages', r.halaman), num('Verses', r.ayat),
      ...bersama,
    ],
  };
}

/** Metadata koleksi (contractURI). */
export function koleksiQuran(cidMedia) {
  const g = GALERI.quran;
  return { name: g.nama, description: g.deskripsi, image: `ipfs://${cidMedia}/sampul/${KANVAS_LENGKAP.id}.jpg`, banner_image: `ipfs://${cidMedia}/sampul/1.jpg`, seller_fee_basis_points: 250, fee_recipient: PEMILIK };
}
