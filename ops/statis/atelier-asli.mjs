/**
 * The original files of the Atelier's films, kept apart from the site so that only the owner of a work downloads them
 * (owner, 27 Dec 2026: "unduh semua video … agar bisa di buka dan di download pembeli nantinya"; akun.mjs /api/akun/unduh).
 * Run by atelier-asli.yml: every film of every Atelier album is copied once, whole; films named by their Drive file ids
 * (DRIVE, comma separated, for files too large for the site) are fetched, stored whole, and given a copy that plays on the
 * site (at most 24 MiB) and a poster, left in .cache/asli-baru for the album. Prints counts only.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
const TEMPAT = ((process.env.PAGES_R2 || '').split('=')[1] || '').trim();
const DIR = new URL('../../mahakarya/atelier/', import.meta.url).pathname;
const AWAL = 'asli/atelier/';
const BATAS_SITUS = 24 * 1024 * 1024;
const KELUAR = '.cache/asli-baru';

const api = (jalur, init = {}) => fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/r2/buckets/${TEMPAT}/objects${jalur}`, { ...init, headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key, ...(init.headers || {}) }, signal: AbortSignal.timeout(600_000) });

async function daftar() {
  const ada = new Map();
  let cursor = '';
  for (let i = 0; i < 50; i += 1) {
    const r = await api(`?prefix=${encodeURIComponent(AWAL)}&per_page=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    const j = await r.json().catch(() => ({}));
    if (!j.success) throw new Error(`daftar gagal (${r.status})`);
    for (const o of j.result ?? []) ada.set(o.key, Number(o.size ?? -1));
    cursor = j.result_info?.cursor || '';
    if (!j.result_info?.is_truncated || !cursor) break;
  }
  return ada;
}

async function simpan(kunci, berkas) {
  const isi = readFileSync(berkas);
  for (let i = 0; i < 3; i += 1) {
    const r = await api(`/${encodeURIComponent(kunci)}`, { method: 'PUT', body: isi, headers: { 'content-type': 'video/mp4' } }).catch(() => null);
    if (r?.ok) return true;
    await new Promise((s) => setTimeout(s, 5000 * (i + 1)));
  }
  return false;
}

const ukur = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', f]).toString());
const sha8 = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 8);

async function dariDrive(id, galeri) {
  const mentah = join(KELUAR, `mentah-${createHash('sha256').update(id).digest('hex').slice(0, 6)}.bin`);
  const r = await fetch(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`, { redirect: 'follow', signal: AbortSignal.timeout(900_000) });
  const jenis = r.headers.get('content-type') || '';
  if (!r.ok || jenis.includes('text/html')) throw new Error(`unduh gagal (${r.status})`);
  writeFileSync(mentah, Buffer.from(await r.arrayBuffer()));
  // the same film, without its recording details (place, device), re-packed only: not one frame changes
  const bersih = join(KELUAR, 'bersih.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mentah, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact', '-movflags', '+faststart', bersih]);
  const berkas = sha8(bersih);
  const asli = join(KELUAR, `${berkas}-asli.mp4`);
  copyFileSync(bersih, asli);
  const m = ukur(asli);
  const v = m.streams.find((s) => s.codec_type === 'video');
  const durasi = Number(m.format.duration);
  // the copy that plays on the site: the same file when it is small enough, else re-encoded to fit
  const situs = join(KELUAR, `${berkas}.mp4`);
  if (statSync(asli).size <= BATAS_SITUS) copyFileSync(asli, situs);
  else {
    for (const target of [22, 19, 16]) {
      const kbps = Math.floor((target * 8 * 1024) / durasi) - 128;
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', asli, '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-maxrate', `${Math.floor(kbps * 1.5)}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-map_metadata', '-1', '-movflags', '+faststart', situs]);
      if (statSync(situs).size <= BATAS_SITUS) break;
    }
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String((durasi * 0.4).toFixed(2)), '-i', situs, '-frames:v', '1', '-q:v', '2', join(KELUAR, `${berkas}.jpg`)]);
  const ms = ukur(situs).streams.find((s) => s.codec_type === 'video');
  return { berkas, galeri, asli, durasi: Math.round(durasi), resolusi: [ms.width, ms.height], ukuranAsli: statSync(asli).size, ukuranSitus: statSync(situs).size, asliResolusi: [v.width, v.height] };
}

if (!A.acc || !A.key || !TEMPAT) { console.log('asli: belum siap (akun atau tempat tidak ada)'); process.exit(1); }
mkdirSync(KELUAR, { recursive: true });
let ada = await daftar();
const tugas = [];
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.json') && x !== 'krayon.json' && x !== 'potret.json')) {
  const a = JSON.parse(readFileSync(join(DIR, f), 'utf8'));
  for (const k of a.karya.filter((x) => x.video)) {
    const file = join(DIR, a.slug, `${k.berkas}.mp4`);
    if (existsSync(file)) tugas.push({ kunci: `${AWAL}${a.slug}/${k.berkas}.mp4`, file });
  }
}
const baru = [];
let gagalDrive = 0;
for (const id of (process.env.DRIVE || '').split(',').map((x) => x.trim()).filter(Boolean)) {
  try {
    const h = await dariDrive(id, process.env.GALERI || 'sawah-desa-video');
    tugas.push({ kunci: `${AWAL}${h.galeri}/${h.berkas}.mp4`, file: h.asli });
    const { asli, ...catat } = h;
    baru.push(catat);
  } catch (e) {
    gagalDrive += 1;
    console.log(`asli: satu film dari Drive gagal (${e.message})`);
  }
}
writeFileSync(join(KELUAR, 'baru.json'), JSON.stringify(baru, null, 1));
let disimpan = 0, gagal = 0;
for (const t of tugas) {
  if (ada.get(t.kunci) === statSync(t.file).size) continue;
  if (await simpan(t.kunci, t.file)) disimpan += 1; else gagal += 1;
}
ada = await daftar();
const lengkap = tugas.filter((t) => ada.get(t.kunci) === statSync(t.file).size).length;
console.log(`asli: ${lengkap} dari ${tugas.length} film tersimpan utuh · ${disimpan} baru disimpan · ${gagal} gagal · dari Drive ${baru.length} berhasil, ${gagalDrive} gagal`);
for (const b of baru) console.log(`asli: film baru ${b.durasi} dtk · asli ${(b.ukuranAsli / 1048576).toFixed(1)} MB ${b.asliResolusi.join('×')} · salinan situs ${(b.ukuranSitus / 1048576).toFixed(1)} MB ${b.resolusi.join('×')}`);
if (lengkap !== tugas.length || gagalDrive) process.exit(1);
