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
import { fileURLToPath, pathToFileURL } from 'node:url';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = resolve(AKAR, process.env.KELUAR || 'dist-museum');
const SIMPAN = resolve(AKAR, process.env.SIMPAN || '.cache/museum');
// public Base endpoints, used in turn: one free endpoint alone rate-limits a full read of every token
const RPC = (process.env.RPC || 'https://mainnet.base.org,https://base-rpc.publicnode.com,https://1rpc.io/base,https://base.drpc.org').split(',').map((x) => x.trim()).filter(Boolean);
// public content gateways, comma separated (GERBANG); the default is the protocol's public gateways
const GERBANG = (process.env.GERBANG || 'https://ipfs.io,https://dweb.link').split(',').map((g) => g.trim().replace(/\/+$/, '')).filter(Boolean);
const SITUS = 'https://axto.io';
// living works bring many files: fetch them only within this budget; the rest arrive on later runs from the cache
const BATAS = Date.now() + Number(process.env.BATAS_MENIT || 35) * 60000;
const KOLEKSI = [
  { slug: 'art-nature', judul: 'I — Art & Nature', harga: 25000, alamat: '0xB0B955b479dc88D24532Ad32B9eA32B481D983cC' },
  { slug: 'vehicles', judul: 'II — Vehicles', harga: 50000, alamat: '0x8a56a1190C22daAbC538186eaD062300B52A277c' },
  { slug: 'wild-earth', judul: 'III — Wild Earth', harga: 100000, alamat: '0x6C45355F1d1c26b923964081380Ef028c0fb4A29' },
  { slug: 'ocean-worlds', judul: 'IV — Ocean Worlds', harga: 500000, alamat: '0xd2BEd086490bA43a9c6c37188F76F67B038915F7' },
  { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706' },
  { slug: 'flagship-odyssey', judul: 'VI — Flagship & Odyssey', harga: 50000, alamat: '0x95fdcd1A53155308756B8a1c2Ce542453507D7A1' },
];

// works withdrawn from display (ops/statis/ditarik.mjs): never read, copied, listed or offered
const { ditarik, tokenDitarik: daftarTokenDitarik } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'ditarik.mjs')).href);
const tokenDitarik = daftarTokenDitarik(KOLEKSI);
if (process.env.HANYA) KOLEKSI.splice(0, KOLEKSI.length, ...KOLEKSI.filter((k) => process.env.HANYA.split(',').includes(k.slug))); // local test of a subset
const tidur = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function ulang(fn, coba = 6) {
  for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= coba - 1) throw e; await tidur(800 * (i + 1) ** 2); } }
}
let giliran = 0;
const rpc = (to, data) => ulang(async () => {
  const url = RPC[giliran++ % RPC.length];
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  const j = await r.json();
  if (j.error) { if (/revert/i.test(j.error.message) && !/rate|limit|capacity/i.test(j.error.message)) return null; throw new Error(String(j.error.message).slice(0, 80)); }
  return j.result;
}, 10);
// a token's address of metadata rarely changes: the last one read is kept, so a busy endpoint never drops a work
const ingatUri = (alamatKontrak, id, nilai) => {
  const f = join(SIMPAN, `uri-${alamatKontrak.toLowerCase()}-${id}`);
  if (nilai) { writeFileSync(f, nilai); return nilai; }
  return existsSync(f) ? readFileSync(f, 'utf8') : '';
};
async function bacaUri(alamatKontrak, id, pemilih = '0xc87b56dd') {
  for (let i = 0; i < 6; i++) {
    try { const u = str(await rpc(alamatKontrak, pemilih + u256(id))); if (u) return ingatUri(alamatKontrak, id, u); } catch {}
    await tidur(700 * (i + 1));
  }
  const lama = ingatUri(alamatKontrak, id);
  if (lama) return lama;
  throw new Error('token address unreadable');
}
const u256 = (n) => BigInt(n).toString(16).padStart(64, '0');
const angka = (h) => (h ? Number(BigInt(h)) : 0);
const str = (h) => { if (!h || h === '0x') return ''; const b = Buffer.from(h.slice(2), 'hex'); const off = Number(BigInt('0x' + b.subarray(0, 32).toString('hex'))); const len = Number(BigInt('0x' + b.subarray(off, off + 32).toString('hex'))); return b.subarray(off + 32, off + 32 + len).toString('utf8'); };
const alamat = (h) => (h ? '0x' + h.slice(-40).toLowerCase() : null);
async function paralel(xs, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], k); } })); return out; }

