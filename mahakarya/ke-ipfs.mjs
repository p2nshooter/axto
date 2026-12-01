/**
 * Mahakarya ke IPFS — permanen, lepas dari Cloudflare (pemilik, 1 Des 2026: „Di lempar ke database CDN … gratis … biar lepas
 * dr CF … selamanya, tp tetap aman“ · „pake yg gratis, jgn melebihi kuota gratisnya“ · „Di bagi2 aja ke keduanya“).
 * Setiap seri berdiri sendiri: folder media (gambar WebP kualitas tinggi, pemutar dengan alamat foto relatif, foto) lalu folder
 * metadata yang menunjuk ipfs://<CID media>/…; keduanya di-pin di SATU layanan. Seri dibagi berselang ke Filebase dan Pinata
 * menurut sisa kuota gratis NYATA (dibaca sebelum unggah): Pinata ≤ 0,95 GB & 500 berkas, Filebase ≤ 4,75 GB. Seri yang
 * tidak muat di mana pun tidak diunggah. Hasil per seri → ipfs-hasil.json (dipakai langkah kontrak).
 * Kunci hanya dari secret GitHub (FILEBASE_API_TOKEN/SECRET, PINATA_JWT); tidak pernah dicetak.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { createRequire } from 'node:module';

const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY, bucket: 'axto-nft-data' };
const H = { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key };
const BATAS = { pinata: 0.95e9, pinataBerkas: 500, filebase: 4.75e9 };
const BUCKET = process.env.FILEBASE_BUCKET || 'axto-mahakarya-ipfs';
const sharp = createRequire(join(process.env.SHARP_DIR || '/tmp/sharp', 'x.js'))('sharp');
const log = (s) => console.log(s);
const semuaBerkas = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? semuaBerkas(join(d, e.name)) : [join(d, e.name)]));
const ukuran = (d) => semuaBerkas(d).reduce((n, f) => n + statSync(f).size, 0);
const tulis = (root, rel, data) => { const f = join(root, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); };

const STORE = {
  async get(key) {
    let status = 0;
    for (let i = 0; i < 14; i += 1) {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}/objects/${encodeURIComponent(key)}`, { headers: H, signal: AbortSignal.timeout(120_000) }).catch(() => null);
      status = r?.status ?? 0;
      if (status === 404) return null;
      if (r?.ok) { const buf = Buffer.from(await r.arrayBuffer()); return { body: buf, size: buf.length, httpMetadata: { contentType: r.headers.get('content-type') ?? undefined }, text: async () => buf.toString('utf8'), json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf }; }
      const tunggu = Number(r?.headers?.get('retry-after')) * 1000 || Math.min(60_000, 1500 * 2 ** i);
      await new Promise((s) => setTimeout(s, tunggu + Math.random() * 1000));
    }
    throw new Error(`R2 ${key} tidak terbaca (HTTP ${status})`);
  },
};

// ── Filebase (S3, impor CAR) ──
const aws = (...a) => execFileSync('aws', [...a, '--endpoint-url', 'https://s3.filebase.com', '--region', 'us-east-1'], { encoding: 'utf8', env: { ...process.env, AWS_ACCESS_KEY_ID: process.env.FILEBASE_API_TOKEN ?? '', AWS_SECRET_ACCESS_KEY: process.env.FILEBASE_API_SECRET ?? '' }, stdio: ['ignore', 'pipe', 'pipe'] });
function pakaiFilebase() {
  let n = 0;
  for (const b of JSON.parse(aws('s3api', 'list-buckets')).Buckets ?? []) for (const o of JSON.parse(aws('s3api', 'list-objects-v2', '--bucket', b.Name) || '{}').Contents ?? []) n += Number(o.Size ?? 0);
  return n;
}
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
// ── Pinata (unggah folder, CIDv1) ──
async function pakaiPinata() {
  const r = await fetch('https://api.pinata.cloud/data/userPinnedDataTotal', { headers: { authorization: `Bearer ${process.env.PINATA_JWT}` } });
  if (!r.ok) throw new Error(`Pinata ${r.status}`);
  const j = await r.json();
  return { byte: Number(j.pin_size_total ?? 0), berkas: Number(j.pin_count ?? 0) };
}
async function kePinata(nama, dir) {
  const fd = new FormData();
  for (const f of semuaBerkas(dir)) fd.append('file', new Blob([readFileSync(f)]), `${nama}/${relative(dir, f).split('\\').join('/')}`);
  fd.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));
  fd.append('pinataMetadata', JSON.stringify({ name: `axto-${nama}` }));
  const r = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', { method: 'POST', headers: { authorization: `Bearer ${process.env.PINATA_JWT}` }, body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.IpfsHash) throw new Error(`Pinata ${r.status} ${JSON.stringify(j).slice(0, 160)}`);
  return j.IpfsHash;
}

const MH = await import('../worker/src/mahakarya.js');
const { DAFTAR_SERI, jalurSeri, JUMLAH } = await import('../engine/src/mahakarya.js');
const env = { STORE, BASE_URL: '../../..' };
// Catatan permanen di R2 akun lama (axto-nft-data/cfg/ipfs-hasil.json): seri yang sudah di IPFS tidak diunggah ulang.
const CATATAN = 'cfg/ipfs-hasil.json';
const catatanR2 = await STORE.get(CATATAN).then((o) => (o ? o.json() : null)).catch(() => null);
const hasil = catatanR2 ?? (existsSync('ipfs-hasil.json') ? JSON.parse(readFileSync('ipfs-hasil.json', 'utf8')) : { seri: {} });
async function simpanCatatan() {
  writeFileSync('ipfs-hasil.json', JSON.stringify(hasil, null, 1));
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}/objects/${CATATAN}`, { method: 'PUT', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(hasil, null, 1) });
  if (!r.ok) log(`catatan R2 gagal disimpan (HTTP ${r.status})`);
}
let fb = pakaiFilebase();
let pn = await pakaiPinata();
log(`kuota gratis terpakai sebelum mulai — Filebase ${(fb / 1e9).toFixed(2)}/5 GB · Pinata ${(pn.byte / 1e9).toFixed(2)}/1 GB, ${pn.berkas}/500 berkas`);
for (const [i, seri] of DAFTAR_SERI.entries()) {
  const J = jalurSeri(seri);
  // seri yang sudah lengkap (semua karya) tidak diunggah ulang; seri yang belum lengkap dibangun lagi bila karyanya bertambah
  if (hasil.seri[J]?.cidMeta && hasil.seri[J].karya >= (JUMLAH ?? 50) && process.env.ULANG_IPFS !== '1') { log(`${J}: sudah di IPFS (${hasil.seri[J].layanan}) ipfs://${hasil.seri[J].cidMeta}/ — dilewati`); continue; }
  const media = join('ipfs', J, 'media');
  const meta = join('ipfs', J, 'meta');
  const no = [];
  const antre = Array.from({ length: JUMLAH ?? 50 }, (_, i) => i + 1);
  const gagal = [];
  await Promise.all(Array.from({ length: 2 }, async () => { for (let n = antre.shift(); n; n = antre.shift()) { try { await satuKarya(n); } catch (e) { gagal.push(`${n}: ${String(e.message).slice(0, 80)}`); } } }));
  no.sort((a, b) => a - b);
  if (gagal.length) { log(`${J}: ${gagal.length} karya gagal dibaca dari R2 (${gagal.slice(0, 3).join(' · ')}) — seri ini TIDAK diunggah, diulang di putaran berikutnya`); continue; }
  async function satuKarya(n) {
    const img = await MH.gambar(env, n, seri);
    if (img.status !== 200) return;
    tulis(media, `img/${n}.webp`, await sharp(Buffer.from(await img.arrayBuffer())).webp({ quality: 90 }).toBuffer());
    const html = (await (await MH.pemutar(env, n, seri)).text()).split(`../../../${J}/foto/`).join('../../foto/');
    tulis(media, `play/${n}/index.html`, html);
    for (const m of html.matchAll(/\.\.\/\.\.\/foto\/([\w.-]+)/g)) {
      if (existsSync(join(media, 'foto', m[1]))) continue;
      const f = await MH.fotoPublik(env, seri, m[1]);
      if (f.status === 200) tulis(media, `foto/${m[1]}`, Buffer.from(await f.arrayBuffer()));
    }
    no.push(n);
  }
  if (!no.length) { log(`${J}: belum ada karya`); continue; }
  if (hasil.seri[J]?.cidMeta && hasil.seri[J].karya === no.length && process.env.ULANG_IPFS !== '1') { log(`${J}: ${no.length} karya, sama dengan di IPFS — tidak diunggah ulang`); continue; }
  const byte = ukuran(media) + 2e6; // + metadata
  // bagi berselang; bila giliran tidak muat, pakai yang lain; bila keduanya tidak muat, lewati
  const berkas = semuaBerkas(media).length + no.length + 1; // Pinata menghitung SETIAP berkas di dalam folder
  const muatPn = pn.byte + byte <= BATAS.pinata && pn.berkas + berkas <= BATAS.pinataBerkas;
  const muatFb = fb + byte <= BATAS.filebase;
  const pilih = (i % 2 === 0 ? (muatFb ? 'filebase' : muatPn ? 'pinata' : null) : (muatPn ? 'pinata' : muatFb ? 'filebase' : null));
  if (!pilih) { log(`${J}: ${(byte / 1e6).toFixed(0)} MB TIDAK diunggah — melebihi kuota gratis kedua layanan`); continue; }
  try {
    const cidMedia = pilih === 'filebase' ? keFilebase(`${J}-media`, media) : await kePinata(`${J}-media`, media);
    for (const n of no) {
      const mt = await MH.metadataJson(env, n, 'https://axto.io', seri);
      tulis(meta, `${n}`, JSON.stringify({ ...mt, image: `ipfs://${cidMedia}/img/${n}.webp`, animation_url: `ipfs://${cidMedia}/play/${n}/index.html` }));
    }
    tulis(meta, 'koleksi', JSON.stringify({ ...MH.koleksiJson('https://axto.io', seri), image: `ipfs://${cidMedia}/img/${no[0]}.webp` }));
    const cidMeta = pilih === 'filebase' ? keFilebase(`${J}-meta`, meta) : await kePinata(`${J}-meta`, meta);
    hasil.seri[J] = { layanan: pilih, cidMedia, cidMeta, karya: no.length, nomor: no, mb: Math.round(byte / 1e6), at: new Date().toISOString() };
    if (pilih === 'filebase') fb += byte; else { pn.byte += byte; pn.berkas += berkas; }
    log(`${J}: ${no.length} karya · ${(byte / 1e6).toFixed(0)} MB → ${pilih} · metadata ipfs://${cidMeta}/`);
  } catch (e) { log(`${J}: GAGAL ke ${pilih} — ${String(e.stderr ?? e.message).replace(/\s+/g, ' ').slice(0, 200)}`); }
  await simpanCatatan();
}
await simpanCatatan();
log(`selesai — Filebase ±${(fb / 1e9).toFixed(2)}/5 GB · Pinata ±${(pn.byte / 1e9).toFixed(2)}/1 GB`);
