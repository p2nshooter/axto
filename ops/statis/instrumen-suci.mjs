/**
 * The Sacred Instruments as a gallery: six instruments, each in 100 styles, every style one work (edition of 10).
 * The live player is mahakarya/instrumen, served at /instrumen/main/?alat=…&gaya=…; the style formula below is the same
 * as inti.js (layout = (n-1)%10, atmosphere = floor((n-1)/10), palette and typeface drawn from both and the instrument).
 */
export const ALAT_SUCI = [
  { k: 'jam', ar: 'ساعة النور', koleksi: ['Jam Cahaya', 'Chronos of Light'], fungsi: ['Jam Salat', 'Prayer Clock'],
    desk: ['Jam salat yang hidup: waktu salat kota Anda menit demi menit, kalender Hijriah, dan pengingat suara sebelum setiap waktu tiba.', 'A living prayer clock: your city’s prayer times minute by minute, the Hijri calendar, and a spoken reminder before every prayer.'] },
  { k: 'adzan', ar: 'نداء الصلوات الخمس', koleksi: ['Seruan Lima Waktu', 'The Fivefold Call'], fungsi: ['Jadwal Salat & Adzan', 'Prayer Times & Adhan'],
    desk: ['Jadwal salat lima waktu untuk setiap negara, dihitung dengan metode otoritas setempat, dan adzan yang berkumandang tepat pada waktunya.', 'The five daily prayers for every country, calculated with each national authority’s method, and the adhan sounding right on time.'] },
  { k: 'ramadan', ar: 'ترقّب الهلال', koleksi: ['Menanti Hilal', 'Awaiting the Crescent'], fungsi: ['Ramadan & Imsakiyah', 'Ramadan & Imsakiyah'],
    desk: ['Hitungan mundur menuju Ramadan dan hari besar Islam terdekat, lengkap dengan imsakiyah sebulan penuh untuk kota Anda.', 'A countdown to Ramadan and the nearest Islamic holy day, with a full month of imsakiyah for your city.'] },
  { k: 'kiblat', ar: 'بوصلة البيت الحرام', koleksi: ['Kompas Baitullah', 'Compass of the Sacred House'], fungsi: ['Arah Kiblat', 'Qibla Direction'],
    desk: ['Arah Ka’bah dari tempat Anda berdiri, dengan sudut dan jarak ke Makkah — mengikuti kompas ponsel bila tersedia.', 'The direction of the Ka’bah from where you stand, with the bearing and distance to Makkah — following the phone’s compass where there is one.'] },
  { k: 'radio', ar: 'أمواج التلاوة', koleksi: ['Gelombang Tilawah', 'Waves of Recitation'], fungsi: ["Radio Al-Qur'an", "Qur'an Radio"],
    desk: ["Radio Al-Qur'an yang tidak pernah berhenti: tilawah para qari pilihan dari berbagai negeri, dalam bingkai yang terus bernapas.", "A Qur'an radio that never stops: recitation by chosen reciters from many lands, in a frame that keeps breathing."] },
  { k: 'tasbih', ar: 'سبحة النور', koleksi: ['Tasbih Cahaya', 'Beads of Light'], fungsi: ['Tasbih Digital', 'Dhikr Counter'],
    desk: ['Tasbih yang hidup: setiap sentuhan menggeser satu butir dengan bunyi lembut, setiap 33 dzikir disambut denting lonceng — dzikir setelah salat, istighfar, shalawat dan tahlil, tercatat setiap hari.', 'A living rosary: every touch moves one bead with a soft sound, and every 33 are met by a bell — the dhikr after prayer, istighfar, salawat and tahlil, counted day by day.'] },
];

export const TATA = [['Medalion', 'Medallion'], ['Mihrab', 'Mihrab'], ['Diptik', 'Diptych'], ['Cakrawala', 'Horizon'], ['Bintang Delapan', 'Octagram'], ['Lini Waktu', 'Timeline'], ['Lentera', 'Lantern'], ['Mozaik', 'Mosaic'], ['Orbit', 'Orbit'], ['Monolit', 'Monolith']];
export const SUASANA = [['Senja Gurun', 'Desert Dusk'], ['Malam Berbintang', 'Starlit Night'], ['Arabes', 'Arabesque'], ['Samudra Cahaya', 'Ocean of Light'], ['Taman Kelopak', 'Petal Garden'], ['Aurora', 'Aurora'], ['Marmer Emas', 'Gold Marble'], ['Bokeh Lentera', 'Lantern Bokeh'], ['Tinta Kaligrafi', 'Calligraphic Ink'], ['Langit Hidup', 'Living Sky']];
export const WARNA = [['Emas', 'Gold'], ['Zamrud', 'Emerald'], ['Safir', 'Sapphire'], ['Delima', 'Ruby'], ['Gading', 'Ivory'], ['Pirus', 'Turquoise'], ['Kecubung', 'Amethyst'], ['Tembaga', 'Copper'], ['Giok', 'Jade'], ['Mawar', 'Rose'], ['Perak', 'Silver'], ['Pasir', 'Sand']];
export const HURUF = [['Klasik', 'Classic'], ['Prasasti', 'Inscription'], ['Modern', 'Modern'], ['Kolonade', 'Colonnade']];
// the grounds of the ten atmospheres and the twelve palettes (mahakarya/instrumen/gaya.css), for the cards' posters
const LATAR = [['#24143a', '#a64b3c', '#e9a65e'], ['#040716', '#18204a', '#2b3570'], ['#0c1b1a', '#122b28', '#1c3d38'], ['#03202e', '#0b5a68', '#1aa0a6'], ['#fbf4ea', '#f0e0d0', '#e8cfc0'], ['#020713', '#081a29', '#0f2c3d'], ['#f9f6f0', '#ede6d8', '#ddd3c1'], ['#170a05', '#3a170b', '#5a2610'], ['#f7f1e4', '#efe6d3', '#e2d5bc'], ['#0b1030', '#2a3a70', '#d9a070']];
const PALET = ['#d4af37', '#2fae7a', '#4a86e0', '#c8435b', '#cbbf9f', '#2bb3b1', '#9466d1', '#c47a3a', '#5f9f71', '#d79a8a', '#aebac6', '#cfae72'];

// price per NFT set by the owner, 8 Dec 2026
export const INSTRUMEN = { gaya: 100, supply: 10, harga: 10000, bahasa: 16 };
export const INSTRUMEN_KARYA = ALAT_SUCI.length * INSTRUMEN.gaya;
export const INSTRUMEN_NFT = INSTRUMEN_KARYA * INSTRUMEN.supply;

/** one style of one instrument, exactly as the player draws it */
export function gayaAlat(k, g) {
  const ai = ALAT_SUCI.findIndex((a) => a.k === k);
  const t = (g - 1) % 10, s = Math.floor((g - 1) / 10);
  const w = (t * 5 + s * 7 + ai * 3) % 12, h = (t * 3 + s + ai) % 4;
  return { ai, tata: TATA[t], suasana: SUASANA[s], warna: WARNA[w], huruf: HURUF[h], latar: LATAR[s], p: PALET[w], terang: s === 4 || s === 6 || s === 8 };
}

export const no3 = (g) => String(g).padStart(3, '0');
