/**
 * axto.io — museum STATIS murni (pemilik, 7 Des 2026: „Axto.io wajib statis“ · „pastikan axto di bangun statis agar tidak
 * down di worker free“ · „axto.io sudah punya CF baru, jgn make CF lama lagi“).
 *
 * Sumber data hanya yang publik & abadi: kontrak mahakarya di Base (RPC publik) + metadata/gambar di IPFS. Tidak ada
 * worker, tidak ada R2 akun lama, tidak ada kunci. Keluaran (bawaan dist-museum) dilayani Cloudflare Pages akun axto
 * tanpa batas permintaan. Katalog kecil (katalog.json) ikut diterbitkan; bila ada kunci akun axto, workflow juga
 * menyalinnya ke R2 akun axto (pemilik: „Klo datanya kecil masukan ke R2 aja … R2 akun milik axto“).
 * Karya berhak cipta pihak lain tidak pernah masuk (pemilik, 7 Des 2026: „Karya yg punya hak cipta buang aja“).
 *
 *   node ops/statis/museum.mjs            (KELUAR=dist-museum, RPC=https://mainnet.base.org, IPFS=https://ipfs.filebase.io)
 */
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = resolve(AKAR, process.env.KELUAR || 'dist-museum');
const RPC = process.env.RPC || 'https://mainnet.base.org';
const IPFS = (process.env.IPFS || 'https://ipfs.filebase.io').replace(/\/+$/, '');
const SITUS = 'https://axto.io';
const TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b'; // wallet pemilik yang mencetak & memegang karya belum terjual
// docs/MAHAKARYA-ATURAN.md — satu kontrak per koleksi, Base mainnet
const KOLEKSI = [
  { slug: 'art-nature', kunci: 'mahakarya', judul: 'I — Art & Nature', harga: 25000, alamat: '0xB0B955b479dc88D24532Ad32B9eA32B481D983cC' },
  { slug: 'vehicles', kunci: 'mahakarya2', judul: 'II — Vehicles', harga: 50000, alamat: '0x8a56a1190C22daAbC538186eaD062300B52A277c' },
  { slug: 'wild-earth', kunci: 'mahakarya3', judul: 'III — Wild Earth', harga: 100000, alamat: '0x6C45355F1d1c26b923964081380Ef028c0fb4A29' },
  { slug: 'ocean-worlds', kunci: 'mahakarya4', judul: 'IV — Ocean Worlds', harga: 500000, alamat: '0xd2BEd086490bA43a9c6c37188F76F67B038915F7' },
  { slug: 'cosmos', kunci: 'mahakarya5', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706' },
  { slug: 'flagship-odyssey', kunci: 'mahakarya6', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1' },
];

const tidur = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function ulang(fn, coba = 6) {
  for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= coba - 1) throw e; await tidur(800 * (i + 1) ** 2); } }
}
const rpc = (to, data) => ulang(async () => {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }) });
  const j = await r.json();
  if (j.error) { if (/revert/i.test(j.error.message)) return null; throw new Error(j.error.message); }
  return j.result;
});
const u256 = (n) => BigInt(n).toString(16).padStart(64, '0');
const angka = (h) => (h ? Number(BigInt(h)) : 0);
const str = (h) => { if (!h || h === '0x') return ''; const b = Buffer.from(h.slice(2), 'hex'); const off = Number(BigInt('0x' + b.subarray(0, 32).toString('hex'))); const len = Number(BigInt('0x' + b.subarray(off, off + 32).toString('hex'))); return b.subarray(off + 32, off + 32 + len).toString('utf8'); };
const alamat = (h) => (h ? '0x' + h.slice(-40).toLowerCase() : null);
const gw = (u) => String(u || '').replace(/^ipfs:\/\//, `${IPFS}/ipfs/`);
const ambilJSON = (u) => ulang(async () => { const r = await fetch(gw(u)); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); });
async function paralel(xs, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], k); } })); return out; }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = (n) => '$' + Number(n).toLocaleString('en-US');

