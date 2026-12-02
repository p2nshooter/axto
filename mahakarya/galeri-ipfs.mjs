/**
 * Galeri kanvas → IPFS (workflow galeri-kanvas.yml). Pemilik, 2 Des 2026: „Ingat jgn sampe jadi beban worker, simpan di CDN
 * atau IPFS“ · „Audio make CDN aja biar ga jadi beban ipfs“.
 *  1. Rakit folder kanvas (mahakarya/kanvas-quran/bangun.mjs) — suara qari TIDAK ikut (CDN publik).
 *  2. Potret sampul tiap token di Chromium (sampul/<id>.jpg, 2000×1500) dari kanvas itu sendiri (?sampul=1).
 *  3. Kemas CAR (ipfs-car) → pin di Filebase (S3, impor CAR) → cidMedia.
 *  4. Folder metadata (<id>.json + koleksi.json, menunjuk ipfs://<cidMedia>/…) → CAR → Filebase → cidMeta.
 *  5. Periksa lewat gateway, catat di R2 akun lama axto-nft-data/cfg/galeri-<nama>.json. Folder yang tidak berubah tidak
 *     diunggah ulang (sidik SHA-256 sumber). Kunci hanya dari secret GitHub; tidak pernah dicetak.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rakit } from './kanvas-quran/bangun.mjs';
import { GALERI, tokenQuran, metadataQuran, koleksiQuran, naikVersi } from './galeri.mjs';

const SINI = dirname(fileURLToPath(import.meta.url));
const NAMA = process.env.GALERI || 'quran';
const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY, bucket: 'axto-nft-data' };
const BUCKET = process.env.FILEBASE_BUCKET || 'axto-mahakarya-ipfs';
const KUNCI = `cfg/galeri-${NAMA}.json`;
const log = (s) => console.log(s);

const semua = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? semua(join(d, e.name)) : [join(d, e.name)]));
export function sidik(d) {
  const h = createHash('sha256');
  for (const f of semua(d).sort()) { h.update(relative(d, f)); h.update('\0'); h.update(readFileSync(f)); }
  return h.digest('hex');
}
const ukuran = (d) => semua(d).reduce((n, f) => n + statSync(f).size, 0);

async function r2(method, key, body) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}/objects/${encodeURIComponent(key)}`;
  for (let i = 0; i < 8; i += 1) {
    const r = await fetch(url, { method, headers: { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key, ...(body ? { 'content-type': 'application/json' } : {}) }, body, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (method === 'GET' && r?.status === 404) return null;
    if (r?.ok) return method === 'GET' ? r.text() : true;
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error(`R2 ${method} ${key} gagal`);
}

const aws = (...a) => execFileSync('aws', [...a, '--endpoint-url', 'https://s3.filebase.com', '--region', 'us-east-1'], { encoding: 'utf8', env: { ...process.env, AWS_ACCESS_KEY_ID: process.env.FILEBASE_API_TOKEN ?? '', AWS_SECRET_ACCESS_KEY: process.env.FILEBASE_API_SECRET ?? '' }, stdio: ['ignore', 'pipe', 'pipe'] });
function keFilebase(nama, dir) {
  const car = `${dir}.car`;
  const p = spawnSync('npx', ['--yes', 'ipfs-car@1.2.0', 'pack', dir, '--output', car], { encoding: 'utf8' });
  if (p.status !== 0) throw new Error(`ipfs-car pack: ${(p.stderr || p.stdout || '').slice(0, 200)}`);
  let cid = (`${p.stdout}\n${p.stderr}`.match(/baf[a-z0-9]{50,}/) ?? [])[0];
  if (!cid) { const r = spawnSync('npx', ['--yes', 'ipfs-car@1.2.0', 'roots', car], { encoding: 'utf8' }); cid = (`${r.stdout}\n${r.stderr}`.match(/baf[a-z0-9]{50,}/) ?? [])[0]; }
  if (!cid) throw new Error('CID CAR tidak terbaca');
  try { aws('s3api', 'head-bucket', '--bucket', BUCKET); } catch { aws('s3api', 'create-bucket', '--bucket', BUCKET); }
  aws('s3api', 'put-object', '--bucket', BUCKET, '--key', `${nama}-${cid}.car`, '--body', car, '--metadata', 'import=car');
  return cid;
}
async function periksaGateway(cid, berkas) {
  for (let i = 0; i < 18; i += 1) {
    const r = await fetch(`https://ipfs.filebase.io/ipfs/${cid}/${berkas}`, { method: 'HEAD', signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (r?.ok) return true;
    await new Promise((s) => setTimeout(s, 10_000));
  }
  return false;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain' };
/** Potret sampul setiap token dari kanvas di folder `dir` (server lokal; suara & CDN luar diblokir saat memotret). */
export async function potretSampul(dir, token, { lebar = 1600, tinggi = 1200, skala = 1.25, tunggu = 3200 } = {}) {
  const srv = createServer((req, res) => {
    const p = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(dir)) { res.writeHead(403); res.end(); return; }
    try { const b = readFileSync(statSync(p).isDirectory() ? join(p, 'index.html') : p); res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const pw = createRequire(join(process.env.PLAYWRIGHT_DIR || process.cwd(), 'x.js'))('playwright');
  const b = await pw.chromium.launch();
  mkdirSync(join(dir, 'sampul'), { recursive: true });
  try {
    for (const t of token) {
      const ctx = await b.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: skala });
      const p = await ctx.newPage();
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      await p.goto(`http://127.0.0.1:${port}/${t.render}`);
      await p.waitForFunction(() => document.body.dataset.siap === '1', null, { timeout: 60_000 });
      await p.waitForTimeout(tunggu);
      await p.screenshot({ path: join(dir, t.sampul), type: 'jpeg', quality: 90 });
      await ctx.close();
      log(`sampul ${t.sampul}`);
    }
  } finally { await b.close(); srv.close(); }
}

