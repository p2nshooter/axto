/**
 * axto.io — static museum generator.
 *
 * Reads the six masterpiece contracts on Base (public RPC) and their token metadata, copies every image and living work
 * into the site so axto.io serves all of it from its own origin, and writes a fully static site (no server, no keys).
 * Downloads are kept in SIMPAN between runs, so a rebuild only fetches what is new.
 *
 *   node ops/statis/museum.mjs            (KELUAR=dist-museum, SIMPAN=.cache/museum, RPC=https://mainnet.base.org)
 */
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = resolve(AKAR, process.env.KELUAR || 'dist-museum');
const SIMPAN = resolve(AKAR, process.env.SIMPAN || '.cache/museum');
const RPC = process.env.RPC || 'https://mainnet.base.org';
const GERBANG = [process.env.GERBANG, 'https://ipfs.filebase.io', 'https://ipfs.io', 'https://dweb.link'].filter(Boolean).map((g) => g.replace(/\/+$/, ''));
const SITUS = 'https://axto.io';
// living works bring many files: fetch them only within this budget; the rest arrive on later runs from the cache
const BATAS = Date.now() + Number(process.env.BATAS_MENIT || 20) * 60000;
const TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b'; // works still held by the minting wallet are "Available"
const KOLEKSI = [
  { slug: 'art-nature', judul: 'I — Art & Nature', harga: 25000, alamat: '0xB0B955b479dc88D24532Ad32B9eA32B481D983cC' },
  { slug: 'vehicles', judul: 'II — Vehicles', harga: 50000, alamat: '0x8a56a1190C22daAbC538186eaD062300B52A277c' },
  { slug: 'wild-earth', judul: 'III — Wild Earth', harga: 100000, alamat: '0x6C45355F1d1c26b923964081380Ef028c0fb4A29' },
  { slug: 'ocean-worlds', judul: 'IV — Ocean Worlds', harga: 500000, alamat: '0xd2BEd086490bA43a9c6c37188F76F67B038915F7' },
  { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706' },
  { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1' },
];

if (process.env.HANYA) KOLEKSI.splice(0, KOLEKSI.length, ...KOLEKSI.filter((k) => process.env.HANYA.split(',').includes(k.slug))); // local test of a subset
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
async function paralel(xs, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], k); } })); return out; }