// ── content-addressed downloads, kept between runs ────────────────────────────────────────────────────────────────────
mkdirSync(SIMPAN, { recursive: true });
let unduhBaru = 0;
let giliranGerbang = 0;
const jalurIsi = (u) => { const m = String(u || '').match(/^(?:ipfs:\/\/(?:ipfs\/)?|https?:\/\/[^/]+\/ipfs\/)(.+)$/); return m ? m[1].replace(/[?#].*$/, '') : null; };
async function unduh(u, simpananSaja = false) {
  const p = jalurIsi(u);
  if (!p) return ulang(async () => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status}`); return Buffer.from(await r.arrayBuffer()); }, 3);
  const f = join(SIMPAN, createHash('sha256').update(p).digest('hex'));
  if (existsSync(f)) return readFileSync(f);
  if (simpananSaja) throw new Error('later');
  let galat;
  const hilang = new Set();
  let sibuk = 0; // 429 answers: the public gateways ration this runner, so stop early and let the mirror or a later run fill it
  for (let i = 0; i < 12; i++) {
    try {
      const g = GERBANG[(i + giliranGerbang++) % GERBANG.length];
      const r = await fetch(`${g}/ipfs/${p}`, { signal: AbortSignal.timeout(90000) });
      if (r.status === 404) { hilang.add(g); if (hilang.size >= Math.min(2, GERBANG.length)) throw Object.assign(new Error('404'), { akhir: true }); }
      if (r.status === 429 && ++sibuk >= 4) throw Object.assign(new Error('429'), { akhir: true });
      if (!r.ok) throw new Error(`${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length) throw new Error('empty');
      writeFileSync(f, b);
      unduhBaru++;
      return b;
    } catch (e) { galat = e; if (e.akhir) break; await tidur(Math.min(15000, 400 * (i + 1) ** 2)); }
  }
  throw galat;
}

// the published museum serves every media file it copied, byte for byte, at the same relative path: a file missing from
// the cache is taken from there first (one request, no rationing), and only then from the public gateways
const CERMIN = (process.env.CERMIN ?? SITUS).replace(/\/+$/, '');
let dariCerminN = 0;
async function dariCermin(p, rel) {
  if (!CERMIN) return null;
  try {
    const r = await fetch(`${CERMIN}/${rel}`, { signal: AbortSignal.timeout(30000) });
    // a missing file answers 404 (or the HTML 404 page): never take a page for a media file
    if (!r.ok || (/text\/html/i.test(r.headers.get('content-type') || '') && !/\.html?$/i.test(rel))) return null;
    const b = Buffer.from(await r.arrayBuffer());
    if (!b.length) return null;
    writeFileSync(join(SIMPAN, createHash('sha256').update(p).digest('hex')), b);
    dariCerminN++;
    return b;
  } catch { return null; }
}
async function unduhAtauCermin(asli, p, rel, simpananSaja) {
  try { return await unduh(asli, true); } catch {}
  return (await dariCermin(p, rel)) ?? unduh(asli, simpananSaja);
}

// ── catalogue from the chain ───────────────────────────────────────────────────────────────────────────────────────────
rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(KELUAR, { recursive: true });
const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
const katalog = { dibangun: new Date().toISOString(), jaringan: 'Base', koleksi: [] };
const akunToko = new Set(); // owner() of each collection: used only to find its OpenSea listings, never written
for (const k of KOLEKSI) {
  // works still held by the collection's owner (the minting wallet) are "Available"
  const [nama, simbol, total, pemilikKoleksi] = await Promise.all([rpc(k.alamat, '0x06fdde03'), rpc(k.alamat, '0x95d89b41'), rpc(k.alamat, '0x18160ddd'), rpc(k.alamat, '0x8da5cb5b')]);
  const TOKO = alamat(pemilikKoleksi);
  if (TOKO) akunToko.add(TOKO);
  const n = angka(total);
  const akarIsi = new Set();
  const karya = (await paralel(Array.from({ length: n }, (_, i) => i + 1).filter((id) => !ditarik(k.slug, id)), 3, async (id) => {
    try {
      const [uri, pemilik] = await Promise.all([bacaUri(k.alamat, id), rpc(k.alamat, '0x6352211e' + u256(id)).then((h) => ingatUri(`p-${k.alamat}`, id, h || '')).catch(() => ingatUri(`p-${k.alamat}`, id))]);
      const m = JSON.parse((await unduh(uri)).toString('utf8'));
      const pg = jalurIsi(m.image);
      if (pg) akarIsi.add(pg.split('/')[0]);
      return { id, nama: m.name, desk: m.description, asliGambar: m.image, asliHidup: m.animation_url || null, atribut: m.attributes || [], tersedia: alamat(pemilik) === TOKO };
    } catch (e) { console.log(`::warning::${k.slug} #${id}: ${String(e.message).slice(0, 100)}`); return null; }
  })).filter(Boolean);
  // media lives under /media/<slug>/ with the same relative layout, so living works find their own files
  const satuAkar = akarIsi.size <= 1;
  const tempat = (p) => { const [akar, ...sisa] = p.split('/'); return posix.join('media', satuAkar ? k.slug : `${k.slug}-${createHash('sha256').update(akar).digest('hex').slice(0, 6)}`, ...sisa); };
  const tersalin = new Set();
  const salin = async (asli, simpananSaja) => { const p = jalurIsi(asli); if (!p) throw new Error('unsupported location'); const rel = tempat(p); if (!tersalin.has(rel)) { tulisBerkas(rel, await unduhAtauCermin(asli, p, rel, simpananSaja)); tersalin.add(rel); } return '/' + rel; };
  await paralel(karya, 4, async (w) => {
    try { w.gambar = await salin(w.asliGambar); } catch (e) { console.log(`::warning::${k.slug} #${w.id} image: ${String(e.message).slice(0, 80)}`); w.gambar = null; }
    w.hidup = null;
  });
  katalog.koleksi.push({ ...k, nama: str(nama), simbol: str(simbol), total: n, karya: karya.filter((w) => w.gambar), salin, tempat });
}
// living works: an HTML page plus the files it references, copied with the same relative layout. Each masterpiece also
// gets a voice of its own (ops/statis/suara-karya.mjs), drawn live in the visitor's browser.
const { sisipkan } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'suara-karya.mjs')).href);
const VERSI_SUARA = createHash('sha256').update(readFileSync(join(AKAR, 'ops', 'statis', 'suara-karya.mjs'))).digest('hex').slice(0, 10);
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
      tulisBerkas(rel, Buffer.from(sisipkan(html, c.slug, w.id, VERSI_SUARA)));
      w.hidup = '/' + rel;
    } catch (e) { if (e.message !== 'later') console.log(`::warning::${c.slug} #${w.id} living work: ${String(e.message).slice(0, 80)}`); }
  });
  c.karya = c.karya.map(({ asliGambar, asliHidup, ...w }) => w);
  delete c.salin; delete c.tempat;
  console.log(`${c.slug}: ${c.nama} (${c.simbol}) — ${c.karya.length}/${c.total} works, ${c.karya.filter((x) => x.hidup).length} living, ${c.karya.filter((x) => x.tersedia).length} available`);
}
console.log(`downloads this run: ${unduhBaru} (${dariCerminN} from the published site)`);

