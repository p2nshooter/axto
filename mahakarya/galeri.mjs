/**
 * Galeri kanvas Mahakarya (kontrak edisi ERC-1155 `AxtoKanvas`) — definisi token, edisi, harga & metadata OpenSea (bahasa
 * Inggris, tanpa teks merek di dalam karya). Pemilik, 2 Des 2026: „total Galery Mahakarya Alquran ada 31 Canvas, 1 Canvas
 * berisi 30 Juz, 30 canvas lainya berisi setiap juz“ · „bisa di filter per ayat, perjuz dll“ (di OpenSea: trait Juz & Surah;
 * di dalam kanvas: cari juz → surah → ayat).
 *
 * VERSI 2. Kontrak v1 (0x62e6…1549: edisi 1–10, $10k–$250k menurut edisi) sudah tercetak dan suplainya tidak bisa diubah
 * (AxtoKanvas.mintBatch hanya sekali per id) → kontrak v2 baru; listing v1 dibatalkan lebih dulu agar harga lama tidak bisa
 * dibeli lagi (pemilik, 2 Des 2026: „Ga apa2 pake gas baru klo saldonya cukup“). Syarat v2 berganti sebelum v2 di-deploy:
 *  - 2 Des: „supply nya 10 semua, harganya $100k-$250k, harga mengikuti warna premium, yg 30 Juz Supply 5 harga $500k,
 *    semuanya bisa di tawar“ — DIGANTI;
 *  - 3 Des: „Alquran jadiin listing biasa aja“ (harga tetap, tanpa tawaran) dan „Supply alquran juga di bikin 10000/10000
 *    harga $1000“ (sama seperti kitab: „$1k aja per jilid“) — suplai BERLAKU: 31 kanvas (30 juz + kanvas 30 juz) masing-masing
 *    10.000 eksemplar, seluruhnya dijual; harga $1.000 DIGANTI;
 *  - 3 Des (terbaru): „Harganya di rubah jadi $100, untuk yg 30 juz harganya $250, klo kitab & hadits harganya $100 jg.“ —
 *    BERLAKU: kanvas Juz 1–30 $100, kanvas 30 juz (token 31) $250 per eksemplar; kitab & hadits $100 per eksemplar.
 *
 * Galeri Al-Qur'an: token 1–30 = kanvas Juz 1–30 (`juz-N.html`), token 31 = kanvas 30 juz (`index.html`).
 */
export const PEMILIK = '0xc619ed31ee18543431479895ff0c137b1934a94b';
export const VERSI = 2;
export const EDISI = 10_000; // „Supply alquran juga di bikin 10000/10000“ — setiap kanvas, seluruhnya dijual
export const HARGA_USD = 100; // „Harganya di rubah jadi $100“ — per eksemplar kanvas Juz 1–30, harga tetap
export const HARGA_30_JUZ_USD = 250; // „untuk yg 30 juz harganya $250“ — kanvas 30 juz (token 31)
export const HARGA_KITAB_USD = 100; // „klo kitab & hadits harganya $100 jg“ — per eksemplar jilid kitab & hadits (galeri A8)
export const KANVAS_LENGKAP = { id: 31, edisi: EDISI, usd: HARGA_30_JUZ_USD };
// harus sama dengan app.js kanvas: palet = (juz-1) % 10, varian = floor((juz-1)/10), adegan = (palet + varian*3) % 10,
// bingkai = (palet + varian) % 3
const PALET = ['Emerald', 'Lapis Lazuli', 'Rose Dawn', 'Sapphire Night', 'Turquoise', 'Amethyst', 'Ivory Marble', 'Golden Sand', 'Pomegranate', 'Midnight Teal'];
const ADEGAN = ['Fireflies', 'Starry Night', 'Rose Petals', 'Galaxy', 'Ocean Light', 'Aurora', 'Mihrab Light', 'Sunrise', 'Lanterns', 'Rain of Light'];
const BINGKAI = ['Pearl Band', 'Gilded Chain', 'Double Pearl Band'];
export const suasana = (j) => { const k = j - 1; const p = k % 10; const v = Math.floor(k / 10); return { mood: PALET[p], scene: ADEGAN[(p + v * 3) % 10], border: BINGKAI[(p + v) % 3] }; };

export const GALERI = {
  quran: {
    nama: "Al-Qur'an Al-Karim — The Living Illuminated Mushaf",
    simbol: 'QURAN',
    folder: 'kanvas-quran',
    deskripsi: "Thirty-one living canvases of the Holy Qur'an: one canvas holding all 30 juz and one canvas for each juz. Every page of the 15-line Madinah mushaf (Hafs 'an 'Asim, King Fahd Complex text) is set in a gilded, illuminated frame whose jewel colours, borders, girih patterns and living backgrounds change with every juz — fireflies, falling stars, rose petals, aurora, lanterns and light. Every verse can be heard from 149 reciters of the world, verse by verse, streamed from public Qur'an audio CDNs; 17 translations and tafsir in 14 languages; a verse pointer that follows the recitation; search and filter by juz, surah or verse. No watermark and no branding inside the artwork. Every canvas is an edition of 10,000 at one fixed price; creator fee 2.5%.",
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

/** Daftar token galeri Al-Qur'an: { id, juz (0 = lengkap), edisi, usd per eksemplar, halaman: berkas kanvas, sampul } */
export function tokenQuran() {
  const t = [];
  for (let j = 1; j <= 30; j += 1) t.push({ id: j, juz: j, edisi: EDISI, usd: HARGA_USD, halaman: `juz-${j}.html`, sampul: `sampul/${j}.jpg`, render: `juz-${j}.html?sampul=1` });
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
      description: `The complete Holy Qur'an in one living canvas: all 30 juz, 114 surahs, 6,236 verses on 604 gilded pages of the 15-line Madinah mushaf, opening with an illuminated frontispiece and an index of the 30 juz. The jewel colours, borders, girih patterns and living backgrounds change with every juz as you turn the pages. Every verse can be heard from ${jumlahQari} reciters of the world, verse by verse, with ${jumlahTerjemah} translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by juz, surah or verse. Edition of ${t.edisi.toLocaleString('en-US')} at one fixed price. Creator fee 2.5%.`,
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
    description: `Juz ${t.juz} of the Holy Qur'an as a living illuminated mushaf: ${rentang}, ${r.ayat} verses on ${r.halaman} gilded pages (pages ${r.halAwal}–${r.halAkhir} of the 15-line Madinah mushaf), opening with an illuminated frontispiece. Mood: ${s.mood}, with a living ${s.scene.toLowerCase()} background and a ${s.border.toLowerCase()} border. Every verse can be heard from ${jumlahQari} reciters of the world, verse by verse, with ${jumlahTerjemah} translations and tafsir in 14 languages, a verse pointer that follows the recitation, and search by surah or verse. Edition of ${t.edisi.toLocaleString('en-US')} at one fixed price. Creator fee 2.5%.`,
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