export async function jalankan() {
  if (NAMA !== 'quran') throw new Error(`galeri ${NAMA} belum ada`);
  const g = GALERI[NAMA];
  const cfg = JSON.parse((await r2('GET', KUNCI)) || '{}');
  // versi baru (galeri.mjs VERSI): kontrak lama → cfg.lama (listingnya dibatalkan penerbit), metadata & kontrak baru
  if (naikVersi(cfg)) log(`galeri ${NAMA} naik ke versi ${cfg.versi}; kontrak lama ${cfg.lama?.at(-1)?.address ?? '-'} dicatat untuk ditutup`);
  const kerja = mkdtempSync(join(tmpdir(), `galeri-${NAMA}-`));
  const media = join(kerja, 'media');
  rakit(media);
  const sumber = sidik(media);
  const token = tokenQuran();
  if (cfg.cidMedia && cfg.sumber === sumber && !process.env.PAKSA) log(`media tidak berubah — ${cfg.cidMedia}`);
  else {
    await potretSampul(media, token);
    log(`media ${(ukuran(media) / 1e6).toFixed(1)} MB → Filebase`);
    cfg.cidMedia = keFilebase(`galeri-${NAMA}-media`, media);
    cfg.sumber = sumber;
    cfg.mediaMb = Math.round(ukuran(media) / 1e5) / 10;
    log(`cidMedia ${cfg.cidMedia}`);
  }
  const meta = JSON.parse(readFileSync(join(SINI, '..', 'worker', 'public', 'quran', 'meta.json'), 'utf8'));
  const qari = JSON.parse(readFileSync(join(SINI, 'kanvas-quran', 'qari.json'), 'utf8')).qari.length;
  const bahasa = JSON.parse(readFileSync(join(SINI, '..', 'worker', 'public', 'quran30', 'bahasa.json'), 'utf8')).length;
  const mdir = join(kerja, 'meta');
  mkdirSync(mdir, { recursive: true });
  for (const t of token) writeFileSync(join(mdir, `${t.id}.json`), JSON.stringify(metadataQuran(meta, t, cfg.cidMedia, qari, bahasa)));
  writeFileSync(join(mdir, 'koleksi.json'), JSON.stringify(koleksiQuran(cfg.cidMedia)));
  const sidikMeta = sidik(mdir);
  if (cfg.cidMeta && cfg.sidikMeta === sidikMeta && !process.env.PAKSA) log(`metadata tidak berubah — ${cfg.cidMeta}`);
  else { cfg.cidMeta = keFilebase(`galeri-${NAMA}-meta`, mdir); cfg.sidikMeta = sidikMeta; log(`cidMeta ${cfg.cidMeta}`); }
  const ok = (await periksaGateway(cfg.cidMedia, 'juz-1.html')) && (await periksaGateway(cfg.cidMedia, token[0].sampul)) && (await periksaGateway(cfg.cidMeta, '1.json'));
  cfg.nama = g.nama;
  cfg.simbol = g.simbol;
  cfg.token = token.map(({ id, juz, edisi, usd }) => ({ id, juz, edisi, usd }));
  cfg.gateway = ok;
  cfg.ipfsAt = new Date().toISOString();
  await r2('PUT', KUNCI, JSON.stringify(cfg));
  const ringkas = `## Galeri ${g.nama}\n\n- media: \`ipfs://${cfg.cidMedia}\` (${cfg.mediaMb ?? '?'} MB) — https://${cfg.cidMedia}.ipfs.4everland.io/\n- metadata: \`ipfs://${cfg.cidMeta}\`\n- gateway terbaca: ${ok ? 'ya' : 'BELUM'}\n- token: ${token.length} kanvas, ${token.reduce((n, t) => n + t.edisi, 0)} eksemplar\n`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, ringkas);
  log(ringkas);
  if (!ok) throw new Error('IPFS belum terbaca lewat gateway');
  return cfg;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) jalankan().catch((e) => { console.error(e.message || e); process.exit(1); });