// ── Al-Qur'an Al-Karim: the 31 living canvases (newest design, served from this site) with their covers ─────────────────
const MS = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'mushaf.mjs')).href);
const mushaf = { ...MS.MUSHAF, karya: MS.kanvasMushaf(JSON.parse(readFileSync(join(AKAR, 'worker', 'public', 'quran', 'meta.json'), 'utf8'))) };
console.log(`al-quran: canvas ${(await MS.rakitKanvas(AKAR, KELUAR) / 1e6).toFixed(1)} MB`);
await paralel(mushaf.karya, 3, async (w) => {
  try {
    const uri = (await bacaUri(MS.MUSHAF.alamat, w.id, '0x0e89341c')).replace('{id}', String(w.id));
    const m = JSON.parse((await unduh(uri)).toString('utf8'));
    const rel = `media/al-quran/sampul/${w.id}.jpg`;
    tulisBerkas(rel, await unduh(m.image));
    w.gambar = '/' + rel;
  } catch (e) {
    // a quiet cover of its own until the collection's cover can be read
    const rel = `media/al-quran/sampul/${w.id}.svg`;
    tulisBerkas(rel, Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><defs><radialGradient id="g" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#173a8a"/><stop offset="1" stop-color="#050b1f"/></radialGradient><linearGradient id="e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dc94"/><stop offset=".5" stop-color="#b8912f"/><stop offset="1" stop-color="#f0d68a"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><rect x="40" y="40" width="720" height="720" fill="none" stroke="url(#e)" stroke-width="6"/><rect x="62" y="62" width="676" height="676" fill="none" stroke="url(#e)" stroke-width="1.5"/><text x="400" y="380" text-anchor="middle" font-family="Amiri,serif" font-size="120" fill="url(#e)">القرآن الكريم</text><text x="400" y="500" text-anchor="middle" font-family="Georgia,serif" font-size="46" letter-spacing="8" fill="#f3dc94">${w.juz ? `JUZ ${w.juz}` : '30 JUZ'}</text></svg>`));
    w.gambar = '/' + rel;
    w.kecil = w.gambar;
    console.log(`::warning::al-quran #${w.id} cover: ${String(e.message).slice(0, 80)}`);
  }
});

// ── The Hadith Masterpieces: one living canvas per volume of the twelve great collections, served from this site ──────
const KH = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'kitab-hadits.mjs')).href);
const kitabHadits = { ...KH.KITAB_HADITS, karya: await KH.jilidHadits(AKAR) };
console.log(`kitab-hadits: ${KH.rakitKanvasHadits(AKAR, KELUAR, kitabHadits.karya).kanvas} canvases`);

// ── thumbnails for grids and the homepage (the full image stays for the work page) ─────────────────────────────────
const sharp = createRequire(join(AKAR, 'worker', 'package.json'))('sharp');
for (const c of katalog.koleksi) {
  await paralel(c.karya, 6, async (w) => {
    try {
      const rel = posix.join('thumb', c.slug, `${w.id}.webp`);
      tulisBerkas(rel, await sharp(join(KELUAR, w.gambar)).resize({ width: 560, height: 560, fit: 'cover' }).webp({ quality: 72 }).toBuffer());
      w.kecil = '/' + rel;
    } catch (e) { console.log(`::warning::${c.slug} #${w.id} thumbnail: ${String(e.message).slice(0, 80)}`); }
  });
}
await paralel(mushaf.karya.filter((w) => w.gambar.endsWith('.jpg')), 6, async (w) => {
  try {
    const rel = `thumb/al-quran/${w.id}.webp`;
    tulisBerkas(rel, await sharp(join(KELUAR, w.gambar)).resize({ width: 560, height: 560, fit: 'cover' }).webp({ quality: 74 }).toBuffer());
    w.kecil = '/' + rel;
  } catch { w.kecil = w.gambar; }
});

