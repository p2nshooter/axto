/**
 * MAHAKARYA AXTO — 50 karya 1/1 (pemilik, 29–30 Nov 2026):
 *   „50 mahakarya 100rb NFT foto animasi interaktif dalam 1 canvas … supply setiap mahakarya hanya satu, dengan harga $1M,
 *    pastikan auto listing selama 6 bulan … Judul 50 mahakarya tolong di buatkan … gunakan jaringan yg mendekati gratis“ ·
 *   „Bikin jg 50 mahakarya untuk di axto.io, harga sama dengan yg di opensea“ · „NFT MAHAKARYA Pisahkan menu nya husus dan
 *    Tampilkan di homepage utama“ · „Gunakan api key anthropic untuk bikin engine NFT MAHAKARYA dulu“ · „Pastikan tidak ada yg
 *    sama“.
 *
 * Satu mahakarya = satu kanvas berisi 100.000 petak (400 × 250). Dari jauh petak-petak membentuk satu lukisan besar (fungsi
 * `makro`, warna dasar tiap petak); dari dekat setiap petak adalah karya mini beranimasi sendiri (fungsi `mikro`). Kamera
 * menyelam otomatis dan berurutan dari petak ke petak; penonton bisa berhenti, memperbesar, menggeser dan menyelam sendiri.
 * Kedua fungsi seni ditulis oleh mesin Claude per karya (mahakarya/produksi.mjs) lalu lolos pemeriksa mutu; modul ini
 * berisi judul, aturan keamanan kode, pustaka bantu bersama, dan cangkang pemutar — dipakai worker, mesin produksi & tes.
 */

import { KARYA_BARU, KELUARGA_BARU, SUARA_SERI } from './mahakarya-seri.js';

export const COLS = 400;
export const ROWS = 250;
export const PETAK = COLS * ROWS; // 100.000
export const JUMLAH = 50;
/** Harga seri I semula (dipakai tes lama); harga berlaku per seri ada di SERI[s].harga — lihat hargaSeri(). */
export const HARGA_USD = 1_000_000;
export const LIST_HARI = 180;

/** 10 tema koleksi (pemilik, 29 Nov 2026) × 5 karya. */
export const TEMA = [
  { key: 'living-art', en: 'Living Digital Art', id: 'Seni Digital Hidup', arah: 'flowing generative light, organic motion, luminous gradients that seem alive' },
  { key: 'sculpture', en: '3D Sculptures', id: 'Patung 3D', arah: 'volumetric forms with shading and specular light, rotating faceted solids, carved depth' },
  { key: 'planet', en: 'Living Planet', id: 'Planet Hidup', arah: 'nature, oceans, forests, skies and creatures of Earth rendered as a breathing ecosystem' },
  { key: 'timepiece', en: 'Digital Timepieces', id: 'Penunjuk Waktu Digital', arah: 'clock faces, orbits, gears, sundials and pendulums — time made visible (no numerals or letters)' },
  { key: 'stamp', en: 'Postage Stamps', id: 'Prangko', arah: 'miniature engraved stamp vignettes with perforated edges, guilloché, postmark rings (no letters or numerals)' },
  { key: 'mythic', en: 'Mythical Creatures', id: 'Makhluk Mitos', arah: 'legendary creatures — wings, scales, flames, silhouettes in motion' },
  { key: 'calligraphy', en: 'Islamic Calligraphy', id: 'Kaligrafi Islam', arah: 'Islamic geometric art: girih stars, arabesque vines, muqarnas, Kufic-like square ornament (pure ornament — never real letters or words)' },
  { key: 'cyberpunk', en: 'Cyberpunk Cities', id: 'Kota Cyberpunk', arah: 'neon skylines, rain, holograms, glowing windows, circuitry at night' },
  { key: 'surreal', en: 'Surreal Worlds', id: 'Dunia Surealis', arah: 'dreamlike impossible scenes — floating seas, melting horizons, mirrored moons' },
  { key: 'historical', en: 'Historical Art', id: 'Seni Bersejarah', arah: 'mosaics, temple reliefs, illuminated manuscripts, silk-road ornament, batik and heritage motifs' },
];

/** Judul 50 mahakarya (dibuat sekali, tidak berubah — urutan = nomor token 1–50). */
export const JUDUL = [
  ['Breath of a Hundred Thousand Colors', 'Napas Seratus Ribu Warna'],
  ['The Garden That Paints Itself', 'Taman yang Melukis Dirinya'],
  ['Aurora of Living Pixels', 'Aurora Piksel Hidup'],
  ['Symphony of Flowing Light', 'Simfoni Cahaya Mengalir'],
  ['Endless Bloom', 'Mekar Tanpa Akhir'],
  ['Monument of Folded Light', 'Monumen Cahaya Terlipat'],
  ['Crystal Colossus', 'Kolosus Kristal'],
  ['The Marble Tide', 'Pasang Marmer'],
  ['Bronze Constellation', 'Rasi Perunggu'],
  ['Glass Cathedral of Echoes', 'Katedral Kaca Gema'],
  ['Heartbeat of the Coral Sea', 'Detak Jantung Laut Karang'],
  ['Rainforest at First Light', 'Hutan Hujan di Cahaya Pertama'],
  ['Migration of the Northern Skies', 'Migrasi Langit Utara'],
  ['Volcano Dreams in Emerald', 'Mimpi Gunung Api Zamrud'],
  ['The Breathing Archipelago', 'Nusantara yang Bernapas'],
  ['A Hundred Thousand Seconds', 'Seratus Ribu Detik'],
  ['The Orrery of Hours', 'Orrery Sang Waktu'],
  ['Clockwork Galaxy', 'Galaksi Jarum Jam'],
  ['Sundial of Infinite Noon', 'Jam Matahari Siang Abadi'],
  ['Pendulum of Tides', 'Bandul Pasang Surut'],
  ['Letters from a Hundred Thousand Harbors', 'Surat dari Seratus Ribu Pelabuhan'],
  ['The Grand Philatelic Atlas', 'Atlas Agung Filateli'],
  ['Airmail Over the Equator', 'Pos Udara di Atas Khatulistiwa'],
  ['Perforated Dawn', 'Fajar Berperforasi'],
  ['The Unsent Collection', 'Koleksi yang Tak Terkirim'],
  ['Garuda Ascending', 'Garuda Membumbung'],
  ['The Dragon of Silk Rivers', 'Naga Sungai Sutra'],
  ['Phoenix of a Hundred Thousand Embers', 'Phoenix Seratus Ribu Bara'],
  ['Leviathan Beneath the Lanterns', 'Leviathan di Bawah Lentera'],
  ['Qilin in the Moon Orchard', 'Qilin di Kebun Bulan'],
  ['Arabesque of Endless Light', 'Arabes Cahaya Tanpa Batas'],
  ['Kufic Garden of Stars', 'Taman Bintang Kufi'],
  ['Mihrab of Turquoise Dawn', 'Mihrab Fajar Pirus'],
  ['Geometry of Devotion', 'Geometri Pengabdian'],
  ['The Thousand Domes of Andalusia', 'Seribu Kubah Andalusia'],
  ['Neon Monsoon', 'Monsun Neon'],
  ['Skyline of a Hundred Thousand Windows', 'Cakrawala Seratus Ribu Jendela'],
  ['Midnight Circuit Metropolis', 'Metropolis Sirkuit Tengah Malam'],
  ['Rain on Chrome Avenue', 'Hujan di Jalan Krom'],
  ['Hologram Harbor', 'Pelabuhan Hologram'],
  ['Staircase to the Floating Sea', 'Tangga Menuju Laut Melayang'],
  ['The Clock That Dreamed of Clouds', 'Jam yang Memimpikan Awan'],
  ['Orchard of Glass Moons', 'Kebun Bulan Kaca'],
  ['Desert of Liquid Mirrors', 'Gurun Cermin Cair'],
  ['The Whale Who Swam Through Stars', 'Paus yang Berenang Menembus Bintang'],
  ['Borobudur at the Speed of Light', 'Borobudur dalam Kecepatan Cahaya'],
  ['Silk Road Mosaic', 'Mozaik Jalur Sutra'],
  ['Renaissance in a Hundred Thousand Fragments', 'Renaisans dalam Seratus Ribu Kepingan'],
  ['The Lost Library of Light', 'Perpustakaan Cahaya yang Hilang'],
  ['Spice Route Chronicle', 'Kronik Jalur Rempah'],
];

/**
 * SERI II — 50 mahakarya kendaraan (pemilik, 30 Nov 2026: „Bikin 50 lg mahakarya ke opensea … misal temanya pesawat berarti
 * ada 100rb pesawat berbeda dalam 1 canvas, kapal laut, mobil, motor dll tapi full animasi interaktif setiap gambarnya dan
 * bisa di zoom secara detail tanpa pecah … dan kasih suara nya sebagai mana mestinya. Suaranya bisa di stop dan play manual“).
 * Satu kanvas = 100.000 objek berbeda dari satu jenis kendaraan yang bersama-sama membentuk satu kendaraan raksasa.
 */
