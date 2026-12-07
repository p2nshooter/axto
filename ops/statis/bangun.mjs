/**
 * axto.io statis untuk Cloudflare Pages di akun Cloudflare axto.io sendiri (pemilik, 3 Des 2026: „Ini goblok, udah kumplit,
 * migrasiin semua“ + 26 tangkapan layar arsitektur „Pure Static + Client-Side“: halaman pengunjung tanpa Worker, aset di
 * Pages yang tidak dibatasi jumlah permintaannya, _redirects, _headers, dibangun ulang berkala oleh GitHub Actions).
 *
 * - Aset: salinan worker/public.
 * - Halaman publik (sitemap halaman & galeri, beranda, semua halaman menu; id & en) dirender SEKALI per build oleh worker
 *   asli (akun lama, alamat workers.dev dari env ASAL) lalu disimpan sebagai <jalur>.html. Pages melayaninya tanpa batas,
 *   tetap hidup walau jatah Workers gratis habis.
 * - sitemap*.xml, robots.txt, ads.txt: salinan statis.
 * - Jalur yang memang dinamis (API, metadata/gambar/pemutar NFT, portal member & admin, halaman NFT, verifikasi) → fungsi
 *   kecil _worker.js yang meneruskan ke worker asli; _routes.json membatasinya sehingga halaman & aset tidak memanggil fungsi.
 * - Varian ber-parameter (?from=, ?hal=, …) dan halaman yang tidak dirender (detail Hero, dsb.) dibuka lewat /_d/<jalur>.
 *
 * Tidak ada kunci di sini. Keluaran: folder KELUAR (bawaan dist-statis) + hash isi di GITHUB_OUTPUT (deploy dilewati bila
 * isinya sama dengan terbitan terakhir).
 */
import { appendFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, LEGACY, PATHS } from '../../worker/src/i18n.js';
import { CRAWLER, JALUR_DINAMIS, JALUR_TIPIS } from './crawler.mjs';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = resolve(AKAR, process.env.KELUAR || 'dist-statis');
const ASAL = String(process.env.ASAL || '').replace(/\/+$/, '');
const KINI = 'https://axto.io';
const PH = '__AXTO_NONCE__';
const PARALEL = 6;
if (!/^https:\/\/[a-z0-9.-]+$/.test(ASAL) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(ASAL)) {
  console.error('::error::ASAL (alamat worker asli) belum diisi');
  process.exit(1);
}

rmSync(KELUAR, { recursive: true, force: true });
mkdirSync(KELUAR, { recursive: true });
cpSync(join(AKAR, 'worker', 'public'), KELUAR, { recursive: true });

const tulis = (rel, isi) => {
  const f = join(KELUAR, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, isi);
};
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const keKini = (t) => t.split(ASAL).join(KINI);

async function ambil(jalur, coba = 4) {
  for (let i = 1; ; i += 1) {
    try {
      const r = await fetch(ASAL + jalur, {
        redirect: 'manual',
        headers: { 'user-agent': 'axto-statis/1 (+https://axto.io)', accept: 'text/html,application/xml,text/plain,*/*' },
        signal: AbortSignal.timeout(60_000),
      });
      if (r.status >= 500 || r.status === 429) throw new Error(`HTTP ${r.status}`);
      return { status: r.status, headers: r.headers, teks: await r.text() };
    } catch (e) {
      if (i >= coba) return { status: 0, galat: String(e?.message ?? e), headers: new Headers(), teks: '' };
      await tunggu(2000 * i);
    }
  }
}

// ── skrip kecil yang disisipkan (nonce diisi saat akhir build) ─────────────────────────────────────────────────────────
const DINAMIS = ['from', 'hal', 'maker', 'no', 'series', 'tier', 'v', 'view', 'c', 'mode', 'sort', 'pmin', 'pmax'];
const BAHASA = "var c=/(?:^|;\\s*)lang=(id|en)\\b/.exec(document.cookie),n=navigator,tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}"
  + "var lg=c?c[1]:((n.languages||[n.language||'']).some(function(x){return /^id\\b/i.test(x);})||/^Asia\\/(Jakarta|Makassar|Jayapura|Pontianak)$/.test(tz)?'id':'en');";