// ── data dari rantai + IPFS ───────────────────────────────────────────────────────────────────────────────────────────
const katalog = { dibangun: new Date().toISOString(), jaringan: 'Base (8453)', sumber: 'kontrak Base + IPFS', koleksi: [] };
for (const k of KOLEKSI) {
  const [nama, simbol, total] = await Promise.all([rpc(k.alamat, '0x06fdde03'), rpc(k.alamat, '0x95d89b41'), rpc(k.alamat, '0x18160ddd')]);
  const n = angka(total);
  const karya = (await paralel(Array.from({ length: n }, (_, i) => i + 1), 6, async (id) => {
    try {
      const [uri, pemilik] = await Promise.all([rpc(k.alamat, '0xc87b56dd' + u256(id)), rpc(k.alamat, '0x6352211e' + u256(id))]);
      const m = await ambilJSON(str(uri));
      return { id, nama: m.name, desk: m.description, gambar: m.image, animasi: m.animation_url || null, atribut: m.attributes || [], pemilik: alamat(pemilik), tersedia: alamat(pemilik) === TOKO, uri: str(uri) };
    } catch (e) { console.log(`::warning::${k.kunci} #${id}: ${String(e.message).slice(0, 100)}`); return null; }
  })).filter(Boolean);
  katalog.koleksi.push({ ...k, nama: str(nama), simbol: str(simbol), total: n, karya });
  console.log(`${k.kunci}: ${str(nama)} (${str(simbol)}) — ${karya.length}/${n} karya, ${karya.filter((x) => x.tersedia).length} tersedia`);
}