export const KELUARGA2 = {
  pesawat: { en: 'Aircraft', id: 'Pesawat Terbang' },
  rotor: { en: 'Rotorcraft', id: 'Wahana Baling-Baling' },
  udara: { en: 'Lighter than Air', id: 'Wahana Udara Ringan' },
  antariksa: { en: 'Space Craft', id: 'Wahana Antariksa' },
  kapal: { en: 'Sea Vessels', id: 'Kapal & Perahu' },
  mobil: { en: 'Road Vehicles', id: 'Kendaraan Jalan Raya' },
  roda2: { en: 'Two & Three Wheels', id: 'Roda Dua & Tiga' },
  rel: { en: 'Rail', id: 'Kereta Rel' },
};
/** [judul EN, judul ID, keluarga, varian, suara]. Urutan = nomor token 1–50 kontrak seri II. */
export const SUBJEK2 = [
  ['A Hundred Thousand Jetliners', 'Seratus Ribu Pesawat Jet', 'pesawat', 0, 'jet'],
  ['A Hundred Thousand Propeller Planes', 'Seratus Ribu Pesawat Baling-Baling', 'pesawat', 1, 'baling'],
  ['A Hundred Thousand Fighter Jets', 'Seratus Ribu Jet Tempur', 'pesawat', 2, 'jet'],
  ['A Hundred Thousand Gliders', 'Seratus Ribu Pesawat Layang', 'pesawat', 3, 'angin'],
  ['A Hundred Thousand Seaplanes', 'Seratus Ribu Pesawat Amfibi', 'pesawat', 4, 'baling'],
  ['A Hundred Thousand Helicopters', 'Seratus Ribu Helikopter', 'rotor', 0, 'rotor'],
  ['A Hundred Thousand Drones', 'Seratus Ribu Drone', 'rotor', 1, 'drone'],
  ['A Hundred Thousand Hot-Air Balloons', 'Seratus Ribu Balon Udara', 'udara', 0, 'balon'],
  ['A Hundred Thousand Airships', 'Seratus Ribu Kapal Udara', 'udara', 1, 'angin'],
  ['A Hundred Thousand Parachutes', 'Seratus Ribu Parasut', 'udara', 2, 'angin'],
  ['A Hundred Thousand Kites', 'Seratus Ribu Layang-Layang', 'udara', 3, 'angin'],
  ['A Hundred Thousand Rockets', 'Seratus Ribu Roket', 'antariksa', 0, 'roket'],
  ['A Hundred Thousand Flying Saucers', 'Seratus Ribu Piring Terbang', 'antariksa', 1, 'ufo'],
  ['A Hundred Thousand Satellites', 'Seratus Ribu Satelit', 'antariksa', 2, 'ufo'],
  ['A Hundred Thousand Space Shuttles', 'Seratus Ribu Pesawat Ulang-Alik', 'antariksa', 3, 'roket'],
  ['A Hundred Thousand Ocean Liners', 'Seratus Ribu Kapal Pesiar', 'kapal', 0, 'ombak'],
  ['A Hundred Thousand Cargo Ships', 'Seratus Ribu Kapal Kargo', 'kapal', 1, 'ombak'],
  ['A Hundred Thousand Pinisi Schooners', 'Seratus Ribu Kapal Pinisi', 'kapal', 2, 'layar'],
  ['A Hundred Thousand Speedboats', 'Seratus Ribu Perahu Cepat', 'kapal', 3, 'motor'],
  ['A Hundred Thousand Fishing Boats', 'Seratus Ribu Perahu Nelayan', 'kapal', 4, 'ombak'],
  ['A Hundred Thousand Ferries', 'Seratus Ribu Kapal Feri', 'kapal', 5, 'ombak'],
  ['A Hundred Thousand Tankers', 'Seratus Ribu Kapal Tanker', 'kapal', 6, 'ombak'],
  ['A Hundred Thousand Canoes', 'Seratus Ribu Kano', 'kapal', 7, 'kayuh'],
  ['A Hundred Thousand Gondolas', 'Seratus Ribu Gondola', 'kapal', 8, 'kayuh'],
  ['A Hundred Thousand Jet Skis', 'Seratus Ribu Jet Ski', 'kapal', 9, 'motor'],
  ['A Hundred Thousand Hovercraft', 'Seratus Ribu Hovercraft', 'kapal', 10, 'rotor'],
  ['A Hundred Thousand Submarines', 'Seratus Ribu Kapal Selam', 'kapal', 11, 'sonar'],
  ['A Hundred Thousand Sailing Yachts', 'Seratus Ribu Kapal Layar', 'kapal', 12, 'layar'],
  ['A Hundred Thousand Cars of Every Kind', 'Seratus Ribu Mobil Segala Jenis', 'mobil', 0, 'mesin'],
  ['A Hundred Thousand Race Cars', 'Seratus Ribu Mobil Balap', 'mobil', 1, 'balap'],
  ['A Hundred Thousand Vintage Cars', 'Seratus Ribu Mobil Klasik', 'mobil', 2, 'mesin'],
  ['A Hundred Thousand Taxis', 'Seratus Ribu Taksi', 'mobil', 3, 'mesin'],
  ['A Hundred Thousand Police Cars', 'Seratus Ribu Mobil Polisi', 'mobil', 4, 'sirene'],
  ['A Hundred Thousand Ambulances', 'Seratus Ribu Ambulans', 'mobil', 5, 'sirene'],
  ['A Hundred Thousand Buses', 'Seratus Ribu Bus', 'mobil', 6, 'diesel'],
  ['A Hundred Thousand Trucks', 'Seratus Ribu Truk', 'mobil', 7, 'diesel'],
  ['A Hundred Thousand Fire Engines', 'Seratus Ribu Mobil Pemadam', 'mobil', 8, 'sirene'],
  ['A Hundred Thousand Monster Trucks', 'Seratus Ribu Truk Monster', 'mobil', 9, 'balap'],
  ['A Hundred Thousand Tractors', 'Seratus Ribu Traktor', 'mobil', 10, 'diesel'],
  ['A Hundred Thousand Excavators', 'Seratus Ribu Ekskavator', 'mobil', 11, 'konstruksi'],
  ['A Hundred Thousand Bulldozers', 'Seratus Ribu Buldoser', 'mobil', 12, 'konstruksi'],
  ['A Hundred Thousand Motorcycles', 'Seratus Ribu Sepeda Motor', 'roda2', 0, 'motor'],
  ['A Hundred Thousand Scooters', 'Seratus Ribu Skuter', 'roda2', 1, 'motor'],
  ['A Hundred Thousand Bicycles', 'Seratus Ribu Sepeda', 'roda2', 2, 'sepeda'],
  ['A Hundred Thousand Becaks', 'Seratus Ribu Becak', 'roda2', 3, 'sepeda'],
  ['A Hundred Thousand Bajajs', 'Seratus Ribu Bajaj', 'roda2', 4, 'motor'],
  ['A Hundred Thousand Trains', 'Seratus Ribu Kereta Api', 'rel', 0, 'kereta'],
  ['A Hundred Thousand Steam Locomotives', 'Seratus Ribu Lokomotif Uap', 'rel', 1, 'uap'],
  ['A Hundred Thousand Bullet Trains', 'Seratus Ribu Kereta Cepat', 'rel', 2, 'kereta'],
  ['A Hundred Thousand Cable Cars', 'Seratus Ribu Kereta Gantung', 'rel', 3, 'angin'],
];
/**
 * Seri & harga (pemilik, 1 Des 2026: „Mahakarya yg sudah ada rubah saja harganya semua jadi $25k … 50 mahakarya lg di harga
 * $50k, 50 … $100k, 50 … $500k dan 50 … $1M“). Semua teks mahakarya berbahasa Inggris („gunakan bahasa Inggris semua nya“).
 */
export const SERI = {
  1: { jalur: 'mahakarya', kodeAwal: 'M', nama: 'AXTO Masterpieces I — Art & Nature', namaKontrak: 'AXTO Mahakarya', simbol: 'AXTOM', slug: { id: '', en: '' }, harga: 25_000, judul: 'Series I — Art & Nature' },
  2: { jalur: 'mahakarya2', kodeAwal: 'V', nama: 'AXTO Masterpieces II — Vehicles', simbol: 'AXTOM2', slug: { id: 'kendaraan', en: 'vehicles' }, harga: 50_000, judul: 'Series II — Vehicles' },
  3: { jalur: 'mahakarya3', kodeAwal: 'W', nama: 'AXTO Masterpieces III — Wild Earth', simbol: 'AXTOM3', slug: { id: 'wild-earth', en: 'wild-earth' }, harga: 100_000, judul: 'Series III — Wild Earth' },
  4: { jalur: 'mahakarya4', kodeAwal: 'O', nama: 'AXTO Masterpieces IV — Ocean Worlds', simbol: 'AXTOM4', slug: { id: 'ocean-worlds', en: 'ocean-worlds' }, harga: 500_000, judul: 'Series IV — Ocean Worlds' },
  5: { jalur: 'mahakarya5', kodeAwal: 'C', nama: 'AXTO Masterpieces V — Cosmos', simbol: 'AXTOM5', slug: { id: 'cosmos', en: 'cosmos' }, harga: 1_000_000, judul: 'Series V — Cosmos' },
  6: { jalur: 'mahakarya6', kodeAwal: 'F', nama: 'AXTO Masterpieces VI — Flagship & Odyssey', simbol: 'AXTOM6', slug: { id: 'odyssey', en: 'odyssey' }, harga: 500_000, judul: 'Series VI — Flagship & Odyssey' },
};
export const DAFTAR_SERI = [1, 2, 3, 4, 5, 6];
export const hargaSeri = (seri = 1) => SERI[seri]?.harga ?? SERI[1].harga;
/** Seri dari slug URL (/en/masterpieces/<slug>/n); null bila bukan slug seri. */
export const seriDariSlug = (slug) => DAFTAR_SERI.find((x) => slug && (SERI[x].slug.en === slug || SERI[x].slug.id === slug)) ?? null;

/** Data dasar mahakarya nomor n (1–50) seri 1 atau 2. */
export function mahakarya(n, seri = 1) {
  if (!Number.isInteger(n) || n < 1 || n > JUMLAH) return null;
  if (seri === 2) {
    const [en, id, kel, varian, suara] = SUBJEK2[n - 1];
    const f = KELUARGA2[kel];
    return { n, seri: 2, kode: `V${String(n).padStart(2, '0')}`, en, id, varian, suara, tema: { key: kel, en: f.en, id: f.id } };
  }
  if (KARYA_BARU[seri]) {
    const [en, adegan] = KARYA_BARU[seri][n - 1];
    const f = KELUARGA_BARU[seri][Math.floor((n - 1) / 10)];
    return { n, seri, kode: `${SERI[seri].kodeAwal}${String(n).padStart(2, '0')}`, en, id: en, adegan, suara: SUARA_SERI[seri], tema: { key: f.key, en: f.en, id: f.en } };
  }
  if (seri !== 1) return null;
  const tema = TEMA[Math.floor((n - 1) / 5)];
  const [en, id] = JUDUL[n - 1];
  return { n, seri: 1, kode: `M${String(n).padStart(2, '0')}`, en, id, tema, suara: null };
}
export const nomor = (n) => String(n).padStart(2, '0');

/**
 * Aturan keamanan kode seni buatan mesin. Kode berjalan di halaman ber-CSP `sandbox allow-scripts` (asal buram, tanpa cookie,
 * tanpa jaringan) — pemeriksaan ini lapisan kedua: hanya Math + pustaka bantu H, tanpa teks di karya (aturan pemilik:
 * tidak ada logo/label/tulisan), tanpa acak tak-tentu (setiap penonton melihat karya yang sama), tanpa loop tak berujung.
 */