const GAGAL = "var g=0;try{g=Number(sessionStorage.getItem('axd_gagal')||0);}catch(e){}";
/** Halaman statis: ?ref= → cookie axref 30 hari (seperti worker); parameter galeri → versi dinamis /_d/<jalur>. */
const PEMUAT = `(function(){try{var L=location,q=new URLSearchParams(L.search),r=q.get('ref');`
  + `if(r&&/^[a-z2-9]{7}$/.test(r)){document.cookie='axref='+r+'; Path=/; Max-Age=2592000; Secure; SameSite=Lax';q.delete('ref');var s=q.toString();history.replaceState(null,'',L.pathname+(s?'?'+s:'')+L.hash);}`
  + `var D=${JSON.stringify(DINAMIS)},ada=false;q.forEach(function(v,k){if(D.indexOf(k)>=0)ada=true;});${GAGAL}`
  + `if(ada&&Date.now()-g>300000)L.replace('/_d'+L.pathname+L.search+L.hash);}catch(e){}})();`;
/** 404: alamat tanpa bahasa (/koin, /kasir, /privacy …) → halaman dalam bahasa pengunjung; halaman /id|/en yang tidak
 *  dirender → /_d/<jalur>; /_d/ yang gagal (jatah fungsi habis) → tandai 5 menit agar tidak berputar. */
const ALIAS = {};
for (const [k, v] of Object.entries(PATHS)) for (const l of LANGS) ALIAS[v[l]] = [k, ''];
Object.assign(ALIAS, {
  fee: ['fee', ''], services: ['services', ''], layanan: ['services', ''], contact: ['services', '#contact'], kontak: ['services', '#contact'],
  privacy: ['privacy', ''], 'privacy-policy': ['privacy', ''], privasi: ['privacy', ''], terms: ['terms', ''], syarat: ['terms', ''],
  mahakarya: ['mahakarya', ''], masterpieces: ['mahakarya', ''], swap: ['coin', '#kasir'], kasir: ['coin', '#kasir'], cashier: ['coin', '#kasir'],
});
delete ALIAS.verifikasi;
delete ALIAS.verify;
const PEMUAT404 = `(function(){try{var L=location,p=L.pathname,s=p.split('/').filter(Boolean);`
  + `if(p.indexOf('/_d/')===0){try{sessionStorage.setItem('axd_gagal',String(Date.now()));}catch(e){}return;}`
  + `if(s[0]==='id'||s[0]==='en'){${GAGAL}if(Date.now()-g>300000)L.replace('/_d'+p+L.search+L.hash);return;}`
  + `${BAHASA}var P=${JSON.stringify(PATHS)},A=${JSON.stringify(ALIAS)},k=s.length===1&&Object.prototype.hasOwnProperty.call(A,s[0])?A[s[0]]:null;`
  + `L.replace('/'+lg+(k?'/'+P[k[0]][lg]+k[1]:''));}catch(e){}})();`;
const PEMUAT_AKAR = `(function(){try{${BAHASA}location.replace('/'+lg+location.search+location.hash);}catch(e){location.replace('/en');}})();`;
const PEMUAT_LANG = "(function(){var m=/^\\/lang\\/(id|en)\\/?$/.exec(location.pathname),l=m?m[1]:'en',t=new URLSearchParams(location.search).get('to')||('/'+l);"
  + "if(!/^\\/(id|en)(\\/[\\w\\-/]*)?$/.test(t))t='/'+l;document.cookie='lang='+l+'; Path=/; Max-Age=31536000; Secure; SameSite=Lax';location.replace(t+location.hash);})();";
const sisip = (t, js) => t.replace(/<head>/i, `<head>\n<script nonce="${PH}">${js}</script>`);