// ── generative collections: every work is drawn in the visitor's browser by /penampil.js ─────────────────────────────
const esbuild = createRequire(join(AKAR, 'worker', 'package.json'))('esbuild');
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'surat-klien.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', nodePaths: [join(AKAR, 'worker', 'node_modules')], outfile: join(KELUAR, 'surat.js'), logLevel: 'warning' });
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'suara-karya.mjs')], bundle: true, format: 'iife', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'suara-karya.js'), logLevel: 'warning' });
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'penampil.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'penampil.js'), logLevel: 'warning' });
// /aktivasi/: the owner switches on the Kas v3 from her own wallets (noindex; contract addresses only)
mkdirSync(join(KELUAR, 'aktivasi'), { recursive: true });
cpSync(join(AKAR, 'ops', 'statis', 'aktivasi', 'index.html'), join(KELUAR, 'aktivasi', 'index.html'));
{
  const nft = JSON.parse(readFileSync(join(AKAR, 'contracts', 'terbit', 'nft.json'), 'utf8'));
  writeFileSync(join(KELUAR, 'aktivasi', 'kontrak.json'), JSON.stringify({ kas: nft.kas, kontrak: [...Object.entries(nft.galeri), ...Object.entries(nft.mitra).map(([n, a]) => [`NFT Partner ${n}`, a])] }));
}
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'aktivasi-klien.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', outfile: join(KELUAR, 'aktivasi', 'aktivasi.js'), logLevel: 'warning' });
{
  // a visible version and a cache-busting script address, so a wallet browser that kept the old page loads the new one
  const js = readFileSync(join(KELUAR, 'aktivasi', 'aktivasi.js'));
  const hash = createHash('sha256').update(js).digest('hex').slice(0, 8);
  const versi = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${hash}`;
  const f = join(KELUAR, 'aktivasi', 'index.html');
  writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__HASH__', hash).replaceAll('__VERSI__', versi));
}
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'qr-klien.mjs')], bundle: true, format: 'iife', platform: 'browser', minify: true, legalComments: 'none', nodePaths: [join(AKAR, 'worker', 'node_modules')], outfile: join(KELUAR, 'qr.js'), logLevel: 'warning' });
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'klien.mjs')], bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'none', nodePaths: [join(AKAR, 'worker', 'node_modules')], outfile: join(KELUAR, 'axto.js'), logLevel: 'warning' });
// token metadata, images and players of the on-chain collections: the only paths that run code (_routes.json)
await esbuild.build({ entryPoints: [join(AKAR, 'ops', 'statis', 'fungsi.mjs')], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], minify: true, legalComments: 'none', nodePaths: [join(AKAR, 'worker', 'node_modules')], outfile: join(KELUAR, '_worker.js'), logLevel: 'warning' });
writeFileSync(join(KELUAR, '_routes.json'), JSON.stringify({ version: 1, include: (await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'fungsi.mjs')).href)).RUTE, exclude: [] }));
for (const d of ['quran', 'hadith']) cpSync(join(AKAR, 'worker', 'public', d), join(KELUAR, d), { recursive: true });
// the Sacred Instruments: a self-contained page (prayer clock, adhan, Ramadan, qibla, Qur'an radio, dhikr beads) in 100 styles
cpSync(join(AKAR, 'mahakarya', 'instrumen'), join(KELUAR, 'instrumen', 'main'), { recursive: true });
// model portraits fetched from the private bucket just before the build (pages.mjs potret) — never kept in the repo
if (process.env.POTRET && existsSync(process.env.POTRET)) cpSync(process.env.POTRET, join(KELUAR, 'potret'), { recursive: true });
// collection logos and banner that the on-chain contract metadata points at
mkdirSync(join(KELUAR, 'koleksi'), { recursive: true });
for (const f of readdirSync(join(AKAR, 'worker', 'public', 'koleksi')).filter((x) => x.endsWith('.png'))) cpSync(join(AKAR, 'worker', 'public', 'koleksi', f), join(KELUAR, 'koleksi', f));
for (const f of ['logo-512.png', 'logo-192.png', 'apple-touch-icon.png']) cpSync(join(AKAR, 'worker', 'public', f), join(KELUAR, f));
mkdirSync(join(KELUAR, 'brand'), { recursive: true });
cpSync(join(AKAR, 'worker', 'public', 'brand', 'axto-banner-1400x350.jpg'), join(KELUAR, 'brand', 'banner.jpg'));
const { daftar, meta, harga } = await import(pathToFileURL(join(KELUAR, 'penampil.js')).href);
// ── works listed on OpenSea right now (menu "On OpenSea"); the previous build's list stands in when the marketplace is slow ──
const OSL = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'opensea.mjs')).href);
let pasar = { koleksi: [], item: [], lengkap: false };
try {
  pasar = await OSL.bacaListing({ kunci: process.env.OPENSEA_API_KEY, kontrak: KOLEKSI.map((k) => k.alamat), akun: [...akunToko], rpc, sampai: Date.now() + Number(process.env.OS_MENIT || 12) * 60000, log: console.log });
} catch (e) { console.log(`::warning::OpenSea listings: ${String(e.message).slice(0, 120)}`); }
if (!pasar.item.length) {
  try {
    const r = await fetch(`${SITUS}/opensea/semua.json`, { signal: AbortSignal.timeout(30000) });
    if (r.ok) { const j = await r.json(); if (j?.item?.length) { pasar = { ...j, lama: true }; console.log(`OpenSea: kept the previous list (${j.item.length} works)`); } }
  } catch {}
}
pasar.dibangun = pasar.lama ? pasar.dibangun : new Date().toISOString();
// withdrawn works never appear in the "On OpenSea" lists either; each collection's count and floor follow what is left
if (pasar.item.some((it) => tokenDitarik.has(`${it.a}:${it.t}`))) {
  pasar.item = pasar.item.filter((it) => !tokenDitarik.has(`${it.a}:${it.t}`));
  pasar.koleksi = (pasar.koleksi || []).map((c) => {
    const isi = pasar.item.filter((it) => it.s === c.slug);
    return isi.length ? { ...c, jumlah: isi.length, lantai: { v: isi[0].v, d: isi[0].d, c: isi[0].c } } : null;
  }).filter(Boolean);
}
try { const r = await fetch('https://api.coinbase.com/v2/prices/ETH-USD/spot', { signal: AbortSignal.timeout(15000) }); pasar.ethUsd = Number((await r.json())?.data?.amount) || pasar.ethUsd || null; } catch {}
{
  const mk = new Map(katalog.koleksi.map((c) => [c.alamat.toLowerCase(), c]));
  for (const it of pasar.item) {
    const c = mk.get(it.a);
    const w = c?.karya.find((x) => String(x.id) === it.t);
    if (w) { it.n = w.nama; it.g = w.kecil || w.gambar; it.w = `works/${c.slug}/${w.id}/`; delete it.k; delete it.i; continue; }
    if (it.a === mushaf.alamat) { const q = mushaf.karya.find((x) => String(x.id) === it.t); if (q) { it.n = q.nama[1]; it.g = q.kecil || q.gambar; it.w = `al-quran/${q.id}/`; continue; } }
    if (it.k) { try { it.n = meta(it.k, it.i)?.name || null; } catch { it.n = null; } }
  }
}
const GALERI = JSON.parse(readFileSync(join(AKAR, 'ops', 'statis', 'galeri.json'), 'utf8'));

// ── design and pages (ops/statis/situs.mjs) ────────────────────────────────────────────────────────────────────────
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35 0 0 0 0 .26 0 0 0 0 .1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
const CSS = `:root{--latar:#050a18;--kartu:#0b1430;--kartu2:#101c3d;--emas:#d4ae4c;--emas2:#ecd08a;--emas3:#a9842f;--teks:#ece5d3;--redup:#9fb0cc;--garis:rgba(212,174,76,.24);--safir:#2f6bff;--safir2:#8cc5ff;--zamrud:#8cc5ff;--delima:#ff4f86;--kecubung:#b9a4ff;
--foil:linear-gradient(115deg,#b8862b 0%,#f3d98b 16%,#fff1c1 30%,#d4ae4c 44%,#f6dc8e 58%,#b58a2a 74%,#f0d084 88%,#b8862b 100%);--lembut:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scrollbar-color:var(--emas3) var(--latar)}::selection{background:var(--emas);color:#fff}
::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:var(--latar)}::-webkit-scrollbar-thumb{background:linear-gradient(var(--emas3),var(--emas),var(--emas3));border-radius:10px;border:2px solid var(--latar)}
body{margin:0;background:var(--latar);color:var(--teks);font:300 16px/1.8 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
body:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;background:radial-gradient(ellipse 80% 50% at 50% -10%,rgba(230,200,111,.28),transparent 60%),radial-gradient(ellipse 60% 50% at 110% 105%,rgba(240,190,200,.22),transparent 60%),radial-gradient(ellipse 50% 40% at -10% 80%,rgba(170,205,230,.22),transparent 60%)}
body:after{content:"";position:fixed;inset:0;pointer-events:none;z-index:60;opacity:.05;background-image:${GRAIN}}
a{color:var(--emas2);text-decoration:none;transition:color .3s}a:hover{color:#f0d68a}
h1,h2,h3,.serif{font-family:"Cormorant Garamond","Playfair Display",Georgia,serif;font-weight:500;letter-spacing:.01em;color:var(--teks)}
.foil{background:var(--foil);background-size:220% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:kilau 9s linear infinite}
@keyframes kilau{to{background-position:220% center}}
header{position:sticky;top:0;z-index:30;background:linear-gradient(180deg,rgba(7,13,32,.95),rgba(7,13,32,.8));backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%)}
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
.hero .latar img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:2px;border:6px solid #070e22;box-shadow:0 14px 30px -12px rgba(0,4,20,.35)}
.hero .latar img:nth-child(2n){transform:translateY(18%)}
@keyframes arus{to{transform:rotate(-9deg) translateY(-14%)}}
.hero:before{content:"";position:absolute;inset:0;z-index:-2;background:radial-gradient(ellipse 62% 56% at 50% 48%,rgba(7,13,32,.9),rgba(7,13,32,.78) 55%,rgba(7,13,32,.5) 85%)}
.hero:after{content:"";position:absolute;inset:0;z-index:-1;opacity:.8;background-image:radial-gradient(1.8px 1.8px at 12% 22%,#d6b052,transparent),radial-gradient(1.4px 1.4px at 32% 78%,#b8902c,transparent),radial-gradient(2px 2px at 58% 34%,#e6c86f,transparent),radial-gradient(1.3px 1.3px at 74% 66%,#b8902c,transparent),radial-gradient(1.7px 1.7px at 88% 18%,#d6b052,transparent),radial-gradient(1.2px 1.2px at 44% 52%,#e6c86f,transparent);background-size:420px 420px;animation:debu 46s linear infinite}
@keyframes debu{to{background-position:0 -840px}}
.hero h1{font-family:"Cinzel","Cormorant Garamond",serif;font-weight:600;font-size:clamp(3.6rem,12vw,9.5rem);letter-spacing:.2em;padding-left:.2em;line-height:1;margin:.28em 0 .22em;filter:drop-shadow(0 8px 30px rgba(184,145,47,.3))}
.hero .tagline{font-family:"Cormorant Garamond",Georgia,serif;font-style:italic;font-size:clamp(1.3rem,2.4vw,1.75rem);color:var(--emas2);margin:0 auto 10px;max-width:760px;line-height:1.45}
.hero p.lead{max-width:660px;margin:0 auto;color:#c9d2e3;font-size:1.04rem}
.gulir{position:absolute;left:50%;bottom:30px;width:1px;height:64px;background:linear-gradient(var(--emas),transparent);transform:translateX(-50%);animation:gulir 2.6s var(--lembut) infinite}
@keyframes gulir{0%{transform:translateX(-50%) scaleY(0);transform-origin:top}50%{transform:translateX(-50%) scaleY(1);transform-origin:top}51%{transform-origin:bottom}100%{transform:translateX(-50%) scaleY(0);transform-origin:bottom}}
.tombol{position:relative;display:inline-flex;align-items:center;gap:10px;margin:30px 8px 0;padding:16px 36px;font-size:.7rem;font-weight:500;letter-spacing:.34em;text-transform:uppercase;color:var(--emas2);background:linear-gradient(var(--kartu),var(--kartu)) padding-box,var(--foil) border-box;border:1px solid transparent;overflow:hidden;cursor:pointer;transition:box-shadow .5s,color .4s;font-family:inherit}
.tombol:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.75) 50%,transparent 70%);transform:translateX(-130%);transition:transform 1s var(--lembut)}
.tombol:hover{box-shadow:0 10px 30px -10px rgba(184,145,47,.6);color:#f0d68a}.tombol:hover:before{transform:translateX(130%)}
.tombol.isi{color:#fff;font-weight:500;text-shadow:0 1px 1px rgba(0,4,20,.45);background:var(--foil);background-size:200% auto;transition:background-position 1.2s var(--lembut),box-shadow .5s}.tombol.isi:hover{background-position:100% center;color:#fff}
.angka{display:grid;grid-template-columns:repeat(4,1fr);max-width:1320px;margin:0 auto;background:rgba(7,13,32,.85);border-top:1px solid var(--garis);border-bottom:1px solid var(--garis)}
.angka div{padding:38px 16px;text-align:center}.angka div+div{border-left:1px solid var(--garis)}
.angka b{display:block;font-family:"Cormorant Garamond",serif;font-weight:600;font-size:clamp(1.7rem,3.4vw,2.7rem);line-height:1.1}
.angka small{display:block;margin-top:8px;font-size:.64rem;letter-spacing:.34em;text-transform:uppercase;color:var(--redup)}
main,.bagian{max-width:1320px;margin:auto;padding:30px 26px 90px}
.kepala{text-align:center;margin:96px 0 46px}.kepala h2,.kepala h1{font-size:clamp(2.3rem,4.6vw,3.6rem);margin:16px 0 8px;line-height:1.1;font-weight:600}.kepala p{color:var(--redup);margin:0 auto;max-width:640px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:30px}
.kartu{position:relative;display:block;color:var(--teks);background:linear-gradient(170deg,var(--kartu),var(--kartu)) padding-box,linear-gradient(150deg,rgba(184,145,47,.75),rgba(184,145,47,.12) 38%,rgba(184,145,47,.12) 62%,rgba(184,145,47,.7)) border-box;border:1px solid transparent;border-radius:3px;overflow:hidden;box-shadow:0 18px 40px -26px rgba(0,4,20,.45);transition:transform .7s var(--lembut),box-shadow .7s var(--lembut)}
.kartu:hover{color:var(--teks);transform:translateY(-10px);box-shadow:0 34px 60px -28px rgba(0,4,20,.5),0 0 40px -12px rgba(214,176,82,.55)}
.kartu .bingkai{position:relative;overflow:hidden;margin:12px 12px 0;outline:1px solid rgba(184,145,47,.4);outline-offset:5px;background:var(--kartu2)}
.kartu .bingkai:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.45) 50%,transparent 65%);transform:translateX(-130%);transition:transform 1.3s var(--lembut)}
.kartu:hover .bingkai:after{transform:translateX(130%)}
.kartu img{width:100%;aspect-ratio:1;object-fit:cover;display:block;transition:transform 1.6s var(--lembut),filter .8s}.kartu:hover img{transform:scale(1.07);filter:saturate(1.08)}
.kartu .i{padding:18px 20px 20px}.kartu h3{margin:0 0 10px;font-size:1.34rem;line-height:1.25;font-weight:600}.kartu .baris{display:flex;justify-content:space-between;align-items:center;gap:12px}
.kartu .nomor{position:absolute;top:22px;left:22px;z-index:2;font-size:.6rem;font-weight:500;letter-spacing:.3em;color:var(--emas2);background:rgba(7,13,32,.88);backdrop-filter:blur(6px);padding:4px 10px;border:1px solid var(--garis)}
.harga{font-family:"Cormorant Garamond",serif;font-weight:700;font-size:1.32rem;letter-spacing:.02em;background:var(--foil);background-size:220% auto;-webkit-background-clip:text;background-clip:text;color:transparent}
.lencana{display:inline-block;font-size:.6rem;font-weight:500;letter-spacing:.24em;text-transform:uppercase;padding:5px 12px;border-radius:99px;color:var(--emas2);background:linear-gradient(var(--kartu),var(--kartu)) padding-box,var(--foil) border-box;border:1px solid transparent;white-space:nowrap}
.lencana.habis{color:var(--redup);background:none;border-color:rgba(159,176,204,.35)}
.kutip{position:relative;max-width:980px;margin:110px auto 20px;text-align:center;padding:0 26px}
.kutip blockquote{margin:0;font-family:"Cormorant Garamond",serif;font-style:italic;font-weight:500;font-size:clamp(1.7rem,3.6vw,2.8rem);line-height:1.35;color:var(--emas2)}
.kutip blockquote:before{content:"“";display:block;font-size:5rem;line-height:.6;color:var(--emas);opacity:.7}
.detail{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:56px;align-items:start;margin-top:20px}
.pigura{position:relative;padding:clamp(18px,2.8vw,36px);background:linear-gradient(145deg,#f3e3b6,#c9a24a 22%,#f6e7bd 45%,#b48b33 70%,#efdba5);box-shadow:inset 0 0 0 1px rgba(110,80,15,.55),inset 0 0 0 9px rgba(255,248,225,.35),inset 0 0 0 10px rgba(110,80,15,.45),0 40px 80px -36px rgba(70,50,10,.55),0 0 60px -26px rgba(214,176,82,.6)}
.pigura:before{content:"";position:absolute;inset:clamp(12px,2vw,26px);background:var(--kartu);box-shadow:inset 0 2px 10px rgba(70,50,10,.25)}
.pigura img{position:relative;display:block;width:100%;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 10px 26px rgba(70,50,10,.3);cursor:zoom-in}
.plakat{position:sticky;top:104px;padding:38px 36px;background:linear-gradient(180deg,var(--kartu),var(--kartu)) padding-box,linear-gradient(160deg,rgba(184,145,47,.8),rgba(184,145,47,.15) 45%,rgba(184,145,47,.6)) border-box;border:1px solid transparent;box-shadow:0 24px 50px -30px rgba(0,4,20,.4)}
.plakat h1{font-size:clamp(2rem,3.6vw,2.9rem);line-height:1.12;margin:16px 0 10px;font-weight:600}.plakat .harga{font-size:1.9rem}.plakat p{color:#c9d2e3}
.plakat .tombol{margin:22px 12px 0 0}
.attr{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;margin:26px 0 6px;background:var(--garis);border:1px solid var(--garis)}
.attr div{background:var(--kartu);padding:12px 14px;font-size:.92rem}.attr small{display:block;color:var(--emas2);text-transform:uppercase;font-size:.6rem;font-weight:500;letter-spacing:.26em;margin-bottom:2px}
.jejak{font-size:.74rem;letter-spacing:.2em;text-transform:uppercase;color:var(--redup)}.jejak a{color:var(--redup)}.jejak a:hover{color:var(--emas2)}
.kecil{color:var(--redup);font-size:.86rem}
.layar{position:fixed;inset:0;z-index:70;background:rgba(7,13,32,.97);display:none;place-items:center}.layar.buka{display:grid}
.layar iframe,.layar img{width:100%;height:100%;border:0;object-fit:contain}.layar button{position:absolute;top:18px;right:18px;z-index:2;margin:0}
footer{position:relative;margin-top:60px;padding:70px 26px 40px;text-align:center;color:var(--redup);font-size:.86rem;background:linear-gradient(180deg,transparent,rgba(230,200,111,.16))}
footer:before{content:"";position:absolute;left:10%;right:10%;top:0;height:1px;background:linear-gradient(90deg,transparent,var(--emas),transparent)}
footer .logo{display:inline-block;font-size:1.9rem;margin-bottom:8px}footer nav{justify-content:center;margin:22px 0}
#cb{position:fixed;right:22px;bottom:22px;z-index:40}
#cb .b{width:60px;height:60px;border-radius:50%;border:1px solid transparent;background:linear-gradient(var(--kartu),var(--kartu)) padding-box,var(--foil) border-box;color:var(--emas2);font-size:1.4rem;cursor:pointer;box-shadow:0 10px 26px -10px rgba(0,4,20,.45);animation:denyut 3.2s infinite}
@keyframes denyut{70%{box-shadow:0 0 0 16px rgba(214,176,82,0)}100%{box-shadow:0 0 0 0 rgba(214,176,82,0)}}
#cb .p{display:none;position:absolute;right:0;bottom:76px;width:min(360px,90vw);padding:18px;border-radius:4px;background:linear-gradient(var(--kartu),var(--kartu)) padding-box,var(--foil) border-box;border:1px solid transparent;box-shadow:0 30px 60px -24px rgba(0,4,20,.5)}
#cb.buka .p{display:block;animation:naik .45s var(--lembut)}@keyframes naik{from{opacity:0;transform:translateY(12px)}}
#cb .log{max-height:280px;overflow:auto;font-size:.9rem}#cb input{width:100%;margin-top:10px;padding:12px;background:var(--kartu);color:var(--teks);border:1px solid var(--garis);font:inherit}#cb input:focus{outline:none;border-color:var(--emas)}
.muncul{opacity:0;transform:translateY(34px);transition:opacity 1.1s var(--lembut),transform 1.1s var(--lembut)}.muncul.lihat{opacity:1;transform:none}
@media(max-width:900px){.detail{grid-template-columns:1fr;gap:34px}.plakat{position:static}.angka{grid-template-columns:repeat(2,1fr)}.angka div:nth-child(3){border-left:0}.angka div:nth-child(n+3){border-top:1px solid var(--garis)}nav{gap:2px 16px}nav a{font-size:.62rem;letter-spacing:.2em}.logo{font-size:1.15rem}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}.muncul{opacity:1;transform:none}}`;
const { bangun } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'situs.mjs')).href);
const { KONTRAK } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'kontrak.mjs')).href);
// the founder's atelier: pictures enlarged for deep zoom (cached between runs)
let atelier = { galeri: [] };
try { atelier = await (await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'atelier.mjs')).href)).siapkanAtelier({ AKAR, KELUAR, SIMPAN, tulisBerkas }); } catch (e) { console.log(`::warning::atelier: ${String(e?.message || e).slice(0, 120)}`); }
// the AXTO Salon: one-of-one works in three halls (empty halls still get their pages)
let salon = { aula: [] };
try { salon = await (await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'salon.mjs')).href)).siapkanSalon({ KELUAR, SIMPAN, tulisBerkas }); } catch (e) { console.log(`::warning::salon: ${String(e?.message || e).slice(0, 120)}`); }
// the Pavilion of Nine Worlds (ops/statis/dunia.mjs), read before the Kas catalogue, which sells its works
const { muatDunia } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'dunia.mjs')).href);
const dunia = await muatDunia({ KELUAR, SIMPAN, SITUS }).catch((e) => { console.log(`::warning::Paviliun Sembilan Dunia: ${String(e.message).slice(0, 120)}`); return null; });
// the Kas catalogue: every work the site can quote (Salon, Atelier, Hadith Masterpieces, Sacred Instruments) in kas-jual.json,
// with the token metadata of the Atelier and Hadith halls (ops/statis/kas-katalog.mjs); the Salon's own part survives any error
{
  const kasJson = JSON.parse(readFileSync(join(AKAR, 'ops', 'statis', 'kas.json'), 'utf8'));
  let jual = { kas: kasJson.kas, karya: salon.jual || {} };
  try {
    const { katalogKas } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'kas-katalog.mjs')).href);
    const kk = katalogKas({ salonJual: salon.jual, atelier, kitabHadits, dunia: dunia?.dunia ?? [], kas: kasJson.kas, situs: SITUS });
    for (const [rel, isi] of kk.berkas) tulisBerkas(rel, JSON.stringify(isi));
    jual = kk.jual;
    const h = kk.hitung;
    console.log(`kas: ${Object.keys(jual.karya).length} work(s) buyable — salon ${h.salon}, atelier ${h.atelier}, pavilion ${h.paviliun}, hadith volumes ${h.hadits}, instrument styles ${h.instrumen} · ${kk.berkas.length} metadata file(s)`);
    if (h.tanpaNomor.length) console.log(`::warning::kas: not sold until they have a token block in ops/statis/kas-nomor.mjs: ${h.tanpaNomor.join(', ')}`);
  } catch (e) { console.log(`::warning::kas catalogue: ${String(e?.message || e).slice(0, 120)}`); }
  tulisBerkas('kas-jual.json', JSON.stringify(jual));
}
// the living galleries' contracts, read on chain: name, first and last token, where token 1's metadata lives
const kontrak = {};
await paralel(KONTRAK, 3, async (k) => {
  try {
    const [nama, simbol, uri, awal, akhir] = await Promise.all([rpc(k.alamat, '0x06fdde03'), rpc(k.alamat, '0x95d89b41'), rpc(k.alamat, '0xc87b56dd' + u256(1)), rpc(k.alamat, '0x6352211e' + u256(1)), rpc(k.alamat, '0x6352211e' + u256(k.karya))]);
    kontrak[k.key] = { nama: str(nama), simbol: str(simbol) };
    const alamatData = str(uri);
    console.log(`contract ${k.key}: "${str(nama)}" ${str(simbol)} · token 1 ${awal ? 'on chain' : 'MISSING'} · token ${k.karya} ${akhir ? 'on chain' : 'MISSING'} · metadata ${alamatData === `${SITUS}/api/token/${k.key}/1` ? 'from this site' : 'from elsewhere'}`);
  } catch (e) { console.log(`::warning::contract ${k.key}: ${String(e.message).slice(0, 100)}`); }
});
// the AXTO network on every page: a branch website is linked once it answers (ops/statis/jaringan.mjs)
const { periksaJaringan } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'jaringan.mjs')).href);
const jaringan = process.env.JARINGAN_LEWATI ? {} : await periksaJaringan();
console.log(`network: ${Object.values(jaringan).filter(Boolean).length} of ${Object.keys(jaringan).length} branch websites live`);
// the Pavilion of Nine Worlds: the works of the former th websites (ops/statis/dunia.mjs)
const hasil = await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS, tulisBerkas, meta, harga, CSS, pasar, mushaf, kitabHadits, atelier, salon, kontrak, jaringan, dunia });
// the museum emblem: the round badge in the sizes the pages use, the favicon and the app icons
try {
  const { buatIkon } = await import(pathToFileURL(join(AKAR, 'ops', 'statis', 'lambang.mjs')).href);
  console.log(`emblem: badge in ${await buatIkon({ sharp, KELUAR })} sizes, favicon and app icons`);
} catch (e) {
  console.log(`::warning::emblem: ${String(e?.message || e).slice(0, 120)}`);
  try { writeFileSync(join(KELUAR, 'favicon.ico'), readFileSync(join(AKAR, 'worker', 'public', 'favicon.ico'))); } catch {}
}
console.log(`galleries: ${hasil.galeri}, ${hasil.totalKarya.toLocaleString('en-US')} works, ${hasil.totalSupply.toLocaleString('en-US')} in supply (drawn in the browser)`);

// nothing public may name where the files come from
const BOCOR = /ipfs|filebase|dweb\.link|storacha|pinata|4everland|r2\.dev|cloudflare|github/i;
const periksa = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) return periksa(p); if (!/\.(html|json|js|css|txt|xml|webmanifest)$/.test(f) || /-OFL\.txt$|^SUMBER[-A-Z]*\.txt$/.test(f) || /^(quran|hadith)$/.test(p.slice(KELUAR.length + 1).split(/[\\/]/)[0])) return; const t = readFileSync(p, 'utf8'); const m = t.match(BOCOR); if (m) throw new Error(`public file ${p.slice(KELUAR.length)} mentions "${m[0]}"`); });
periksa(KELUAR);

// content hash → GITHUB_OUTPUT (deploy skipped when unchanged)
const h = createHash('sha256');
const jalan = (d) => readdirSync(d).sort().forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? jalan(p) : h.update(f).update(readFileSync(p)); });
jalan(KELUAR);
const hash = h.digest('hex').slice(0, 16);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${hash}\nbaru=${unduhBaru + (atelier.baru || 0) + (salon.baru || 0)}\n`);
console.log(`museum: ${hasil.halaman} pages, ${hasil.karya} masterpieces (${hasil.tersedia} available) → ${KELUAR} · hash ${hash}`);