const LARANG = [
  /\b(fetch|XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|ServiceWorker|import|require|eval|Function|AsyncFunction|Reflect|Proxy)\b/,
  /\b(window|document|globalThis|self|top|parent|frames|opener|location|navigator|history|localStorage|sessionStorage|indexedDB|caches|cookie|postMessage|crypto)\b/,
  /\b(setTimeout|setInterval|requestAnimationFrame|queueMicrotask|alert|prompt|confirm|debugger)\b/,
  /\b(constructor|prototype|__proto__|__defineGetter__|__lookupGetter__|arguments)\b/,
  /\b(fillText|strokeText|measureText|getImageData|putImageData|toDataURL|toBlob|drawImage|createPattern|createImageData|Image|Audio|Video|OffscreenCanvas)\b/,
  /\b(while|do|async|await|yield|class|new|this|with|delete|var)\b/,
  /\bMath\.random\b|\bDate\b|\bperformance\b|\bRegExp\b/,
  /\.canvas\b|\.filter\s*=|setTransform|resetTransform/,
  /for\s*\([^;)]*;\s*;/, // for (;;) tanpa syarat
  /<\/?\s*script|<!--|-->|\/\*|`/,
];

export function periksaKode(src, maks) {
  const s = String(src ?? '');
  if (!s.trim()) return 'kode kosong';
  if (s.length > maks) return `kode terlalu panjang (${s.length} > ${maks} karakter)`;
  for (const re of LARANG) { const m = s.match(re); if (m) return `token terlarang: ${m[0]}`; }
  if (/[^\x09\x0a\x0d\x20-\x7e]/.test(s)) return 'hanya karakter ASCII yang diizinkan';
  return null;
}
export const MAKS_MAKRO = 4500;
export const MAKS_MIKRO = 24000;

/**
 * Pustaka bantu bersama (H) — dipakai pemutar, pemeriksa mutu dan prompt mesin. Semua deterministik.
 *   H.hash(a,b) → [0,1) · H.rnd(k,j) acak tetap per petak · H.noise(x,y) · H.fbm(x,y,okt) · H.hsl(h,s,l) → [r,g,b]
 *   H.mix(a,b,t) · H.mixc(c1,c2,t) · H.clamp(x,a,b) · H.smooth(a,b,x) · H.rgb(c,a) → 'rgba(..)' · H.pal → palet [r,g,b][]
 *   H.TAU, H.PI · H.lum(c) → kecerahan 0–255
 */
export const BANTU = `(function(PAL){
"use strict";
function hash(a,b){var h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x632be5ab,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296;}
function rnd(k,j){return hash(k*7919+(j|0)*104729,(k>>>3)^(j|0)*31);}
function fade(t){return t*t*t*(t*(t*6-15)+10);}
function noise(x,y){var xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;var a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1);var u=fade(xf),v=fade(yf);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,y,o){o=o||4;var s=0,a=0.5,f=1,n=0;for(var i=0;i<o&&i<8;i++){s+=a*noise(x*f,y*f);n+=a;a*=0.5;f*=2.03;}return s/n;}
function hsl(h,s,l){h=((h%1)+1)%1;var q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;function c(t){t=((t%1)+1)%1;return t<1/6?p+(q-p)*6*t:t<0.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p;}return [Math.round(c(h+1/3)*255),Math.round(c(h)*255),Math.round(c(h-1/3)*255)];}
function mix(a,b,t){return a+(b-a)*t;}
function mixc(p,q,t){return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];}
function clamp(x,a,b){return x<a?a:x>b?b:x;}
function smooth(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
function rgb(c,a){return "rgba("+(c[0]|0)+","+(c[1]|0)+","+(c[2]|0)+","+(a==null?1:a)+")";}
function lum(c){return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];}
var pal=(PAL||[]).map(function(x){var n=parseInt(String(x).replace("#",""),16);return [(n>>16)&255,(n>>8)&255,n&255];});
if(!pal.length)pal=[[255,255,255]];
return Object.freeze({hash:hash,rnd:rnd,noise:noise,fbm:fbm,hsl:hsl,mix:mix,mixc:mixc,clamp:clamp,smooth:smooth,rgb:rgb,lum:lum,pal:Object.freeze(pal),TAU:Math.PI*2,PI:Math.PI});
})`;


/**
 * Mesin suara pemutar (seri II): bunyi disintesis Web Audio sesuai kendaraannya — tanpa berkas, tanpa jaringan.
 * Mati secara bawaan (aturan peramban & sopan santun); tombol 🔈 memutar/menghentikan. Makin dekat zoom, makin keras.
 */
export const SUARA_JS = `
var AC=null,M=null,NB=null,suaraOn=false,jadwal=[];
function nbuf(){var b=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;}
function noi(){var s=AC.createBufferSource();s.buffer=NB;s.loop=true;s.start();return s;}
function osc(t,f){var o=AC.createOscillator();o.type=t;o.frequency.value=f;o.start();return o;}
function gn(v){var g=AC.createGain();g.gain.value=v;return g;}
function fl(t,f,q){var b=AC.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q||0.8;return b;}
function lfo(p,r,d){var o=osc("sine",r),g=gn(d);o.connect(g);g.connect(p);}
function rantai(){var a=arguments;for(var i=0;i<a.length-1;i++)a[i].connect(a[i+1]);a[a.length-1].connect(M);}
function letup(tipe,f,dur,vol,q){if(!AC||AC.state!=="running")return;var t0=AC.currentTime,g=gn(0),src;
if(tipe==="noise"){src=AC.createBufferSource();src.buffer=NB;var b=fl("bandpass",f,q||1.2);src.connect(b);b.connect(g);}else{src=AC.createOscillator();src.type=tipe;src.frequency.value=f;src.connect(g);}
g.connect(M);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+Math.min(0.05,dur/4));g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);src.start(t0);src.stop(t0+dur+0.05);}
function ulang(fn,ms){jadwal.push(setInterval(function(){if(AC&&AC.state==="running")fn();},ms));}
var PRESET={
jet:function(){var n=noi(),b=fl("bandpass",900,0.6),g=gn(0.35);lfo(b.frequency,0.07,300);rantai(n,b,g);var r=osc("sine",55),g2=gn(0.22);rantai(r,g2);},
baling:function(){var o=osc("sawtooth",85),l=fl("lowpass",650),g=gn(0.18);lfo(g.gain,23,0.12);rantai(o,l,g);var n=noi(),b=fl("lowpass",300),g2=gn(0.12);rantai(n,b,g2);},
rotor:function(){var n=noi(),l=fl("lowpass",420),g=gn(0.25);lfo(g.gain,11,0.22);rantai(n,l,g);var o=osc("sawtooth",48),g2=gn(0.08);rantai(o,fl("lowpass",200),g2);},
drone:function(){var a=osc("sawtooth",412),b=osc("sawtooth",418),f=fl("bandpass",1200,1.5),g=gn(0.06);lfo(a.frequency,0.6,14);a.connect(f);b.connect(f);rantai(f,g);var n=noi(),g2=gn(0.05);rantai(n,fl("highpass",2500),g2);},
angin:function(){var n=noi(),b=fl("bandpass",480,0.5),g=gn(0.22);lfo(g.gain,0.18,0.14);lfo(b.frequency,0.09,220);rantai(n,b,g);},
balon:function(){PRESET.angin();ulang(function(){letup("noise",700,1.4,0.5,0.6);},5200);},
roket:function(){var n=noi(),l=fl("lowpass",260),g=gn(0.5);lfo(l.frequency,0.11,90);rantai(n,l,g);var c=noi(),h=fl("highpass",3200),g2=gn(0.05);lfo(g2.gain,7,0.04);rantai(c,h,g2);},
ufo:function(){var a=osc("sine",220),b=osc("sine",223.5),g=gn(0.09);lfo(a.frequency,0.3,40);a.connect(g);b.connect(g);g.connect(M);ulang(function(){letup("sine",1320+Math.random()*660,0.25,0.08);},2300);},
ombak:function(){var n=noi(),l=fl("lowpass",620),g=gn(0.24);lfo(g.gain,0.12,0.18);rantai(n,l,g);ulang(function(){letup("sawtooth",110,2.2,0.12);letup("sawtooth",139,2.2,0.1);},19000);},
layar:function(){PRESET.ombak();var n=noi(),b=fl("bandpass",900,0.4),g=gn(0.08);lfo(g.gain,0.25,0.06);rantai(n,b,g);},
kayuh:function(){var n=noi(),l=fl("lowpass",500),g=gn(0.16);lfo(g.gain,0.2,0.1);rantai(n,l,g);ulang(function(){letup("noise",1400,0.35,0.22,0.9);},2600);},
sonar:function(){var h=osc("sine",42),g=gn(0.2);rantai(h,g);var d=AC.createDelay(2);d.delayTime.value=0.45;var fb=gn(0.45);d.connect(fb);fb.connect(d);d.connect(M);ulang(function(){var t0=AC.currentTime,o=AC.createOscillator(),e=gn(0);o.frequency.value=1250;o.connect(e);e.connect(M);e.connect(d);e.gain.setValueAtTime(0.16,t0);e.gain.exponentialRampToValueAtTime(0.0001,t0+1.4);o.start(t0);o.stop(t0+1.5);},4200);},
mesin:function(){var a=osc("sawtooth",48),b=osc("sawtooth",96.5),l=fl("lowpass",380),g=gn(0.16);lfo(l.frequency,0.25,120);a.connect(l);b.connect(l);rantai(l,g);var n=noi(),g2=gn(0.06);rantai(n,fl("lowpass",250),g2);},
balap:function(){var a=osc("sawtooth",95),l=fl("lowpass",1200),g=gn(0.13);lfo(a.frequency,0.35,45);rantai(a,l,g);var n=noi(),g2=gn(0.07);rantai(n,fl("bandpass",1800,0.7),g2);},
diesel:function(){var a=osc("sawtooth",36),l=fl("lowpass",260),g=gn(0.24);lfo(g.gain,9,0.06);rantai(a,l,g);ulang(function(){letup("noise",300,0.6,0.15,0.5);},7000);},
sirene:function(){PRESET.mesin();var s=osc("sine",900),g=gn(0.045);lfo(s.frequency,0.45,320);rantai(s,g);},
konstruksi:function(){PRESET.diesel();var w=osc("sine",420),g=gn(0.035);lfo(w.frequency,0.2,180);rantai(w,g);},
motor:function(){var a=osc("sawtooth",118),b=fl("bandpass",900,2.5),g=gn(0.14);lfo(a.frequency,0.5,40);rantai(a,b,g);},
sepeda:function(){var n=noi(),g=gn(0.06);rantai(n,fl("lowpass",400),g);ulang(function(){letup("noise",4200,0.03,0.08,3);},130);ulang(function(){letup("sine",2100,1.3,0.12);letup("sine",2660,1.1,0.06);},9000);},
kereta:function(){var n=noi(),l=fl("lowpass",130),g=gn(0.32);rantai(n,l,g);ulang(function(){letup("noise",1800,0.06,0.25,2);setTimeout(function(){letup("noise",1700,0.06,0.22,2);},120);},1250);},
hutan:function(){PRESET.angin();ulang(function(){var f=2200+Math.random()*1800;letup("sine",f,0.18,0.07);setTimeout(function(){letup("sine",f*1.25,0.14,0.05);},170);},3100);ulang(function(){letup("triangle",520+Math.random()*200,0.5,0.05);},8300);},
kosmos:function(){var a=osc("sine",55),b=osc("sine",82.4),c=osc("triangle",110.3),l=fl("lowpass",420),g=gn(0.16);lfo(l.frequency,0.05,160);a.connect(l);b.connect(l);c.connect(l);rantai(l,g);ulang(function(){letup("sine",1320+Math.random()*880,2.4,0.035);},5400);},
uap:function(){PRESET.kereta();ulang(function(){letup("noise",900,0.5,0.2,0.6);},900);ulang(function(){letup("sine",880,1.8,0.08);letup("sine",1108,1.8,0.06);},16000);}
};
var EFEK={hutan:function(){letup("sine",2600,0.2,0.12);setTimeout(function(){letup("sine",3300,0.16,0.1);},160);},kosmos:function(){letup("sine",660,2.5,0.1);letup("sine",990,2.5,0.06);},jet:function(){letup("noise",1800,1.2,0.35,0.5);},baling:function(){letup("sawtooth",140,0.8,0.2);},rotor:function(){for(var i=0;i<6;i++)setTimeout(function(){letup("noise",300,0.08,0.4,0.8);},i*85);},drone:function(){letup("sine",1800,0.15,0.12);setTimeout(function(){letup("sine",2400,0.15,0.12);},170);},
angin:function(){letup("noise",900,1.1,0.3,0.4);},balon:function(){letup("noise",650,1.6,0.6,0.5);},roket:function(){letup("noise",180,2.2,0.7,0.4);},ufo:function(){for(var i=0;i<4;i++)(function(i){setTimeout(function(){letup("sine",880+i*330,0.12,0.12);},i*110);})(i);},
ombak:function(){letup("sawtooth",98,1.8,0.18);letup("sawtooth",123,1.8,0.14);},layar:function(){letup("noise",1200,0.9,0.25,0.5);},kayuh:function(){letup("noise",1400,0.4,0.35,0.9);},sonar:function(){letup("sine",1250,1.4,0.2);},
mesin:function(){letup("square",392,0.22,0.08);setTimeout(function(){letup("square",392,0.35,0.08);},260);},balap:function(){letup("sawtooth",160,1,0.18);},diesel:function(){letup("sawtooth",233,0.9,0.12);letup("sawtooth",277,0.9,0.1);},
sirene:function(){letup("sine",1300,0.5,0.12);setTimeout(function(){letup("sine",800,0.5,0.12);},500);},konstruksi:function(){for(var i=0;i<3;i++)setTimeout(function(){letup("square",1000,0.18,0.07);},i*420);},motor:function(){letup("sawtooth",210,0.7,0.16);},
sepeda:function(){letup("sine",2100,1.2,0.16);letup("sine",2660,1,0.08);},kereta:function(){letup("sine",660,1.2,0.12);letup("sine",830,1.2,0.1);},uap:function(){letup("sine",880,1.6,0.12);letup("sine",1108,1.6,0.1);letup("noise",900,0.6,0.25,0.6);}};
function suaraEfek(){if(suaraOn&&AC&&EFEK[PRESETNAMA])EFEK[PRESETNAMA]();}
function suaraMulai(){if(!PRESETNAMA)return;if(!AC){var C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C();NB=nbuf();M=gn(0);M.connect(AC.destination);(PRESET[PRESETNAMA]||PRESET.angin)();}AC.resume();suaraOn=true;}
function suaraHenti(){if(AC)AC.suspend();suaraOn=false;}
function suaraVolume(z,f,zm){if(!M||!AC)return;var v=0.18+0.62*Math.max(0,Math.min(1,Math.log(z/f)/Math.log(zm/f)));M.gain.setTargetAtTime(suaraOn?v:0,AC.currentTime,0.25);}
`;

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const IKON = {
  narasi: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  jeda: '<path d="M8 5v14M16 5v14"/>',
  putar: '<path d="M7 4l13 8-13 8z"/>',
  plus: '<circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M16 16l5 5"/>',
  minus: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M16 16l5 5"/>',
  penuh: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  bisu: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
  bunyi: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
};

/**
 * Cangkang pemutar HTML (animation_url OpenSea & halaman axto.io). `k` = rekaman karya {n, en, makro, mikro, palet}.
 * Mode: ?pratinjau=1 → tanpa tur & tombol, `window.__siap` saat lukisan selesai (untuk tangkapan layar pratinjau).
 */
export function pemainHtml(k, base) {
  if (k.foto?.utama) return pemainFotoHtml(k, base);
  const m = mahakarya(k.n, k.seri ?? 1);
  const err = periksaKode(k.makro, MAKS_MAKRO) || periksaKode(k.mikro, MAKS_MIKRO);
  if (!m || err) throw new Error(`karya ${k?.n} tidak sah: ${err ?? 'nomor'}`);
  const palet = JSON.stringify((k.palet ?? []).filter((x) => /^#[0-9a-fA-F]{6}$/.test(x)).slice(0, 8));
  const tombol = (id, ikon, label) => `<button id="${id}" type="button" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${IKON[ikon]}</svg></button>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${escHtml(m.en)} · AXTO Mahakarya</title>