// ── halaman ───────────────────────────────────────────────────────────────────────────────────────────────────────────
rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(KELUAR, { recursive: true });
const peta = [];
const tulis = (jalur, isi, prio = 0.6) => { const f = join(KELUAR, jalur, 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, isi); peta.push([`${SITUS}/${jalur ? jalur + '/' : ''}`, prio]); };
const CSS = `:root{--hitam:#07070a;--arang:#111118;--emas:#d4af37;--emas2:#f5e7b2;--teks:#ece8dd;--redup:#9a958a;--garis:#2a2a33}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--hitam);color:var(--teks);font:16px/1.7 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--emas2);text-decoration:none}h1,h2,h3,.serif{font-family:"Cormorant Garamond","Playfair Display",Georgia,serif;font-weight:500;letter-spacing:.5px}
header{position:sticky;top:0;z-index:9;background:rgba(7,7,10,.78);backdrop-filter:blur(12px);border-bottom:1px solid var(--garis)}
header .m{max-width:1240px;margin:auto;display:flex;align-items:center;justify-content:space-between;padding:14px 22px}
.logo{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.6rem;letter-spacing:6px;color:var(--emas)}nav a{margin-left:22px;color:var(--teks);font-size:.92rem;letter-spacing:1.5px;text-transform:uppercase;opacity:.85}nav a:hover{color:var(--emas)}
.hero{min-height:88vh;display:grid;place-items:center;text-align:center;position:relative;overflow:hidden;padding:80px 22px}
.hero:before{content:"";position:absolute;inset:-30%;background:radial-gradient(circle at 30% 30%,rgba(212,175,55,.22),transparent 40%),radial-gradient(circle at 70% 60%,rgba(120,80,200,.18),transparent 45%),radial-gradient(circle at 50% 90%,rgba(30,120,160,.15),transparent 40%);animation:putar 28s linear infinite}
@keyframes putar{to{transform:rotate(360deg)}}.hero>*{position:relative}.hero h1{font-size:clamp(2.6rem,7vw,5.6rem);margin:.2em 0;background:linear-gradient(90deg,var(--emas2),var(--emas),#fff4cc,var(--emas));-webkit-background-clip:text;background-clip:text;color:transparent;background-size:300%;animation:kilau 9s ease infinite}
@keyframes kilau{50%{background-position:100%}}.hero p{max-width:640px;margin:auto;color:var(--redup);font-size:1.12rem}
.tombol{display:inline-block;margin:26px 8px 0;padding:14px 30px;border:1px solid var(--emas);color:var(--emas);letter-spacing:2px;text-transform:uppercase;font-size:.85rem;transition:.3s}.tombol:hover,.tombol.isi{background:var(--emas);color:#111}
main,.bagian{max-width:1240px;margin:auto;padding:30px 22px 70px}.judul-b{text-align:center;margin:60px 0 8px;font-size:2.4rem;color:var(--emas2)}.sub{text-align:center;color:var(--redup);margin-bottom:36px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:22px}.kartu{background:var(--arang);border:1px solid var(--garis);border-radius:4px;overflow:hidden;transition:transform .4s,border-color .4s;display:block;color:var(--teks)}
.kartu:hover{transform:translateY(-6px);border-color:var(--emas)}.kartu img{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:#15151c}.kartu .i{padding:14px 16px}.kartu h3{margin:0 0 4px;font-size:1.25rem}
.harga{color:var(--emas);letter-spacing:1px}.lencana{display:inline-block;font-size:.72rem;letter-spacing:1.5px;text-transform:uppercase;padding:3px 10px;border:1px solid var(--emas);color:var(--emas);border-radius:99px}.lencana.habis{border-color:var(--redup);color:var(--redup)}
.detail{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:40px;align-items:start}@media(max-width:860px){.detail{grid-template-columns:1fr}nav a{margin-left:12px}}
.detail img{width:100%;border:1px solid var(--garis);background:#15151c}.attr{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:20px 0}.attr div{border:1px solid var(--garis);padding:10px 12px}.attr small{display:block;color:var(--redup);text-transform:uppercase;font-size:.7rem;letter-spacing:1.5px}
.kecil{color:var(--redup);font-size:.88rem}footer{border-top:1px solid var(--garis);text-align:center;color:var(--redup);padding:34px 22px;font-size:.88rem}
#cb{position:fixed;right:18px;bottom:18px;z-index:20}#cb button.b{width:58px;height:58px;border-radius:50%;border:1px solid var(--emas);background:#111;color:var(--emas);font-size:1.5rem;cursor:pointer}
#cb .p{display:none;position:absolute;right:0;bottom:70px;width:min(340px,90vw);background:#111;border:1px solid var(--emas);padding:14px;border-radius:6px}#cb.buka .p{display:block}#cb .log{max-height:260px;overflow:auto;font-size:.9rem}#cb input{width:100%;margin-top:8px;padding:10px;background:#000;color:var(--teks);border:1px solid var(--garis)}
.muncul{opacity:0;transform:translateY(24px);transition:opacity .9s,transform .9s}.muncul.lihat{opacity:1;transform:none}`;
const JS = `document.querySelectorAll('.muncul').forEach(e=>new IntersectionObserver((x,o)=>x.forEach(y=>{if(y.isIntersecting){y.target.classList.add('lihat');o.disconnect()}})).observe(e));
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js');
const cb=document.getElementById('cb');if(cb){const log=cb.querySelector('.log'),inp=cb.querySelector('input');cb.querySelector('.b').onclick=()=>cb.classList.toggle('buka');
const tanya=async t=>{const k=await (await fetch('/katalog.json')).json();t=t.toLowerCase();const semua=k.koleksi.flatMap(c=>c.karya.map(w=>({...w,c})));
if(/price|harga|cost|berapa/.test(t))return k.koleksi.map(c=>c.judul+': '+c.harga.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})).join('<br>');
if(/buy|beli|purchase|how/.test(t))return 'Every work is a 1/1 ERC-721 on Base. Open a work and press <b>Acquire on OpenSea</b>; payment and transfer happen on-chain, wallet to wallet.';
if(/recommend|rekomend|best|terbaik|suggest/.test(t)){const a=semua.filter(w=>w.tersedia).sort((x,y)=>y.c.harga-x.c.harga).slice(0,3);return 'Curator\\'s picks: '+a.map(w=>'<a href="/works/'+w.c.slug+'/'+w.id+'/">'+w.nama+'</a>').join(', ')}
const f=semua.filter(w=>(w.nama+' '+w.desk).toLowerCase().includes(t)).slice(0,4);if(f.length)return f.map(w=>'<a href="/works/'+w.c.slug+'/'+w.id+'/">'+w.nama+'</a> — '+w.c.judul).join('<br>');
return 'Ask me about prices, how to acquire, or a theme (ocean, cosmos, vehicles…).'};
inp.onkeydown=async e=>{if(e.key!=='Enter'||!inp.value.trim())return;const q=inp.value.trim();inp.value='';log.innerHTML+='<p><b>You:</b> '+q.replace(/[<&]/g,'')+'</p>';log.innerHTML+='<p>'+await tanya(q)+'</p>';log.scrollTop=1e9}}`;
const halaman = ({ judul, desk, kanon, isi, gambar, ld }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)}</title><meta name="description" content="${esc(String(desk || '').slice(0, 160))}"><link rel="canonical" href="${SITUS}/${kanon}">
<meta property="og:title" content="${esc(judul)}"><meta property="og:description" content="${esc(String(desk || '').slice(0, 200))}"><meta property="og:type" content="website">${gambar ? `<meta property="og:image" content="${esc(gw(gambar))}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#07070a"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Inter:wght@300;400;500&display=swap">
<style>${CSS}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<header><div class="m"><a class="logo" href="/">AXTO</a><nav><a href="/collections/">Masterpieces</a><a href="/generative/">Generative</a><a href="/about/">Museum</a><a href="https://opensea.io/collection/axto-mahakarya" rel="noopener">OpenSea</a></nav></div></header>
${isi}<footer><div class="serif" style="font-size:1.4rem;color:var(--emas)">AXTO · Museum of Digital Masterpieces</div><p>Every work is an original 1/1 on Base, its file kept on IPFS. Contracts are public; ownership is verifiable by anyone.</p><p>© ${new Date().getUTCFullYear()} axto.io</p></footer>
<div id="cb"><div class="p"><b class="serif" style="color:var(--emas)">Concierge</b><div class="log"><p>Welcome to AXTO. Ask about a work, a price, or how to acquire.</p></div><input placeholder="Type and press Enter…" aria-label="Ask the concierge"></div><button class="b" aria-label="Concierge">✦</button></div>
<script>${JS}</script></body></html>`;
const kartu = (c, w) => `<a class="kartu muncul" href="/works/${c.slug}/${w.id}/"><img loading="lazy" src="${esc(gw(w.gambar))}" alt="${esc(w.nama)}"><div class="i"><h3>${esc(w.nama)}</h3><div class="harga">${usd(c.harga)}</div><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? 'Available' : 'Collected'}</span></div></a>`;
const semua = katalog.koleksi.flatMap((c) => c.karya.map((w) => [c, w]));
const pilihan = semua.filter(([, w]) => w.tersedia).sort((a, b) => b[0].harga - a[0].harga || a[1].id - b[1].id);
const unggulan = katalog.koleksi.map((c) => pilihan.find(([x]) => x === c)).filter(Boolean);

tulis('', halaman({ judul: 'AXTO — Museum of Digital Masterpieces', kanon: '', desk: 'Original 1/1 digital masterpieces on Base. Six collections, each its own contract, every file on IPFS.', gambar: unggulan[0]?.[1].gambar,
  ld: { '@context': 'https://schema.org', '@type': 'Museum', name: 'AXTO', url: SITUS, description: 'Museum of original 1/1 digital masterpieces on Base' },
  isi: `<section class="hero"><div><p class="kecil" style="letter-spacing:6px;text-transform:uppercase">Museum of Digital Masterpieces</p><h1>AXTO</h1><p>${semua.length} masterpieces in ${katalog.koleksi.length} halls and __GEN_TOTAL__ generative works in __GEN_N__ collections — every one an original on Base.</p><a class="tombol isi" href="/collections/">Enter the galleries</a><a class="tombol" href="/about/">The museum</a></div></section>
<div class="bagian"><h2 class="judul-b">Featured works</h2><p class="sub">One masterpiece from every hall</p><div class="grid">${unggulan.map(([c, w]) => kartu(c, w)).join('')}</div>
<h2 class="judul-b">The halls</h2><p class="sub">Six collections · six contracts</p><div class="grid">${katalog.koleksi.map((c) => `<a class="kartu muncul" href="/collections/${c.slug}/"><img loading="lazy" src="${esc(gw(c.karya[0]?.gambar))}" alt="${esc(c.judul)}"><div class="i"><h3>${esc(c.judul)}</h3><div class="kecil">${c.karya.length} works · from ${usd(c.harga)}</div></div></a>`).join('')}</div>
<h2 class="judul-b">Generative halls</h2><p class="sub">Hundreds of millions of works, each drawn from its token number</p><p style="text-align:center"><a class="tombol isi" href="/generative/">Explore every generative work</a></p></div>` }), 1);
tulis('collections', halaman({ judul: 'Collections — AXTO', kanon: 'collections/', desk: 'Six halls of original 1/1 masterpieces on Base.',
  isi: `<main><h1 class="judul-b">The Collections</h1><p class="sub">Each hall is its own smart contract on Base</p><div class="grid">${katalog.koleksi.map((c) => `<a class="kartu muncul" href="/collections/${c.slug}/"><img loading="lazy" src="${esc(gw(c.karya[0]?.gambar))}" alt="${esc(c.judul)}"><div class="i"><h3>${esc(c.judul)}</h3><div class="kecil">${esc(c.nama)} · ${c.karya.length} works · ${usd(c.harga)} each</div></div></a>`).join('')}</div></main>` }), 0.9);
for (const c of katalog.koleksi) {
  tulis(`collections/${c.slug}`, halaman({ judul: `${c.judul} — AXTO`, kanon: `collections/${c.slug}/`, desk: `${c.nama}: ${c.karya.length} original 1/1 works on Base at ${usd(c.harga)} each.`, gambar: c.karya[0]?.gambar,
    isi: `<main><p class="kecil"><a href="/collections/">Collections</a></p><h1 class="judul-b">${esc(c.judul)}</h1><p class="sub">${esc(c.nama)} (${esc(c.simbol)}) · ${c.karya.length} works · ${usd(c.harga)} each · <a href="https://basescan.org/address/${c.alamat}" rel="noopener">contract</a></p><div class="grid">${c.karya.map((w) => kartu(c, w)).join('')}</div></main>` }), 0.8);
  for (const w of c.karya) {
    const os = `https://opensea.io/assets/base/${c.alamat}/${w.id}`;
    tulis(`works/${c.slug}/${w.id}`, halaman({ judul: `${w.nama} — ${c.judul} — AXTO`, kanon: `works/${c.slug}/${w.id}/`, desk: w.desk, gambar: w.gambar,
      ld: { '@context': 'https://schema.org', '@type': 'VisualArtwork', name: w.nama, description: w.desk, image: gw(w.gambar), artform: 'Digital art', url: `${SITUS}/works/${c.slug}/${w.id}/`, offers: { '@type': 'Offer', price: c.harga, priceCurrency: 'USD', availability: w.tersedia ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: os } },
      isi: `<main><p class="kecil"><a href="/collections/">Collections</a> · <a href="/collections/${c.slug}/">${esc(c.judul)}</a></p><div class="detail"><div>${w.animasi ? `<video src="${esc(gw(w.animasi))}" poster="${esc(gw(w.gambar))}" controls loop playsinline style="width:100%"></video>` : `<img src="${esc(gw(w.gambar))}" alt="${esc(w.nama)}">`}</div>
<div><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? 'Available' : 'Collected'}</span><h1 style="font-size:2.6rem;margin:.3em 0;color:var(--emas2)">${esc(w.nama)}</h1><div class="harga" style="font-size:1.5rem">${usd(c.harga)}</div><p>${esc(w.desk)}</p>
<div class="attr">${w.atribut.map((a) => `<div><small>${esc(a.trait_type)}</small>${esc(a.value)}</div>`).join('')}</div>
${w.tersedia ? `<a class="tombol isi" href="${os}" rel="noopener">Acquire on OpenSea</a>` : `<a class="tombol" href="${os}" rel="noopener">View on OpenSea</a>`}<a class="tombol" href="https://basescan.org/token/${c.alamat}?a=${w.id}" rel="noopener">Provenance</a>
<p class="kecil" style="margin-top:22px">Token #${w.id} · ERC-721 on Base · <a href="${esc(gw(w.uri))}" rel="noopener">metadata on IPFS</a></p></div></div></main>` }), 0.7);
  }
}
// ── koleksi generatif: SEMUA token, digambar di browser oleh engine/src (docs/PETA-PENYIMPANAN.md §3) ─────────────────
// Bekas koleksi hadiah staking ikut tampil dan berharga; program hadiah & staking dibatalkan (pemilik, 7 Des 2026).
const esbuild = createRequire(join(AKAR, 'worker', 'package.json'))('esbuild');
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'penampil.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, outfile: join(KELUAR, 'penampil.js'), logLevel: 'warning' });
for (const d of ['quran', 'hadith']) cpSync(join(AKAR, 'worker', 'public', d), join(KELUAR, d), { recursive: true });
const { daftar } = await import(join(KELUAR, 'penampil.js').replace(/^/, 'file://'));
const TEMA = { quran: 'Qur\'an', hadith: 'Hadith', stamp: 'Stamp' };
const GEN = daftar().map((c) => ({ ...c, judul: c.name || (c.reserve ? `Reserve 1/1 · ${TEMA[c.kind] || c.kind}` : `${c.exclusive ? 'Exclusive' : c.one ? '1/1 Series' : 'Public'} · ${c.symbol}`),
  grup: c.heroes ? 'AXTO Heroes' : c.exclusive ? 'Exclusive (AXTO Coin)' : c.reserve ? 'Reserve 1/1 Collections' : c.one ? '1/1 Series' : 'Public Collections' }));
const TOTAL_GEN = GEN.reduce((a, c) => a + c.max, 0);
katalog.generatif = { total: TOTAL_GEN, koleksi: GEN.map(({ key, symbol, max, grup, judul }) => ({ key, symbol, max, grup, judul })) };
const angkaEn = (n) => Number(n).toLocaleString('en-US');
const VIEW_CSS = `.gen{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}.gen .kartu .ph{aspect-ratio:1;background:#15151c;display:grid;place-items:center;color:var(--redup)}.gen .kartu img{aspect-ratio:1}
.alat{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;margin:0 0 26px}.alat input{width:170px;padding:11px;background:#000;color:var(--teks);border:1px solid var(--garis)}.alat button{padding:11px 18px;background:none;border:1px solid var(--emas);color:var(--emas);cursor:pointer;letter-spacing:1.5px}`;
const VIEW_JS = (key, max) => `<script type="module">import{meta,svg,harga}from'/penampil.js';const K=${JSON.stringify(key)},MAX=${max},N=24,g=document.getElementById('g'),pg=document.getElementById('pg'),q=new URLSearchParams(location.search);
const url=s=>URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));
async function hal(p){p=Math.max(1,Math.min(Math.ceil(MAX/N),p|0||1));history.replaceState(null,'','?p='+p);pg.value=p;const a=(p-1)*N+1,b=Math.min(MAX,a+N-1);g.innerHTML='';
for(let id=a;id<=b;id++){const m=meta(K,id),el=document.createElement('a');el.className='kartu';el.href='token/?id='+id;el.innerHTML='<div class="ph">#'+id+'</div><div class="i"><h3></h3><div class="kecil">#'+id.toLocaleString('en-US')+'</div><div class="harga"></div></div>';const hg=harga(m);if(hg)el.querySelector('.harga').textContent='$'+Number(hg).toLocaleString('en-US');el.querySelector('h3').textContent=(m&&m.name)||('#'+id);g.append(el);
svg(K,id).then(s=>{if(s){const i=new Image();i.alt=el.querySelector('h3').textContent;i.src=url(s);el.querySelector('.ph').replaceWith(i)}}).catch(()=>{})}}
document.getElementById('maju').onclick=()=>hal(+pg.value+1);document.getElementById('mundur').onclick=()=>hal(+pg.value-1);pg.onchange=()=>hal(+pg.value);
document.getElementById('lompat').onsubmit=e=>{e.preventDefault();const v=+document.getElementById('id').value;if(v>=1&&v<=MAX)location.href='token/?id='+v};hal(+q.get('p')||1)</script>`;
const TOKEN_JS = (key, max) => `<script type="module">import{meta,svg,harga}from'/penampil.js';const K=${JSON.stringify(key)},MAX=${max};let id=+new URLSearchParams(location.search).get('id')||1;id=Math.max(1,Math.min(MAX,id));
const m=meta(K,id);document.title=(m?.name||('#'+id))+' — AXTO';document.getElementById('n').textContent=m?.name||('#'+id);document.getElementById('d').textContent=m?.description||'';const hg=harga(m);document.getElementById('h').textContent=hg?'$'+Number(hg).toLocaleString('en-US'):'';
document.getElementById('a').innerHTML=(m?.attributes||[]).map(x=>'<div><small>'+String(x.trait_type).replace(/[<&]/g,'')+'</small>'+String(x.value).replace(/[<&]/g,'')+'</div>').join('');
document.getElementById('nav').innerHTML=(id>1?'<a class="tombol" href="?id='+(id-1)+'">← #'+(id-1)+'</a>':'')+(id<MAX?'<a class="tombol" href="?id='+(id+1)+'">#'+(id+1)+' →</a>':'');
const s=await svg(K,id);if(s)document.getElementById('v').src=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}))</script>`;
const grup = [...new Set(GEN.map((c) => c.grup))];
tulis('generative', halaman({ judul: 'Generative Halls — AXTO', kanon: 'generative/', desk: `${angkaEn(TOTAL_GEN)} generative works across ${GEN.length} collections, each drawn from its token number on Base.`,
  isi: `<style>${VIEW_CSS}</style><main><h1 class="judul-b">Generative Halls</h1><p class="sub">${angkaEn(TOTAL_GEN)} works · ${GEN.length} collections · every work drawn live from its token number — the same code that wrote it on-chain</p>
${grup.map((gname) => `<h2 class="judul-b" style="font-size:1.8rem">${esc(gname)}</h2><div class="grid">${GEN.filter((c) => c.grup === gname).map((c) => `<a class="kartu muncul" href="/generative/${c.key}/"><div class="i"><h3>${esc(c.judul)}</h3><div class="kecil">${esc(c.symbol)} · ${angkaEn(c.max)} works</div></div></a>`).join('')}</div>`).join('')}</main>` }), 0.9);
for (const c of GEN) {
  tulis(`generative/${c.key}`, halaman({ judul: `${c.judul} — AXTO`, kanon: `generative/${c.key}/`, desk: `${c.judul}: ${angkaEn(c.max)} generative works on Base (${c.symbol}).`,
    isi: `<style>${VIEW_CSS}</style><main><p class="kecil"><a href="/generative/">Generative Halls</a> · ${esc(c.grup)}</p><h1 class="judul-b">${esc(c.judul)}</h1><p class="sub">${esc(c.symbol)} · ${angkaEn(c.max)} works</p>
<div class="alat"><button id="mundur">←</button> page <input id="pg" type="number" min="1" max="${Math.ceil(c.max / 24)}" aria-label="page"> of ${angkaEn(Math.ceil(c.max / 24))} <button id="maju">→</button>
<form id="lompat" style="display:flex;gap:8px"><input id="id" type="number" min="1" max="${c.max}" placeholder="Token #"><button>View</button></form></div><div class="gen grid" id="g"></div></main>${VIEW_JS(c.key, c.max)}` }), 0.7);
  tulis(`generative/${c.key}/token`, halaman({ judul: `${c.judul} — token — AXTO`, kanon: `generative/${c.key}/token/`, desk: `A work from ${c.judul} (${c.symbol}).`,
    isi: `<style>${VIEW_CSS}</style><main><p class="kecil"><a href="/generative/">Generative Halls</a> · <a href="/generative/${c.key}/">${esc(c.judul)}</a></p><div class="detail"><div><img id="v" alt="" style="aspect-ratio:1"></div>
<div><h1 id="n" style="font-size:2.2rem;color:var(--emas2)"></h1><div class="harga" id="h" style="font-size:1.4rem"></div><p id="d"></p><div class="attr" id="a"></div><div id="nav"></div><p class="kecil" style="margin-top:20px">${esc(c.symbol)} · ERC-721 on Base · drawn from its token number</p></div></div></main>${TOKEN_JS(c.key, c.max)}` }), 0.3);
}
{ const f = join(KELUAR, 'index.html'); writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__GEN_TOTAL__', angkaEn(TOTAL_GEN)).replaceAll('__GEN_N__', String(GEN.length))); }
console.log(`generatif: ${GEN.length} koleksi, ${angkaEn(TOTAL_GEN)} token (penampil di browser)`);

tulis('about', halaman({ judul: 'The Museum — AXTO', kanon: 'about/', desk: 'How AXTO keeps its masterpieces: one contract per collection on Base, every file on IPFS.',
  isi: `<main style="max-width:820px"><h1 class="judul-b">The Museum</h1><p>AXTO is a museum of original digital masterpieces. Every work exists once: a single ERC-721 token on Base whose image and story are preserved on IPFS, so the work outlives any server.</p>
<p>Each of the six halls is its own smart contract. Provenance, ownership and every transfer are public on-chain, and anyone can verify them on BaseScan.</p><p>Works are acquired wallet to wallet on OpenSea; the museum never holds a visitor's funds or keys.</p>
<div class="grid">${katalog.koleksi.map((c) => `<div class="kartu"><div class="i"><h3>${esc(c.judul)}</h3><p class="kecil"><a href="https://basescan.org/address/${c.alamat}" rel="noopener">${c.alamat}</a></p></div></div>`).join('')}</div></main>` }), 0.5);

writeFileSync(join(KELUAR, 'katalog.json'), JSON.stringify({ ...katalog, koleksi: katalog.koleksi.map((c) => ({ ...c, karya: c.karya.map(({ pemilik, ...w }) => w) })) }));
writeFileSync(join(KELUAR, '404.html'), halaman({ judul: 'Not found — AXTO', kanon: '', isi: `<main style="text-align:center"><h1 class="judul-b">This hall is empty</h1><a class="tombol" href="/">Return to the museum</a></main>` }));
writeFileSync(join(KELUAR, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITUS}/sitemap.xml\n`);
const hari = new Date().toISOString().slice(0, 10);
writeFileSync(join(KELUAR, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${peta.map(([u, p]) => `<url><loc>${u}</loc><lastmod>${hari}</lastmod><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(KELUAR, 'manifest.webmanifest'), JSON.stringify({ name: 'AXTO — Museum of Digital Masterpieces', short_name: 'AXTO', start_url: '/', display: 'standalone', background_color: '#07070a', theme_color: '#07070a', icons: [{ src: '/favicon.ico', sizes: '48x48' }] }));
writeFileSync(join(KELUAR, 'sw.js'), `self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>self.clients.claim());self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/')))});`);
writeFileSync(join(KELUAR, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/*.html\n  Cache-Control: public, max-age=300\n/katalog.json\n  Cache-Control: public, max-age=300\n`);
try { writeFileSync(join(KELUAR, 'favicon.ico'), readFileSync(join(AKAR, 'worker', 'public', 'favicon.ico'))); } catch {}
// hash isi → GITHUB_OUTPUT (deploy dilewati bila sama)
const h = createHash('sha256');
const jalan = (d) => readdirSync(d).sort().forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? jalan(p) : h.update(f).update(readFileSync(p)); });
jalan(KELUAR);
const hash = h.digest('hex').slice(0, 16);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${hash}\n`);
console.log(`museum statis: ${peta.length} halaman, ${semua.length} karya (${pilihan.length} tersedia) → ${KELUAR} · hash ${hash}`);
