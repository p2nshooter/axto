/**
 * axto.io — page templates. Indonesian at the root, English under /en/. Called by ops/statis/museum.mjs once the
 * catalogue is ready; writes every page, the sitemap and the small site files into KELUAR.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { hargaTeks, nilai } from './opensea.mjs';

const BAHASA = ['id', 'en'];
const awalan = (b) => (b === 'id' ? '' : 'en/');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const angka = (b, n) => Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US');
const usd = (b, n, d = 0) => '$' + Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const persen = (b, n) => String(n).replace('.', b === 'id' ? ',' : '.') + '%';
const persenBuyback = (p) => (p >= 500000 ? 65 : p >= 250000 ? 60 : p >= 100000 ? 55 : 50);
const bersih = (p) => persenBuyback(p) - 3.5;
const rentang = (b, [lo, hi], f) => (lo === hi ? f(lo) : `${f(lo)} – ${f(hi)}`);

// ── gallery names and themes ────────────────────────────────────────────────────────────────────────────────────────
const TEMA = {
  time: ['Jam Hidup', 'Timepieces', 'Jam hidup yang menunjukkan waktu nyata — dari arloji hingga panel kendaraan.', 'Living timepieces that keep real time — from wristwatches to vehicle dials.'],
  stamp: ['Prangko Dunia', 'World Stamps', 'Prangko dari negeri-negeri imajiner: berukir, bergerak, dan berkilau emas.', 'Stamps from imaginary realms: engraved, animated and gilded.'],
  quran: ["Kaligrafi Al-Qur'an", "Qur'an Calligraphy", "Ayat-ayat Al-Qur'an dalam kaligrafi beriluminasi emas.", "Verses of the Qur'an in gold-illuminated calligraphy."],
  model: ['Potret', 'Portraits', 'Potret figur bergerak dalam busana, cahaya studio, dan suasana.', 'Animated portraits in couture, studio light and atmosphere.'],
  hadith: ['Kaligrafi Hadits', 'Hadith Calligraphy', 'Hadits pilihan dari kitab-kitab induk dalam kaligrafi klasik.', 'Selected hadith from the great collections in classical calligraphy.'],
};
const ROMAWI = ['', '', ' II', ' III'];
export const GRUP = [
  { id: 'utama', nama: ['Koleksi Utama', 'Signature Collections'], desk: ['Lima koleksi induk — setiap karya terbit 1 hingga 10 edisi sesuai tingkat kelangkaannya.', 'The five founding collections — each work issued in 1 to 10 editions according to its rarity.'] },
  { id: 'satu', nama: ['Seri Satu-Satunya (1/1)', 'One-of-One Series (1/1)'], desk: ['Setiap rancangan hanya ada satu dan tidak pernah diulang di koleksi AXTO mana pun.', 'Every design exists once and never appears in any other AXTO collection.'] },
  { id: 'heroes', nama: ['AXTO Heroes', 'AXTO Heroes'], desk: ['Tiga puluh empat seri figur pahlawan yang hidup — setiap figur satu-satunya.', 'Thirty-four series of living hero figures — every figure one of one.'] },
  { id: 'reserve', nama: ['Koleksi Reserve (1/1)', 'Reserve Collections (1/1)'], desk: ['Koleksi cadangan kaligrafi dan prangko — setiap karya satu-satunya.', 'Reserve collections of calligraphy and stamps — every work one of one.'] },
  { id: 'eksklusif', nama: ['Edisi Eksklusif', 'Exclusive Editions'], desk: ['Edisi terbatas sepuluh eksemplar untuk setiap karya.', 'Limited editions of ten for every work.'] },
];
export function galeri(c, data) {
  const kind = c.kind || (c.key.startsWith('one-') ? c.key.split('-')[1] : c.key.replace(/^ex-/, ''));
  const T = TEMA[kind];
  const seri = c.one ? ROMAWI[Number(c.key.split('-')[2] || 1)] : '';
  let nama, desk, grup;
  if (c.heroes) { grup = 'heroes'; const s = String(c.name).split('—').pop().trim(); nama = [c.name, c.name]; desk = [`Figur pahlawan yang hidup dari seri ${s}.`, `Living hero figures from the ${s} series.`]; }
  else if (c.reserve) { grup = 'reserve'; nama = [`AXTO Reserve · ${T[0]}`, `AXTO Reserve · ${T[1]}`]; desk = [T[2], T[3]]; }
  else if (c.exclusive) { grup = 'eksklusif'; nama = [`AXTO Exclusive · ${T[0]}`, `AXTO Exclusive · ${T[1]}`]; desk = [T[2], T[3]]; }
  else if (c.one) { grup = 'satu'; nama = [`AXTO ${T[0]} · 1/1${seri}`, `AXTO ${T[1]} · 1/1${seri}`]; desk = [T[2], T[3]]; }
  else { grup = 'utama'; nama = [`AXTO ${T[0]}`, `AXTO ${T[1]}`]; desk = [T[2], T[3]]; }
  const d = data[c.key] || { karya: c.max, edisi: [1, 1], supply: c.max, harga: [1000, 100000] };
  return { key: c.key, symbol: c.symbol, kind, grup, nama, desk, max: c.max, karya: d.karya, supply: d.supply, edisi: d.edisi, harga: d.harga, muslim: kind === 'quran' || kind === 'hadith' };
}
const AULA_ID = { 'art-nature': 'I — Seni & Alam', vehicles: 'II — Kendaraan', 'wild-earth': 'III — Bumi Liar', 'ocean-worlds': 'IV — Dunia Samudra', cosmos: 'V — Kosmos', 'flagship-odyssey': 'VI — Unggulan & Odisei' };

// small deterministic random numbers (changes once a day, so a day's builds are identical)
function acakHarian(benih) { let h = 1779033703 ^ benih.length; for (const ch of benih) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353), (h = (h << 13) | (h >>> 19)); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

// ── icons (gold line art) ───────────────────────────────────────────────────────────────────────────────────────────
const ikon = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IKON = {
  bingkai: ikon('<rect x="7" y="9" width="34" height="30" rx="2"/><rect x="12" y="14" width="24" height="20"/><path d="M14 31l6-7 5 5 3-3 6 5"/><circle cx="30" cy="19" r="2"/>'),
  ubin: ikon('<rect x="8" y="8" width="32" height="32" rx="2"/><path d="M16 8v32M24 8v32M32 8v32M8 16h32M8 24h32M8 32h32"/>'),
  toga: ikon('<path d="M4 19l20-9 20 9-20 9z"/><path d="M12 23v9c4 4 20 4 24 0v-9"/><path d="M42 20v10"/>'),
  buku: ikon('<path d="M24 13c-5-4-12-4-17-2v25c5-2 12-2 17 2 5-4 12-4 17-2V11c-5-2-12-2-17 2z"/><path d="M24 13v25"/><path d="M31 21c2 1 2 5 0 6M34 18c4 3 4 9 0 12"/>'),
  hadiah: ikon('<rect x="8" y="19" width="32" height="21" rx="2"/><path d="M6 13h36v6H6zM24 13v27"/><path d="M24 13c-3-6-11-6-10-1 1 3 10 1 10 1zM24 13c3-6 11-6 10-1-1 3-10 1-10 1z"/>'),
  perisai: ikon('<path d="M24 5l16 6v11c0 10-7 17-16 21C15 39 8 32 8 22V11z"/><path d="M17 24l5 5 9-10"/>'),
  tukar: ikon('<path d="M10 17h26l-6-6M38 31H12l6 6"/>'),
};

// ── texts ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const ISTIMEWA = (b, n) => [
  [IKON.bingkai, ['Kurasi Karya Berkualitas', 'Curated Excellence'], [`Standar estetika tinggi: ${n} mahakarya fotorealistik 1/1, jam hidup, prangko, kaligrafi, dan figur animasi.`, `Uncompromising aesthetics: ${n} photorealistic one-of-one masterpieces, living timepieces, stamps, calligraphy and animated figures.`]],
  [IKON.ubin, ['100.000 Karya Hidup, Satu Kanvas Bersuara', '100,000 Living Pieces, One Canvas with a Voice'], ['Tiap mahakarya berisi 100.000 ubin yang bergerak. Jelajahi dengan kamera otomatis, zoom, dan suara.', 'Each masterpiece holds 100,000 moving tiles. Explore it with an automatic camera, zoom and sound.']],
  [IKON.toga, ['Sahabat Belajar Siswa & Mahasiswa', 'A Study Companion for Students'], ['Bahan belajar digital yang praktis di era buku cetak mahal: bisa dibaca, didengar, dan diterjemahkan.', 'Practical digital learning in an age of costly printed books: to read, to listen to, and to translate.']],
  [IKON.buku, ['Khazanah Literasi Islami Beraudio', 'A Treasury of Islamic Literature, with Audio'], ["Al-Qur'an dilantunkan qari pilihan dengan sorotan kata demi kata; Hadits dari 12 kitab dibacakan beserta terjemahan.", "The Qur'an recited by renowned reciters with word-by-word highlighting; hadith from twelve collections read aloud with translation."]],
  [IKON.hadiah, ['Aset Multifungsi, Hantaran Penuh Makna', 'A Versatile Asset, a Meaningful Gift'], ['Bisa jadi koleksi jangka panjang, voucher istimewa, atau buah tangan penuh berkah.', 'A long-term collection, a distinguished voucher, or a gift full of blessing.']],
  [IKON.perisai, ['Jaminan Buyback 50%, Tanpa Batas Waktu', 'A 50% Buyback Guarantee, Without Time Limit'], ['AXTO.IO membeli kembali sebesar 50% dari harga perdana, seumur hidup, sesuai ketentuan.', 'AXTO.IO buys your work back at 50% of its first price, for life, under the programme terms.']],
  [IKON.tukar, ['Komitmen Purna-Manfaat', 'An After-Benefit Commitment'], ['Setelah seluruh manfaat keilmuan NFT ini selesai Anda petik, axto.io siap membelinya kembali sesuai ketentuan yang berlaku.', 'Once you have drawn every benefit of learning from your NFT, axto.io stands ready to buy it back under the terms in force.']],
];
const KEUNTUNGAN = [
  [['Langsung dari sumber resmi.', 'Straight from the source.'], ['Hak cipta tetap pada AXTO; alamat kontrak tampil di setiap karya.', 'Copyright stays with AXTO; the contract address is shown on every work.']],
  [['Harga tetap, kelangkaan jelas.', 'Fixed prices, clear scarcity.'], ['Classic (9–10 edisi) hingga Masterpiece (1 edisi).', 'From Classic (9–10 editions) to Masterpiece (a single edition).']],
  [['Masuk langsung ke dompet Anda.', 'Delivered to your own wallet.'], ['axto.io tidak pernah memegang private key.', 'axto.io never holds your private key.']],
  [['Biaya jaringan rendah.', 'Low network fees.'], ['Berjalan di jaringan Base; situs tersedia dalam Bahasa Indonesia.', 'Runs on Base; the site is available in Indonesian and English.']],
  [['Hak memamerkan karya.', 'The right to exhibit.'], ['Boleh ditampilkan untuk keperluan pribadi dan promosi.', 'Display your work privately and in promotion.']],
];
const MANFAAT = [
  [['Kepemilikan tercatat di blockchain.', 'Ownership recorded on the blockchain.'], ['Dapat dilihat publik di OpenSea.', 'Publicly visible on OpenSea.']],
  [['Keaslian bisa diperiksa.', 'Authenticity you can check.'], ['Kapan saja lewat alamat kontrak.', 'At any time, through the contract address.']],
  [['Kelangkaan nyata.', 'Real scarcity.'], ['1–10 edisi per karya; mahakarya hanya 1/1.', '1–10 editions per work; masterpieces are strictly one of one.']],
  [['Bebas dipindahkan.', 'Freely transferable.'], ['Dipamerkan, dihadiahkan, atau dijual kembali.', 'Exhibit it, give it, or sell it on.']],
  [['Karya yang hidup.', 'Works that live.'], ['Jam menunjukkan waktu nyata; prangko dan figur bergerak; kaligrafi bersuara.', 'Clocks keep real time; stamps and figures move; calligraphy speaks.']],
];
const KETENTUAN = [
  [['Acuan Mutlak Harga Perdana', 'The First Price Is the Reference'], ['Nilai buyback dihitung dari harga transaksi perdana (Address ke-1), tanpa terpengaruh harga pasar sekunder.', 'The buyback value is calculated from the first sale price (the first address), unaffected by secondary-market prices.']],
  [['Batas Estafet Kepemilikan', 'A Relay of Three Owners'], ['Buyback berlaku hingga maksimal 3 kali perpindahan kepemilikan (sampai Address ke-3).', 'The buyback right follows the work through its first three owners (up to the third address).']],
  [['Gugurnya Hak Buyback Secara Permanen', 'The Right Lapses Permanently'], ['Jika NFT berpindah tangan ke Address ke-4, hak buyback otomatis gugur selamanya.', 'When the NFT passes to a fourth address, the buyback right lapses automatically and for good.']],
  [['Address Terdaftar', 'Registered Addresses'], ['Hanya address yang terdaftar yang dapat melakukan buyback.', 'Only a registered address can request a buyback.']],
];
const PENAFIAN = ['NFT adalah aset digital. Harga di pasar sekunder dapat naik maupun turun dan tidak ada janji keuntungan. Periksa alamat kontrak dan harga sebelum menyetujui transaksi di dompet Anda, dan pastikan pembelian aset kripto diperbolehkan di wilayah Anda.', 'NFTs are digital assets. Secondary-market prices can rise or fall and no profit is promised. Check the contract address and the price before approving a transaction in your wallet, and make sure buying crypto-assets is permitted where you live.'];
const MUSHAF = ["Teks Al-Qur'an disalin persis dari Mushaf Utsmani riwayat Hafs (KFGQPC); NFT mewakili karya kaligrafinya, bukan hak atas ayat.", "Qur'anic text is copied exactly from the Uthmani Mushaf, Hafs narration (KFGQPC); the NFT represents the calligraphic artwork, not any right over the verses."];
const LANGKAH = [
  [['Siapkan dompet di jaringan Base', 'Prepare a wallet on Base'], ['Gunakan dompet kripto tepercaya (misalnya MetaMask, Coinbase Wallet, atau Rabby) dan pilih jaringan Base. Simpan frasa pemulihan Anda sendiri — axto.io tidak pernah memintanya.', 'Use a trusted crypto wallet (for example MetaMask, Coinbase Wallet or Rabby) and select the Base network. Keep your recovery phrase to yourself — axto.io will never ask for it.']],
  [['Isi saldo USDC', 'Fund it with USDC'], ['Pembelian memakai USDC di jaringan Base. Sisakan sedikit ETH di Base untuk biaya jaringan (gas), yang ditanggung pembeli.', 'Purchases are settled in USDC on Base. Keep a little ETH on Base for network fees (gas), which are paid by the buyer.']],
  [['Pilih karya', 'Choose your work'], ['Jelajahi aula mahakarya dan galeri. Setiap karya menampilkan harga tetap, jumlah edisi, tingkat kelangkaan, dan nilai buyback-nya.', 'Browse the masterpiece halls and the galleries. Every work shows its fixed price, its editions, its rarity tier and its buyback value.']],
  [['Periksa, lalu setujui', 'Check, then approve'], ['Tekan Miliki. Sebelum menyetujui di dompet, pastikan alamat situs axto.io, alamat kontrak, dan harga sudah benar.', 'Press Acquire. Before approving in your wallet, make sure the site is axto.io and the contract address and price are correct.']],
  [['NFT masuk ke dompet Anda', 'The NFT arrives in your wallet'], ['Karya dikirim langsung ke address Anda dan tercatat di blockchain — dapat dilihat di OpenSea dan BaseScan.', 'The work is sent straight to your address and recorded on-chain — visible on OpenSea and BaseScan.']],
  [['Daftarkan address Anda', 'Register your address'], ['Daftarkan address di Portal Member agar hak buyback Anda tercatat, dan simpan invoice pembelian Anda.', 'Register your address in the Member Portal so your buyback right is on record, and keep your purchase invoice.']],
];

// ── CSS ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const CSS_TAMBAH = `
.kartu.os .bingkai{display:block}.harga-os{margin:18px 0 0;font-size:1.3rem}.harga-os small{font-size:.75rem;color:var(--redup);letter-spacing:.1em}.detail .beli-os{margin:12px 0 4px}.kartu.os h3 a{color:inherit}.kartu.os .baris small{color:var(--redup);font-size:.8rem}.kartu.os .beli-os{margin-top:14px}.kartu.os .beli-os .tombol{margin:0;width:100%;justify-content:center;padding:13px 16px;font-size:.62rem;letter-spacing:.26em}.kartu.os .kecil{margin:10px 0 0;font-size:.78rem}.beli-status:empty{display:none}.lukis.gagal{animation:none}
header .m{max-width:1380px}.bahasa{font-size:.66rem;letter-spacing:.24em;border:1px solid var(--garis);padding:4px 10px;border-radius:99px;opacity:.85}
#menu-buka{display:none;background:none;border:1px solid var(--garis);color:var(--emas2);font-size:1.1rem;width:42px;height:42px;cursor:pointer}
.pentas{position:relative;overflow:hidden;isolation:isolate;margin-top:-74px;padding:120px 26px 70px;min-height:100vh;display:grid;align-items:center}
.pentas .latar{position:absolute;inset:-25% -10%;display:grid;grid-template-columns:repeat(7,1fr);gap:16px;transform:rotate(-9deg);opacity:.34;z-index:-3;animation:arus 80s linear infinite alternate}
.pentas .latar img{width:100%;aspect-ratio:3/4;object-fit:cover;border:5px solid #fff;box-shadow:0 14px 30px -12px rgba(80,60,20,.35)}.pentas .latar img:nth-child(2n){transform:translateY(18%)}
.pentas:before{content:"";position:absolute;inset:0;z-index:-2;background:radial-gradient(ellipse 75% 70% at 38% 50%,rgba(251,248,241,.96),rgba(251,248,241,.84) 60%,rgba(251,248,241,.6))}
.pentas .isi2{max-width:1380px;width:100%;margin:auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:56px;align-items:center}
.pentas h1{font-family:"Cinzel","Cormorant Garamond",serif;font-weight:600;font-size:clamp(3.4rem,9vw,7.6rem);letter-spacing:.18em;line-height:1;margin:.22em 0 .18em;filter:drop-shadow(0 8px 30px rgba(184,145,47,.3))}
.pentas .tagline{font-family:"Cormorant Garamond",Georgia,serif;font-style:italic;font-size:clamp(1.35rem,2.3vw,1.8rem);color:var(--emas2);margin:0 0 14px;line-height:1.4}
.pentas .lead{color:#4f4a40;font-size:1.04rem;max-width:560px}.pentas .tombol{margin:26px 12px 0 0}
.pentas .ornamen{justify-content:flex-start}.pentas .ornamen:before{display:none}
.panggung{position:relative;display:block;aspect-ratio:4/3.1;padding:clamp(16px,2.4vw,30px);background:linear-gradient(145deg,#f3e3b6,#c9a24a 22%,#f6e7bd 45%,#b48b33 70%,#efdba5);box-shadow:inset 0 0 0 1px rgba(110,80,15,.55),inset 0 0 0 9px rgba(255,248,225,.35),inset 0 0 0 10px rgba(110,80,15,.45),0 50px 90px -40px rgba(70,50,10,.6),0 0 80px -30px rgba(214,176,82,.7)}
.panggung .kanvas{position:relative;width:100%;height:100%;overflow:hidden;background:#11100d;box-shadow:inset 0 2px 14px rgba(0,0,0,.5)}
.panggung .lapis{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transform:scale(1.02);transition:opacity 1.4s var(--lembut)}
.panggung .lapis.gen{object-fit:contain;background:#0c0b09}.panggung .lapis.aktif{opacity:1;animation:kenburns 7.5s ease-out forwards}
@keyframes kenburns{from{transform:scale(1.02)}to{transform:scale(1.11) translate(-1.2%,-1%)}}
.panggung .kilau{position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.18) 50%,transparent 65%);background-size:250% 100%;animation:kilaukanvas 6.5s linear infinite}
@keyframes kilaukanvas{from{background-position:150% 0}to{background-position:-100% 0}}
.plakat2{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:18px;padding:14px 18px;background:rgba(255,253,248,.92);border:1px solid var(--garis);box-shadow:0 14px 30px -20px rgba(80,60,20,.4)}
.plakat2 small{display:block;font-size:.6rem;letter-spacing:.28em;text-transform:uppercase;color:var(--emas2)}.plakat2 b{display:block;font-family:"Cormorant Garamond",serif;font-size:1.35rem;font-weight:600;line-height:1.2}
.kendali{display:flex;gap:8px;align-items:center}.kendali button{width:40px;height:40px;border-radius:50%;border:1px solid var(--garis);background:#fffdf8;color:var(--emas2);cursor:pointer;font-size:.9rem;transition:all .3s}.kendali button:hover{background:var(--emas);color:#fff}
.s-bar{height:2px;background:var(--garis);margin-top:10px;overflow:hidden}.s-bar i{display:block;height:100%;width:0;background:var(--foil)}.s-bar.jalan i{animation:isi 6.5s linear forwards}@keyframes isi{to{width:100%}}
.ticker{position:relative;overflow:hidden;background:linear-gradient(90deg,#1f1a10,#2c2414 50%,#1f1a10);color:#f3e3b6;border-top:1px solid #8a6414;border-bottom:1px solid #8a6414;font-size:.82rem;letter-spacing:.06em;white-space:nowrap}
.ticker .jalur{display:inline-flex;gap:0;animation:lari 140s linear infinite;padding:12px 0}.ticker:hover .jalur{animation-play-state:paused}
.ticker a{color:#f3e3b6;padding:0 26px;border-right:1px solid rgba(214,176,82,.35)}.ticker a b{color:#e6c86f;font-weight:500}.ticker a:hover{color:#fff}
.ticker .label{position:absolute;left:0;top:0;bottom:0;z-index:2;display:flex;align-items:center;gap:8px;padding:0 18px;background:linear-gradient(90deg,#14110a 80%,transparent);color:#e6c86f;font-size:.62rem;letter-spacing:.32em;text-transform:uppercase}
.ticker .label i{width:7px;height:7px;border-radius:50%;background:#3ddc84;box-shadow:0 0 10px #3ddc84;animation:kedip 1.6s infinite}@keyframes kedip{50%{opacity:.25}}
@keyframes lari{to{transform:translateX(-50%)}}
.lari{overflow:hidden;padding:10px 0 4px;mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.lari .baris{display:flex;gap:18px;width:max-content;animation:lari 95s linear infinite}.lari .baris.balik{animation-direction:reverse;animation-duration:110s;margin-top:18px}.lari:hover .baris{animation-play-state:paused}
.ubin{position:relative;display:block;width:200px;flex:0 0 auto;background:#fff;padding:8px;border:1px solid var(--garis);box-shadow:0 16px 30px -22px rgba(80,60,20,.5);transition:transform .5s var(--lembut)}.ubin:hover{transform:translateY(-6px) scale(1.03)}
.ubin img,.ubin .lukis{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:var(--kartu2)}
.ubin span.t{display:block;padding:8px 2px 0;font-size:.74rem;color:var(--teks);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ubin span.t b{color:var(--emas2);font-weight:500}
.lukis{display:grid;place-items:center;color:var(--emas);font-size:.7rem;letter-spacing:.3em;background:linear-gradient(110deg,#f3eee2 30%,#fbf3dc 50%,#f3eee2 70%);background-size:220% 100%;animation:muat 1.8s linear infinite}.lukis.siap,.lukis:has(img){animation:none;background:#0c0b09}.lukis img{width:100%;height:100%;object-fit:contain;display:block}
@keyframes muat{to{background-position:-220% 0}}
.angka{grid-template-columns:repeat(4,1fr);max-width:1380px}
.istimewa{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:26px}
.istimewa article{position:relative;padding:34px 28px 28px;background:linear-gradient(170deg,#fffefb,var(--kartu)) padding-box,linear-gradient(150deg,rgba(184,145,47,.7),rgba(184,145,47,.1) 40%,rgba(184,145,47,.6)) border-box;border:1px solid transparent;box-shadow:0 20px 44px -30px rgba(80,60,20,.45);transition:transform .6s var(--lembut)}
.istimewa article:hover{transform:translateY(-6px)}.istimewa .no{position:absolute;top:-14px;left:24px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:.8rem;font-weight:600;color:#fff;background:var(--foil);box-shadow:0 6px 14px -4px rgba(140,100,20,.6)}
.istimewa svg{width:44px;height:44px;color:var(--emas)}.istimewa h3{font-size:1.38rem;margin:10px 0 6px;font-weight:600;line-height:1.25}.istimewa p{margin:0;color:var(--redup);font-size:.95rem}
.istimewa article.utama{background:linear-gradient(170deg,#fff8e6,#fbefd0) padding-box,var(--foil) border-box}
.dua{display:grid;grid-template-columns:1fr 1fr;gap:46px}.dua h3{font-size:1.7rem;margin:0 0 14px;padding-bottom:10px;border-bottom:1px solid var(--garis)}
.daftar{list-style:none;padding:0;margin:0}.daftar li{position:relative;padding:8px 0 8px 26px}.daftar li:before{content:"";position:absolute;left:4px;top:17px;width:8px;height:8px;background:var(--foil);transform:rotate(45deg)}.daftar b{font-weight:500}
.ketentuan{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;background:var(--garis);border:1px solid var(--garis)}
.ketentuan div{background:#fffdf8;padding:28px 28px 26px 74px;position:relative}.ketentuan i{position:absolute;left:24px;top:26px;width:34px;height:34px;border:1px solid var(--emas);border-radius:50%;display:grid;place-items:center;font-style:normal;font-family:"Cormorant Garamond",serif;font-size:1.2rem;color:var(--emas2)}
.ketentuan h3{margin:0 0 6px;font-size:1.3rem;font-weight:600}.ketentuan p{margin:0;color:var(--redup);font-size:.95rem}
.rumus{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:12px;margin:40px 0 8px}
.rumus div{min-width:140px;padding:16px 18px;text-align:center;background:#fffdf8;border:1px solid var(--garis)}.rumus b{display:block;font-family:"Cormorant Garamond",serif;font-size:2.1rem;line-height:1;font-weight:600;color:var(--emas2)}.rumus small{font-size:.66rem;letter-spacing:.14em;text-transform:uppercase;color:var(--redup)}
.rumus span{font-size:1.6rem;color:var(--emas)}.rumus div.hasil{background:var(--foil);border:0;box-shadow:0 14px 34px -14px rgba(140,100,20,.65)}.rumus div.hasil b,.rumus div.hasil small{color:#fff}
.estafet{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:34px 0 10px}
.estafet .node{width:150px;height:150px;border-radius:50%;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 35% 30%,#fffdf8,#f6ecd2);border:2px solid var(--emas);box-shadow:0 0 0 6px rgba(214,176,82,.16),0 20px 40px -24px rgba(80,60,20,.6);animation:nyala 6s infinite}
.estafet .node:nth-of-type(2){animation-delay:1.5s}.estafet .node:nth-of-type(3){animation-delay:3s}@keyframes nyala{0%,30%{box-shadow:0 0 0 6px rgba(214,176,82,.16),0 20px 40px -24px rgba(80,60,20,.6)}15%{box-shadow:0 0 0 14px rgba(214,176,82,.35),0 0 40px rgba(214,176,82,.7)}}
.estafet .node b{font-family:"Cormorant Garamond",serif;font-size:1.25rem;font-weight:600}.estafet .node small{font-size:.66rem;color:var(--redup);letter-spacing:.08em}.estafet .node strong{font-family:"Cormorant Garamond",serif;font-size:1.45rem;color:var(--emas2)}
.estafet .node.gugur{border-style:dashed;border-color:#b46a5a;background:#fbf3f0;animation:none;opacity:.85}.estafet .node.gugur strong{color:#a0473a}
.estafet .panah{font-size:1.6rem;color:var(--emas);animation:geser 2s infinite}@keyframes geser{50%{transform:translateX(5px)}}
.tabel{width:100%;border-collapse:collapse;background:#fffdf8;border:1px solid var(--garis);box-shadow:0 20px 40px -30px rgba(80,60,20,.45)}.tabel caption{font-family:"Cormorant Garamond",serif;font-size:1.4rem;font-weight:600;padding:14px;background:#f8efd9;border:1px solid var(--garis);border-bottom:0}
.tabel td,.tabel th{padding:13px 18px;border-bottom:1px solid var(--garis);text-align:left;font-weight:400}.tabel td:last-child,.tabel th:last-child{text-align:right}.tabel tfoot td{font-weight:600;background:linear-gradient(90deg,#2c2414,#4a3a1c);color:#f3e3b6;font-size:1.05rem}.tabel .min{color:#a0473a}
.tingkat tr.aktif td{background:#fbf0d2;font-weight:500}
.catatan{display:flex;gap:16px;align-items:flex-start;padding:20px 24px;margin:26px 0;background:#fdf6ec;border:1px solid rgba(184,145,47,.45);border-left:4px solid #b46a5a}.catatan b{color:#8a3d2f}
.kalk{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:30px;padding:30px;background:linear-gradient(#fffdf8,#fffdf8) padding-box,var(--foil) border-box;border:1px solid transparent;box-shadow:0 30px 60px -36px rgba(80,60,20,.5)}
.kalk label{display:block;font-size:.66rem;letter-spacing:.24em;text-transform:uppercase;color:var(--emas2);margin:12px 0 6px}.kalk input{width:100%;padding:14px;font:500 1.2rem "Cormorant Garamond",serif;border:1px solid var(--garis);background:#fff;color:var(--teks)}.kalk input:focus{outline:none;border-color:var(--emas)}
.kalk .cepat{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.kalk .cepat button{padding:6px 12px;border:1px solid var(--garis);background:#fff;color:var(--emas2);cursor:pointer;font:inherit;font-size:.8rem}.kalk .cepat button:hover{background:var(--emas);color:#fff}
.kalk dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:10px 18px;align-content:start}.kalk dt{color:var(--redup)}.kalk dd{margin:0;text-align:right;font-weight:500}.kalk dd.besar{font-family:"Cormorant Garamond",serif;font-size:2rem;font-weight:700;color:var(--emas2)}
.grup-kepala{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin:80px 0 26px;padding-bottom:14px;border-bottom:1px solid var(--garis)}.grup-kepala h2{margin:0;font-size:clamp(1.8rem,3vw,2.5rem)}.grup-kepala p{margin:4px 0 0;color:var(--redup);max-width:640px}
.grup-kepala .jml{display:flex;gap:22px}.grup-kepala .jml div{text-align:right}.grup-kepala .jml b{display:block;font-family:"Cormorant Garamond",serif;font-size:1.5rem;color:var(--emas2);line-height:1.1}.grup-kepala .jml small{font-size:.6rem;letter-spacing:.2em;text-transform:uppercase;color:var(--redup)}
.statistik{display:grid;grid-template-columns:1fr 1fr;gap:1px;margin-top:12px;background:var(--garis);border:1px solid var(--garis);font-size:.85rem}.statistik div{background:#fffdf8;padding:7px 10px}.statistik small{display:block;font-size:.56rem;letter-spacing:.2em;text-transform:uppercase;color:var(--emas2)}
.kartu .lukis{aspect-ratio:1}.kartu .desk{color:var(--redup);font-size:.9rem;margin:0}
.pita{display:flex;flex-wrap:wrap;justify-content:center;gap:1px;margin:0 auto 34px;max-width:980px;background:var(--garis);border:1px solid var(--garis)}.pita div{flex:1 1 150px;background:#fffdf8;padding:14px 10px;text-align:center}.pita b{display:block;font-family:"Cormorant Garamond",serif;font-size:1.5rem;color:var(--emas2)}.pita small{font-size:.6rem;letter-spacing:.2em;text-transform:uppercase;color:var(--redup)}
.langkah{counter-reset:l;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:24px}.langkah article{counter-increment:l;position:relative;padding:30px 26px 24px;background:#fffdf8;border:1px solid var(--garis)}
.langkah article:before{content:counter(l,decimal-leading-zero);font-family:"Cormorant Garamond",serif;font-size:2.6rem;font-weight:600;line-height:1;background:var(--foil);-webkit-background-clip:text;background-clip:text;color:transparent}.langkah h3{margin:10px 0 6px;font-size:1.3rem}.langkah p{margin:0;color:var(--redup);font-size:.95rem}
.tanya details{border-bottom:1px solid var(--garis);padding:4px 0}.tanya summary{cursor:pointer;list-style:none;padding:16px 36px 16px 0;position:relative;font-family:"Cormorant Garamond",serif;font-size:1.3rem;font-weight:600}.tanya summary::-webkit-details-marker{display:none}
.tanya summary:after{content:"+";position:absolute;right:6px;top:12px;font-size:1.5rem;color:var(--emas);transition:transform .4s}.tanya details[open] summary:after{transform:rotate(45deg)}.tanya details p{margin:0 0 18px;color:var(--redup)}
.penafian{max-width:980px;margin:40px auto 0;text-align:center;color:var(--redup);font-size:.82rem}
.pigura .lukis{position:relative;width:100%;aspect-ratio:1}
.gen{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:24px}.alat{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;align-items:center;margin:0 0 34px;color:var(--redup);font-size:.8rem;letter-spacing:.2em;text-transform:uppercase}
.alat input{width:150px;padding:12px;background:#fff;color:var(--teks);border:1px solid var(--garis);font:inherit;letter-spacing:.05em}.alat input:focus{outline:none;border-color:var(--emas)}.alat .tombol{margin:0;padding:12px 20px}
#bb{margin:16px 0 4px;padding:12px 14px;background:#fbf3dc;border:1px solid var(--garis)}#bb small{display:block;font-size:.6rem;letter-spacing:.24em;text-transform:uppercase;color:var(--emas2)}#bb b{font-family:"Cormorant Garamond",serif;font-size:1.5rem;color:var(--emas2)}
.segera{margin:18px 0 0;padding:12px 14px;border:1px dashed var(--emas);color:var(--emas2);font-size:.9rem}
@media(max-width:1000px){.pentas .isi2{grid-template-columns:1fr;gap:34px}.pentas{min-height:auto}.dua,.kalk{grid-template-columns:1fr}.ketentuan{grid-template-columns:1fr}}
@media(max-width:820px){#menu-buka{display:block}header nav{display:none;position:absolute;top:100%;left:0;right:0;flex-direction:column;align-items:center;gap:14px;padding:20px;background:rgba(251,248,241,.98);border-bottom:1px solid var(--garis)}body.menu-terbuka header nav{display:flex}footer nav{display:flex}.estafet .node{width:120px;height:120px}.ubin{width:150px}}
`;

export async function bangun(ctx) {
  const { katalog, gen, GALERI, KELUAR, SITUS, tulisBerkas, meta, harga, CSS } = ctx;
  const pasar = ctx.pasar ?? { koleksi: [], item: [] };
  const OS_HAL = 96; // works per page of the OpenSea lists
  const osPeta = new Map(pasar.item.map((it) => [`${it.a}:${it.t}`, it]));
  const hari = new Date().toISOString().slice(0, 10);
  const acak = acakHarian(hari);
  const pilih = (a) => a[Math.floor(acak() * a.length)];
  const GAL = gen.map((c) => galeri(c, GALERI));
  const semua = katalog.koleksi.flatMap((c) => c.karya.map((w) => [c, w]));
  const tersedia = semua.filter(([, w]) => w.tersedia);
  const halls = katalog.koleksi.length;
  const TOTAL_KARYA = GAL.reduce((a, c) => a + c.karya, 0);
  const TOTAL_SUPPLY = GAL.reduce((a, c) => a + c.supply, 0) + katalog.koleksi.reduce((a, c) => a + c.total, 0);
  const unggulanId = Object.fromEntries(GAL.map((c) => [c.key, 1 + Math.floor(acak() * c.max)]));
  const peta = [];
  const lukisan = GAL.filter((c) => c.kind !== 'model'); // drawn live on the homepage

  const halaman = ({ b, jalur, judul, desk, isi, gambar, ld, noindex }) => {
    const L = (id, en) => (b === 'id' ? id : en);
    const pre = awalan(b);
    const url = (bb) => `${SITUS}/${awalan(bb)}${jalur}`;
    const MENU = [['collections/', L('Mahakarya', 'Masterpieces')], ['opensea/', L('Di OpenSea', 'On OpenSea')], ['galleries/', L('Galeri axto.io', 'axto.io Galleries')], ['muslim/', L('NFT Muslim', 'Muslim NFTs')], ['buyback/', 'Buyback'], ['guide/', L('Panduan', 'Guide')], ['about/', L('Museum', 'The Museum')]]
      .map(([p, n]) => `<a href="/${pre}${p}">${n}</a>`).join('');
    const lain = b === 'id' ? 'en' : 'id';
    const tukar = `<a class="bahasa" href="/${awalan(lain)}${jalur}" hreflang="${lain}" lang="${lain}">${lain === 'en' ? 'EN' : 'ID'}</a>`;
    return `<!doctype html><html lang="${b}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)}</title><meta name="description" content="${esc(String(desk || '').slice(0, 160))}"><meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<link rel="canonical" href="${url(b)}"><link rel="alternate" hreflang="id" href="${url('id')}"><link rel="alternate" hreflang="en" href="${url('en')}"><link rel="alternate" hreflang="x-default" href="${url('id')}">
<meta property="og:title" content="${esc(judul)}"><meta property="og:description" content="${esc(String(desk || '').slice(0, 200))}"><meta property="og:type" content="website"><meta property="og:site_name" content="AXTO"><meta property="og:url" content="${url(b)}"><meta property="og:locale" content="${L('id_ID', 'en_US')}"><meta property="og:locale:alternate" content="${L('en_US', 'id_ID')}">
${gambar ? `<meta property="og:image" content="${esc(SITUS + gambar)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(SITUS + gambar)}">` : '<meta name="twitter:card" content="summary">'}<meta name="twitter:title" content="${esc(judul)}"><meta name="twitter:description" content="${esc(String(desk || '').slice(0, 200))}">
<meta name="theme-color" content="#fbf8f1"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Inter:wght@300;400;500&display=swap">
<link rel="stylesheet" href="/axto.css">${ld ? `<script type="application/ld+json">${json(ld)}</script>` : ''}</head><body>
<header><div class="m"><a class="logo foil" href="/${pre}" aria-label="AXTO">AXTO</a><nav>${MENU}${tukar}</nav><button id="menu-buka" aria-label="${L('Menu', 'Menu')}">☰</button></div></header>
${isi}<footer><a class="logo foil" href="/${pre}">AXTO</a><p class="ornamen">Digital · Education · Forever</p><nav>${MENU}${tukar}</nav>
<p>${L('Museum NFT hidup di jaringan Base. Kepemilikan dan asal-usul setiap karya tercatat publik dan dapat diperiksa siapa saja.', 'A living NFT museum on Base. The ownership and provenance of every work are public and verifiable by anyone.')}</p><p class="penafian" style="margin-top:8px">${esc(L(PENAFIAN[0], PENAFIAN[1]))}</p><p>© ${new Date().getUTCFullYear()} axto.io</p></footer>
<div id="cb"><div class="p"><b class="serif foil" style="font-size:1.3rem">${L('Pramuniaga', 'Concierge')}</b><div class="log"><p>${L('Selamat datang di AXTO. Tanyakan tentang karya, harga, cara membeli, atau jaminan buyback.', 'Welcome to AXTO. Ask about a work, a price, how to acquire, or the buyback guarantee.')}</p></div><input placeholder="${L('Ketik lalu tekan Enter…', 'Type and press Enter…')}" aria-label="${L('Tanya pramuniaga', 'Ask the concierge')}"></div><button class="b" aria-label="${L('Pramuniaga', 'Concierge')}">✦</button></div>
<script type="module" src="/axto.js"></script></body></html>`;
  };
  const tulis = (b, jalur, html, prio = 0.6) => { tulisBerkas(join(awalan(b) + jalur, 'index.html'), html); if (b === 'id') peta.push([jalur, prio]); };
  const kepala = (kicker, judul, sub, h = 'h2') => `<div class="kepala muncul"><p class="ornamen">${kicker}</p><${h} class="foil">${judul}</${h}>${sub ? `<p>${sub}</p>` : ''}</div>`;
  const remah = (b, xs) => ({ '@type': 'BreadcrumbList', itemListElement: xs.map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITUS}/${awalan(b)}${p}` })) });
  const namaAula = (b, c) => (b === 'id' ? AULA_ID[c.slug] || c.judul : c.judul);
  const kecil = (w) => w.kecil || w.gambar;

  for (const b of BAHASA) {
    const L = (id, en) => (b === 'id' ? id : en);
    const i = b === 'id' ? 0 : 1;
    const pre = awalan(b);
    const A = (n) => angka(b, n), U = (n, d) => usd(b, n, d), P = (n) => persen(b, n);
    const kartuKarya = (c, w) => `<a class="kartu muncul" href="/${pre}works/${c.slug}/${w.id}/"><span class="nomor">Nº ${String(w.id).padStart(3, '0')}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(kecil(w))}" alt="${esc(w.nama)}"></div><div class="i"><h3>${esc(w.nama)}</h3><div class="baris"><span class="harga">${U(c.harga)}</span><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? L('Tersedia', 'Available') : L('Terkoleksi', 'Collected')}</span></div></div></a>`;
    const kartuAula = (c) => `<a class="kartu muncul" href="/${pre}collections/${c.slug}/"><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(kecil(c.karya[0] || {}))}" alt="${esc(namaAula(b, c))}"></div><div class="i"><h3>${esc(namaAula(b, c))}</h3><div class="statistik"><div><small>${L('Tampil', 'On view')}</small>${A(c.karya.length)} ${L('karya', 'works')}</div><div><small>${L('Edisi', 'Edition')}</small>1/1</div><div><small>${L('Harga', 'Price')}</small>${U(c.harga)}</div><div><small>Buyback</small>${P(bersih(c.harga))} ${L('bersih', 'net')}</div></div></div></a>`;
    const kartuGaleri = (c) => `<a class="kartu muncul" href="/${pre}galleries/${c.key}/"><span class="nomor">${esc(c.symbol)}</span><div class="bingkai"><div class="lukis" data-k="${c.key}" data-id="${unggulanId[c.key]}" data-alt="${esc(c.nama[i])}">AXTO</div></div><div class="i"><h3>${esc(c.nama[i])}</h3><p class="desk">${esc(c.desk[i])}</p><div class="statistik"><div><small>${L('Karya', 'Works')}</small>${A(c.karya)}</div><div><small>${L('Eksemplar', 'Supply')}</small>${A(c.supply)}</div><div><small>${L('Edisi / karya', 'Editions / work')}</small>${rentang(b, c.edisi, (x) => (x === 1 && c.edisi[1] === 1 ? '1/1' : A(x)))}</div><div><small>${L('Harga', 'Price')}</small>${rentang(b, c.harga, (x) => U(x))}</div></div></div></a>`;
    const grupHtml = (gs, h = 'h2') => GRUP.map((gr) => {
      const isi = gs.filter((c) => c.grup === gr.id);
      if (!isi.length) return '';
      return `<div class="grup-kepala muncul" id="${gr.id}"><div><${h} class="foil">${esc(gr.nama[i])}</${h}><p>${esc(gr.desk[i])}</p></div><div class="jml"><div><b>${A(isi.length)}</b><small>${L('galeri', 'galleries')}</small></div><div><b>${A(isi.reduce((a, c) => a + c.karya, 0))}</b><small>${L('karya', 'works')}</small></div><div><b>${A(isi.reduce((a, c) => a + c.supply, 0))}</b><small>${L('eksemplar', 'supply')}</small></div></div></div><div class="grid">${isi.map(kartuGaleri).join('')}</div>`;
    }).join('');
    const istimewa = ISTIMEWA(b, A(semua.length)).map(([ik, j, d], n) => `<article class="muncul${n === 5 ? ' utama' : ''}"><span class="no">${n + 1}</span>${ik}<h3>${esc(j[i])}</h3><p>${esc(d[i])}</p></article>`).join('');
    const daftarLi = (xs) => `<ul class="daftar">${xs.map(([a, d]) => `<li><b>${esc(a[i])}</b> ${esc(d[i])}</li>`).join('')}</ul>`;
    const ketentuan = `<div class="ketentuan muncul">${KETENTUAN.map(([j, d], n) => `<div><i>${n + 1}</i><h3>${esc(j[i])}</h3><p>${esc(d[i])}</p></div>`).join('')}</div>`;
    const rumus = `<div class="rumus muncul"><div><b>50%</b><small>${L('Nilai dasar buyback', 'Buyback base')}</small></div><span>−</span><div><b>1%</b><small>${L('Layanan platform', 'Platform service')}</small></div><span>−</span><div><b>${P(2.5)}</b><small>${L('Royalti kreator', 'Creator royalty')}</small></div><span>=</span><div class="hasil"><b>${P(46.5)}</b><small>${L('Penerimaan bersih', 'Net to you')}</small></div></div><p class="kecil" style="text-align:center">${L('Seluruh potongan dihitung dari harga perdana.', 'Every deduction is calculated on the first price.')}</p>`;
    const estafet = `<div class="estafet muncul"><div class="node"><b>Address 1</b><small>${L('Harga perdana', 'First price')}</small><strong>${U(1000)}</strong></div><span class="panah">→</span><div class="node"><b>Address 2</b><small>${L('Diterima', 'Received')}</small><strong>${L('Gratis', 'As a gift')}</strong></div><span class="panah">→</span><div class="node"><b>Address 3</b><small>${L('Membeli', 'Buys')}</small><strong>${U(10000)}</strong></div><span class="panah">⇢</span><div class="node gugur"><b>Address 4</b><small>${L('Hak buyback', 'Buyback right')}</small><strong>${L('gugur', 'lapses')}</strong></div></div>`;
    const ikhtisar = `<table class="tabel muncul" style="max-width:720px;margin:30px auto 0"><caption>${L('Ikhtisar Dana Bersih Address 3', 'Net Proceeds for Address 3')}</caption><tbody><tr><td>${L('Nilai dasar buyback (50%)', 'Buyback base (50%)')}</td><td>${U(500, 2)}</td></tr><tr><td>${L('Biaya layanan platform (1%)', 'Platform service (1%)')}</td><td class="min">−${U(10, 2)}</td></tr><tr><td>${L('Apresiasi royalti kreator (2,5%)', 'Creator royalty (2.5%)')}</td><td class="min">−${U(25, 2)}</td></tr></tbody><tfoot><tr><td>${L('Total penerimaan bersih (46,5%)', 'Total net proceeds (46.5%)')}</td><td>${U(465, 2)}</td></tr></tfoot></table><p class="kecil" style="text-align:center">${L('Acuan selalu harga perdana Address 1 ($1.000), bukan harga yang dibayar Address 3 ($10.000).', 'The reference is always the first price paid by Address 1 ($1,000), not the price paid by Address 3 ($10,000).')}</p>`;
    const catatan = `<div class="catatan muncul"><span style="font-size:1.6rem">!</span><p style="margin:0"><b>${L('Catatan penting:', 'Please note:')}</b> ${L('Apabila Address 3 memindahtangankan NFT ini ke Address 4, fasilitas buyback seketika gugur secara permanen dan tidak lagi berlaku.', 'If Address 3 passes this NFT on to a fourth address, the buyback facility lapses at once, permanently.')}</p></div>`;
    const tingkatBaris = [[0, 100000, 50], [100000, 250000, 55], [250000, 500000, 60], [500000, 1e12, 65]];
    const promo = `<table class="tabel tingkat muncul"><caption>${L('Promo Pembuka Buyback', 'Opening Buyback Promotion')}</caption><thead><tr><th>${L('Harga perdana', 'First price')}</th><th>${L('Nilai dasar', 'Base')}</th><th>${L('Diterima bersih', 'Net to you')}</th></tr></thead><tbody>${tingkatBaris.map(([lo, hi, g]) => `<tr data-min="${lo}" data-max="${hi}"><td>${lo === 0 ? L(`di bawah ${U(100000)}`, `below ${U(100000)}`) : hi > 1e9 ? `${U(lo)} – ${U(1000000)}` : `${U(lo)} – ${L('di bawah', 'below')} ${U(hi)}`}</td><td>${g}%</td><td>${P(g - 3.5)}</td></tr>`).join('')}</tbody></table><p class="kecil">${L('Potongan layanan platform 1% dan royalti kreator 2,5% tetap berlaku. Voucher pembelian tidak mengurangi nilai buyback, yang selalu dihitung dari harga perdana sebelum voucher.', 'The 1% platform service and 2.5% creator royalty still apply. A purchase voucher does not reduce the buyback value, which is always calculated on the first price before the voucher.')}</p>`;
    const kalk = `<div class="kalk muncul" id="kalk"><div><h3 class="serif" style="margin:0;font-size:1.6rem">${L('Simulasi buyback Anda', 'Simulate your buyback')}</h3><label for="k-harga">${L('Harga perdana (USD)', 'First price (USD)')}</label><input id="k-harga" inputmode="decimal" value="100000"><div class="cepat">${[1000, 10000, 25000, 100000, 250000, 500000, 1000000].map((x) => `<button type="button" data-harga="${x}">${U(x)}</button>`).join('')}</div><label for="k-voucher">${L('Voucher pembelian (%)', 'Purchase voucher (%)')}</label><input id="k-voucher" inputmode="decimal" value="0"></div>
<dl><dt>${L('Dibayar saat membeli', 'Paid at purchase')}</dt><dd id="k-bayar"></dd><dt>${L('Nilai dasar buyback', 'Buyback base')}</dt><dd id="k-dasar"></dd><dt>${L('Layanan platform (1%)', 'Platform service (1%)')}</dt><dd id="k-layanan" class="min"></dd><dt>${L('Royalti kreator (2,5%)', 'Creator royalty (2.5%)')}</dt><dd id="k-royalti" class="min"></dd><dt style="align-self:center">${L('Diterima bersih', 'Net to you')} · <span id="k-persen"></span></dt><dd id="k-bersih" class="besar"></dd></dl></div>`;
    const FAQ = [
      [L('Apa itu AXTO?', 'What is AXTO?'), L(`AXTO adalah museum NFT hidup di jaringan Base: ${A(semua.length)} mahakarya fotorealistik 1/1 dan ${A(TOTAL_KARYA)} karya hidup di ${A(GAL.length)} galeri, semuanya tercatat di blockchain dan dapat diperiksa siapa saja.`, `AXTO is a living NFT museum on Base: ${A(semua.length)} photorealistic one-of-one masterpieces and ${A(TOTAL_KARYA)} living works across ${A(GAL.length)} galleries, all recorded on-chain and verifiable by anyone.`)],
      [L('Bagaimana cara membeli?', 'How do I buy?'), L('Siapkan dompet di jaringan Base berisi USDC, pilih karya, periksa alamat kontrak dan harga, lalu setujui pembelian di dompet Anda. NFT langsung masuk ke address Anda. Biaya jaringan (gas) ditanggung pembeli.', 'Prepare a wallet on Base holding USDC, choose a work, check the contract address and price, then approve the purchase in your wallet. The NFT goes straight to your address. Network fees (gas) are paid by the buyer.')],
      [L('Berapa nilai buyback yang saya terima?', 'How much does the buyback pay?'), L('50% dari harga perdana dikurangi layanan platform 1% dan royalti kreator 2,5% — 46,5% bersih. Promo pembuka: 55% untuk harga perdana $100.000 ke atas, 60% untuk $250.000 ke atas, dan 65% untuk $500.000 ke atas, dengan potongan yang sama.', '50% of the first price less the 1% platform service and the 2.5% creator royalty — 46.5% net. Opening promotion: 55% for a first price of $100,000 or more, 60% from $250,000 and 65% from $500,000, with the same deductions.')],
      [L('Siapa yang berhak atas buyback?', 'Who is entitled to the buyback?'), L('Address terdaftar yang memegang NFT sebagai pemilik ke-1, ke-2, atau ke-3. Begitu NFT berpindah ke address ke-4, hak buyback gugur permanen. Tidak ada batas waktu selama hak itu masih berlaku.', 'A registered address holding the NFT as its first, second or third owner. Once the NFT passes to a fourth address, the right lapses permanently. There is no time limit while the right stands.')],
      [L('Apakah nilai buyback mengikuti harga pasar?', 'Does the buyback follow the market price?'), L('Tidak. Acuannya selalu harga transaksi perdana, tidak terpengaruh harga pasar sekunder.', 'No. The reference is always the first sale price, unaffected by secondary-market prices.')],
      [L('Mata uang apa yang dipakai?', 'Which currency is used?'), L('USDC di jaringan Base. Siapkan juga sedikit ETH di Base untuk biaya jaringan.', 'USDC on Base. Keep a little ETH on Base for network fees as well.')],
      [L('Apakah karya saya bisa dijual di OpenSea?', 'Can I sell my work on OpenSea?'), L('Bisa. Kepemilikan tercatat di blockchain dan terlihat di OpenSea. Ingat batas estafet: perpindahan ke address ke-4 menggugurkan hak buyback.', 'Yes. Ownership is on-chain and visible on OpenSea. Remember the relay limit: a move to a fourth address ends the buyback right.')],
      [L('Apakah ada janji keuntungan?', 'Is any profit promised?'), PENAFIAN[i]],
    ];
    const faqHtml = `<div class="tanya muncul">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
    const faqLd = { '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
    const org = { '@type': 'Organization', '@id': `${SITUS}/#org`, name: 'AXTO', url: `${SITUS}/`, logo: `${SITUS}/favicon.ico`, sameAs: ['https://opensea.io/collection/axto-mahakarya'] };

    // ── home ──
    const urutAcak = (a) => { const x = a.slice(); for (let k = x.length - 1; k > 0; k--) { const j = Math.floor(acak() * (k + 1)); [x[k], x[j]] = [x[j], x[k]]; } return x; };
    const mosaik = urutAcak(semua).slice(0, 28).map(([, w]) => `<img src="${esc(kecil(w))}" alt="" decoding="async" loading="lazy">`).join('');
    const etalase = { m: urutAcak(semua).slice(0, 60).map(([c, w]) => ({ b: w.gambar, n: w.nama, c: namaAula(b, c), h: U(c.harga), u: `/${pre}works/${c.slug}/${w.id}/` })), k: lukisan.map((c) => ({ k: c.key, m: c.max, n: c.nama[i] })) };
    const ticker = [];
    for (let n = 0; n < 44; n++) {
      if (n % 4 === 0 && semua.length) { const [c, w] = pilih(semua); ticker.push(`<a href="/${pre}works/${c.slug}/${w.id}/"><b>${esc(w.nama)}</b> · ${L('Mahakarya', 'Masterpiece')} 1/1 · ${U(c.harga)} · ${w.tersedia ? L('Tersedia', 'Available') : L('Terkoleksi', 'Collected')}</a>`); continue; }
      const c = pilih(GAL), id = 1 + Math.floor(acak() * c.max), m = meta(c.key, id), h = harga(m);
      const tier = (m?.attributes || []).find((a) => a.trait_type === 'Tier')?.value, ed = (m?.attributes || []).find((a) => /^edition/i.test(a.trait_type))?.value;
      ticker.push(`<a href="/${pre}galleries/${c.key}/token/?id=${id}"><b>${esc(c.nama[i])}</b> Nº ${A(id)}${tier ? ` · ${esc(tier)}` : ''}${ed ? ` · ${String(ed).includes('/') ? esc(ed) : L(`${A(ed)} edisi`, `${A(ed)} editions`)}` : ''}${h ? ` · ${U(h)}` : ''}</a>`);
    }
    const ubinM = urutAcak(semua).slice(0, 14).map(([c, w]) => `<a class="ubin" href="/${pre}works/${c.slug}/${w.id}/"><img src="${esc(kecil(w))}" alt="${esc(w.nama)}" loading="lazy" decoding="async"><span class="t">${esc(w.nama)} · <b>${U(c.harga)}</b></span></a>`).join('');
    const ubinG = Array.from({ length: 14 }, () => { const c = pilih(lukisan), id = 1 + Math.floor(acak() * c.max), m = meta(c.key, id), h = harga(m); return `<a class="ubin" href="/${pre}galleries/${c.key}/token/?id=${id}"><span class="lukis" data-k="${c.key}" data-id="${id}" data-alt="${esc(m?.name)}">AXTO</span><span class="t">${esc(m?.name || c.nama[i])}${h ? ` · <b>${U(h)}</b>` : ''}</span></a>`; }).join('');
    const muslim = GAL.filter((c) => c.muslim);
    const ringkasGrup = GRUP.map((gr) => { const isi = GAL.filter((c) => c.grup === gr.id); return `<a class="kartu muncul" href="/${pre}galleries/#${gr.id}"><div class="bingkai"><div class="lukis" data-k="${isi[0].key}" data-id="${unggulanId[isi[0].key]}" data-alt="${esc(gr.nama[i])}">AXTO</div></div><div class="i"><h3>${esc(gr.nama[i])}</h3><p class="desk">${esc(gr.desk[i])}</p><div class="statistik"><div><small>${L('Galeri', 'Galleries')}</small>${A(isi.length)}</div><div><small>${L('Karya', 'Works')}</small>${A(isi.reduce((a, c) => a + c.karya, 0))}</div><div><small>${L('Eksemplar', 'Supply')}</small>${A(isi.reduce((a, c) => a + c.supply, 0))}</div><div><small>${L('Harga', 'Price')}</small>${rentang(b, [Math.min(...isi.map((c) => c.harga[0])), Math.max(...isi.map((c) => c.harga[1]))], (x) => U(x))}</div></div></div></a>`; }).join('');
    const pertama = semua[0]?.[1];
    tulis(b, '', halaman({ b, jalur: '', gambar: pertama?.gambar,
      judul: L('AXTO — Museum NFT Hidup: Mahakarya Digital dengan Jaminan Buyback', 'AXTO — A Living NFT Museum: Digital Masterpieces with a Buyback Guarantee'),
      desk: L(`${A(semua.length)} mahakarya 1/1 dan ${A(TOTAL_KARYA)} karya hidup di ${A(GAL.length)} galeri di jaringan Base. Harga tetap, langsung ke dompet Anda, jaminan buyback 46,5% bersih.`, `${A(semua.length)} one-of-one masterpieces and ${A(TOTAL_KARYA)} living works across ${A(GAL.length)} galleries on Base. Fixed prices, straight to your wallet, a 46.5% net buyback guarantee.`),
      ld: { '@context': 'https://schema.org', '@graph': [org, { '@type': 'WebSite', '@id': `${SITUS}/#web`, name: 'AXTO', url: `${SITUS}/${pre}`, inLanguage: b, publisher: { '@id': `${SITUS}/#org` } }, { '@type': 'Museum', name: 'AXTO', url: `${SITUS}/${pre}`, description: L('Museum NFT hidup di jaringan Base', 'A living NFT museum on Base'), isAccessibleForFree: true }, { '@type': 'ItemList', name: L('Galeri AXTO', 'AXTO galleries'), numberOfItems: halls + GAL.length, itemListElement: [...katalog.koleksi.map((c) => `${SITUS}/${pre}collections/${c.slug}/`), ...GAL.map((c) => `${SITUS}/${pre}galleries/${c.key}/`)].map((u, n) => ({ '@type': 'ListItem', position: n + 1, url: u })) }, faqLd] },
      isi: `<section class="pentas"><div class="latar" aria-hidden="true">${mosaik}</div><div class="isi2"><div><p class="ornamen">${L('Museum NFT Hidup · Jaringan Base', 'A Living NFT Museum · On Base')}</p><h1 class="foil">AXTO</h1>
<p class="tagline">${L('Mahakarya digital yang hidup, tercatat abadi, dan dijamin dibeli kembali.', 'Living digital masterpieces — recorded forever, and backed by a buyback guarantee.')}</p>
<p class="lead">${L(`${A(semua.length)} mahakarya di ${halls} aula dan ${A(TOTAL_KARYA)} karya hidup di ${A(GAL.length)} galeri — setiap karya terverifikasi di blockchain, masuk langsung ke dompet Anda, dan dilindungi Jaminan Buyback AXTO.`, `${A(semua.length)} masterpieces in ${halls} halls and ${A(TOTAL_KARYA)} living works across ${A(GAL.length)} galleries — every work verifiable on-chain, delivered straight to your wallet, and protected by the AXTO Buyback Guarantee.`)}</p>
<a class="tombol isi" href="/${pre}galleries/">${L('Masuki galeri', 'Enter the galleries')}</a><a class="tombol" href="/${pre}buyback/">${L('Jaminan buyback', 'Buyback guarantee')}</a></div>
<div><a class="panggung" id="panggung-tautan" href="/${pre}collections/" aria-label="${L('Karya yang sedang tampil', 'Work on display')}"><div class="kanvas" id="panggung"><img class="lapis" alt=""><img class="lapis" alt=""><span class="kilau"></span></div></a>
<div class="plakat2"><div><small id="cap-c">${L('Sedang dipamerkan', 'Now showing')}</small><b id="cap-n">AXTO</b><span class="harga" id="cap-h"></span> <a id="cap-u" class="kecil" href="/${pre}collections/">${L('Lihat karya →', 'View work →')}</a></div><div class="kendali"><button id="s-acak" aria-label="${L('Acak', 'Shuffle')}">✦</button><button id="s-play" aria-label="${L('Jeda', 'Pause')}">❚❚</button><button id="s-next" aria-label="${L('Berikutnya', 'Next')}">→</button></div></div><div class="s-bar" id="s-bar"><i></i></div></div></div>
<script type="application/json" id="etalase">${json(etalase)}</script></section>
<div class="ticker" aria-label="${L('Stok berjalan', 'Running stock')}"><span class="label"><i></i>${L('Stok', 'Stock')}</span><div class="jalur">${ticker.join('')}${ticker.join('')}</div></div>
<section class="angka"><div><b class="foil" data-hitung="${semua.length}">${A(semua.length)}</b><small>${L('Mahakarya dipamerkan', 'Masterpieces on view')}</small></div><div><b class="foil" data-hitung="${halls + GAL.length}">${A(halls + GAL.length)}</b><small>${L('Aula & galeri', 'Halls & galleries')}</small></div><div><b class="foil" data-hitung="${TOTAL_KARYA}">${A(TOTAL_KARYA)}</b><small>${L('Karya hidup', 'Living works')}</small></div><div><b class="foil" data-hitung="${TOTAL_SUPPLY}">${A(TOTAL_SUPPLY)}</b><small>${L('Total eksemplar NFT', 'Total NFT supply')}</small></div></section>
<div class="bagian">${kepala(L('Stok Berjalan', 'Running Stock'), L('Sedang di dinding museum', 'Now on the museum walls'), L('Pilihan acak dari seluruh koleksi — arahkan kursor untuk berhenti, sentuh untuk melihat.', 'A random selection from the whole museum — hover to pause, tap to view.'))}</div>
<div class="lari"><div class="baris">${ubinM}${ubinM}</div><div class="baris balik">${ubinG}${ubinG}</div></div>
<div class="bagian">${kepala('AXTO.IO', L('Keistimewaan Memiliki NFT AXTO', 'The Privileges of an AXTO NFT'), L('Tujuh alasan para kolektor memilih AXTO.', 'Seven reasons collectors choose AXTO.'))}<div class="istimewa">${istimewa}</div>
${kepala(L('Program Buyback', 'Buyback Programme'), L('Jaminan Buyback 50%, Tanpa Batas Waktu', 'A 50% Buyback Guarantee, Without Time Limit'), L('Ketentuan dan tata kelola yang jelas, dihitung dari harga perdana.', 'Clear terms and governance, calculated on the first price.'))}${ketentuan}${rumus}${estafet}${ikhtisar}${catatan}<p style="text-align:center"><a class="tombol isi" href="/${pre}buyback/">${L('Simulasikan buyback Anda', 'Simulate your buyback')}</a></p>
${kepala(L('Enam Aula', 'Six Halls'), L('Aula Mahakarya', 'The Masterpiece Halls'), L('Setiap aula adalah edisi tertutup dengan kontraknya sendiri — setiap karya satu-satunya.', 'Each hall is a closed edition with its own contract — every work one of one.'))}<div class="grid">${katalog.koleksi.map(kartuAula).join('')}</div>
${kepala(L('Galeri', 'Galleries'), L(`${A(GAL.length)} Galeri Karya Hidup`, `${A(GAL.length)} Galleries of Living Works`), L(`${A(TOTAL_KARYA)} karya, ${A(TOTAL_SUPPLY)} eksemplar NFT — setiap karya bisa dibuka satu per satu.`, `${A(TOTAL_KARYA)} works, ${A(TOTAL_SUPPLY)} NFTs in supply — every work can be opened one by one.`))}<div class="grid">${ringkasGrup}</div><p style="text-align:center"><a class="tombol isi" href="/${pre}galleries/">${L('Lihat semua galeri', 'See every gallery')}</a> <a class="tombol" href="/${pre}muslim/">${L('NFT Muslim', 'Muslim NFTs')} (${A(muslim.length)})</a></p>
<div class="dua" style="margin-top:96px"><div class="muncul"><h3 class="foil">${L('Keuntungan Membeli di axto.io', 'Why Buy at axto.io')}</h3>${daftarLi(KEUNTUNGAN)}</div><div class="muncul"><h3 class="foil">${L('Manfaat Memiliki NFT', 'What Owning an NFT Gives You')}</h3>${daftarLi(MANFAAT)}</div></div>
${kepala(L('Panduan', 'Guide'), L('Cara Membeli NFT', 'How to Buy an NFT'), L('Enam langkah sederhana, dari dompet hingga koleksi Anda.', 'Six simple steps, from wallet to collection.'))}<div class="langkah">${LANGKAH.map(([j, d]) => `<article class="muncul"><h3>${esc(j[i])}</h3><p>${esc(d[i])}</p></article>`).join('')}</div>
${kepala(L('Tanya Jawab', 'Questions'), L('Yang Sering Ditanyakan', 'Frequently Asked'), '')}${faqHtml}<p class="penafian">${esc(MUSHAF[i])}</p></div>
<section class="kutip muncul"><blockquote>${L('Sebuah mahakarya bukan sekadar berkas. Ia adalah janji bahwa hanya ada satu — dan itu milik Anda.', 'A masterpiece is not a file. It is a promise that there is only one — and that it is yours.')}</blockquote><span class="permata"></span><p class="ornamen">Digital · Education · Forever</p></section>` }), 1);

    // ── masterpiece halls ──
    tulis(b, 'collections/', halaman({ b, jalur: 'collections/', judul: L('Aula Mahakarya — AXTO', 'Masterpiece Halls — AXTO'), desk: L(`${halls} aula mahakarya fotorealistik 1/1 di jaringan Base, ${A(semua.length)} karya dipamerkan.`, `${halls} halls of photorealistic one-of-one masterpieces on Base, ${A(semua.length)} works on view.`), gambar: pertama?.gambar,
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('Aula Mahakarya', 'Masterpiece Halls'), url: `${SITUS}/${pre}collections/` }, remah(b, [['AXTO', ''], [L('Mahakarya', 'Masterpieces'), 'collections/']])] },
      isi: `<main>${kepala(L('Enam Aula', 'Six Halls'), L('Aula Mahakarya', 'Masterpiece Halls'), L('Setiap aula adalah edisi tertutup dengan kontraknya sendiri.', 'Each hall is a closed edition with its own contract.'), 'h1')}<div class="pita"><div><b>${A(semua.length)}</b><small>${L('Dipamerkan', 'On view')}</small></div><div><b>${A(katalog.koleksi.reduce((a, c) => a + c.total, 0))}</b><small>${L('Total karya', 'Total works')}</small></div><div><b>${A(tersedia.length)}</b><small>${L('Tersedia', 'Available')}</small></div><div><b>1/1</b><small>${L('Edisi', 'Edition')}</small></div></div><div class="grid">${katalog.koleksi.map(kartuAula).join('')}</div></main>` }), 0.9);
    for (const c of katalog.koleksi) {
      const nm = namaAula(b, c);
      tulis(b, `collections/${c.slug}/`, halaman({ b, jalur: `collections/${c.slug}/`, judul: `${nm} — AXTO`, desk: L(`${c.nama}: ${A(c.karya.length)} mahakarya 1/1, ${U(c.harga)} per karya, jaminan buyback ${P(bersih(c.harga))} bersih.`, `${c.nama}: ${A(c.karya.length)} one-of-one masterpieces at ${U(c.harga)} each, ${P(bersih(c.harga))} net buyback guarantee.`), gambar: c.karya[0]?.gambar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: nm, url: `${SITUS}/${pre}collections/${c.slug}/`, numberOfItems: c.karya.length }, remah(b, [['AXTO', ''], [L('Mahakarya', 'Masterpieces'), 'collections/'], [nm, `collections/${c.slug}/`]])] },
        isi: `<main><p class="jejak"><a href="/${pre}collections/">${L('Mahakarya', 'Masterpieces')}</a></p>${kepala(`${esc(c.nama)} · ${esc(c.simbol)}`, esc(nm), `<a href="https://basescan.org/address/${c.alamat}" rel="noopener">${L('Alamat kontrak', 'Contract address')}</a>`, 'h1')}<div class="pita"><div><b>${A(c.karya.length)}</b><small>${L('Dipamerkan', 'On view')}</small></div><div><b>${A(c.total)}</b><small>${L('Total karya', 'Total works')}</small></div><div><b>${A(c.karya.filter((w) => w.tersedia).length)}</b><small>${L('Tersedia', 'Available')}</small></div><div><b>${U(c.harga)}</b><small>${L('Harga', 'Price')}</small></div><div><b>${P(bersih(c.harga))}</b><small>${L('Buyback bersih', 'Net buyback')}</small></div></div><div class="grid">${c.karya.map((w) => kartuKarya(c, w)).join('')}</div></main>` }), 0.8);
      for (const w of c.karya) {
        const os = `https://opensea.io/assets/base/${c.alamat}/${w.id}`;
        const osIt = osPeta.get(`${c.alamat.toLowerCase()}:${w.id}`);
        const bb = (c.harga * bersih(c.harga)) / 100;
        tulis(b, `works/${c.slug}/${w.id}/`, halaman({ b, jalur: `works/${c.slug}/${w.id}/`, judul: `${w.nama} — ${nm} — AXTO`, desk: w.desk, gambar: w.gambar,
          ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'VisualArtwork', name: w.nama, description: w.desk, image: SITUS + w.gambar, artform: 'Digital art', artEdition: 1, creator: { '@id': `${SITUS}/#org` }, url: `${SITUS}/${pre}works/${c.slug}/${w.id}/`, offers: { '@type': 'Offer', price: c.harga, priceCurrency: 'USD', availability: w.tersedia ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: os } }, remah(b, [['AXTO', ''], [L('Mahakarya', 'Masterpieces'), 'collections/'], [nm, `collections/${c.slug}/`], [w.nama, `works/${c.slug}/${w.id}/`]])] },
          isi: `<main><p class="jejak"><a href="/${pre}collections/">${L('Mahakarya', 'Masterpieces')}</a> · <a href="/${pre}collections/${c.slug}/">${esc(nm)}</a></p><div class="detail"><div class="pigura muncul"><img src="${esc(w.gambar)}" alt="${esc(w.nama)}" data-layar="${esc(w.gambar)}" data-jenis="img"></div>
<div class="plakat"><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? L('Tersedia', 'Available') : L('Terkoleksi', 'Collected')}</span><h1 class="foil">${esc(w.nama)}</h1><div class="harga">${U(c.harga)}</div>
<div id="bb" style="display:block"><small>${L('Jaminan buyback', 'Buyback guarantee')}</small><b>${U(bb, 2)}</b> <span class="kecil">${L('diterima bersih', 'net to you')} · ${P(bersih(c.harga))} ${L('dari harga perdana', 'of the first price')}</span></div><p>${esc(w.desk)}</p>
<div class="attr">${w.atribut.map((a) => `<div><small>${esc(a.trait_type)}</small>${esc(a.value)}</div>`).join('')}</div>
${w.hidup ? `<button class="tombol" data-layar="${esc(w.hidup)}">✦ ${L('Saksikan karya hidupnya', 'Experience it alive')}</button>` : ''}${osIt ? `<p class="harga-os"><b class="foil">${esc(hargaTeks(osIt.v, osIt.d, osIt.c))}</b> <small>${L('terlisting di OpenSea', 'listed on OpenSea')}</small></p><div class="beli-os" data-kontrak="${osIt.a}" data-id="${osIt.t}" data-lang="${b}"></div><a class="tombol" href="${os}" target="_blank" rel="noopener">${L('Lihat di OpenSea', 'View on OpenSea')}</a>` : w.tersedia ? `<p class="segera">${L('Pemesanan langsung di axto.io segera dibuka; karya dikirim langsung ke dompet Anda.', 'Direct ordering at axto.io opens soon; the work is sent straight to your wallet.')}</p>` : `<a class="tombol" href="${os}" target="_blank" rel="noopener">${L('Lihat di OpenSea', 'View on OpenSea')}</a>`}<a class="tombol" href="https://basescan.org/token/${c.alamat}?a=${w.id}" rel="noopener">${L('Asal-usul', 'Provenance')}</a>
<p class="jejak" style="margin-top:26px">Nº ${String(w.id).padStart(3, '0')} · ${esc(c.simbol)} · ERC-721 · Base · ${L('Edisi 1/1', 'Edition 1/1')}</p></div></div></main>
<div class="layar" id="layar"><button class="tombol" aria-label="${L('Tutup', 'Close')}">${L('Tutup', 'Close')} ✕</button><div class="isi" style="width:100%;height:100%"></div></div>` }), 0.7);
      }
    }

    // ── galleries ──
    tulis(b, 'galleries/', halaman({ b, jalur: 'galleries/', judul: L(`${A(GAL.length)} Galeri NFT Hidup — ${A(TOTAL_KARYA)} Karya — AXTO`, `${A(GAL.length)} Living NFT Galleries — ${A(TOTAL_KARYA)} Works — AXTO`), desk: L(`Seluruh NFT AXTO: ${A(TOTAL_KARYA)} karya dan ${A(TOTAL_SUPPLY)} eksemplar di ${A(GAL.length)} galeri — jam hidup, prangko, kaligrafi, potret, dan Heroes.`, `Every AXTO NFT: ${A(TOTAL_KARYA)} works and ${A(TOTAL_SUPPLY)} NFTs in supply across ${A(GAL.length)} galleries — living timepieces, stamps, calligraphy, portraits and Heroes.`),
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('Galeri AXTO', 'AXTO Galleries'), url: `${SITUS}/${pre}galleries/`, numberOfItems: GAL.length }, remah(b, [['AXTO', ''], [L('Galeri', 'Galleries'), 'galleries/']])] },
      isi: `<main>${kepala(L('Seluruh Koleksi', 'The Whole Collection'), L('Galeri Museum AXTO', 'The AXTO Museum Galleries'), L('Setiap NFT yang pernah dibuat AXTO, dengan total di setiap galeri.', 'Every NFT AXTO has ever created, with the totals of every gallery.'), 'h1')}
<div class="pita"><div><b>${A(GAL.length)}</b><small>${L('Galeri', 'Galleries')}</small></div><div><b>${A(TOTAL_KARYA)}</b><small>${L('Karya', 'Works')}</small></div><div><b>${A(TOTAL_SUPPLY - katalog.koleksi.reduce((a, c) => a + c.total, 0))}</b><small>${L('Eksemplar NFT', 'NFT supply')}</small></div><div><b>${U(1)} – ${U(100000)}</b><small>${L('Rentang harga', 'Price range')}</small></div></div>
<p style="text-align:center">${GRUP.map((gr) => `<a class="lencana" style="margin:4px" href="#${gr.id}">${esc(gr.nama[i])}</a>`).join('')}</p>${grupHtml(GAL)}</main>` }), 0.9);
    for (const c of GAL) {
      const jalur = `galleries/${c.key}/`;
      const gr = GRUP.find((x) => x.id === c.grup);
      tulis(b, jalur, halaman({ b, jalur, judul: L(`${c.nama[0]} — ${A(c.karya)} Karya NFT — AXTO`, `${c.nama[1]} — ${A(c.karya)} NFT Works — AXTO`), desk: `${c.desk[i]} ${L(`${A(c.karya)} karya, ${A(c.supply)} eksemplar, harga ${rentang(b, c.harga, (x) => U(x))}.`, `${A(c.karya)} works, ${A(c.supply)} in supply, priced ${rentang(b, c.harga, (x) => U(x))}.`)}`,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: c.nama[i], description: c.desk[i], url: `${SITUS}/${pre}${jalur}`, numberOfItems: c.karya }, remah(b, [['AXTO', ''], [L('Galeri', 'Galleries'), 'galleries/'], [c.nama[i], jalur]])] },
        isi: `<main><p class="jejak"><a href="/${pre}galleries/">${L('Galeri', 'Galleries')}</a> · <a href="/${pre}galleries/#${gr.id}">${esc(gr.nama[i])}</a></p>${kepala(esc(c.symbol), esc(c.nama[i]), esc(c.desk[i]), 'h1')}
<div class="pita"><div><b>${A(c.karya)}</b><small>${L('Karya', 'Works')}</small></div><div><b>${A(c.supply)}</b><small>${L('Eksemplar', 'Supply')}</small></div><div><b>${rentang(b, c.edisi, (x) => (c.edisi[1] === 1 ? '1/1' : A(x)))}</b><small>${L('Edisi / karya', 'Editions / work')}</small></div><div><b>${rentang(b, c.harga, (x) => U(x))}</b><small>${L('Harga', 'Price')}</small></div><div><b>${rentang(b, [bersih(c.harga[0]), bersih(c.harga[1])], (x) => P(x))}</b><small>${L('Buyback bersih', 'Net buyback')}</small></div></div>
<div class="alat"><button class="tombol" id="mundur" aria-label="${L('Halaman sebelumnya', 'Previous page')}">←</button> ${L('hal.', 'page')} <input id="pg" type="number" min="1" max="${Math.ceil(c.max / 24)}" aria-label="${L('halaman', 'page')}"> ${L('dari', 'of')} ${A(Math.ceil(c.max / 24))} <button class="tombol" id="maju" aria-label="${L('Halaman berikutnya', 'Next page')}">→</button>
<form id="lompat" style="display:flex;gap:10px"><input id="id" inputmode="numeric" placeholder="${L('Nomor karya', 'Work Nº')}" aria-label="${L('Nomor karya', 'Work number')}"><button class="tombol">${L('Buka', 'Open')}</button></form><button class="tombol" id="acak">✦ ${L('Acak', 'Random')}</button></div><div class="gen" id="g" data-k="${c.key}" data-max="${c.max}"></div></main>` }), 0.7);
      tulis(b, `${jalur}token/`, halaman({ b, jalur: `${jalur}token/`, noindex: true, judul: `${c.nama[i]} — AXTO`, desk: c.desk[i],
        isi: `<main><p class="jejak"><a href="/${pre}galleries/">${L('Galeri', 'Galleries')}</a> · <a href="/${pre}${jalur}">${esc(c.nama[i])}</a></p><div class="detail" id="token" data-k="${c.key}" data-max="${c.max}"><div class="pigura"><img id="v" alt="" style="aspect-ratio:1;cursor:default;background:#0c0b09"></div>
<div class="plakat"><span class="lencana" id="no"></span><h1 id="n" class="foil"></h1><div class="harga" id="h"></div><div id="bb"></div><p id="d"></p><div class="attr" id="a"></div>
<p class="segera">${L('Pemesanan langsung di axto.io segera dibuka. Karya akan dikirim langsung ke dompet Anda.', 'Direct ordering at axto.io opens soon. The work will be sent straight to your wallet.')} <a href="/${pre}guide/">${L('Panduan membeli', 'Buying guide')}</a></p><div id="nav" style="margin-top:12px"></div><p class="jejak" style="margin-top:22px">${esc(c.symbol)} · Base</p></div></div></main>` }), 0.3);
    }

    // ── On OpenSea: only works listed there right now (read from the marketplace at every build) ──
    {
      const tglOs = pasar.dibangun ? new Date(pasar.dibangun).toLocaleString(b === 'id' ? 'id-ID' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }) : '';
      const usdOs = (it) => (pasar.ethUsd && /^W?ETH$/i.test(it.c) ? `≈ ${U(nilai(it.v, it.d) * pasar.ethUsd)}` : '');
      const kartuOs = (it, nama) => {
        const judul = it.n || `${nama} #${it.t}`;
        const tujuan = it.w ? `/${pre}${it.w}` : it.k ? `/${pre}galleries/${it.k}/token/?id=${it.i}` : `https://opensea.io/item/base/${it.a}/${it.t}`;
        const seni = it.g ? `<img loading="lazy" decoding="async" src="${esc(it.g)}" alt="${esc(judul)}">` : it.k ? `<div class="lukis" data-k="${esc(it.k)}" data-id="${it.i}" data-alt="${esc(judul)}">AXTO</div>` : `<div class="lukis gagal">AXTO</div>`;
        return `<article class="kartu muncul os"><a class="bingkai" href="${esc(tujuan)}">${seni}</a><div class="i"><h3><a href="${esc(tujuan)}">${esc(judul)}</a></h3><div class="baris"><b class="foil">${esc(hargaTeks(it.v, it.d, it.c))}</b><small>${usdOs(it)}</small></div><div class="beli-os" data-kontrak="${it.a}" data-id="${it.t}" data-lang="${b}"></div><p class="kecil"><a href="https://opensea.io/item/base/${it.a}/${it.t}" target="_blank" rel="noopener">${L('Lihat di OpenSea ↗', 'View on OpenSea ↗')}</a></p></div></article>`;
      };
      const per = new Map(pasar.koleksi.map((c) => [c.slug, pasar.item.filter((it) => it.s === c.slug)]));
      const jumlahOs = pasar.item.length;
      const pengantar = L('Hanya karya yang saat ini benar-benar terlisting di OpenSea. Setiap karya di sini bisa dibeli di OpenSea, atau langsung di axto.io dengan dompet Anda — NFT masuk langsung ke address Anda.', 'Only works that are listed on OpenSea right now. Every work here can be bought on OpenSea, or directly at axto.io with your own wallet — the NFT arrives straight at your address.');
      const kosong = `<p class="segera" style="text-align:center">${L('Daftar listing OpenSea sedang diperbarui. Sementara itu, jelajahi', 'The OpenSea listing list is being refreshed. Meanwhile, explore')} <a href="/${pre}galleries/">${L('Galeri axto.io', 'the axto.io Galleries')}</a>.</p>`;
      const kartuKoleksiOs = (c) => { const isi = per.get(c.slug); return `<a class="kartu muncul" href="/${pre}opensea/${c.slug}/"><div class="bingkai">${isi[0].g ? `<img loading="lazy" decoding="async" src="${esc(isi[0].g)}" alt="${esc(c.nama)}">` : isi[0].k ? `<div class="lukis" data-k="${esc(isi[0].k)}" data-id="${isi[0].i}" data-alt="${esc(c.nama)}">AXTO</div>` : '<div class="lukis gagal">AXTO</div>'}</div><div class="i"><h3>${esc(c.nama)}</h3><div class="statistik"><div><small>${L('Terlisting', 'Listed')}</small><b>${A(c.jumlah)}</b></div><div><small>${L('Mulai', 'From')}</small><b>${esc(hargaTeks(c.lantai.v, c.lantai.d, c.lantai.c))}</b></div></div></div></a>`; };
      tulis(b, 'opensea/', halaman({ b, jalur: 'opensea/', noindex: !jumlahOs, judul: L(`Di OpenSea — ${A(jumlahOs)} Karya AXTO Terlisting`, `On OpenSea — ${A(jumlahOs)} Listed AXTO Works`), desk: pengantar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('AXTO di OpenSea', 'AXTO on OpenSea'), url: `${SITUS}/${pre}opensea/`, numberOfItems: jumlahOs }, remah(b, [['AXTO', ''], [L('Di OpenSea', 'On OpenSea'), 'opensea/']])] },
        isi: `<main>${kepala('OpenSea', L('Terlisting di OpenSea', 'Listed on OpenSea'), pengantar, 'h1')}
${jumlahOs ? `<div class="pita"><div><b>${A(jumlahOs)}</b><small>${L('Karya terlisting', 'Listed works')}</small></div><div><b>${A(pasar.koleksi.length)}</b><small>${L('Koleksi', 'Collections')}</small></div><div><b>${esc(tglOs)}</b><small>${L('Diperbarui', 'Updated')}</small></div></div>
<p class="segera" style="text-align:center">${L('Karya yang belum terlisting di OpenSea dibeli langsung di', 'Works not listed on OpenSea are bought directly in the')} <a href="/${pre}galleries/">${L('Galeri axto.io', 'axto.io Galleries')}</a>.</p>
${kepala(L('Koleksi', 'Collections'), L('Koleksi dengan karya terlisting', 'Collections with listed works'), '')}<div class="grid">${pasar.koleksi.map(kartuKoleksiOs).join('')}</div>
${kepala(L('Harga terbaik', 'Best prices'), L('Karya terlisting termurah', 'Most affordable listed works'), '')}<div class="grid">${pasar.item.slice(0, 24).map((it) => kartuOs(it, pasar.koleksi.find((c) => c.slug === it.s)?.nama || 'AXTO')).join('')}</div>` : kosong}</main>` }), 0.8);
      for (const c of pasar.koleksi) {
        const isi = per.get(c.slug);
        const jalur = `opensea/${c.slug}/`;
        const hal = Math.ceil(isi.length / OS_HAL);
        tulis(b, jalur, halaman({ b, jalur, judul: L(`${c.nama} di OpenSea — ${A(c.jumlah)} karya terlisting — AXTO`, `${c.nama} on OpenSea — ${A(c.jumlah)} listed works — AXTO`), desk: `${c.nama}: ${pengantar}`,
          ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: `${c.nama} — OpenSea`, url: `${SITUS}/${pre}${jalur}`, numberOfItems: c.jumlah }, remah(b, [['AXTO', ''], [L('Di OpenSea', 'On OpenSea'), 'opensea/'], [c.nama, jalur]])] },
          isi: `<main><p class="jejak"><a href="/${pre}opensea/">${L('Di OpenSea', 'On OpenSea')}</a></p>${kepala('OpenSea', esc(c.nama), pengantar, 'h1')}
<div class="pita"><div><b>${A(c.jumlah)}</b><small>${L('Karya terlisting', 'Listed works')}</small></div><div><b>${esc(hargaTeks(c.lantai.v, c.lantai.d, c.lantai.c))}</b><small>${L('Harga mulai', 'Prices from')}</small></div><div><b>${esc(tglOs)}</b><small>${L('Diperbarui', 'Updated')}</small></div></div>
<div class="grid" id="os-daftar" data-slug="${c.slug}" data-hal="1" data-total="${hal}" data-nama="${esc(c.nama)}" data-usd="${pasar.ethUsd || ''}">${isi.slice(0, OS_HAL).map((it) => kartuOs(it, c.nama)).join('')}</div>
${hal > 1 ? `<p style="text-align:center"><button class="tombol" id="os-lagi">${L('Tampilkan lebih banyak', 'Show more')}</button></p>` : ''}</main>` }), 0.6);
      }
      if (b === 'id') {
        const ringkas = (it) => { const o = { a: it.a, t: it.t, v: it.v, d: it.d, c: it.c }; for (const k of ['k', 'i', 'n', 'g', 'w']) if (it[k] != null) o[k] = it[k]; return o; };
        for (const c of pasar.koleksi) {
          const isi = per.get(c.slug);
          for (let h = 1; h * OS_HAL < isi.length; h++) tulisBerkas(`opensea/d/${c.slug}/${h + 1}.json`, JSON.stringify(isi.slice(h * OS_HAL, (h + 1) * OS_HAL).map(ringkas)));
        }
        tulisBerkas('opensea/kontrak.json', JSON.stringify([...new Set(pasar.koleksi.flatMap((c) => c.kontrak))]));
        tulisBerkas('opensea/semua.json', JSON.stringify({ dibangun: pasar.dibangun, ethUsd: pasar.ethUsd ?? null, koleksi: pasar.koleksi, item: pasar.item.map((it) => ({ s: it.s, a: it.a, t: it.t, v: it.v, d: it.d, c: it.c, e: it.e, ...(it.k ? { k: it.k, i: it.i } : {}) })) }));
      }
    }

    // ── Muslim NFTs ──
    tulis(b, 'muslim/', halaman({ b, jalur: 'muslim/', judul: L("NFT Muslim — Kaligrafi Al-Qur'an & Hadits — AXTO", "Muslim NFTs — Qur'an & Hadith Calligraphy — AXTO"), desk: L(`Galeri NFT Muslim AXTO: ${A(muslim.reduce((a, c) => a + c.karya, 0))} karya kaligrafi Al-Qur'an dan Hadits di ${A(muslim.length)} galeri.`, `AXTO Muslim NFT galleries: ${A(muslim.reduce((a, c) => a + c.karya, 0))} works of Qur'an and hadith calligraphy across ${A(muslim.length)} galleries.`),
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('NFT Muslim', 'Muslim NFTs'), url: `${SITUS}/${pre}muslim/`, numberOfItems: muslim.length }, remah(b, [['AXTO', ''], [L('NFT Muslim', 'Muslim NFTs'), 'muslim/']])] },
      isi: `<main>${kepala(L('Khazanah Literasi Islami', 'A Treasury of Islamic Literature'), L('NFT Muslim', 'Muslim NFTs'), L("Kaligrafi Al-Qur'an dan Hadits — indah dipandang, bermakna untuk dipelajari, dan penuh berkah untuk dihadiahkan.", "Qur'an and hadith calligraphy — beautiful to behold, meaningful to study, and a blessed gift to give."), 'h1')}
<div class="pita"><div><b>${A(muslim.length)}</b><small>${L('Galeri', 'Galleries')}</small></div><div><b>${A(muslim.reduce((a, c) => a + c.karya, 0))}</b><small>${L('Karya', 'Works')}</small></div><div><b>${A(muslim.reduce((a, c) => a + c.supply, 0))}</b><small>${L('Eksemplar', 'Supply')}</small></div></div>${grupHtml(muslim)}<p class="penafian">${esc(MUSHAF[i])}</p></main>` }), 0.8);

    // ── buyback ──
    tulis(b, 'buyback/', halaman({ b, jalur: 'buyback/', judul: L('Jaminan Buyback AXTO — 46,5% Bersih dari Harga Perdana', 'AXTO Buyback Guarantee — 46.5% Net of the First Price'), desk: L('Ketentuan dan tata kelola program buyback AXTO: 50% dari harga perdana dikurangi 1% layanan dan 2,5% royalti, berlaku sampai address ke-3, tanpa batas waktu.', 'Terms and governance of the AXTO buyback programme: 50% of the first price less 1% service and 2.5% royalty, valid up to the third address, with no time limit.'),
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', name: L('Jaminan Buyback AXTO', 'AXTO Buyback Guarantee'), url: `${SITUS}/${pre}buyback/` }, remah(b, [['AXTO', ''], ['Buyback', 'buyback/']]), { '@type': 'FAQPage', mainEntity: FAQ.slice(2, 5).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] },
      isi: `<main>${kepala(L('Program Buyback', 'Buyback Programme'), L('Jaminan Buyback 50%, Tanpa Batas Waktu', 'A 50% Buyback Guarantee, Without Time Limit'), L('AXTO.IO membeli kembali karya Anda sebesar 50% dari harga perdana, seumur hidup, sesuai ketentuan berikut.', 'AXTO.IO buys your work back at 50% of its first price, for life, under the terms below.'), 'h1')}
${kepala('', L('Ketentuan & Tata Kelola', 'Terms & Governance'), '')}${ketentuan}${rumus}${kepala('', L('Hitung Sendiri', 'Work It Out'), L('Masukkan harga perdana untuk melihat nilai yang Anda terima.', 'Enter the first price to see what you would receive.'))}${kalk}<div style="margin-top:30px">${promo}</div>
${kepala('', L('Ilustrasi & Simulasi Perhitungan', 'Illustration & Worked Example'), L('Buyback berlaku sampai address ke-3; di address ke-4 hak itu gugur.', 'The buyback right runs to the third address; at the fourth it lapses.'))}${estafet}${ikhtisar}${catatan}
${kepala('', L('Cara Mengajukan Buyback', 'How to Request a Buyback'), '')}<div class="langkah"><article class="muncul"><h3>${L('Daftarkan address', 'Register your address')}</h3><p>${L('Address pemegang harus terdaftar di Portal Member AXTO.', 'The holding address must be registered in the AXTO Member Portal.')}</p></article><article class="muncul"><h3>${L('Ajukan dari portal', 'Request from the portal')}</h3><p>${L('Portal menampilkan setiap NFT Anda, urutan pemiliknya, dan nilai buyback yang akan Anda terima.', 'The portal shows each of your NFTs, its place in the owner relay and the buyback value you would receive.')}</p></article><article class="muncul"><h3>${L('Setujui di dompet', 'Approve in your wallet')}</h3><p>${L('Pembayaran dalam USDC di jaringan Base langsung ke address Anda; biaya jaringan ditanggung pemohon.', 'Payment in USDC on Base goes straight to your address; network fees are paid by the requester.')}</p></article></div>
<p class="penafian">${esc(PENAFIAN[i])}</p></main>` }), 0.8);

    // ── guide ──
    tulis(b, 'guide/', halaman({ b, jalur: 'guide/', judul: L('Panduan Membeli NFT di AXTO — Langkah demi Langkah', 'How to Buy an NFT at AXTO — Step by Step'), desk: L('Panduan lengkap membeli NFT di axto.io: dompet di jaringan Base, USDC, memeriksa kontrak, hingga mendaftarkan address untuk buyback.', 'A complete guide to buying an NFT at axto.io: a wallet on Base, USDC, checking the contract, and registering your address for the buyback.'),
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'HowTo', name: L('Cara membeli NFT di AXTO', 'How to buy an NFT at AXTO'), step: LANGKAH.map(([j, d], n) => ({ '@type': 'HowToStep', position: n + 1, name: j[i], text: d[i] })) }, remah(b, [['AXTO', ''], [L('Panduan', 'Guide'), 'guide/']])] },
      isi: `<main>${kepala(L('Panduan', 'Guide'), L('Cara Membeli NFT di AXTO', 'How to Buy an NFT at AXTO'), L('Dari dompet pertama Anda hingga karya tersimpan di koleksi — tenang, aman, dan jelas.', 'From your first wallet to a work in your collection — calm, safe and clear.'), 'h1')}<div class="langkah">${LANGKAH.map(([j, d]) => `<article class="muncul"><h3>${esc(j[i])}</h3><p>${esc(d[i])}</p></article>`).join('')}</div>
${kepala('', L('Kiat Keamanan', 'Staying Safe'), '')}<ul class="daftar muncul" style="max-width:820px;margin:auto">${[L('axto.io tidak pernah meminta frasa pemulihan atau private key Anda.', 'axto.io will never ask for your recovery phrase or private key.'), L('Selalu periksa bahwa Anda berada di axto.io sebelum menyetujui transaksi.', 'Always check that you are on axto.io before approving a transaction.'), L('Cocokkan alamat kontrak di halaman karya dengan yang tampil di dompet Anda.', 'Match the contract address on the work page with the one shown in your wallet.'), L('Simpan invoice pembelian Anda; invoice juga tersedia di Portal Member.', 'Keep your purchase invoice; it is also available in the Member Portal.')].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
${kepala(L('Tanya Jawab', 'Questions'), L('Yang Sering Ditanyakan', 'Frequently Asked'), '')}${faqHtml}<p class="penafian">${esc(PENAFIAN[i])}</p></main>` }), 0.7);

    // ── about ──
    tulis(b, 'about/', halaman({ b, jalur: 'about/', judul: L('Tentang Museum AXTO', 'About the AXTO Museum'), desk: L('AXTO adalah museum NFT hidup di jaringan Base — Digital · Education · Forever.', 'AXTO is a living NFT museum on Base — Digital · Education · Forever.'),
      ld: { '@context': 'https://schema.org', '@graph': [org, remah(b, [['AXTO', ''], [L('Museum', 'The Museum'), 'about/']])] },
      isi: `<main style="max-width:1100px">${kepala('Digital · Education · Forever', L('Museum AXTO', 'The AXTO Museum'), '', 'h1')}<p class="tagline serif" style="font-size:1.6rem;font-style:italic;color:var(--emas2);text-align:center;line-height:1.5">${L('AXTO Museum adalah museum NFT hidup di jaringan Base, tersedia di OpenSea — tempat seni, ilmu, dan warisan bertemu dalam karya yang tercatat abadi.', 'AXTO is a living NFT museum on Base, available on OpenSea — where art, learning and heritage meet in works recorded forever.')}</p><span class="permata"></span>
<div class="istimewa">${istimewa}</div>${kepala(L('Verifikasi', 'Verification'), L('Alamat Kontrak Aula', 'Hall Contract Addresses'), L('Setiap aula dapat diperiksa siapa saja di BaseScan.', 'Every hall can be checked by anyone on BaseScan.'))}<div class="grid">${katalog.koleksi.map((c) => `<div class="kartu"><div class="i"><h3>${esc(namaAula(b, c))}</h3><p class="kecil" style="word-break:break-all"><a href="https://basescan.org/address/${c.alamat}" rel="noopener">${c.alamat}</a></p></div></div>`).join('')}</div><p class="penafian">${esc(MUSHAF[i])}</p></main>` }), 0.5);
  }

  // ── site files ──
  katalog.generatif = { total: TOTAL_KARYA, supply: TOTAL_SUPPLY, koleksi: GAL.map(({ key, symbol, max, grup, nama, karya, supply, harga: h }) => ({ key, symbol, max, grup, nama: nama[1], karya, supply, harga: h })) };
  writeFileSync(join(KELUAR, 'katalog.json'), JSON.stringify(katalog));
  writeFileSync(join(KELUAR, 'axto.css'), CSS + CSS_TAMBAH);
  writeFileSync(join(KELUAR, '404.html'), halaman({ b: 'id', jalur: '', noindex: true, judul: 'AXTO — 404', isi: `<main style="text-align:center;min-height:60vh">${kepala('404', 'Aula ini kosong · This hall is empty', 'Karya yang Anda cari tidak sedang dipamerkan. · The work you are looking for is not on display.', 'h1')}<a class="tombol isi" href="/">Kembali ke museum</a><a class="tombol" href="/en/">Return to the museum</a></main>` }));
  // AI/SEO crawlers keep to the static pages; the token endpoints (metadata, images, players) are for marketplaces and wallets
  const { CRAWLER, JALUR_DINAMIS } = await import('./crawler.mjs');
  writeFileSync(join(KELUAR, 'robots.txt'), `${CRAWLER.map((a) => `User-agent: ${a}\n${JALUR_DINAMIS.map((j) => `Disallow: ${j}`).join('\n')}\n`).join('\n')}\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /galleries/*/token/\nDisallow: /en/galleries/*/token/\nSitemap: ${SITUS}/sitemap.xml\n`);
  writeFileSync(join(KELUAR, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${peta.filter(([j]) => !j.endsWith('token/')).flatMap(([j, p]) => BAHASA.map((b) => `<url><loc>${SITUS}/${awalan(b)}${j}</loc><lastmod>${hari}</lastmod><priority>${p}</priority>${BAHASA.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${SITUS}/${awalan(x)}${j}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${SITUS}/${j}"/></url>`)).join('\n')}\n</urlset>\n`);
  writeFileSync(join(KELUAR, '_redirects'), [
    '/generative/* /galleries/:splat 301', '/en/generative/* /en/galleries/:splat 301', '/id/* /:splat 301',
    // pages of the earlier site that search engines and collectors still link to
    '/c/:c/* /galleries/:c/ 301', '/en/c/:c/* /en/galleries/:c/ 301', '/c/:c /galleries/:c/ 301', '/en/c/:c /en/galleries/:c/ 301',
    '/mahakarya/* /collections/ 301', '/en/masterpieces/* /en/collections/ 301', '/mahakarya /collections/ 301', '/en/masterpieces /en/collections/ 301',
    '/heroes /galleries/ 301', '/en/heroes /en/galleries/ 301', 
    '/eksklusif /galleries/ 301', '/en/exclusive /en/galleries/ 301', '/fee /buyback/ 301', '/en/fee /en/buyback/ 301',
    '/og/* /brand/banner.jpg 302',
  ].join('\n') + '\n');
  writeFileSync(join(KELUAR, 'manifest.webmanifest'), JSON.stringify({ name: 'AXTO — Museum NFT Hidup', short_name: 'AXTO', lang: 'id', start_url: '/', display: 'standalone', background_color: '#fbf8f1', theme_color: '#fbf8f1', icons: [{ src: '/favicon.ico', sizes: '48x48' }] }));
  writeFileSync(join(KELUAR, 'sw.js'), `self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>self.clients.claim());self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/')))});`);
  writeFileSync(join(KELUAR, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n/*.html\n  Cache-Control: public, max-age=300\n/katalog.json\n  Cache-Control: public, max-age=300\n/axto.css\n  Cache-Control: public, max-age=3600\n/axto.js\n  Cache-Control: public, max-age=3600\n/penampil.js\n  Cache-Control: public, max-age=3600\n/media/*\n  Cache-Control: public, max-age=31536000, immutable\n/thumb/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
  return { halaman: peta.length * 2, karya: semua.length, tersedia: tersedia.length, galeri: GAL.length, totalKarya: TOTAL_KARYA, totalSupply: TOTAL_SUPPLY };
}