<style>html,body{margin:0;height:100%;background:#05060a;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}
canvas{display:block;width:100vw;height:100vh;cursor:grab}canvas.tarik{cursor:grabbing}
#ui{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px;padding:6px;border-radius:999px;background:rgba(8,10,18,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 6px 30px rgba(0,0,0,.35);transition:opacity .6s}
#ui.sembunyi{opacity:0;pointer-events:none}
#ui button{width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}
#ui button:hover,#ui button:focus-visible{background:rgba(255,255,255,.18);outline:none}
#ui svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#bar{position:fixed;left:0;top:0;height:3px;width:0;background:linear-gradient(90deg,#7cf,#f7c,#fd6);transition:width .2s,opacity .6s}</style></head>
<body><canvas id="c" role="img" aria-label="${escHtml(m.en)} — ${PETAK.toLocaleString('en-US')} animated tiles"></canvas><div id="bar"></div>
<div id="ui" role="toolbar" aria-label="controls">${tombol('bp', 'jeda', 'pause / play')}${tombol('bi', 'plus', 'zoom in')}${tombol('bo', 'minus', 'zoom out')}${tombol('bf', 'penuh', 'whole artwork')}${m.suara ? tombol('bs', 'bisu', 'sound on / off') : ''}</div>
<script>
"use strict";
(function(){
var COLS=${COLS},ROWS=${ROWS},N=${PETAK},NO=${m.n},PRESETNAMA=${JSON.stringify(m.suara ?? '')};
${m.suara ? SUARA_JS : ''}
var H=${BANTU}(${palet});
var makro=function(u,v,H){
${k.makro}
};
var mikro=function(g,s,t,c,k,H){
${k.mikro}
};
var AKTIF=0,aktif=-1,aktifT=0;
var q=new URLSearchParams(location.search),PRA=q.get("pratinjau")==="1",DIAM=matchMedia("(prefers-reduced-motion: reduce)").matches;
var cv=document.getElementById("c"),g=cv.getContext("2d"),ui=document.getElementById("ui"),bar=document.getElementById("bar");
var W=1,Hh=1,dpr=Math.min(2,window.devicePixelRatio||1);
var mk=document.createElement("canvas");mk.width=COLS;mk.height=ROWS;var mg=mk.getContext("2d"),img=mg.createImageData(COLS,ROWS),warna=new Uint8ClampedArray(N*3),siap=0;
/* tenunan: 100.000 karya mini (cuplikan diam 8 px) dirajut bertahap — dari jauh mozaik tampak sebagai ribuan karya kecil */
var TEX=8,tx=document.createElement("canvas");tx.width=COLS*TEX;tx.height=ROWS*TEX;var tg=tx.getContext("2d"),tbaris=0,tenunSiap=0;
function ukur(){W=cv.clientWidth*dpr;Hh=cv.clientHeight*dpr;cv.width=W;cv.height=Hh;}
ukur();addEventListener("resize",function(){var f=fit();ukur();if(cam.z<=f*1.01)cam.z=fit();});
function fit(){return Math.min(W/COLS,Hh/ROWS);}
function zmax(){return Math.min(W,Hh)/1.15;}
var cam={x:COLS/2,y:ROWS/2,z:1};cam.z=fit();
/* lukisan besar dirakit bertahap (baris demi baris) agar halaman tetap hidup */
var baris=0;
function rakit(){var t0=Date.now();while(baris<ROWS&&Date.now()-t0<12){for(var c=0;c<COLS;c++){var i=baris*COLS+c,w;try{w=makro((c+0.5)/COLS,(baris+0.5)/ROWS,H);}catch(e){w=null;}
var r=w&&w[0]>=0?w[0]:0,gg=w&&w[1]>=0?w[1]:0,b=w&&w[2]>=0?w[2]:0;r=r>255?255:r;gg=gg>255?255:gg;b=b>255?255:b;
warna[i*3]=r;warna[i*3+1]=gg;warna[i*3+2]=b;var p=i*4;img.data[p]=r;img.data[p+1]=gg;img.data[p+2]=b;img.data[p+3]=255;}baris++;}
mg.putImageData(img,0,0);bar.style.width=(50*baris/ROWS)+"%";if(baris>=ROWS)siap=1;}
function tenun(){var t0=Date.now();while(tbaris<ROWS&&Date.now()-t0<10){for(var c=0;c<COLS;c++){var i=tbaris*COLS+c,x=c*TEX,y=tbaris*TEX;tg.save();tg.beginPath();tg.rect(x,y,TEX,TEX);tg.clip();tg.translate(x,y);
try{mikro(tg,TEX,0,warnaPetak(i),i,H);}catch(e){tg.fillStyle=H.rgb(warnaPetak(i));tg.fillRect(0,0,TEX,TEX);}tg.restore();}tbaris++;}
bar.style.width=(50+50*tbaris/ROWS)+"%";if(tbaris>=ROWS){tenunSiap=1;bar.style.opacity=0;if(PRA)setTimeout(function(){window.__siap=true;},60);}}
function warnaPetak(i){return [warna[i*3],warna[i*3+1],warna[i*3+2]];}
/* urutan tur: ular (serpentine) — petak ke-i berikutnya selalu bertetangga */
function petakUrut(i){i=((i%N)+N)%N;var r=Math.floor(i/COLS),c=i%COLS;if(r%2)c=COLS-1-c;return [c,r];}
var jalan=!PRA,urut=Math.floor(Date.now()/60000*37)%N,fase=0,f0=0,dari=null,ke=null,lama=1,langkah=0;
function ease(x){return x<0.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;}
function set(tujuan,durasi){dari={x:cam.x,y:cam.y,z:cam.z};ke=tujuan;f0=performance.now();lama=durasi*(DIAM?1.8:1);}
function tur(now){if(!jalan||!siap)return;var p=ke?Math.min(1,(now-f0)/lama):1;
if(ke){var e=ease(p),lz=Math.log(dari.z)+(Math.log(ke.z)-Math.log(dari.z))*e;cam.z=Math.exp(lz);cam.x=dari.x+(ke.x-dari.x)*e;cam.y=dari.y+(ke.y-dari.y)*e;}
if(p<1)return;
/* fase: 0 utuh → 1 menyelam bertahap → 2 tahan di petak → 3 geser ke petak berikut (berurutan) → kembali utuh tiap 6 petak */
if(fase===0){set({x:COLS/2,y:ROWS/2,z:fit()},2600);fase=1;return;}
if(fase===1){var a=petakUrut(urut);set({x:a[0]+0.5,y:a[1]+0.5,z:zmax()*0.82},4200);fase=2;langkah=0;return;}
if(fase===2){set({x:cam.x,y:cam.y,z:cam.z*1.0001},2600);fase=3;return;}
if(fase===3){langkah++;urut++;if(langkah>=6){urut+=2777;fase=0;set({x:cam.x,y:cam.y,z:Math.max(fit(),cam.z/9)},2200);return;}var b=petakUrut(urut);set({x:b[0]+0.5,y:b[1]+0.5,z:zmax()*0.82},1900);fase=2;}}
function gambar(now){var t=now/1000;tur(now);
cam.x=Math.min(Math.max(cam.x,0),COLS);cam.y=Math.min(Math.max(cam.y,0),ROWS);cam.z=Math.min(Math.max(cam.z,fit()*0.9),zmax()*1.6);
g.setTransform(1,0,0,1,0,0);g.fillStyle="#05060a";g.fillRect(0,0,W,Hh);
var z=cam.z,ox=W/2-cam.x*z,oy=Hh/2-cam.y*z;
g.imageSmoothingEnabled=z<2.5;g.drawImage(mk,ox,oy,COLS*z,ROWS*z);
if(siap&&z<34){g.imageSmoothingEnabled=true;g.drawImage(tx,ox,oy,COLS*z,ROWS*z);}
var c0=Math.max(0,Math.floor(-ox/z)),c1=Math.min(COLS-1,Math.floor((W-ox)/z)),r0=Math.max(0,Math.floor(-oy/z)),r1=Math.min(ROWS-1,Math.floor((Hh-oy)/z));
var nv=(c1-c0+1)*(r1-r0+1);
if(siap&&z>=5&&nv>0){/* sambungan mozaik halus */g.strokeStyle="rgba(0,0,0,"+Math.min(0.35,(z-5)/40)+")";g.lineWidth=Math.max(1,z*0.04);g.beginPath();for(var cc=c0;cc<=c1+1;cc++){var xx=ox+cc*z;g.moveTo(xx,Math.max(0,oy+r0*z));g.lineTo(xx,Math.min(Hh,oy+(r1+1)*z));}for(var rr=r0;rr<=r1+1;rr++){var yy=oy+rr*z;g.moveTo(Math.max(0,ox+c0*z),yy);g.lineTo(Math.min(W,ox+(c1+1)*z),yy);}g.stroke();}
if(siap&&nv>0&&nv<=4200&&z>=6){/* petak hidup: kilau acak di tingkat sedang; karya mini VEKTOR digambar ulang pada ukuran layar saat dekat (tajam, tidak pecah) */
var penuh=z>=18&&nv<=3600,alfa=penuh?Math.min(1,(z-18)/10):0;
for(var r=r0;r<=r1;r++)for(var c=c0;c<=c1;c++){var i=r*COLS+c,x=ox+c*z,y=oy+r*z;
if(alfa>0){var reaksi=i===aktif&&now-aktifT<2600?1-(now-aktifT)/2600:0;AKTIF=reaksi;g.save();g.beginPath();g.rect(x,y,z,z);g.clip();g.translate(x,y);g.globalAlpha=alfa;try{mikro(g,z,t+reaksi*2,warnaPetak(i),i,H);}catch(e){}g.restore();AKTIF=0;
if(reaksi>0){g.strokeStyle="rgba(255,236,170,"+(0.8*reaksi)+")";g.lineWidth=Math.max(2,z*0.03);g.strokeRect(x+2,y+2,z-4,z-4);}}
else if(H.rnd(i,7)<0.06){var kil=0.5+0.5*Math.sin(t*(1.3+H.rnd(i,8)*2)+H.rnd(i,9)*6.28);g.fillStyle="rgba(255,255,255,"+(0.22*kil)+")";g.fillRect(x+z*0.15,y+z*0.15,z*0.7,z*0.7);}}
g.globalAlpha=1;}
if(siap&&z<5&&!PRA){/* cahaya menyapu lukisan dari jauh */var sx=ox+((t*0.06)%1.4-0.2)*COLS*z,gr=g.createLinearGradient(sx-COLS*z*0.15,0,sx+COLS*z*0.15,0);gr.addColorStop(0,"rgba(255,255,255,0)");gr.addColorStop(0.5,"rgba(255,255,255,0.07)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(ox,oy,COLS*z,ROWS*z);}
if(!siap)rakit();else if(!tenunSiap)tenun();
requestAnimationFrame(gambar);}
requestAnimationFrame(gambar);
/* kendali: ketuk = jeda/putar · ketuk dua kali = selami petak · seret = geser · roda/cubit = perbesar · tombol & papan ketik */
var bp=document.getElementById("bp");
function ikon(){bp.innerHTML=jalan?'<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.jeda}</svg>':'<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.putar}</svg>';}
function berhenti(){jalan=false;ke=null;ikon();}
function putar(){jalan=true;fase=0;ke=null;ikon();}
function zoomDi(px,py,f,anim){var wx=(px-(W/2-cam.x*cam.z))/cam.z,wy=(py-(Hh/2-cam.y*cam.z))/cam.z,nz=Math.min(Math.max(cam.z*f,fit()*0.9),zmax()*1.6);
var tx=wx-(px-W/2)/nz,ty=wy-(py-Hh/2)/nz;if(anim){set({x:tx,y:ty,z:nz},500);jalan=true;fase=-1;}else{cam.z=nz;cam.x=tx;cam.y=ty;}}
var tunda=0;function tampak(){ui.classList.remove("sembunyi");clearTimeout(tunda);tunda=setTimeout(function(){ui.classList.add("sembunyi");},2800);}
if(PRA)ui.style.display="none";else{tampak();ikon();}
var titik=new Map(),awal=null,ketukT=0,jarak0=0;
cv.addEventListener("pointerdown",function(e){cv.setPointerCapture(e.pointerId);titik.set(e.pointerId,{x:e.clientX*dpr,y:e.clientY*dpr});awal={x:e.clientX*dpr,y:e.clientY*dpr,t:Date.now(),cx:cam.x,cy:cam.y,gerak:0};if(titik.size===2){var a=[...titik.values()];jarak0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}cv.classList.add("tarik");tampak();});
cv.addEventListener("pointermove",function(e){tampak();if(!titik.has(e.pointerId))return;var p={x:e.clientX*dpr,y:e.clientY*dpr},lama0=titik.get(e.pointerId);titik.set(e.pointerId,p);
if(titik.size===2){var a=[...titik.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(jarak0>0){berhenti();zoomDi((a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2,d/jarak0,false);}jarak0=d;awal&&(awal.gerak=99);return;}
var dx=p.x-lama0.x,dy=p.y-lama0.y;if(awal){awal.gerak+=Math.abs(dx)+Math.abs(dy);if(awal.gerak>8){if(jalan)berhenti();cam.x-=dx/cam.z;cam.y-=dy/cam.z;}}});
function lepas(e){titik.delete(e.pointerId);cv.classList.remove("tarik");if(titik.size<2)jarak0=0;if(!awal||titik.size)return;var cepat=Date.now()-awal.t<300&&awal.gerak<8;
if(cepat){var sek=Date.now();if(sek-ketukT<320){ketukT=0;berhenti();var wx=(awal.x-(W/2-cam.x*cam.z))/cam.z,wy=(awal.y-(Hh/2-cam.y*cam.z))/cam.z,c=Math.floor(wx),r=Math.floor(wy);if(c>=0&&c<COLS&&r>=0&&r<ROWS){set({x:c+0.5,y:r+0.5,z:zmax()*0.82},900);jalan=true;fase=-1;}}else{ketukT=sek;var sebelum=jalan,tx0=awal.x,ty0=awal.y;setTimeout(function(){if(ketukT!==sek)return;
if(cam.z>=18){var wx2=(tx0-(W/2-cam.x*cam.z))/cam.z,wy2=(ty0-(Hh/2-cam.y*cam.z))/cam.z,c2=Math.floor(wx2),r2=Math.floor(wy2);if(c2>=0&&c2<COLS&&r2>=0&&r2<ROWS){if(jalan)berhenti();aktif=r2*COLS+c2;aktifT=performance.now();if(typeof suaraEfek==="function")suaraEfek();return;}}
if(sebelum)berhenti();else putar();},330);}}awal=null;}
cv.addEventListener("pointerup",lepas);cv.addEventListener("pointercancel",lepas);
cv.addEventListener("wheel",function(e){e.preventDefault();tampak();berhenti();zoomDi(e.clientX*dpr,e.clientY*dpr,Math.exp(-e.deltaY*0.0015),false);},{passive:false});
bp.addEventListener("click",function(){jalan?berhenti():putar();tampak();});
var bs=document.getElementById("bs");
if(bs){bs.addEventListener("click",function(){if(suaraOn){suaraHenti();bs.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.bisu}</svg>';}else{suaraMulai();bs.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.bunyi}</svg>';}tampak();});
setInterval(function(){if(suaraOn)suaraVolume(cam.z,fit(),zmax());},200);
addEventListener("keydown",function(e){if(e.key==="m"||e.key==="M")bs.click();});}
document.getElementById("bi").addEventListener("click",function(){berhenti();zoomDi(W/2,Hh/2,2.2,true);tampak();});
document.getElementById("bo").addEventListener("click",function(){berhenti();zoomDi(W/2,Hh/2,1/2.2,true);tampak();});
document.getElementById("bf").addEventListener("click",function(){berhenti();set({x:COLS/2,y:ROWS/2,z:fit()},900);jalan=true;fase=-1;tampak();});
addEventListener("keydown",function(e){tampak();if(e.key===" "){e.preventDefault();jalan?berhenti():putar();}else if(e.key==="+"||e.key==="="){berhenti();zoomDi(W/2,Hh/2,1.6,true);}else if(e.key==="-"){berhenti();zoomDi(W/2,Hh/2,1/1.6,true);}else if(e.key==="0"){berhenti();set({x:COLS/2,y:ROWS/2,z:fit()},900);jalan=true;fase=-1;}
else if(e.key.indexOf("Arrow")===0){berhenti();var d=60/cam.z;if(e.key==="ArrowLeft")cam.x-=d;if(e.key==="ArrowRight")cam.x+=d;if(e.key==="ArrowUp")cam.y-=d;if(e.key==="ArrowDown")cam.y+=d;}});
/* animasi terarah (fase -1) selesai → tetap diam di tempat */
var tur0=tur;tur=function(now){if(fase===-1){if(!ke)return;var p=Math.min(1,(now-f0)/lama),e2=ease(p),lz=Math.log(dari.z)+(Math.log(ke.z)-Math.log(dari.z))*e2;cam.z=Math.exp(lz);cam.x=dari.x+(ke.x-dari.x)*e2;cam.y=dari.y+(ke.y-dari.y)*e2;if(p>=1){ke=null;jalan=false;ikon();}return;}tur0(now);};
})();
</script></body></html>`;
}

/** Header untuk pemutar: asal buram (sandbox), tanpa jaringan, boleh di-frame OpenSea. */
export const PEMAIN_CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; frame-ancestors *; base-uri 'none'; form-action 'none'";

/** Jalur URL publik mahakarya (seri 1: /mahakarya/…, seri 2: /mahakarya2/…). */
export const jalurSeri = (seri = 1) => SERI[seri]?.jalur ?? 'mahakarya';
export const halamanEn = (n, seri = 1) => `/en/masterpieces${SERI[seri]?.slug.en ? `/${SERI[seri].slug.en}` : ''}${n ? `/${n}` : ''}`;

/** Metadata ERC-721 (tokenURI) untuk mahakarya nomor n. `k` = rekaman karya (atau null bila belum lahir). */
export function metadataMahakarya(n, k, base, seri = 1) {
  const m = mahakarya(n, seri);
  if (!m) return null;
  const j = jalurSeri(seri);
  const label = SERI[seri]?.nama ?? SERI[1].nama;
  const foto = Boolean(k?.foto?.utama);
  const isi = foto ? 'living photographic tiles — zoom in to explore every photo' : 'animated tiles';
  const desc = k
    ? `${k.deskripsi_en}\n\nOne canvas of ${PETAK.toLocaleString('en-US')} ${isi} · 1 of 1 · ${label} ${n}/${JUMLAH}.${m.suara ? ' With sound — press the speaker button to play or stop.' : ''}`
    : `${label} ${n}/${JUMLAH} — ${m.tema.en}. One canvas of ${PETAK.toLocaleString('en-US')} living tiles. 1 of 1.`;
  // versi gambar di URL: OpenSea & CDN mengambil gambar baru setelah karya diperbarui (pemilik, 30 Nov 2026: „rubah semua
  // gambar mahakaryanya yg di opensea biar lebih nyata dan hidup“)
  const v = Number(k?.versi) > 1 ? `?v=${Number(k.versi)}` : '';
  return {
    name: m.en,
    description: desc,
    image: `${base}/${j}/img/${n}.png${v}`,
    animation_url: `${base}/${j}/play/${n}${v}`,
    external_url: `${base}${halamanEn(n, seri)}`,
    background_color: '05060A',
    attributes: [
      { trait_type: 'Series', value: SERI[seri]?.judul ?? SERI[1].judul },
      { trait_type: seri === 1 ? 'Theme' : 'Family', value: m.tema.en },
      { trait_type: 'Tiles', value: PETAK, display_type: 'number' },
      { trait_type: 'Edition', value: '1 of 1' },
      ...(k ? [{ trait_type: 'Medium', value: foto ? 'Photoreal living canvas' : 'Generative living canvas' }] : []),
      { trait_type: 'Masterpiece No.', value: n, display_type: 'number', max_value: JUMLAH },
      { trait_type: 'Price (USD)', value: hargaSeri(seri), display_type: 'number' },
      ...(m.suara ? [{ trait_type: 'Sound', value: SUARA_EN[m.suara] ?? 'Ambient soundscape' }] : []),
      ...(k?.teknik ? [{ trait_type: 'Technique', value: String(k.teknik).slice(0, 60) }] : []),
    ],
  };
}

/** Nama suara dalam bahasa Inggris untuk trait „Sound“ (pemilik: mahakarya seluruhnya berbahasa Inggris). */
export const SUARA_EN = {
  jet: 'Jet engine roar', baling: 'Propeller hum', angin: 'Rushing wind', rotor: 'Helicopter rotor', drone: 'Drone buzz',
  balon: 'Hot-air burner and wind', roket: 'Rocket launch', ufo: 'Otherworldly hum', ombak: 'Ocean waves', layar: 'Sails and sea',
  motor: 'Motorcycle engine', kayuh: 'Paddle strokes', sonar: 'Deep-sea sonar', mesin: 'Engine rumble', balap: 'Racing engine',
  sirene: 'Siren', diesel: 'Diesel engine', konstruksi: 'Heavy machinery', sepeda: 'Bicycle ride', kereta: 'Train on the rails',
  uap: 'Steam locomotive', hutan: 'Wild forest and birdsong', kosmos: 'Deep-space soundscape',
};

/** Metadata koleksi (contractURI). */
const KOLEKSI_TEKS = {
  1: 'Fifty one-of-one masterpieces of art and nature. Each is a single living canvas of 100,000 tiles that tours itself from tile to tile — pause, zoom and explore by hand.',
  2: 'Fifty one-of-one masterpieces of vehicles — jets, ships, cars, motorcycles, trains and spacecraft. Each living canvas of 100,000 tiles comes with its own sound you can play or stop.',
  3: 'Fifty one-of-one photographic masterpieces of wildlife and natural wonders — big cats, birds, rainforests, polar giants and breathtaking landscapes. Living canvases of 100,000 tiles with the sound of the wild.',
  4: 'Fifty one-of-one photographic masterpieces of the ocean — whales, coral reefs, glowing deep-sea life, sunken worlds and wild coasts. Living canvases of 100,000 tiles with the sound of the sea.',
  5: 'Fifty one-of-one photographic masterpieces of the cosmos — nebulae, galaxies, planets, black holes and the human journey to the stars. Living canvases of 100,000 tiles with a deep-space soundscape.',
};
export const koleksiMahakarya = (base, seri = 1) => ({
  name: SERI[seri]?.nama ?? SERI[1].nama,
  description: `${KOLEKSI_TEKS[seri] ?? KOLEKSI_TEKS[1]} Price per masterpiece: $${hargaSeri(seri).toLocaleString('en-US')}. Creator fee 2.5% until the 10th buyer, then 0%.`,
  image: `${base}/${jalurSeri(seri)}/img/1.png`,
  external_link: `${base}${halamanEn(0, seri)}`,
  seller_fee_basis_points: 250,
});

/**
 * PEMUTAR FOTO NYATA & HIDUP (v2, pemilik 30 Nov 2026: „rubah semua gambar mahakaryanya … biar lebih nyata dan hidup“).
 * Lukisan utama fotorealistik (AI FLUX) memenuhi kanvas 400 × 250 petak dan hidup: kamera bernapas, cahaya menyapu,
 * partikel melayang. Diperbesar, setiap petak adalah FOTO nyata (sel dari lembar 4×4 berisi objek berbeda, atau potongan
 * lukisan utama) yang bergerak sendiri (Ken Burns) dan diwarnai tipis warna mozaiknya; makin dekat makin jernih. Ketuk
 * petak saat dekat → petak bereaksi (+ suara pada seri II). Gambar dari https://axto.io (CORS), tanpa jaringan lain.
 */
export const PEMAIN_FOTO_CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://axto.io data: blob:; frame-ancestors *; base-uri 'none'; form-action 'none'";

export function pemainFotoHtml(k, base = 'https://axto.io') {
  const seri = k.seri ?? 1;
  const m = mahakarya(k.n, seri);
  if (!m || !k.foto?.utama) throw new Error(`karya ${k?.n} tanpa foto`);
  const dir = `${base}/${jalurSeri(seri)}/foto/`;
  const cfg = JSON.stringify({ utama: dir + k.foto.utama, lembar: (k.foto.lembar ?? []).map((f) => dir + f), grid: k.foto.grid ?? 4, partikel: k.foto.partikel ?? 'cahaya', no: m.n });
  const tombol = (id, ikon, label) => `<button id="${id}" type="button" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${IKON[ikon]}</svg></button>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${escHtml(m.en)} · AXTO Mahakarya</title>
<style>html,body{margin:0;height:100%;background:#05060a;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}
canvas{display:block;width:100vw;height:100vh;cursor:grab}canvas.tarik{cursor:grabbing}
#ui{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px;padding:6px;border-radius:999px;background:rgba(8,10,18,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 6px 30px rgba(0,0,0,.35);transition:opacity .6s}
#ui.sembunyi{opacity:0;pointer-events:none}
#ui button{width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}
#ui button:hover,#ui button:focus-visible{background:rgba(255,255,255,.18);outline:none}
#ui svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#bar{position:fixed;left:0;top:0;height:3px;width:0;background:linear-gradient(90deg,#7cf,#f7c,#fd6);transition:width .3s,opacity .6s}
#cap{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);max-width:min(860px,92vw);padding:10px 16px;border-radius:14px;background:rgba(8,10,18,.62);color:#fff;font:15px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;text-align:center;opacity:0;transition:opacity .6s;pointer-events:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}</style></head>
<body><canvas id="c" role="img" aria-label="${escHtml(m.en)} — ${PETAK.toLocaleString('en-US')} living photo tiles"></canvas><div id="bar"></div><div id="cap" aria-live="polite"></div>
<div id="ui" role="toolbar" aria-label="controls">${tombol('bp', 'jeda', 'pause / play')}${tombol('bi', 'plus', 'zoom in')}${tombol('bo', 'minus', 'zoom out')}${tombol('bf', 'penuh', 'whole artwork')}${m.suara ? tombol('bs', 'bisu', 'sound on / off') : ''}${k.narasi ? tombol('bn', 'narasi', 'narration EN / ID / AR') : ''}</div>
<script>
"use strict";
(function(){
var COLS=${COLS},ROWS=${ROWS},N=${PETAK},CFG=${cfg},PRESETNAMA=${JSON.stringify(m.suara ?? '')};
var NARASI=${JSON.stringify(k.narasi ?? null).replace(/</g, '\\u003c')};
if(NARASI){(function(){var bn=document.getElementById("bn"),cap=document.getElementById("cap"),BHS=["en","id","ar"],bi=0,aktif=false,t0=null;
function suara(l){var vs=window.speechSynthesis?speechSynthesis.getVoices():[];for(var i=0;i<vs.length;i++){if(vs[i].lang&&vs[i].lang.toLowerCase().indexOf(l)===0)return vs[i];}return null;}
function lanjut(){if(!aktif)return;bi=(bi+1)%BHS.length;t0=setTimeout(baca,1400);}
function baca(){var l=BHS[bi],t=NARASI[l];if(!t){lanjut();return;}cap.textContent=t;cap.dir=l==="ar"?"rtl":"ltr";cap.lang=l;cap.style.opacity=1;
var v=suara(l);if(!v||!window.speechSynthesis){t0=setTimeout(lanjut,Math.max(6000,t.length*70));return;}
speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.voice=v;u.lang=v.lang;u.rate=0.95;u.onend=lanjut;u.onerror=lanjut;speechSynthesis.speak(u);}
if(window.speechSynthesis&&speechSynthesis.onvoiceschanged!==undefined)speechSynthesis.onvoiceschanged=function(){};
bn.addEventListener("click",function(){aktif=!aktif;clearTimeout(t0);if(aktif){baca();bn.style.background="rgba(255,215,120,.35)";}else{if(window.speechSynthesis)speechSynthesis.cancel();cap.style.opacity=0;bn.style.background="";}});
})();}
${m.suara ? SUARA_JS : ''}
var H=${BANTU}([]);
var q=new URLSearchParams(location.search),PRA=q.get("pratinjau")==="1",DIAM=matchMedia("(prefers-reduced-motion: reduce)").matches;
var cv=document.getElementById("c"),g=cv.getContext("2d"),ui=document.getElementById("ui"),bar=document.getElementById("bar");
var W=1,Hh=1,dpr=Math.min(2,window.devicePixelRatio||1),siap=0,AKTIF=0,aktif=-1,aktifT=0;
function ukur(){W=cv.clientWidth*dpr;Hh=cv.clientHeight*dpr;cv.width=W;cv.height=Hh;}
ukur();addEventListener("resize",function(){var f=fit();ukur();if(cam.z<=f*1.01)cam.z=fit();});
function fit(){return Math.min(W/COLS,Hh/ROWS);}
function zmax(){return Math.min(W,Hh)/1.15;}
var cam={x:COLS/2,y:ROWS/2,z:1};cam.z=fit();
/* muat foto: utama + lembar (CORS agar warna mozaik bisa dibaca) */
var foto=[],dimuat=0,total=1+CFG.lembar.length,warna=new Uint8ClampedArray(N*3);
function muat(src,cb){var im=new Image();im.crossOrigin="anonymous";im.onload=function(){dimuat++;bar.style.width=(100*dimuat/total)+"%";cb(im);};im.onerror=function(){dimuat++;cb(null);};im.src=src;}
var utama=null,lembar=[];
muat(CFG.utama,function(im){utama=im;if(im){var t=document.createElement("canvas");t.width=COLS;t.height=ROWS;var tg=t.getContext("2d");tutup(tg,im,0,0,COLS,ROWS);try{var d=tg.getImageData(0,0,COLS,ROWS).data;for(var i=0;i<N;i++){warna[i*3]=d[i*4];warna[i*3+1]=d[i*4+1];warna[i*3+2]=d[i*4+2];}}catch(e){}}cek();});
CFG.lembar.forEach(function(src,j){muat(src,function(im){lembar[j]=im;cek();});});
var rata=[];
function rataWarna(im){var c=document.createElement("canvas");c.width=c.height=8;var x=c.getContext("2d");x.drawImage(im,0,0,8,8);try{var d=x.getImageData(0,0,8,8).data,r=0,gg=0,b=0;for(var i=0;i<256;i+=4){r+=d[i];gg+=d[i+1];b+=d[i+2];}return [r/64,gg/64,b/64];}catch(e){return null;}}
function cek(){if(dimuat>=total){rata=lembar.map(function(im){return im?rataWarna(im):null;});siap=1;bar.style.opacity=0;if(PRA)setTimeout(function(){window.__siap=true;},300);}}
function sm(a,b,x){var t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
/* gambar 'cover' (mengisi, terpotong rapi) */
function tutup(c2,im,x,y,w,h,sx0,sy0,sw0,sh0){var iw=sw0||im.naturalWidth,ih=sh0||im.naturalHeight,sx=sx0||0,sy=sy0||0,s=Math.max(w/iw,h/ih),cw=w/s,ch=h/s;c2.drawImage(im,sx+(iw-cw)/2,sy+(ih-ch)/2,cw,ch,x,y,w,h);}
function warnaPetak(i){return [warna[i*3],warna[i*3+1],warna[i*3+2]];}
/* partikel hidup di atas lukisan */
var PART=[];for(var i=0;i<90;i++)PART.push({x:Math.random(),y:Math.random(),r:0.6+Math.random()*2.2,v:0.004+Math.random()*0.012,f:Math.random()*6.28});
function petakUrut(i){i=((i%N)+N)%N;var r=Math.floor(i/COLS),c=i%COLS;if(r%2)c=COLS-1-c;return [c,r];}
var jalan=!PRA,urut=Math.floor(Date.now()/60000*37)%N,fase=0,f0=0,dari=null,ke=null,lama=1,langkah=0;
function ease(x){return x<0.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;}
function set(tujuan,durasi){dari={x:cam.x,y:cam.y,z:cam.z};ke=tujuan;f0=performance.now();lama=durasi*(DIAM?1.8:1);}
function tur(now){if(fase===-1){if(!ke)return;var p1=Math.min(1,(now-f0)/lama),e1=ease(p1);cam.z=Math.exp(Math.log(dari.z)+(Math.log(ke.z)-Math.log(dari.z))*e1);cam.x=dari.x+(ke.x-dari.x)*e1;cam.y=dari.y+(ke.y-dari.y)*e1;if(p1>=1){ke=null;jalan=false;ikon();}return;}
if(!jalan||!siap)return;var p=ke?Math.min(1,(now-f0)/lama):1;
if(ke){var e=ease(p);cam.z=Math.exp(Math.log(dari.z)+(Math.log(ke.z)-Math.log(dari.z))*e);cam.x=dari.x+(ke.x-dari.x)*e;cam.y=dari.y+(ke.y-dari.y)*e;}
if(p<1)return;
if(fase===0){set({x:COLS/2,y:ROWS/2,z:fit()},5200);fase=1;return;}
if(fase===1){var a=petakUrut(urut);set({x:a[0]+0.5,y:a[1]+0.5,z:zmax()*0.82},5200);fase=2;langkah=0;return;}
if(fase===2){set({x:cam.x,y:cam.y,z:cam.z*1.0001},3000);fase=3;return;}
if(fase===3){langkah++;urut++;if(langkah>=5){urut+=2777;fase=0;set({x:cam.x,y:cam.y,z:Math.max(fit(),cam.z/9)},2600);return;}var b=petakUrut(urut);set({x:b[0]+0.5,y:b[1]+0.5,z:zmax()*0.82},2000);fase=2;}}
/* sumber foto untuk petak k: sel lembar (objek nyata berbeda) atau potongan lukisan utama */
var pilihan=new Map();
function pilih(i){var v=pilihan.get(i);if(v!==undefined)return v;var c=warnaPetak(i),best=[];for(var j=0;j<lembar.length;j++){var a=rata[j];if(!lembar[j]||!a)continue;best.push([(a[0]-c[0])*(a[0]-c[0])*0.3+(a[1]-c[1])*(a[1]-c[1])*0.59+(a[2]-c[2])*(a[2]-c[2])*0.11,j]);}
best.sort(function(a,b){return a[0]-b[0];});var k=best.length?best[Math.floor(H.rnd(i,2)*Math.min(3,best.length))][1]:-1;if(pilihan.size>30000)pilihan.clear();pilihan.set(i,k);return k;}
function sumber(k){var j=pilih(k);if(j>=0){var im=lembar[j],iw=im.naturalWidth,ih=im.naturalHeight,sz=0.6+H.rnd(k,4)*0.4,sw=iw*sz,sh=ih*sz;return [im,H.rnd(k,5)*(iw-sw),H.rnd(k,6)*(ih-sh),sw,sh];}
if(!utama)return null;var iw=utama.naturalWidth,ih=utama.naturalHeight,sz=0.16+H.rnd(k,4)*0.3,sw=iw*sz,sh=sw;if(sh>ih*0.9){sh=ih*0.9;sw=sh;}return [utama,H.rnd(k,5)*(iw-sw),H.rnd(k,6)*(ih-sh),sw,sh];}
function petakFoto(x,y,z,i,t,kuat){var s=sumber(i);var c=warnaPetak(i);if(!s)return;
var dr=0.08,bz=1+0.06*Math.sin(t*(0.3+H.rnd(i,7)*0.4)+H.rnd(i,8)*6.28),ox=Math.sin(t*(0.17+H.rnd(i,9)*0.2)+H.rnd(i,10)*6)*dr,oy=Math.cos(t*(0.13+H.rnd(i,11)*0.2)+H.rnd(i,12)*6)*dr;
var sw=s[3]/bz,sh=s[4]/bz,sx=s[1]+(s[3]-sw)*(0.5+ox),sy=s[2]+(s[4]-sh)*(0.5+oy);
g.save();if(H.rnd(i,13)<0.5){g.translate(x+z,y);g.scale(-1,1);tutup(g,s[0],0,0,z,z,sx,sy,sw,sh);}else tutup(g,s[0],x,y,z,z,sx,sy,sw,sh);g.restore();
if(kuat>0.01){g.globalCompositeOperation="color";g.fillStyle=H.rgb(c,kuat);g.fillRect(x,y,z,z);g.globalCompositeOperation="source-over";g.fillStyle=H.rgb(c,kuat*0.3);g.fillRect(x,y,z,z);}
var kil=0.5+0.5*Math.sin(t*1.3+H.rnd(i,14)*6.28);var gr=g.createLinearGradient(x,y,x+z,y+z);gr.addColorStop(0,"rgba(255,255,255,"+(0.1*kil)+")");gr.addColorStop(0.5,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(x,y,z,z);}
function gambar(now){var t=now/1000;tur(now);
cam.x=Math.min(Math.max(cam.x,0),COLS);cam.y=Math.min(Math.max(cam.y,0),ROWS);cam.z=Math.min(Math.max(cam.z,fit()*0.9),zmax()*1.6);
g.setTransform(1,0,0,1,0,0);g.fillStyle="#05060a";g.fillRect(0,0,W,Hh);
var z=cam.z,ox=W/2-cam.x*z,oy=Hh/2-cam.y*z,WW=COLS*z,HH=ROWS*z;
if(siap&&utama){g.imageSmoothingEnabled=true;
/* napas kamera halus pada lukisan utama */
var nap=jalan&&z<fit()*1.5?1+0.018*Math.sin(t*0.35):1;g.save();g.translate(ox+WW/2,oy+HH/2);g.scale(nap,nap);tutup(g,utama,-WW/2,-HH/2,WW,HH);g.restore();
var c0=Math.max(0,Math.floor(-ox/z)),c1=Math.min(COLS-1,Math.floor((W-ox)/z)),r0=Math.max(0,Math.floor(-oy/z)),r1=Math.min(ROWS-1,Math.floor((Hh-oy)/z)),nv=(c1-c0+1)*(r1-r0+1);
if(z>=40&&nv>0){g.strokeStyle="rgba(0,0,0,"+(0.22*sm(40,160,z))+")";g.lineWidth=Math.max(1,z*0.02);g.beginPath();for(var cc=c0;cc<=c1+1;cc++){var xx=ox+cc*z;g.moveTo(xx,Math.max(0,oy+r0*z));g.lineTo(xx,Math.min(Hh,oy+(r1+1)*z));}for(var rr=r0;rr<=r1+1;rr++){var yy=oy+rr*z;g.moveTo(Math.max(0,ox+c0*z),yy);g.lineTo(Math.min(W,ox+(c1+1)*z),yy);}g.stroke();}
if(z>=20&&nv<=3600){var alfa=sm(20,170,z),kuat=0.7*(1-sm(90,320,z));g.globalAlpha=alfa;
for(var r=r0;r<=r1;r++)for(var c=c0;c<=c1;c++){var i=r*COLS+c,x=ox+c*z,y=oy+r*z,reaksi=i===aktif&&now-aktifT<2600?1-(now-aktifT)/2600:0;
g.save();g.beginPath();g.rect(x,y,z,z);g.clip();if(reaksi>0){var sk=1+0.12*Math.sin(reaksi*3.14);g.translate(x+z/2,y+z/2);g.scale(sk,sk);g.translate(-x-z/2,-y-z/2);}petakFoto(x,y,z,i,t+reaksi*3,kuat);g.restore();
if(reaksi>0){g.strokeStyle="rgba(255,236,170,"+(0.85*reaksi)+")";g.lineWidth=Math.max(2,z*0.03);g.strokeRect(x+2,y+2,z-4,z-4);}}
g.globalAlpha=1;
/* lapisan lukisan utama di atas petak (teknik photomosaic): bentuk besar tetap terbaca sampai zoom dalam */
var lap=0.5*(1-sm(50,240,z))*alfa;if(lap>0.01){g.globalAlpha=lap;tutup(g,utama,ox,oy,WW,HH);g.globalAlpha=1;}}

/* cahaya menyapu + partikel hidup + vinyet */
if(z<14){var sx2=ox+((t*0.05)%1.5-0.25)*WW,lg=g.createLinearGradient(sx2-WW*0.18,oy,sx2+WW*0.18,oy+HH*0.3);lg.addColorStop(0,"rgba(255,250,235,0)");lg.addColorStop(0.5,"rgba(255,250,235,0.1)");lg.addColorStop(1,"rgba(255,250,235,0)");g.fillStyle=lg;g.fillRect(ox,oy,WW,HH);
for(var pi=0;pi<PART.length;pi++){var pp=PART[pi];pp.y-=pp.v*0.016*(DIAM?0.3:1);if(pp.y<0)pp.y=1;var px=ox+((pp.x+Math.sin(t*0.4+pp.f)*0.01)%1)*WW,py=oy+pp.y*HH,tw=0.35+0.65*Math.abs(Math.sin(t*1.7+pp.f));g.fillStyle="rgba(255,244,214,"+(0.55*tw)+")";g.beginPath();g.arc(px,py,pp.r*dpr*Math.max(1,z/4),0,6.283);g.fill();}
var vg=g.createRadialGradient(ox+WW/2,oy+HH/2,Math.min(WW,HH)*0.35,ox+WW/2,oy+HH/2,Math.max(WW,HH)*0.75);vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,0.35)");g.fillStyle=vg;g.fillRect(ox,oy,WW,HH);}}
requestAnimationFrame(gambar);}
requestAnimationFrame(gambar);
var bp=document.getElementById("bp");
function ikon(){bp.innerHTML=jalan?'<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.jeda}</svg>':'<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.putar}</svg>';}
function berhenti(){jalan=false;ke=null;ikon();}
function putar(){jalan=true;fase=0;ke=null;ikon();}
function zoomDi(px,py,f,anim){var wx=(px-(W/2-cam.x*cam.z))/cam.z,wy=(py-(Hh/2-cam.y*cam.z))/cam.z,nz=Math.min(Math.max(cam.z*f,fit()*0.9),zmax()*1.6);var tx=wx-(px-W/2)/nz,ty=wy-(py-Hh/2)/nz;if(anim){set({x:tx,y:ty,z:nz},500);jalan=true;fase=-1;}else{cam.z=nz;cam.x=tx;cam.y=ty;}}
var tunda=0;function tampak(){ui.classList.remove("sembunyi");clearTimeout(tunda);tunda=setTimeout(function(){ui.classList.add("sembunyi");},2800);}
if(PRA)ui.style.display="none";else{tampak();ikon();}
var titik=new Map(),awal=null,ketukT=0,jarak0=0;
cv.addEventListener("pointerdown",function(e){cv.setPointerCapture(e.pointerId);titik.set(e.pointerId,{x:e.clientX*dpr,y:e.clientY*dpr});awal={x:e.clientX*dpr,y:e.clientY*dpr,t:Date.now(),gerak:0};if(titik.size===2){var a=[...titik.values()];jarak0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}cv.classList.add("tarik");tampak();});
cv.addEventListener("pointermove",function(e){tampak();if(!titik.has(e.pointerId))return;var p={x:e.clientX*dpr,y:e.clientY*dpr},l0=titik.get(e.pointerId);titik.set(e.pointerId,p);
if(titik.size===2){var a=[...titik.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(jarak0>0){berhenti();zoomDi((a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2,d/jarak0,false);}jarak0=d;if(awal)awal.gerak=99;return;}
var dx=p.x-l0.x,dy=p.y-l0.y;if(awal){awal.gerak+=Math.abs(dx)+Math.abs(dy);if(awal.gerak>8){if(jalan)berhenti();cam.x-=dx/cam.z;cam.y-=dy/cam.z;}}});
function lepas(e){titik.delete(e.pointerId);cv.classList.remove("tarik");if(titik.size<2)jarak0=0;if(!awal||titik.size)return;var cepat=Date.now()-awal.t<300&&awal.gerak<8;
if(cepat){var sek=Date.now();if(sek-ketukT<320){ketukT=0;berhenti();var wx=(awal.x-(W/2-cam.x*cam.z))/cam.z,wy=(awal.y-(Hh/2-cam.y*cam.z))/cam.z,c=Math.floor(wx),r=Math.floor(wy);if(c>=0&&c<COLS&&r>=0&&r<ROWS){set({x:c+0.5,y:r+0.5,z:zmax()*0.82},900);jalan=true;fase=-1;}}
else{ketukT=sek;var sebelum=jalan,tx0=awal.x,ty0=awal.y;setTimeout(function(){if(ketukT!==sek)return;if(cam.z>=14){var wx2=(tx0-(W/2-cam.x*cam.z))/cam.z,wy2=(ty0-(Hh/2-cam.y*cam.z))/cam.z,c2=Math.floor(wx2),r2=Math.floor(wy2);if(c2>=0&&c2<COLS&&r2>=0&&r2<ROWS){if(jalan)berhenti();aktif=r2*COLS+c2;aktifT=performance.now();if(typeof suaraEfek==="function")suaraEfek();return;}}if(sebelum)berhenti();else putar();},330);}}awal=null;}
cv.addEventListener("pointerup",lepas);cv.addEventListener("pointercancel",lepas);
cv.addEventListener("wheel",function(e){e.preventDefault();tampak();berhenti();zoomDi(e.clientX*dpr,e.clientY*dpr,Math.exp(-e.deltaY*0.0015),false);},{passive:false});
bp.addEventListener("click",function(){jalan?berhenti():putar();tampak();});
document.getElementById("bi").addEventListener("click",function(){berhenti();zoomDi(W/2,Hh/2,2.2,true);tampak();});
document.getElementById("bo").addEventListener("click",function(){berhenti();zoomDi(W/2,Hh/2,1/2.2,true);tampak();});
document.getElementById("bf").addEventListener("click",function(){berhenti();set({x:COLS/2,y:ROWS/2,z:fit()},900);jalan=true;fase=-1;tampak();});
var bs=document.getElementById("bs");
if(bs){bs.addEventListener("click",function(){if(suaraOn){suaraHenti();bs.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.bisu}</svg>';}else{suaraMulai();bs.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">${IKON.bunyi}</svg>';}tampak();});setInterval(function(){if(suaraOn)suaraVolume(cam.z,fit(),zmax());},200);}
addEventListener("keydown",function(e){tampak();if(e.key===" "){e.preventDefault();jalan?berhenti():putar();}else if(e.key==="+"||e.key==="="){berhenti();zoomDi(W/2,Hh/2,1.6,true);}else if(e.key==="-"){berhenti();zoomDi(W/2,Hh/2,1/1.6,true);}else if(e.key==="0"){berhenti();set({x:COLS/2,y:ROWS/2,z:fit()},900);jalan=true;fase=-1;}else if((e.key==="m"||e.key==="M")&&bs)bs.click();});
})();
</script></body></html>`;
}
