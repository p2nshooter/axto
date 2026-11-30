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

export const COLS = 400;
export const ROWS = 250;
export const PETAK = COLS * ROWS; // 100.000
export const JUMLAH = 50;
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

/** Data dasar mahakarya nomor n (1–50). */
export function mahakarya(n) {
  if (!Number.isInteger(n) || n < 1 || n > JUMLAH) return null;
  const tema = TEMA[Math.floor((n - 1) / 5)];
  const [en, id] = JUDUL[n - 1];
  return { n, kode: `M${String(n).padStart(2, '0')}`, en, id, tema };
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
export const MAKS_MIKRO = 7000;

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

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const IKON = {
  jeda: '<path d="M8 5v14M16 5v14"/>',
  putar: '<path d="M7 4l13 8-13 8z"/>',
  plus: '<circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M16 16l5 5"/>',
  minus: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M16 16l5 5"/>',
  penuh: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};

/**
 * Cangkang pemutar HTML (animation_url OpenSea & halaman axto.io). `k` = rekaman karya {n, en, makro, mikro, palet}.
 * Mode: ?pratinjau=1 → tanpa tur & tombol, `window.__siap` saat lukisan selesai (untuk tangkapan layar pratinjau).
 */
export function pemainHtml(k) {
  const m = mahakarya(k.n);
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
<div id="ui" role="toolbar" aria-label="controls">${tombol('bp', 'jeda', 'pause / play')}${tombol('bi', 'plus', 'zoom in')}${tombol('bo', 'minus', 'zoom out')}${tombol('bf', 'penuh', 'whole artwork')}</div>
<script>
"use strict";
(function(){
var COLS=${COLS},ROWS=${ROWS},N=${PETAK},NO=${m.n};
var H=${BANTU}(${palet});
var makro=function(u,v,H){
${k.makro}
};
var mikro=function(g,s,t,c,k,H){
${k.mikro}
};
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
if(siap&&z<40){g.imageSmoothingEnabled=true;g.drawImage(tx,ox,oy,COLS*z,ROWS*z);}
var c0=Math.max(0,Math.floor(-ox/z)),c1=Math.min(COLS-1,Math.floor((W-ox)/z)),r0=Math.max(0,Math.floor(-oy/z)),r1=Math.min(ROWS-1,Math.floor((Hh-oy)/z));
var nv=(c1-c0+1)*(r1-r0+1);
if(siap&&z>=5&&nv>0){/* sambungan mozaik halus */g.strokeStyle="rgba(0,0,0,"+Math.min(0.35,(z-5)/40)+")";g.lineWidth=Math.max(1,z*0.04);g.beginPath();for(var cc=c0;cc<=c1+1;cc++){var xx=ox+cc*z;g.moveTo(xx,Math.max(0,oy+r0*z));g.lineTo(xx,Math.min(Hh,oy+(r1+1)*z));}for(var rr=r0;rr<=r1+1;rr++){var yy=oy+rr*z;g.moveTo(Math.max(0,ox+c0*z),yy);g.lineTo(Math.min(W,ox+(c1+1)*z),yy);}g.stroke();}
if(siap&&nv>0&&nv<=4200&&z>=6){/* petak hidup: kilau acak di tingkat sedang, karya mini penuh saat dekat */
var penuh=z>=26&&nv<=1100,alfa=penuh?Math.min(1,(z-26)/18):0;
for(var r=r0;r<=r1;r++)for(var c=c0;c<=c1;c++){var i=r*COLS+c,x=ox+c*z,y=oy+r*z;
if(alfa>0){g.save();g.beginPath();g.rect(x,y,z,z);g.clip();g.translate(x,y);g.globalAlpha=alfa;try{mikro(g,z,t,warnaPetak(i),i,H);}catch(e){}g.restore();}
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
if(cepat){var sek=Date.now();if(sek-ketukT<320){ketukT=0;berhenti();var wx=(awal.x-(W/2-cam.x*cam.z))/cam.z,wy=(awal.y-(Hh/2-cam.y*cam.z))/cam.z,c=Math.floor(wx),r=Math.floor(wy);if(c>=0&&c<COLS&&r>=0&&r<ROWS){set({x:c+0.5,y:r+0.5,z:zmax()*0.82},900);jalan=true;fase=-1;}}else{ketukT=sek;var sebelum=jalan;setTimeout(function(){if(ketukT===sek){if(sebelum)berhenti();else putar();}},330);}}awal=null;}
cv.addEventListener("pointerup",lepas);cv.addEventListener("pointercancel",lepas);
cv.addEventListener("wheel",function(e){e.preventDefault();tampak();berhenti();zoomDi(e.clientX*dpr,e.clientY*dpr,Math.exp(-e.deltaY*0.0015),false);},{passive:false});
bp.addEventListener("click",function(){jalan?berhenti():putar();tampak();});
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

/** Metadata ERC-721 (tokenURI) untuk mahakarya nomor n. `k` = rekaman karya (atau null bila belum lahir). */
export function metadataMahakarya(n, k, base) {
  const m = mahakarya(n);
  if (!m) return null;
  const desc = k
    ? `${k.deskripsi_en}\n\n${k.deskripsi_id}\n\nOne canvas of ${PETAK.toLocaleString('en-US')} animated tiles · 1 of 1 · AXTO Mahakarya ${n}/${JUMLAH}.`
    : `AXTO Mahakarya ${n}/${JUMLAH} — ${m.tema.en}. One canvas of ${PETAK.toLocaleString('en-US')} animated tiles. 1 of 1.`;
  return {
    name: m.en,
    description: desc,
    image: `${base}/mahakarya/img/${n}.png`,
    animation_url: `${base}/mahakarya/play/${n}`,
    external_url: `${base}/en/masterpieces/${n}`,
    background_color: '05060A',
    attributes: [
      { trait_type: 'Theme', value: m.tema.en },
      { trait_type: 'Title (Indonesian)', value: m.id },
      { trait_type: 'Tiles', value: PETAK, display_type: 'number' },
      { trait_type: 'Edition', value: '1 of 1' },
      { trait_type: 'Masterpiece No.', value: n, display_type: 'number', max_value: JUMLAH },
      { trait_type: 'Price (USD)', value: HARGA_USD, display_type: 'number' },
      ...(k?.teknik ? [{ trait_type: 'Technique', value: String(k.teknik).slice(0, 60) }] : []),
    ],
  };
}

/** Metadata koleksi (contractURI). */
export const koleksiMahakarya = (base) => ({
  name: 'AXTO Mahakarya',
  description: `Fifty one-of-one masterpieces. Each is a single canvas of ${PETAK.toLocaleString('en-US')} animated tiles that dives from tile to tile on its own — pause, zoom and explore by hand. Lima puluh mahakarya 1/1, masing-masing satu kanvas berisi seratus ribu petak beranimasi.`,
  image: `${base}/mahakarya/img/1.png`,
  external_link: `${base}/en/masterpieces`,
  seller_fee_basis_points: 250,
});