// ── 1. sitemap → daftar halaman ─────────────────────────────────────────────────────────────────────────────────────
const halaman = new Set();
const gagal = [];
const peta = await ambil('/sitemap.xml');
if (peta.status !== 200) {
  console.error(`::error::sitemap.xml dari worker asli gagal (${peta.status} ${peta.galat ?? ''})`);
  process.exit(1);
}
const indeks = keKini(peta.teks);
tulis('sitemap.xml', indeks);
const anak = [...indeks.matchAll(/<loc>https:\/\/axto\.io(\/sitemap-[a-z0-9-]+\.xml)<\/loc>/g)].map((m) => m[1]);
for (const s of anak) {
  const r = await ambil(s);
  if (r.status !== 200) {
    gagal.push(`${s} → ${r.status} ${r.galat ?? ''}`);
    continue;
  }
  const t = keKini(r.teks);
  tulis(s.slice(1), t);
  if (/^\/sitemap-(pages|gallery)-\d+\.xml$/.test(s)) for (const m of t.matchAll(/(?:<loc>|href=")https:\/\/axto\.io(\/[^<"]*)/g)) halaman.add(m[1]);
}
for (const l of LANGS) {
  halaman.add(`/${l}`);
  for (const k of Object.keys(PATHS)) if (k !== 'verify') halaman.add(`/${l}/${PATHS[k][l]}`);
}
const daftar = [...halaman].filter((p) => /^\/(id|en)(\/[\w\-/]*)?$/.test(p) && !p.endsWith('/')).sort();
console.log(`sitemap: ${anak.length} anak, ${daftar.length} halaman akan dirender`);

