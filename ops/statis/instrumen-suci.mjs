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
export const WARNA = [['Onyx & Emas', 'Onyx & Gold'], ['Nila & Emas', 'Indigo & Gold'], ['Safir & Emas', 'Sapphire & Gold'], ['Delima & Sampanye', 'Ruby & Champagne'], ['Gading & Emas', 'Ivory & Gold'], ['Lazuardi & Pirus', 'Lapis & Turquoise'], ['Kecubung & Perak', 'Amethyst & Silver'], ['Burgundi & Emas Mawar', 'Burgundy & Rose Gold'], ['Obsidian & Mutiara', 'Obsidian & Pearl'], ['Magenta & Perak Mawar', 'Magenta & Rose Silver'], ['Malam & Tembaga', 'Midnight & Copper'], ['Zamrud & Emas', 'Emerald & Gold']];
export const HURUF = [['Klasik', 'Classic'], ['Prasasti', 'Inscription'], ['Modern', 'Modern'], ['Kolonade', 'Colonnade']];
// the twelve jewel palettes of mahakarya/instrumen/gaya.css (.warna-N): ground colours and metal, for the cards' posters
const LATAR = [['#060504', '#17120a', '#3a2c12'], ['#0b0522', '#241158', '#4b2aa8'], ['#01081f', '#08215f', '#1849b0'], ['#190208', '#4d0a1d', '#95193a'], ['#120c07', '#2a1d12', '#5a4029'], ['#020a28', '#0a2878', '#1d55c8'], ['#12041f', '#36105e', '#7030b8'], ['#150409', '#3e0e1e', '#7e2343'], ['#030508', '#101722', '#2a3647'], ['#18031a', '#4a0b4a', '#8f1d82'], ['#040a1c', '#0f2148', '#23407e'], ['#01130c', '#054230', '#0d7c58']];
const PALET = ['#e2b955', '#f1c75b', '#e9c25e', '#f3d29a', '#f1e2c0', '#4fe3d2', '#e4e0f2', '#f2b39f', '#f0e9e1', '#f7c6e6', '#e58c52', '#ecc764'];
// the ivory palette turns light on the arabesque, petal garden and marble atmospheres
const TERANG = { latar: ['#fbf6ea', '#efe2c4', '#d8bd84'], p: '#9a7320' };
const terang = (w, s) => w === 4 && [2, 4, 6].includes(s);

// price per NFT set by the owner, 8 Dec 2026
export const INSTRUMEN = { gaya: 100, supply: 10, harga: 10000, bahasa: 16 };
export const INSTRUMEN_KARYA = ALAT_SUCI.length * INSTRUMEN.gaya;
export const INSTRUMEN_NFT = INSTRUMEN_KARYA * INSTRUMEN.supply;

/** one style of one instrument, exactly as the player draws it */
export function gayaAlat(k, g) {
  const ai = ALAT_SUCI.findIndex((a) => a.k === k);
  const t = (g - 1) % 10, s = Math.floor((g - 1) / 10);
  const w = (t * 5 + s * 7 + ai * 3) % 12, h = (t * 3 + s + ai) % 4;
  const cerah = terang(w, s);
  return { ai, tata: TATA[t], suasana: SUASANA[s], warna: WARNA[w], huruf: HURUF[h], latar: cerah ? TERANG.latar : LATAR[w], p: cerah ? TERANG.p : PALET[w], terang: cerah };
}

export const no3 = (g) => String(g).padStart(3, '0');