// ── content-addressed downloads, kept between runs ────────────────────────────────────────────────────────────────────
mkdirSync(SIMPAN, { recursive: true });
let unduhBaru = 0;
const jalurIsi = (u) => { const m = String(u || '').match(/^(?:ipfs:\/\/(?:ipfs\/)?|https?:\/\/[^/]+\/ipfs\/)(.+)$/); return m ? m[1].replace(/[?#].*$/, '') : null; };
async function unduh(u, simpananSaja = false) {
  const p = jalurIsi(u);
  if (!p) return ulang(async () => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status}`); return Buffer.from(await r.arrayBuffer()); }, 3);
  const f = join(SIMPAN, createHash('sha256').update(p).digest('hex'));
  if (existsSync(f)) return readFileSync(f);
  if (simpananSaja) throw new Error('later');
  let galat;
  for (let i = 0; i < 7; i++) {
    try {
      const r = await fetch(`${GERBANG[i % GERBANG.length]}/ipfs/${p}`, { signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length) throw new Error('empty');
      writeFileSync(f, b);
      unduhBaru++;
      return b;
    } catch (e) { galat = e; await tidur(600 * (i + 1) ** 2); }
  }
  throw galat;
}

// ── catalogue from the chain ───────────────────────────────────────────────────────────────────────────────────────────
rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(KELUAR, { recursive: true });
const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
const katalog = { dibangun: new Date().toISOString(), jaringan: 'Base', koleksi: [] };
for (const k of KOLEKSI) {
  const [nama, simbol, total] = await Promise.all([rpc(k.alamat, '0x06fdde03'), rpc(k.alamat, '0x95d89b41'), rpc(k.alamat, '0x18160ddd')]);
  const n = angka(total);
  const akarIsi = new Set();
  const karya = (await paralel(Array.from({ length: n }, (_, i) => i + 1), 6, async (id) => {
    try {
      const [uri, pemilik] = await Promise.all([rpc(k.alamat, '0xc87b56dd' + u256(id)), rpc(k.alamat, '0x6352211e' + u256(id))]);
      const m = JSON.parse((await unduh(str(uri))).toString('utf8'));
      const pg = jalurIsi(m.image);
      if (pg) akarIsi.add(pg.split('/')[0]);
      return { id, nama: m.name, desk: m.description, asliGambar: m.image, asliHidup: m.animation_url || null, atribut: m.attributes || [], tersedia: alamat(pemilik) === TOKO };
    } catch (e) { console.log(`::warning::${k.slug} #${id}: ${String(e.message).slice(0, 100)}`); return null; }
  })).filter(Boolean);
  // media lives under /media/<slug>/ with the same relative layout, so living works find their own files
  const satuAkar = akarIsi.size <= 1;
  const tempat = (p) => { const [akar, ...sisa] = p.split('/'); return posix.join('media', satuAkar ? k.slug : `${k.slug}-${createHash('sha256').update(akar).digest('hex').slice(0, 6)}`, ...sisa); };
  const tersalin = new Set();
  const salin = async (asli, simpananSaja) => { const p = jalurIsi(asli); if (!p) throw new Error('unsupported location'); const rel = tempat(p); if (!tersalin.has(rel)) { tulisBerkas(rel, await unduh(asli, simpananSaja)); tersalin.add(rel); } return '/' + rel; };
  await paralel(karya, 4, async (w) => {
    try { w.gambar = await salin(w.asliGambar); } catch (e) { console.log(`::warning::${k.slug} #${w.id} image: ${String(e.message).slice(0, 80)}`); w.gambar = null; }
    w.hidup = null;
  });
  katalog.koleksi.push({ ...k, nama: str(nama), simbol: str(simbol), total: n, karya: karya.filter((w) => w.gambar), salin, tempat });
}
// living works: an HTML page plus the files it references, copied with the same relative layout
for (const c of katalog.koleksi) {
  await paralel(c.karya.filter((w) => w.asliHidup), 8, async (w) => {
    const simpananSaja = Date.now() > BATAS;
    try {
      const p = jalurIsi(w.asliHidup);
      const html = (await unduh(w.asliHidup, simpananSaja)).toString('utf8');
      const dasar = posix.dirname(p);
      const rujukan = [...new Set([...html.matchAll(/["'`]((?:\.\.?\/)+[^"'`\s]+?\.(?:jpe?g|png|webp|gif|svg|avif|json|js|css|mp3|mp4|webm|glb|gltf|wasm))["'`]/gi)].map((x) => x[1]))];
      for (const r of rujukan) await c.salin('ipfs://' + posix.normalize(posix.join(dasar, r)), Date.now() > BATAS);
      const rel = c.tempat(p);
      tulisBerkas(rel, Buffer.from(html));
      w.hidup = '/' + rel;
    } catch (e) { if (e.message !== 'later') console.log(`::warning::${c.slug} #${w.id} living work: ${String(e.message).slice(0, 80)}`); }
  });
  c.karya = c.karya.map(({ asliGambar, asliHidup, ...w }) => w);
  delete c.salin; delete c.tempat;
  console.log(`${c.slug}: ${c.nama} (${c.simbol}) — ${c.karya.length}/${c.total} works, ${c.karya.filter((x) => x.hidup).length} living, ${c.karya.filter((x) => x.tersedia).length} available`);
}
console.log(`downloads this run: ${unduhBaru}`);

// ── generative collections: every token is rendered in the visitor's browser by /penampil.js ─────────────────────────
const esbuild = createRequire(join(AKAR, 'worker', 'package.json'))('esbuild');
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'penampil.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'penampil.js'), logLevel: 'warning' });
for (const d of ['quran', 'hadith']) cpSync(join(AKAR, 'worker', 'public', d), join(KELUAR, d), { recursive: true });
const { daftar } = await import(join(KELUAR, 'penampil.js').replace(/^/, 'file://'));
const TEMA = { quran: 'Qur\'an', hadith: 'Hadith', stamp: 'Stamp' };
const GEN = daftar().map((c) => ({ ...c, judul: c.name || (c.reserve ? `Reserve 1/1 · ${TEMA[c.kind] || c.kind}` : `${c.exclusive ? 'Exclusive' : c.one ? '1/1 Series' : 'Public'} · ${c.symbol}`),
  grup: c.heroes ? 'AXTO Heroes' : c.exclusive ? 'Exclusive (AXTO Coin)' : c.reserve ? 'Reserve 1/1 Collections' : c.one ? '1/1 Series' : 'Public Collections' }));
const TOTAL_GEN = GEN.reduce((a, c) => a + c.max, 0);
katalog.generatif = { total: TOTAL_GEN, koleksi: GEN.map(({ key, symbol, max, grup, judul }) => ({ key, symbol, max, grup, judul })) };

// ── design ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = (n) => '$' + Number(n).toLocaleString('en-US');
const angkaEn = (n) => Number(n).toLocaleString('en-US');
const mutlak = (p) => (p ? SITUS + p : '');
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35 0 0 0 0 .26 0 0 0 0 .1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
const CSS = `:root{--latar:#fbf8f1;--kartu:#fffdf8;--kartu2:#f6f1e6;--emas:#b8912f;--emas2:#8a6414;--emas3:#d9c07a;--teks:#1f1c17;--redup:#6f695d;--garis:rgba(168,128,40,.22);
--foil:linear-gradient(115deg,#7d5a12 0%,#b8902c 16%,#d4ae4c 30%,#a57a1c 44%,#d6b052 58%,#8a6414 74%,#c9a043 88%,#7d5a12 100%);--lembut:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scrollbar-color:var(--emas3) var(--latar)}::selection{background:var(--emas);color:#fff}
::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:var(--latar)}::-webkit-scrollbar-thumb{background:linear-gradient(var(--emas3),var(--emas),var(--emas3));border-radius:10px;border:2px solid var(--latar)}
body{margin:0;background:var(--latar);color:var(--teks);font:300 16px/1.8 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
body:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;background:radial-gradient(ellipse 80% 50% at 50% -10%,rgba(230,200,111,.28),transparent 60%),radial-gradient(ellipse 60% 50% at 110% 105%,rgba(240,190,200,.22),transparent 60%),radial-gradient(ellipse 50% 40% at -10% 80%,rgba(170,205,230,.22),transparent 60%)}
body:after{content:"";position:fixed;inset:0;pointer-events:none;z-index:60;opacity:.05;background-image:${GRAIN}}
a{color:var(--emas2);text-decoration:none;transition:color .3s}a:hover{color:#5e430c}
h1,h2,h3,.serif{font-family:"Cormorant Garamond","Playfair Display",Georgia,serif;font-weight:500;letter-spacing:.01em;color:var(--teks)}
.foil{background:var(--foil);background-size:220% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:kilau 9s linear infinite}
@keyframes kilau{to{background-position:220% center}}
header{position:sticky;top:0;z-index:30;background:linear-gradient(180deg,rgba(251,248,241,.95),rgba(251,248,241,.8));backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%)}
header:after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,var(--emas),transparent)}
header .m{max-width:1320px;margin:auto;display:flex;align-items:center;justify-content:space-between;padding:16px 26px;gap:18px}
.logo{font-family:"Cinzel","Cormorant Garamond",serif;font-weight:600;font-size:1.4rem;letter-spacing:.55em;padding-left:.55em}
nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 30px}nav a{position:relative;color:var(--teks);font-size:.72rem;font-weight:400;letter-spacing:.3em;text-transform:uppercase;opacity:.8;padding:4px 0}
nav a:after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:1px;background:var(--foil);transform:scaleX(0);transform-origin:center;transition:transform .5s var(--lembut)}nav a:hover{opacity:1;color:var(--emas2)}nav a:hover:after{transform:scaleX(1)}
.ornamen{display:flex;align-items:center;justify-content:center;gap:18px;color:var(--emas2);font-size:.68rem;font-weight:500;letter-spacing:.5em;text-transform:uppercase;margin:0}
.ornamen:before,.ornamen:after{content:"";height:1px;width:min(110px,16vw);background:linear-gradient(90deg,transparent,var(--emas))}.ornamen:after{transform:scaleX(-1)}
.permata{display:block;width:9px;height:9px;margin:26px auto;background:var(--foil);transform:rotate(45deg);box-shadow:0 0 16px rgba(184,145,47,.45)}
.hero{min-height:100vh;display:grid;place-items:center;text-align:center;position:relative;overflow:hidden;padding:130px 22px 110px;isolation:isolate;margin-top:-74px}
.hero .latar{position:absolute;inset:-25% -10%;display:grid;grid-template-columns:repeat(6,1fr);gap:18px;transform:rotate(-9deg);opacity:.55;z-index:-3;animation:arus 70s linear infinite alternate}
.hero .latar img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:2px;border:6px solid #fff;box-shadow:0 14px 30px -12px rgba(80,60,20,.35)}
.hero .latar img:nth-child(2n){transform:translateY(18%)}
@keyframes arus{to{transform:rotate(-9deg) translateY(-14%)}}
.hero:before{content:"";position:absolute;inset:0;z-index:-2;background:radial-gradient(ellipse 62% 56% at 50% 48%,rgba(251,248,241,.9),rgba(251,248,241,.78) 55%,rgba(251,248,241,.5) 85%)}
.hero:after{content:"";position:absolute;inset:0;z-index:-1;opacity:.8;background-image:radial-gradient(1.8px 1.8px at 12% 22%,#d6b052,transparent),radial-gradient(1.4px 1.4px at 32% 78%,#b8902c,transparent),radial-gradient(2px 2px at 58% 34%,#e6c86f,transparent),radial-gradient(1.3px 1.3px at 74% 66%,#b8902c,transparent),radial-gradient(1.7px 1.7px at 88% 18%,#d6b052,transparent),radial-gradient(1.2px 1.2px at 44% 52%,#e6c86f,transparent);background-size:420px 420px;animation:debu 46s linear infinite}
@keyframes debu{to{background-position:0 -840px}}
.hero h1{font-family:"Cinzel","Cormorant Garamond",serif;font-weight:600;font-size:clamp(3.6rem,12vw,9.5rem);letter-spacing:.2em;padding-left:.2em;line-height:1;margin:.28em 0 .22em;filter:drop-shadow(0 8px 30px rgba(184,145,47,.3))}
.hero .tagline{font-family:"Cormorant Garamond",Georgia,serif;font-style:italic;font-size:clamp(1.3rem,2.4vw,1.75rem);color:var(--emas2);margin:0 auto 10px;max-width:760px;line-height:1.45}
.hero p.lead{max-width:660px;margin:0 auto;color:#4f4a40;font-size:1.04rem}
.gulir{position:absolute;left:50%;bottom:30px;width:1px;height:64px;background:linear-gradient(var(--emas),transparent);transform:translateX(-50%);animation:gulir 2.6s var(--lembut) infinite}
@keyframes gulir{0%{transform:translateX(-50%) scaleY(0);transform-origin:top}50%{transform:translateX(-50%) scaleY(1);transform-origin:top}51%{transform-origin:bottom}100%{transform:translateX(-50%) scaleY(0);transform-origin:bottom}}
.tombol{position:relative;display:inline-flex;align-items:center;gap:10px;margin:30px 8px 0;padding:16px 36px;font-size:.7rem;font-weight:500;letter-spacing:.34em;text-transform:uppercase;color:var(--emas2);background:linear-gradient(#fffdf8,#fffdf8) padding-box,var(--foil) border-box;border:1px solid transparent;overflow:hidden;cursor:pointer;transition:box-shadow .5s,color .4s;font-family:inherit}
.tombol:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.75) 50%,transparent 70%);transform:translateX(-130%);transition:transform 1s var(--lembut)}
.tombol:hover{box-shadow:0 10px 30px -10px rgba(184,145,47,.6);color:#5e430c}.tombol:hover:before{transform:translateX(130%)}
.tombol.isi{color:#fff;font-weight:500;text-shadow:0 1px 1px rgba(90,60,5,.45);background:var(--foil);background-size:200% auto;transition:background-position 1.2s var(--lembut),box-shadow .5s}.tombol.isi:hover{background-position:100% center;color:#fff}
.angka{display:grid;grid-template-columns:repeat(4,1fr);max-width:1320px;margin:0 auto;background:rgba(255,253,248,.85);border-top:1px solid var(--garis);border-bottom:1px solid var(--garis)}
.angka div{padding:38px 16px;text-align:center}.angka div+div{border-left:1px solid var(--garis)}
.angka b{display:block;font-family:"Cormorant Garamond",serif;font-weight:600;font-size:clamp(1.7rem,3.4vw,2.7rem);line-height:1.1}
.angka small{display:block;margin-top:8px;font-size:.64rem;letter-spacing:.34em;text-transform:uppercase;color:var(--redup)}
main,.bagian{max-width:1320px;margin:auto;padding:30px 26px 90px}
.kepala{text-align:center;margin:96px 0 46px}.kepala h2,.kepala h1{font-size:clamp(2.3rem,4.6vw,3.6rem);margin:16px 0 8px;line-height:1.1;font-weight:600}.kepala p{color:var(--redup);margin:0 auto;max-width:640px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:30px}
.kartu{position:relative;display:block;color:var(--teks);background:linear-gradient(170deg,#fffefb,var(--kartu)) padding-box,linear-gradient(150deg,rgba(184,145,47,.75),rgba(184,145,47,.12) 38%,rgba(184,145,47,.12) 62%,rgba(184,145,47,.7)) border-box;border:1px solid transparent;border-radius:3px;overflow:hidden;box-shadow:0 18px 40px -26px rgba(80,60,20,.45);transition:transform .7s var(--lembut),box-shadow .7s var(--lembut)}
.kartu:hover{color:var(--teks);transform:translateY(-10px);box-shadow:0 34px 60px -28px rgba(80,60,20,.5),0 0 40px -12px rgba(214,176,82,.55)}
.kartu .bingkai{position:relative;overflow:hidden;margin:12px 12px 0;outline:1px solid rgba(184,145,47,.4);outline-offset:5px;background:var(--kartu2)}
.kartu .bingkai:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.45) 50%,transparent 65%);transform:translateX(-130%);transition:transform 1.3s var(--lembut)}
.kartu:hover .bingkai:after{transform:translateX(130%)}
.kartu img{width:100%;aspect-ratio:1;object-fit:cover;display:block;transition:transform 1.6s var(--lembut),filter .8s}.kartu:hover img{transform:scale(1.07);filter:saturate(1.08)}
.kartu .i{padding:18px 20px 20px}.kartu h3{margin:0 0 10px;font-size:1.34rem;line-height:1.25;font-weight:600}.kartu .baris{display:flex;justify-content:space-between;align-items:center;gap:12px}
.kartu .nomor{position:absolute;top:22px;left:22px;z-index:2;font-size:.6rem;font-weight:500;letter-spacing:.3em;color:var(--emas2);background:rgba(255,253,248,.88);backdrop-filter:blur(6px);padding:4px 10px;border:1px solid var(--garis)}
.harga{font-family:"Cormorant Garamond",serif;font-weight:700;font-size:1.32rem;letter-spacing:.02em;background:var(--foil);background-size:220% auto;-webkit-background-clip:text;background-clip:text;color:transparent}
.lencana{display:inline-block;font-size:.6rem;font-weight:500;letter-spacing:.24em;text-transform:uppercase;padding:5px 12px;border-radius:99px;color:var(--emas2);background:linear-gradient(#fffdf8,#fffdf8) padding-box,var(--foil) border-box;border:1px solid transparent;white-space:nowrap}
.lencana.habis{color:var(--redup);background:none;border-color:rgba(111,105,93,.35)}
.kutip{position:relative;max-width:980px;margin:110px auto 20px;text-align:center;padding:0 26px}
.kutip blockquote{margin:0;font-family:"Cormorant Garamond",serif;font-style:italic;font-weight:500;font-size:clamp(1.7rem,3.6vw,2.8rem);line-height:1.35;color:var(--emas2)}
.kutip blockquote:before{content:"“";display:block;font-size:5rem;line-height:.6;color:var(--emas);opacity:.7}
.detail{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:56px;align-items:start;margin-top:20px}
.pigura{position:relative;padding:clamp(18px,2.8vw,36px);background:linear-gradient(145deg,#f3e3b6,#c9a24a 22%,#f6e7bd 45%,#b48b33 70%,#efdba5);box-shadow:inset 0 0 0 1px rgba(110,80,15,.55),inset 0 0 0 9px rgba(255,248,225,.35),inset 0 0 0 10px rgba(110,80,15,.45),0 40px 80px -36px rgba(70,50,10,.55),0 0 60px -26px rgba(214,176,82,.6)}
.pigura:before{content:"";position:absolute;inset:clamp(12px,2vw,26px);background:#fffdf8;box-shadow:inset 0 2px 10px rgba(70,50,10,.25)}
.pigura img{position:relative;display:block;width:100%;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 10px 26px rgba(70,50,10,.3);cursor:zoom-in}
.plakat{position:sticky;top:104px;padding:38px 36px;background:linear-gradient(180deg,#fffefb,var(--kartu)) padding-box,linear-gradient(160deg,rgba(184,145,47,.8),rgba(184,145,47,.15) 45%,rgba(184,145,47,.6)) border-box;border:1px solid transparent;box-shadow:0 24px 50px -30px rgba(80,60,20,.4)}
.plakat h1{font-size:clamp(2rem,3.6vw,2.9rem);line-height:1.12;margin:16px 0 10px;font-weight:600}.plakat .harga{font-size:1.9rem}.plakat p{color:#4a463e}
.plakat .tombol{margin:22px 12px 0 0}
.attr{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;margin:26px 0 6px;background:var(--garis);border:1px solid var(--garis)}
.attr div{background:#fffdf8;padding:12px 14px;font-size:.92rem}.attr small{display:block;color:var(--emas2);text-transform:uppercase;font-size:.6rem;font-weight:500;letter-spacing:.26em;margin-bottom:2px}
.jejak{font-size:.74rem;letter-spacing:.2em;text-transform:uppercase;color:var(--redup)}.jejak a{color:var(--redup)}.jejak a:hover{color:var(--emas2)}
.kecil{color:var(--redup);font-size:.86rem}
.layar{position:fixed;inset:0;z-index:70;background:rgba(251,248,241,.97);display:none;place-items:center}.layar.buka{display:grid}
.layar iframe,.layar img{width:100%;height:100%;border:0;object-fit:contain}.layar button{position:absolute;top:18px;right:18px;z-index:2;margin:0}
footer{position:relative;margin-top:60px;padding:70px 26px 40px;text-align:center;color:var(--redup);font-size:.86rem;background:linear-gradient(180deg,transparent,rgba(230,200,111,.16))}
footer:before{content:"";position:absolute;left:10%;right:10%;top:0;height:1px;background:linear-gradient(90deg,transparent,var(--emas),transparent)}
footer .logo{display:inline-block;font-size:1.9rem;margin-bottom:8px}footer nav{justify-content:center;margin:22px 0}
#cb{position:fixed;right:22px;bottom:22px;z-index:40}
#cb .b{width:60px;height:60px;border-radius:50%;border:1px solid transparent;background:linear-gradient(#fffdf8,#fffdf8) padding-box,var(--foil) border-box;color:var(--emas2);font-size:1.4rem;cursor:pointer;box-shadow:0 10px 26px -10px rgba(80,60,20,.45);animation:denyut 3.2s infinite}
@keyframes denyut{70%{box-shadow:0 0 0 16px rgba(214,176,82,0)}100%{box-shadow:0 0 0 0 rgba(214,176,82,0)}}
#cb .p{display:none;position:absolute;right:0;bottom:76px;width:min(360px,90vw);padding:18px;border-radius:4px;background:linear-gradient(#fffdf8,#fffdf8) padding-box,var(--foil) border-box;border:1px solid transparent;box-shadow:0 30px 60px -24px rgba(80,60,20,.5)}
#cb.buka .p{display:block;animation:naik .45s var(--lembut)}@keyframes naik{from{opacity:0;transform:translateY(12px)}}
#cb .log{max-height:280px;overflow:auto;font-size:.9rem}#cb input{width:100%;margin-top:10px;padding:12px;background:#fff;color:var(--teks);border:1px solid var(--garis);font:inherit}#cb input:focus{outline:none;border-color:var(--emas)}
.muncul{opacity:0;transform:translateY(34px);transition:opacity 1.1s var(--lembut),transform 1.1s var(--lembut)}.muncul.lihat{opacity:1;transform:none}
@media(max-width:900px){.detail{grid-template-columns:1fr;gap:34px}.plakat{position:static}.angka{grid-template-columns:repeat(2,1fr)}.angka div:nth-child(3){border-left:0}.angka div:nth-child(n+3){border-top:1px solid var(--garis)}nav{gap:2px 16px}nav a{font-size:.62rem;letter-spacing:.2em}.logo{font-size:1.15rem}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}.muncul{opacity:1;transform:none}}`;
const JS = `const io=new IntersectionObserver((x)=>x.forEach(y=>{if(y.isIntersecting){y.target.classList.add('lihat');io.unobserve(y.target)}}),{rootMargin:'0px 0px -6% 0px'});document.querySelectorAll('.muncul').forEach(e=>io.observe(e));
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js');
const ly=document.getElementById('layar');if(ly){const isi=ly.querySelector('.isi');document.querySelectorAll('[data-layar]').forEach(b=>b.onclick=e=>{e.preventDefault();const u=b.dataset.layar;isi.innerHTML=b.dataset.jenis==='img'?'<img alt="">':'<iframe allow="fullscreen" title="Living work"></iframe>';isi.firstChild.src=u;ly.classList.add('buka');document.body.style.overflow='hidden'});
const tutup=()=>{ly.classList.remove('buka');isi.innerHTML='';document.body.style.overflow=''};ly.querySelector('button').onclick=tutup;addEventListener('keydown',e=>{if(e.key==='Escape')tutup()})}
const cb=document.getElementById('cb');if(cb){const log=cb.querySelector('.log'),inp=cb.querySelector('input');cb.querySelector('.b').onclick=()=>{cb.classList.toggle('buka');if(cb.classList.contains('buka'))inp.focus()};
const tanya=async t=>{const k=await (await fetch('/katalog.json')).json();t=t.toLowerCase();const semua=k.koleksi.flatMap(c=>c.karya.map(w=>({...w,c})));
if(/price|harga|cost|berapa/.test(t))return k.koleksi.map(c=>c.judul+': '+c.harga.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})).join('<br>');
if(/buy|beli|purchase|acquire|how/.test(t))return 'Every work is a numbered 1/1 original. Open a work and press <b>Acquire</b>; payment and transfer happen wallet to wallet.';
if(/recommend|rekomend|best|terbaik|suggest/.test(t)){const a=semua.filter(w=>w.tersedia).sort((x,y)=>y.c.harga-x.c.harga).slice(0,3);return 'Curator\\'s picks: '+a.map(w=>'<a href="/works/'+w.c.slug+'/'+w.id+'/">'+w.nama+'</a>').join(', ')}
const f=semua.filter(w=>(w.nama+' '+w.desk).toLowerCase().includes(t)).slice(0,4);if(f.length)return f.map(w=>'<a href="/works/'+w.c.slug+'/'+w.id+'/">'+w.nama+'</a> — '+w.c.judul).join('<br>');
return 'Ask me about prices, how to acquire, or a theme (ocean, cosmos, vehicles…).'};
inp.onkeydown=async e=>{if(e.key!=='Enter'||!inp.value.trim())return;const q=inp.value.trim();inp.value='';log.innerHTML+='<p><b>You:</b> '+q.replace(/[<&]/g,'')+'</p>';log.innerHTML+='<p>'+await tanya(q)+'</p>';log.scrollTop=1e9}}`;
const MENU = '<a href="/collections/">Masterpieces</a><a href="/generative/">Generative</a><a href="/about/">The Museum</a><a href="https://opensea.io/collection/axto-mahakarya" rel="noopener">OpenSea</a>';
const halaman = ({ judul, desk, kanon, isi, gambar, ld }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)}</title><meta name="description" content="${esc(String(desk || '').slice(0, 160))}"><link rel="canonical" href="${SITUS}/${kanon}">
<meta property="og:title" content="${esc(judul)}"><meta property="og:description" content="${esc(String(desk || '').slice(0, 200))}"><meta property="og:type" content="website"><meta property="og:site_name" content="AXTO">${gambar ? `<meta property="og:image" content="${esc(mutlak(gambar))}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#fbf8f1"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@300;400;500&display=swap">
<style>${CSS}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<header><div class="m"><a class="logo foil" href="/">AXTO</a><nav>${MENU}</nav></div></header>
${isi}<footer><a class="logo foil" href="/">AXTO</a><p class="ornamen">Museum of Digital Masterpieces</p><nav>${MENU}</nav><p>Every work is an original, numbered and signed. Ownership and provenance are public and verifiable by anyone.</p><p>© ${new Date().getUTCFullYear()} axto.io</p></footer>
<div id="cb"><div class="p"><b class="serif foil" style="font-size:1.3rem">Concierge</b><div class="log"><p>Welcome to AXTO. Ask about a work, a price, or how to acquire.</p></div><input placeholder="Type and press Enter…" aria-label="Ask the concierge"></div><button class="b" aria-label="Concierge">✦</button></div>
<script>${JS}</script></body></html>`;
const kepala = (kicker, judul, sub, h = 'h2') => `<div class="kepala muncul"><p class="ornamen">${kicker}</p><${h} class="foil">${judul}</${h}>${sub ? `<p>${sub}</p>` : ''}</div>`;
const kartu = (c, w) => `<a class="kartu muncul" href="/works/${c.slug}/${w.id}/"><span class="nomor">Nº ${String(w.id).padStart(3, '0')}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(w.gambar)}" alt="${esc(w.nama)}"></div><div class="i"><h3>${esc(w.nama)}</h3><div class="baris"><span class="harga">${usd(c.harga)}</span><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? 'Available' : 'Collected'}</span></div></div></a>`;
const kartuAula = (c) => `<a class="kartu muncul" href="/collections/${c.slug}/"><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(c.karya[0]?.gambar)}" alt="${esc(c.judul)}"></div><div class="i"><h3>${esc(c.judul)}</h3><div class="baris"><span class="kecil">${c.karya.length} works</span><span class="harga">${usd(c.harga)}</span></div></div></a>`;

// ── pages ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const peta = [];
const tulis = (jalur, isi, prio = 0.6) => { tulisBerkas(join(jalur, 'index.html'), isi); peta.push([`${SITUS}/${jalur ? jalur + '/' : ''}`, prio]); };
const semua = katalog.koleksi.flatMap((c) => c.karya.map((w) => [c, w]));
const pilihan = semua.filter(([, w]) => w.tersedia).sort((a, b) => b[0].harga - a[0].harga || a[1].id - b[1].id);
const unggulan = katalog.koleksi.map((c) => pilihan.find(([x]) => x === c) || semua.find(([x]) => x === c)).filter(Boolean);
const mosaik = katalog.koleksi.flatMap((c) => c.karya.slice(0, 4)).map((w) => `<img src="${esc(w.gambar)}" alt="" decoding="async">`).join('');
const halls = katalog.koleksi.length;

tulis('', halaman({ judul: 'AXTO — Museum of Digital Masterpieces', kanon: '', desk: `Original 1/1 digital masterpieces: ${semua.length} works in ${halls} halls and ${angkaEn(TOTAL_GEN)} generative works.`, gambar: unggulan[0]?.[1].gambar,
  ld: { '@context': 'https://schema.org', '@type': 'Museum', name: 'AXTO', url: SITUS, description: 'Museum of original 1/1 digital masterpieces' },
  isi: `<section class="hero"><div class="latar" aria-hidden="true">${mosaik}</div><div><p class="ornamen">Museum of Digital Masterpieces</p><h1 class="foil">AXTO</h1>
<p class="tagline">Works that exist once — each numbered, signed and held by a single collector.</p><p class="lead">${semua.length} masterpieces across ${halls} halls, and ${angkaEn(TOTAL_GEN)} generative works across ${GEN.length} collections.</p>
<a class="tombol isi" href="/collections/">Enter the galleries</a><a class="tombol" href="/about/">The museum</a></div><span class="gulir" aria-hidden="true"></span></section>
<section class="angka"><div><b class="foil">${semua.length}</b><small>Masterpieces</small></div><div><b class="foil">${halls}</b><small>Halls</small></div><div><b class="foil">${angkaEn(TOTAL_GEN)}</b><small>Generative works</small></div><div><b class="foil">1 / 1</b><small>Every original</small></div></section>
<div class="bagian">${kepala('The Collection', 'Featured works', 'One masterpiece from every hall, chosen by the curator')}<div class="grid">${unggulan.map(([c, w]) => kartu(c, w)).join('')}</div>
${kepala('Six Halls', 'The halls', 'Each hall is its own contract — a closed edition that will never grow')}<div class="grid">${katalog.koleksi.map(kartuAula).join('')}</div></div>
<section class="kutip muncul"><blockquote>A masterpiece is not a file. It is a promise that there is only one — and that it is yours.</blockquote><span class="permata"></span><p class="ornamen">AXTO</p></section>
<div class="bagian">${kepala('Beyond the Halls', 'Generative halls', `${angkaEn(TOTAL_GEN)} works in ${GEN.length} collections, every one unique`)}<p style="text-align:center;margin-top:-10px"><a class="tombol isi" href="/generative/">Explore the generative halls</a></p></div>` }), 1);

tulis('collections', halaman({ judul: 'Collections — AXTO', kanon: 'collections/', desk: `${halls} halls of original 1/1 masterpieces.`,
  isi: `<main>${kepala('Six Halls', 'The Collections', 'Each hall is a closed edition of original works', 'h1')}<div class="grid">${katalog.koleksi.map(kartuAula).join('')}</div></main>` }), 0.9);
for (const c of katalog.koleksi) {
  tulis(`collections/${c.slug}`, halaman({ judul: `${c.judul} — AXTO`, kanon: `collections/${c.slug}/`, desk: `${c.nama}: ${c.karya.length} original 1/1 works at ${usd(c.harga)} each.`, gambar: c.karya[0]?.gambar,
    isi: `<main><p class="jejak"><a href="/collections/">Collections</a></p>${kepala(`${esc(c.nama)} · ${esc(c.simbol)}`, esc(c.judul), `${c.karya.length} works · ${usd(c.harga)} each · <a href="https://basescan.org/address/${c.alamat}" rel="noopener">contract</a>`, 'h1')}<div class="grid">${c.karya.map((w) => kartu(c, w)).join('')}</div></main>` }), 0.8);
  for (const w of c.karya) {
    const os = `https://opensea.io/assets/base/${c.alamat}/${w.id}`;
    tulis(`works/${c.slug}/${w.id}`, halaman({ judul: `${w.nama} — ${c.judul} — AXTO`, kanon: `works/${c.slug}/${w.id}/`, desk: w.desk, gambar: w.gambar,
      ld: { '@context': 'https://schema.org', '@type': 'VisualArtwork', name: w.nama, description: w.desk, image: mutlak(w.gambar), artform: 'Digital art', url: `${SITUS}/works/${c.slug}/${w.id}/`, offers: { '@type': 'Offer', price: c.harga, priceCurrency: 'USD', availability: w.tersedia ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url: os } },
      isi: `<main><p class="jejak"><a href="/collections/">Collections</a> · <a href="/collections/${c.slug}/">${esc(c.judul)}</a></p><div class="detail"><div class="pigura muncul"><img src="${esc(w.gambar)}" alt="${esc(w.nama)}" data-layar="${esc(w.gambar)}" data-jenis="img"></div>
<div class="plakat"><span class="lencana${w.tersedia ? '' : ' habis'}">${w.tersedia ? 'Available' : 'Collected'}</span><h1 class="foil">${esc(w.nama)}</h1><div class="harga">${usd(c.harga)}</div><p>${esc(w.desk)}</p>
<div class="attr">${w.atribut.map((a) => `<div><small>${esc(a.trait_type)}</small>${esc(a.value)}</div>`).join('')}</div>
${w.hidup ? `<button class="tombol" data-layar="${esc(w.hidup)}">✦ Experience it alive</button>` : ''}${w.tersedia ? `<a class="tombol isi" href="${os}" rel="noopener">Acquire</a>` : `<a class="tombol" href="${os}" rel="noopener">View listing</a>`}<a class="tombol" href="https://basescan.org/token/${c.alamat}?a=${w.id}" rel="noopener">Provenance</a>
<p class="jejak" style="margin-top:26px">Nº ${String(w.id).padStart(3, '0')} · ${esc(c.simbol)} · ERC-721 · Base</p></div></div></main>
<div class="layar" id="layar"><button class="tombol" aria-label="Close">Close ✕</button><div class="isi" style="width:100%;height:100%"></div></div>` }), 0.7);
  }
}

const VIEW_CSS = `.gen{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:24px}.gen .kartu .ph{aspect-ratio:1;display:grid;place-items:center;color:var(--emas);font-size:.8rem;letter-spacing:.3em;background:linear-gradient(110deg,#f3eee2 30%,#fbf3dc 50%,#f3eee2 70%);background-size:220% 100%;animation:muat 1.8s linear infinite}
@keyframes muat{to{background-position:-220% 0}}.alat{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;align-items:center;margin:0 0 34px;color:var(--redup);font-size:.8rem;letter-spacing:.2em;text-transform:uppercase}
.alat input{width:150px;padding:12px;background:#fff;color:var(--teks);border:1px solid var(--garis);font:inherit;letter-spacing:.05em}.alat input:focus{outline:none;border-color:var(--emas)}.alat .tombol{margin:0;padding:12px 20px}`;
const VIEW_JS = (key, max) => `<script type="module">import{meta,svg,harga}from'/penampil.js';const K=${JSON.stringify(key)},MAX=${max},N=24,g=document.getElementById('g'),pg=document.getElementById('pg'),q=new URLSearchParams(location.search);
const url=s=>URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));
async function hal(p){p=Math.max(1,Math.min(Math.ceil(MAX/N),p|0||1));history.replaceState(null,'','?p='+p);pg.value=p;const a=(p-1)*N+1,b=Math.min(MAX,a+N-1);g.innerHTML='';
for(let id=a;id<=b;id++){const m=meta(K,id),el=document.createElement('a');el.className='kartu';el.href='token/?id='+id;el.innerHTML='<span class="nomor">Nº '+id.toLocaleString('en-US')+'</span><div class="bingkai"><div class="ph">AXTO</div></div><div class="i"><h3></h3><div class="baris"><span class="harga"></span></div></div>';const hg=harga(m);if(hg)el.querySelector('.harga').textContent='$'+Number(hg).toLocaleString('en-US');el.querySelector('h3').textContent=(m&&m.name)||('#'+id);g.append(el);
svg(K,id).then(s=>{if(s){const i=new Image();i.alt=el.querySelector('h3').textContent;i.src=url(s);el.querySelector('.ph').replaceWith(i)}}).catch(()=>{})}}
document.getElementById('maju').onclick=()=>hal(+pg.value+1);document.getElementById('mundur').onclick=()=>hal(+pg.value-1);pg.onchange=()=>hal(+pg.value);
document.getElementById('lompat').onsubmit=e=>{e.preventDefault();const v=+document.getElementById('id').value;if(v>=1&&v<=MAX)location.href='token/?id='+v};hal(+q.get('p')||1)</script>`;
const TOKEN_JS = (key, max) => `<script type="module">import{meta,svg,harga}from'/penampil.js';const K=${JSON.stringify(key)},MAX=${max};let id=+new URLSearchParams(location.search).get('id')||1;id=Math.max(1,Math.min(MAX,id));
const m=meta(K,id);document.title=(m?.name||('#'+id))+' — AXTO';document.getElementById('n').textContent=m?.name||('#'+id);document.getElementById('no').textContent='Nº '+id.toLocaleString('en-US');document.getElementById('d').textContent=m?.description||'';const hg=harga(m);document.getElementById('h').textContent=hg?'$'+Number(hg).toLocaleString('en-US'):'';
document.getElementById('a').innerHTML=(m?.attributes||[]).map(x=>'<div><small>'+String(x.trait_type).replace(/[<&]/g,'')+'</small>'+String(x.value).replace(/[<&]/g,'')+'</div>').join('');
document.getElementById('nav').innerHTML=(id>1?'<a class="tombol" href="?id='+(id-1)+'">← Nº '+(id-1)+'</a>':'')+(id<MAX?'<a class="tombol" href="?id='+(id+1)+'">Nº '+(id+1)+' →</a>':'');
const s=await svg(K,id);if(s)document.getElementById('v').src=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}))</script>`;
const grup = [...new Set(GEN.map((c) => c.grup))];
tulis('generative', halaman({ judul: 'Generative Halls — AXTO', kanon: 'generative/', desk: `${angkaEn(TOTAL_GEN)} generative works across ${GEN.length} collections.`,
  isi: `<style>${VIEW_CSS}</style><main>${kepala('Beyond the Halls', 'Generative Halls', `${angkaEn(TOTAL_GEN)} works · ${GEN.length} collections · every one unique`, 'h1')}
${grup.map((gname) => `${kepala(`${GEN.filter((c) => c.grup === gname).length} collections`, esc(gname), '')}<div class="grid">${GEN.filter((c) => c.grup === gname).map((c) => `<a class="kartu muncul" href="/generative/${c.key}/"><div class="i"><h3>${esc(c.judul)}</h3><div class="baris"><span class="kecil">${esc(c.symbol)}</span><span class="lencana">${angkaEn(c.max)} works</span></div></div></a>`).join('')}</div>`).join('')}</main>` }), 0.9);
for (const c of GEN) {
  tulis(`generative/${c.key}`, halaman({ judul: `${c.judul} — AXTO`, kanon: `generative/${c.key}/`, desk: `${c.judul}: ${angkaEn(c.max)} generative works (${c.symbol}).`,
    isi: `<style>${VIEW_CSS}</style><main><p class="jejak"><a href="/generative/">Generative Halls</a> · ${esc(c.grup)}</p>${kepala(esc(c.symbol), esc(c.judul), `${angkaEn(c.max)} works`, 'h1')}
<div class="alat"><button class="tombol" id="mundur" aria-label="Previous page">←</button> page <input id="pg" type="number" min="1" max="${Math.ceil(c.max / 24)}" aria-label="page"> of ${angkaEn(Math.ceil(c.max / 24))} <button class="tombol" id="maju" aria-label="Next page">→</button>
<form id="lompat" style="display:flex;gap:10px"><input id="id" type="number" min="1" max="${c.max}" placeholder="Work Nº"><button class="tombol">View</button></form></div><div class="gen" id="g"></div></main>${VIEW_JS(c.key, c.max)}` }), 0.7);
  tulis(`generative/${c.key}/token`, halaman({ judul: `${c.judul} — AXTO`, kanon: `generative/${c.key}/token/`, desk: `A work from ${c.judul} (${c.symbol}).`,
    isi: `<style>${VIEW_CSS}</style><main><p class="jejak"><a href="/generative/">Generative Halls</a> · <a href="/generative/${c.key}/">${esc(c.judul)}</a></p><div class="detail"><div class="pigura"><img id="v" alt="" style="aspect-ratio:1;cursor:default"></div>
<div class="plakat"><span class="lencana" id="no"></span><h1 id="n" class="foil"></h1><div class="harga" id="h"></div><p id="d"></p><div class="attr" id="a"></div><div id="nav"></div><p class="jejak" style="margin-top:22px">${esc(c.symbol)} · ERC-721 · Base</p></div></div></main>${TOKEN_JS(c.key, c.max)}` }), 0.3);
}
console.log(`generative: ${GEN.length} collections, ${angkaEn(TOTAL_GEN)} works (rendered in the browser)`);

tulis('about', halaman({ judul: 'The Museum — AXTO', kanon: 'about/', desk: 'AXTO is a museum of original digital masterpieces: every work exists once, with public provenance.',
  isi: `<main style="max-width:900px">${kepala('About', 'The Museum', '', 'h1')}<p class="tagline serif" style="font-size:1.6rem;font-style:italic;color:var(--emas2);text-align:center;line-height:1.5">AXTO is a museum of original digital masterpieces. Every work exists once — a single numbered original, held by a single collector.</p><span class="permata"></span>
<p>Each of the ${halls} halls is a closed edition with its own contract. Provenance, ownership and every transfer are public and permanent, and anyone can verify them on BaseScan.</p><p>Works are acquired wallet to wallet; the museum never holds a visitor's funds or keys.</p>
${kepala('Verification', 'The contracts', 'Every hall, independently verifiable')}<div class="grid">${katalog.koleksi.map((c) => `<div class="kartu"><div class="i"><h3>${esc(c.judul)}</h3><p class="kecil" style="word-break:break-all"><a href="https://basescan.org/address/${c.alamat}" rel="noopener">${c.alamat}</a></p></div></div>`).join('')}</div></main>` }), 0.5);

writeFileSync(join(KELUAR, 'katalog.json'), JSON.stringify(katalog));
writeFileSync(join(KELUAR, '404.html'), halaman({ judul: 'Not found — AXTO', kanon: '', isi: `<main style="text-align:center;min-height:60vh">${kepala('404', 'This hall is empty', 'The work you are looking for is not on display.', 'h1')}<a class="tombol isi" href="/">Return to the museum</a></main>` }));
writeFileSync(join(KELUAR, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITUS}/sitemap.xml\n`);
const hari = new Date().toISOString().slice(0, 10);
writeFileSync(join(KELUAR, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${peta.map(([u, p]) => `<url><loc>${u}</loc><lastmod>${hari}</lastmod><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(KELUAR, 'manifest.webmanifest'), JSON.stringify({ name: 'AXTO — Museum of Digital Masterpieces', short_name: 'AXTO', start_url: '/', display: 'standalone', background_color: '#fbf8f1', theme_color: '#fbf8f1', icons: [{ src: '/favicon.ico', sizes: '48x48' }] }));
writeFileSync(join(KELUAR, 'sw.js'), `self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>self.clients.claim());self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/')))});`);
writeFileSync(join(KELUAR, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/*.html\n  Cache-Control: public, max-age=300\n/katalog.json\n  Cache-Control: public, max-age=300\n/media/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
try { writeFileSync(join(KELUAR, 'favicon.ico'), readFileSync(join(AKAR, 'worker', 'public', 'favicon.ico'))); } catch {}

// nothing public may name where the files come from
const BOCOR = /ipfs|filebase|dweb\.link|storacha|pinata|4everland|r2\.dev|cloudflare|github/i;
const periksa = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) return periksa(p); if (!/\.(html|json|js|txt|xml|webmanifest)$/.test(f) || /^(quran|hadith)$/.test(p.slice(KELUAR.length + 1).split(/[\\/]/)[0])) return; const t = readFileSync(p, 'utf8'); const m = t.match(BOCOR); if (m) throw new Error(`public file ${p.slice(KELUAR.length)} mentions "${m[0]}"`); });
periksa(KELUAR);

// content hash → GITHUB_OUTPUT (deploy skipped when unchanged)
const h = createHash('sha256');
const jalan = (d) => readdirSync(d).sort().forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? jalan(p) : h.update(f).update(readFileSync(p)); });
jalan(KELUAR);
const hash = h.digest('hex').slice(0, 16);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${hash}\nbaru=${unduhBaru}\n`);
console.log(`museum: ${peta.length} pages, ${semua.length} works (${pilihan.length} available) → ${KELUAR} · hash ${hash}`);