// ── 2. render halaman ────────────────────────────────────────────────────────────────────────────────────────────────
let cspContoh = '';
const hdrContoh = {};
let ok = 0;
let ke = 0;
async function proses(p, rel, pemuat, harap = 200) {
  const r = await ambil(p);
  if (r.status !== harap || !/text\/html/.test(r.headers.get('content-type') || '')) {
    if (r.status !== 301 && r.status !== 302) gagal.push(`${p} → ${r.status} ${r.galat ?? ''}`.trim());
    return false;
  }
  const csp = r.headers.get('content-security-policy') || '';
  const n = /'nonce-([^']+)'/.exec(csp)?.[1];
  let t = r.teks;
  if (n) {
    t = t.split(`nonce="${n}"`).join(`nonce="${PH}"`);
    if (!cspContoh) {
      cspContoh = csp.split(n).join(PH);
      for (const h of ['permissions-policy', 'cross-origin-opener-policy', 'referrer-policy', 'strict-transport-security']) if (r.headers.get(h)) hdrContoh[h] = r.headers.get(h);
    }
  }
  tulis(rel, sisip(keKini(t), pemuat));
  return true;
}
async function pekerja() {
  while (ke < daftar.length) {
    const p = daftar[ke];
    ke += 1;
    if (await proses(p, `${p.slice(1)}.html`, PEMUAT)) ok += 1;
  }
}
await Promise.all(Array.from({ length: PARALEL }, pekerja));
console.log(`halaman: ${ok}/${daftar.length} dirender`);
if (!(await proses('/en/__tidak-ada__', '404.html', PEMUAT404, 404))) {
  tulis('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>AXTO — 404</title></head><body style="font-family:system-ui;background:#14121f;color:#f3efe6;display:grid;place-items:center;min-height:100vh;margin:0"><main style="text-align:center"><h1>404</h1><p><a style="color:#e6c46a" href="/id">Beranda</a> · <a style="color:#e6c46a" href="/en">Home</a></p></main></body></html>`.replace('<head>', `<head>\n<script nonce="${PH}">${PEMUAT404}</script>`));
}
const wajib = ['/id', '/en'];
for (const p of wajib) {
  try {
    statSync(join(KELUAR, `${p.slice(1)}.html`));
  } catch {
    console.error(`::error::halaman wajib ${p} gagal dirender — situs tidak diterbitkan`);
    process.exit(1);
  }
}
if (ok < daftar.length * 0.9) {
  console.error(`::error::terlalu banyak halaman gagal (${daftar.length - ok}) — situs tidak diterbitkan`);
  for (const g of gagal.slice(0, 40)) console.error(`  ${g}`);
  process.exit(1);
}

// ── 3. berkas teks dari worker ──────────────────────────────────────────────────────────────────────────────────────
// ads.txt hanya disalin bila worker menyajikannya (AdSense axto.io dibersihkan, pemilik 7 Des 2026).
for (const f of ['/ads.txt', '/robots.txt']) {
  const r = await ambil(f);
  if (f === '/ads.txt' && r.status === 404) continue;
  if (r.status !== 200) {
    console.error(`::error::${f} gagal (${r.status}) — situs tidak diterbitkan`);
    process.exit(1);
  }
  let t = keKini(r.teks);
  if (f === '/robots.txt') t = robots(t);
  tulis(f.slice(1), t);
}

/**
 * robots.txt statis: grup * dari worker + /_d/ + halaman verifikasi tipis; grup crawler AI/SEO (crawler.mjs) hanya boleh
 * halaman statis — jalur dinamis dilarang (aturan WAF gratis menegakkannya seketika). Sitemap tetap di akhir.
 */
function robots(asli) {
  const baris = asli.split('\n').map((x) => x.trim()).filter(Boolean);
  const peta = baris.filter((x) => /^sitemap:/i.test(x));
  const larang = baris.filter((x) => /^disallow:/i.test(x)).map((x) => x.replace(/^disallow:\s*/i, ''));
  const umum = [...new Set([...larang, '/_d/', ...JALUR_TIPIS])];
  const ketat = [...new Set([...umum, ...JALUR_DINAMIS])];
  return [
    'User-agent: *', 'Allow: /', ...umum.map((j) => `Disallow: ${j}`), '',
    ...CRAWLER.map((a) => `User-agent: ${a}`), 'Allow: /', ...ketat.map((j) => `Disallow: ${j}`), '',
    ...peta, '',
  ].join('\n');
}

// ── 3b. data museum statis: halaman pertama tiap ruang (OpenSea lewat worker asli), dibangun ulang tiap 6 jam ──────────
// /api/museum/<ruang> dipanggil setiap pengunjung beranda (±6 rb/hari) → kini berkas /museum-data/<ruang>.json (tanpa
// fungsi). Halaman berikutnya (?next=) tetap lewat API. museum.js jatuh ke API bila berkas tidak ada.
{
  const beranda = readFileSync(join(KELUAR, 'en.html'), 'utf8');
  const ruang = [...new Set([...beranda.matchAll(/data-ruang="([a-z0-9-]{2,20})"/g)].map((m) => m[1]))];
  const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
  let ok = 0;
  for (const k of ruang) {
    let j = null;
    let st = 0;
    // API OpenSea membatasi laju (429) → jeda antar-ruang + 3 percobaan
    for (let coba = 1; coba <= 3; coba += 1) {
      await jeda(coba === 1 ? 1500 : 6000);
      const r = await ambil(`/api/museum/${k}`);
      st = r.status;
      try { j = JSON.parse(r.teks); } catch { j = null; }
      if (st === 200 && j && Array.isArray(j.items) && !j.error) break;
    }
    if (st === 200 && j && Array.isArray(j.items) && !j.error) {
      tulis(`museum-data/${k}.json`, keKini(JSON.stringify(j))); // ruang kosong juga statis (tanpa fungsi)
      ok += 1;
      continue;
    }
    // gagal dari asal → pakai salinan yang sedang tayang di axto.io (bila ada)
    const lama = await fetch(`${KINI}/museum-data/${k}.json`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const t = lama?.ok ? await lama.text().catch(() => '') : '';
    let jl = null;
    try { jl = JSON.parse(t); } catch { jl = null; }
    if (jl && Array.isArray(jl.items) && !jl.error) {
      tulis(`museum-data/${k}.json`, t);
      ok += 1;
      console.log(`  museum ${k}: asal ${st} ${j?.error ?? ''} — salinan yang tayang dipakai`);
    } else console.log(`  museum ${k}: ${st} ${j?.error ?? ''} — tetap lewat API`);
  }
  console.log(`data museum statis: ${ok}/${ruang.length} ruang`);
}

// ── 4. beranda akar, pengalih bahasa ────────────────────────────────────────────────────────────────────────────────
const alt = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${KINI}/${l}">`).join('');
tulis('index.html', `<!doctype html><html lang="en"><head>\n<script nonce="${PH}">${PEMUAT_AKAR}</script><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AXTO Museum</title>${alt}<link rel="alternate" hreflang="x-default" href="${KINI}/en"><noscript><meta http-equiv="refresh" content="0;url=/en"></noscript></head><body style="font-family:system-ui;background:#14121f;color:#f3efe6"><p style="text-align:center;margin-top:40vh"><a style="color:#e6c46a" href="/id">Bahasa Indonesia</a> · <a style="color:#e6c46a" href="/en">English</a></p></body></html>`);
for (const l of LANGS) tulis(`lang/${l}.html`, `<!doctype html><html><head>\n<script nonce="${PH}">${PEMUAT_LANG}</script><meta charset="utf-8"><meta name="robots" content="noindex"><title>AXTO</title><noscript><meta http-equiv="refresh" content="0;url=/${l}"></noscript></head><body></body></html>`);

// ── 5. _redirects, _headers, _routes.json, _worker.js ───────────────────────────────────────────────────────────────
const red = [];
for (const l of LANGS) for (const [lama, baru] of Object.entries(LEGACY)) red.push(`/${l}/${lama} /${l}/${PATHS[baru][l]} 301`);
tulis('_redirects', `${red.join('\n')}\n`);

if (!cspContoh) {
  console.error('::error::CSP halaman tidak terbaca — situs tidak diterbitkan');
  process.exit(1);
}
const kepalaHtml = [
  `  Content-Security-Policy: ${cspContoh}`,
  ...(hdrContoh['permissions-policy'] ? [`  Permissions-Policy: ${hdrContoh['permissions-policy']}`] : []),
  ...(hdrContoh['cross-origin-opener-policy'] ? [`  Cross-Origin-Opener-Policy: ${hdrContoh['cross-origin-opener-policy']}`] : []),
].join('\n');
tulis('_headers', [
  '/*',
  `  Strict-Transport-Security: ${hdrContoh['strict-transport-security'] || 'max-age=63072000; includeSubDomains; preload'}`,
  '  X-Content-Type-Options: nosniff',
  `  Referrer-Policy: ${hdrContoh['referrer-policy'] || 'strict-origin-when-cross-origin'}`,
  ...['/', '/id', '/en', '/id/*', '/en/*', '/lang/*'].flatMap((p) => [p, kepalaHtml]),
  '/*.json',
  '  Cache-Control: public, max-age=86400',
  '/fonts/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '/sitemap*',
  '  Cache-Control: public, max-age=3600',
  '',
].join('\n'));

const RUTE = [
  '/api/*', '/internal/*', '/tokenlist.json', '/img/*', '/play/*', '/gpu/*', '/gplay/*', '/heroes/*', '/x/*', '/unduh/*',
  '/mahakarya/*', '/mahakarya2/*', '/mahakarya3/*', '/mahakarya4/*', '/mahakarya5/*', '/mahakarya6/*', '/_d/*',
  '/id/nft/*', '/en/nft/*', '/id/member', '/en/member', '/id/admin', '/en/admin', '/id/verifikasi/*', '/en/verify/*',
];
tulis('_routes.json', `${JSON.stringify({ version: 1, include: RUTE, exclude: [] }, null, 1)}\n`);
tulis('_worker.js', `// Fungsi kecil axto.io (dibangun ops/statis/bangun.mjs): hanya jalur dinamis di _routes.json, diteruskan ke worker asli
// (env.ASAL). Halaman & aset dilayani Pages langsung, tidak lewat sini.
const TEKS = /text\\/|json|javascript|svg|xml/;
const DIN = [/^\\/api\\//, /^\\/internal\\//, /^\\/tokenlist\\.json$/, /^\\/(img|play|gpu|gplay|heroes|x|unduh)\\//, /^\\/mahakarya[2-6]?\\//, /^\\/(id|en)\\/nft\\//, /^\\/(id|en)\\/(member|admin)$/, /^\\/id\\/verifikasi\\//, /^\\/en\\/verify\\//];
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const asal = String(env.ASAL || '').replace(/\\/+$/, '');
    let p = u.pathname;
    const d = p.startsWith('/_d/');
    if (d) p = p.slice(3);
    if (!asal || !(d ? /^\\/(id|en)(\\/|$)/.test(p) : DIN.some((r) => r.test(p)))) return env.ASSETS.fetch(req);
    const kini = u.origin;
    const h = new Headers(req.headers);
    h.delete('host');
    h.set('x-forwarded-host', u.hostname);
    const r = await fetch(asal + p + u.search, { method: req.method, headers: h, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body, redirect: 'manual' });
    const hh = new Headers(r.headers);
    const loc = hh.get('location');
    if (loc && loc.startsWith(asal)) hh.set('location', kini + loc.slice(asal.length));
    const ct = hh.get('content-type') || '';
    if (TEKS.test(ct) && Number(hh.get('content-length') || 0) < 2000000 && req.method !== 'HEAD') {
      let t = await r.text();
      if (t.includes(asal)) t = t.split(asal).join(kini);
      if (d && /text\\/html/.test(ct)) {
        const n = /'nonce-([^']+)'/.exec(hh.get('content-security-policy') || '')?.[1];
        if (n) t = t.replace(/<head>/i, '<head>\\n<script nonce="' + n + '">try{history.replaceState(null,"",location.pathname.slice(3)+location.search+location.hash)}catch(e){}</script>');
        hh.set('x-robots-tag', 'noindex');
      }
      hh.delete('content-length');
      return new Response(t, { status: r.status, headers: hh });
    }
    return new Response(r.body, { status: r.status, headers: hh });
  },
};
`);

// ── 6. nonce tetap per isi, hash, batas Pages ─────────────────────────────────────────────────────────────────────────
const semua = [];
(function jelajah(dir) {
  for (const n of readdirSync(dir).sort()) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) jelajah(f);
    else semua.push(f);
  }
})(KELUAR);
const hs = createHash('sha256');
let terbesar = 0;
for (const f of semua) {
  const isi = readFileSync(f);
  terbesar = Math.max(terbesar, isi.length);
  hs.update(relative(KELUAR, f)).update('\0').update(isi).update('\0');
}
const HASH = hs.digest('hex').slice(0, 32);
const NONCE = createHash('sha256').update(`axto-nonce:${HASH}`).digest('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
for (const f of semua) {
  if (!/\.html$|\/_headers$/.test(f)) continue;
  const t = readFileSync(f, 'utf8');
  if (t.includes(PH)) writeFileSync(f, t.split(PH).join(NONCE));
}
if (semua.length > 19_000 || terbesar > 25 * 1024 * 1024) {
  console.error(`::error::melewati batas Pages gratis (berkas ${semua.length}, terbesar ${terbesar} B)`);
  process.exit(1);
}
console.log(`berkas: ${semua.length}, terbesar ${(terbesar / 1048576).toFixed(1)} MiB, hash ${HASH}`);
if (gagal.length) {
  console.log(`dilewati (${gagal.length}):`);
  for (const g of gagal.slice(0, 60)) console.log(`  ${g}`);
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${HASH}\n`);
