/**
 * Pindah ke akun Cloudflare BARU (pemilik, 1 Des 2026: „Skrg pindahkan ke CF yg baru … gunakan api key global … pindahkan
 * semua sambil sy bertahap memindahkan domain“ · „jgn sampe ada tagihan di akun CF yang baru“). Aman diulang; setiap
 * putaran melanjutkan yang belum selesai.
 *
 *  1. Akun baru = secret CLOUDFLARE_ACCOUNT_ID/API_KEY/EMAIL; akun lama = CF_LAMA_ACCOUNT_ID/API_KEY/EMAIL.
 *  2. UKUR dulu (selalu, baca saja): jumlah objek & ukuran setiap bucket R2 akun lama (tanpa folder backup/).
 *  3. TANPA TAGIHAN di akun baru — hanya jatah gratis R2: penyimpanan total ≤ PINDAH_MAKS_GB (bawaan 8 GB dari 10 GB
 *     gratis) dan tulis ≤ PINDAH_MAKS_OBJEK objek per bulan (bawaan 700 ribu dari 1 juta operasi kelas A gratis; sisanya
 *     untuk situs). Bucket yang tidak muat ditunda & dilaporkan; sisa objek dilanjutkan bulan berikutnya.
 *  4. Salin bucket→bucket (rclone, metadata ikut: content-type & customMetadata indeks R2 Store), hanya objek yang belum
 *     ada di akun baru. Token S3 sementara dibuat lewat Global API Key masing-masing akun dan DIHAPUS di akhir.
 *  5. Vault `axto-vault-data`: berkas tersegel AES-256-GCM (kunci turunan Global API Key LAMA: axto:DEPLOYER_ENC,
 *     axto:BUNDLE_KEY) dibuka lalu disegel ulang dengan kunci turunan Global API Key BARU. Isi terbuka tidak pernah
 *     dicetak/ditulis ke disk.
 *  6. D1 TIDAK pernah dibuat (aturan pemilik: wajib R2). Status → `baru:axto-vault-data/pindah-cf.json` + ringkasan.
 */
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const LEWATI = /(-cache|-build|opennext-cache)$/;
const LABEL = ['axto:DEPLOYER_ENC', 'axto:BUNDLE_KEY'];
const MAKS_MENIT = Number(process.env.PINDAH_MENIT || 300);
export const JATAH = {
  bait: Number(process.env.PINDAH_MAKS_GB || 8) * 1e9,
  objekBulan: Number(process.env.PINDAH_MAKS_OBJEK || 700_000),
};
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const ringkas = () => process.env.GITHUB_STEP_SUMMARY && writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
const mb = (b) => `${(b / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
const tmp = mkdtempSync(join(tmpdir(), 'pindah-'));

async function cf(akun, path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { ...init, headers: { 'X-Auth-Email': akun.email, 'X-Auth-Key': akun.key, 'content-type': 'application/json', ...(init.headers ?? {}) } });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { success: false, errors: [{ message: t.slice(0, 200) }] }; }
}
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ');

async function tokenS3(akun, tulisJuga) {
  const grup = (await cf(akun, '/user/tokens/permission_groups')).result ?? [];
  const pola = tulisJuga ? /Workers R2 Storage Write/i : /Workers R2 Storage Read/i;
  const g = grup.find((x) => pola.test(x.name));
  if (!g) throw new Error(`grup izin ${pola} tidak ada`);
  const t = await cf(akun, '/user/tokens', { method: 'POST', body: JSON.stringify({ name: `pindah-cf-${Date.now()}`, policies: [{ effect: 'allow', resources: { [`com.cloudflare.api.account.${akun.acc}`]: '*' }, permission_groups: [{ id: g.id }] }], expires_on: new Date(Date.now() + 6 * 3600_000).toISOString().replace(/\.\d+Z$/, 'Z') }) });
  if (!t.success) throw new Error(`token S3: ${galat(t)}`);
  return { id: t.result.id, rahasia: createHash('sha256').update(t.result.value).digest('hex') };
}

function kunci(apiKey, label) { return createHmac('sha256', apiKey).update(label).digest(); }
export function buka(teks, apiKey) {
  let j;
  try { j = JSON.parse(teks); } catch { return null; }
  if (!j || j.v !== 1 || !j.iv || !j.tag || !j.ct) return null;
  for (const label of LABEL) {
    try {
      const d = createDecipheriv('aes-256-gcm', kunci(apiKey, label), Buffer.from(j.iv, 'base64'));
      d.setAuthTag(Buffer.from(j.tag, 'base64'));
      return { label, isi: Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]) };
    } catch { /* label lain */ }
  }
  return { label: null };
}
export function segel(isi, apiKey, label) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci(apiKey, label), iv);
  const ct = Buffer.concat([c.update(isi), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

/**
 * Rencana salin dalam jatah gratis: vault dulu, lalu bucket terkecil → terbesar; bucket yang membuat total penyimpanan
 * melewati batas ditunda. Murni (dites).
 */
export function rencana(ukuran, batasBait = JATAH.bait) {
  const urut = Object.keys(ukuran).sort((a, b) => (a === 'axto-vault-data' ? -1 : b === 'axto-vault-data' ? 1 : ukuran[a].bytes - ukuran[b].bytes));
  let total = 0;
  const salin = [];
  const tunda = [];
  for (const b of urut) {
    if (total + ukuran[b].bytes <= batasBait) { salin.push(b); total += ukuran[b].bytes; } else tunda.push(b);
  }
  return { salin, tunda, total };
}

const RC = { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1024 * 1024 * 1024 };
/** Folder tingkat atas tanpa `backup/` (salinan harian lama: puluhan juta objek — tidak pernah didaftar). */
function folder(env, remote, b) {
  try { return execFileSync('rclone', ['lsf', '--dirs-only', `${remote}:${b}`], { ...RC, env }).toString().split('\n').filter((d) => d && d !== 'backup/'); } catch { return []; }
}
function daftar(env, remote, b) {
  const out = [];
  try { out.push(...execFileSync('rclone', ['lsf', '--files-only', `${remote}:${b}`], { ...RC, env }).toString().split('\n').filter(Boolean)); } catch { /* */ }
  for (const d of folder(env, remote, b)) {
    try { out.push(...execFileSync('rclone', ['lsf', '-R', '--files-only', '--fast-list', `${remote}:${b}/${d}`], { ...RC, env }).toString().split('\n').filter(Boolean).map((f) => `${d}${f}`)); } catch { /* */ }
  }
  return out;
}
function ukuranBucket(env, b) {
  const tot = { count: 0, bytes: 0 };
  // akar bucket: hanya berkas langsung (tanpa --fast-list, yang akan mendaftar seluruh bucket termasuk backup/)
  const tambah = (path, akar) => { try { const j = JSON.parse(execFileSync('rclone', ['size', path, '--json', ...(akar ? ['--max-depth', '1'] : ['--fast-list'])], { ...RC, env }).toString()); tot.count += j.count; tot.bytes += j.bytes; } catch { /* */ } };
  tambah(`lama:${b}`, true);
  for (const d of folder(env, 'lama', b)) tambah(`lama:${b}/${d}`, false);
  return tot;
}

async function main() {
  const t0 = Date.now();
  const bulan = new Date().toISOString().slice(0, 7);
  tulis('# Pindah ke akun Cloudflare baru (tanpa tagihan: hanya jatah gratis R2)');
  if (!BARU.acc || !BARU.key || !BARU.email) { tulis('- Secret akun baru (CLOUDFLARE_*) belum lengkap.'); return ringkas(); }
  if (!LAMA.acc || !LAMA.key || !LAMA.email) { tulis('- MENUNGGU: secret akun LAMA (CF_LAMA_ACCOUNT_ID, CF_LAMA_API_KEY, CF_LAMA_EMAIL) belum ada di repo axto.'); return ringkas(); }
  if (LAMA.acc === BARU.acc) { tulis('- CF_LAMA_ACCOUNT_ID sama dengan akun baru — periksa secret.'); return ringkas(); }
  const r2Lama = await cf(LAMA, `/accounts/${LAMA.acc}/r2/buckets?per_page=1000`);
  if (!r2Lama.success) { tulis(`- Akun lama tidak terbaca: ${galat(r2Lama)}`); return ringkas(); }
  const bucket = (r2Lama.result?.buckets ?? []).map((b) => b.name).filter((b) => !LEWATI.test(b)).sort();

  let tl = null;
  let tb = null;
  const status = { at: new Date().toISOString(), bulan, objekBulanIni: 0, ukuran: {}, bucket: {}, vault: {} };
  try {
    tl = await tokenS3(LAMA, false);
    await new Promise((s) => setTimeout(s, 8000)); // token baru perlu beberapa detik
    const env = {
      ...process.env,
      RCLONE_CONFIG_LAMA_TYPE: 's3', RCLONE_CONFIG_LAMA_PROVIDER: 'Cloudflare', RCLONE_CONFIG_LAMA_ACCESS_KEY_ID: tl.id, RCLONE_CONFIG_LAMA_SECRET_ACCESS_KEY: tl.rahasia,
      RCLONE_CONFIG_LAMA_ENDPOINT: `https://${LAMA.acc}.r2.cloudflarestorage.com`, RCLONE_CONFIG_LAMA_NO_CHECK_BUCKET: 'true',
    };
    // 1) ukur akun lama (baca saja)
    tulis('\n## Ukuran data akun lama (tanpa backup/)');
    for (const b of bucket) {
      const j = ukuranBucket(env, b);
      status.ukuran[b] = j;
      tulis(`- ${b}: ${j.count.toLocaleString('id-ID')} objek · ${mb(j.bytes)}`);
    }
    const totObj = Object.values(status.ukuran).reduce((a, x) => a + x.count, 0);
    const totB = Object.values(status.ukuran).reduce((a, x) => a + x.bytes, 0);
    tulis(`- TOTAL: ${totObj.toLocaleString('id-ID')} objek · ${mb(totB)}`);
    const rc = rencana(status.ukuran);
    status.rencana = rc;
    tulis(`- Rencana (jatah gratis ${mb(JATAH.bait)}, ${JATAH.objekBulan.toLocaleString('id-ID')} objek/bulan): salin ${rc.salin.length} bucket (${mb(rc.total)})${rc.tunda.length ? ` · DITUNDA (melebihi penyimpanan gratis): ${rc.tunda.join(', ')}` : ''}`);

    // 2) akun baru harus sudah mengaktifkan R2
    const r2Baru = await cf(BARU, `/accounts/${BARU.acc}/r2/buckets?per_page=1000`);
    if (!r2Baru.success) { tulis(`\n- MENUNGGU: R2 akun baru belum aktif (${galat(r2Baru)}). Aktifkan di dash.cloudflare.com → R2 (paket gratis).`); return; }
    const ada = new Set((r2Baru.result?.buckets ?? []).map((b) => b.name));
    for (const b of rc.salin) {
      if (ada.has(b)) continue;
      const j = await cf(BARU, `/accounts/${BARU.acc}/r2/buckets`, { method: 'POST', body: JSON.stringify({ name: b }) });
      tulis(`- bucket ${b}: ${j.success ? 'dibuat di akun baru' : `GAGAL dibuat (${galat(j)})`}`);
    }
    tb = await tokenS3(BARU, true);
    await new Promise((s) => setTimeout(s, 8000));
    Object.assign(env, {
      RCLONE_CONFIG_BARU_TYPE: 's3', RCLONE_CONFIG_BARU_PROVIDER: 'Cloudflare', RCLONE_CONFIG_BARU_ACCESS_KEY_ID: tb.id, RCLONE_CONFIG_BARU_SECRET_ACCESS_KEY: tb.rahasia,
      RCLONE_CONFIG_BARU_ENDPOINT: `https://${BARU.acc}.r2.cloudflarestorage.com`, RCLONE_CONFIG_BARU_NO_CHECK_BUCKET: 'true',
    });
    // penghitung bulan ini (jatah tulis kelas A gratis)
    try {
      const lalu = JSON.parse(execFileSync('rclone', ['cat', 'baru:axto-vault-data/pindah-cf.json'], { ...RC, env }).toString());
      if (lalu.bulan === bulan) status.objekBulanIni = Number(lalu.objekBulanIni) || 0;
    } catch { /* belum ada */ }
    const simpanStatus = () => { try { execFileSync('rclone', ['rcat', 'baru:axto-vault-data/pindah-cf.json'], { env, input: JSON.stringify(status) }); } catch { /* */ } };

    // 3) salin objek yang belum ada, dalam jatah
    tulis('\n## Salin');
    for (const b of rc.salin) {
      const sisaWaktu = MAKS_MENIT * 60_000 - (Date.now() - t0);
      const jatah = JATAH.objekBulan - status.objekBulanIni;
      if (sisaWaktu < 180_000) { status.bucket[b] = 'menunggu putaran berikutnya (waktu)'; tulis(`- ${b}: ${status.bucket[b]}`); continue; }
      const lama = daftar(env, 'lama', b);
      const sudah = new Set(daftar(env, 'baru', b));
      const kurang = lama.filter((k) => !sudah.has(k));
      if (!kurang.length) { status.bucket[b] = `selesai (${lama.length.toLocaleString('id-ID')} objek)`; tulis(`- ${b}: ${status.bucket[b]}`); continue; }
      if (jatah <= 0) { status.bucket[b] = `menunggu jatah gratis bulan depan (kurang ${kurang.length.toLocaleString('id-ID')} objek)`; tulis(`- ${b}: ${status.bucket[b]}`); continue; }
      const ambil = kurang.slice(0, jatah);
      const f = join(tmp, `${b}.txt`);
      writeFileSync(f, `${ambil.join('\n')}\n`);
      try {
        execFileSync('rclone', ['copy', `lama:${b}`, `baru:${b}`, '--files-from', f, '--no-traverse', '--metadata', '--transfers', '32', '--checkers', '32', '--retries', '5', '--low-level-retries', '20', '--stats', '0', '--max-duration', `${Math.max(1, Math.floor(sisaWaktu / 60_000) - 2)}m`], { ...RC, env, timeout: sisaWaktu });
      } catch (e) { tulis(`  (${b}: rclone berhenti: ${String(e.message).slice(0, 100)})`); }
      const sesudah = new Set(daftar(env, 'baru', b));
      const tersalin = ambil.filter((k) => sesudah.has(k)).length;
      status.objekBulanIni += tersalin;
      const sisa = lama.filter((k) => !sesudah.has(k)).length;
      status.bucket[b] = sisa ? `sebagian: +${tersalin.toLocaleString('id-ID')} · sisa ${sisa.toLocaleString('id-ID')}` : `selesai (${lama.length.toLocaleString('id-ID')} objek)`;
      tulis(`- ${b}: ${status.bucket[b]} · jatah bulan ini terpakai ${status.objekBulanIni.toLocaleString('id-ID')}/${JATAH.objekBulan.toLocaleString('id-ID')}`);
      simpanStatus();
    }
    for (const b of rc.tunda) status.bucket[b] = 'ditunda: melebihi penyimpanan gratis akun baru';

    // 4) vault: segel ulang dengan kunci turunan Global API Key BARU
    if (String(status.bucket['axto-vault-data'] ?? '').startsWith('selesai')) {
      for (const f of daftar(env, 'lama', 'axto-vault-data')) {
        if (f === 'pindah-cf.json') continue;
        const teks = execFileSync('rclone', ['cat', `lama:axto-vault-data/${f}`], { ...RC, env }).toString('utf8');
        const hasil = buka(teks, LAMA.key);
        if (hasil === null) { status.vault[f] = 'bukan berkas tersegel (disalin apa adanya)'; continue; }
        const kini = execFileSync('rclone', ['cat', `baru:axto-vault-data/${f}`], { ...RC, env }).toString('utf8');
        if (buka(kini, BARU.key)?.label) { status.vault[f] = 'sudah tersegel kunci baru'; continue; }
        if (!hasil.label) { status.vault[f] = 'TIDAK terbuka dengan kunci lama'; continue; }
        execFileSync('rclone', ['rcat', `baru:axto-vault-data/${f}`], { env, input: segel(hasil.isi, BARU.key, hasil.label) });
        const cek = execFileSync('rclone', ['cat', `baru:axto-vault-data/${f}`], { ...RC, env }).toString('utf8');
        status.vault[f] = buka(cek, BARU.key)?.isi?.equals(hasil.isi) ? `disegel ulang (${hasil.label.replace('axto:', '')})` : 'GAGAL verifikasi segel ulang';
      }
      tulis(`- vault: ${JSON.stringify(status.vault)}`);
    }
    status.selesai = rc.tunda.length === 0 && Object.values(status.bucket).every((v) => String(v).startsWith('selesai')) && Object.values(status.vault).every((v) => !/GAGAL|TIDAK/.test(v));
    tulis(`\n${status.selesai ? 'SELESAI: semua bucket tersalin & vault tersegel ulang.' : 'BELUM selesai — putaran berikutnya melanjutkan.'}`);
    simpanStatus();
  } catch (e) {
    tulis(`- GAGAL: ${String(e.message).slice(0, 300)}`);
  } finally {
    if (tl) { const d = await cf(LAMA, `/user/tokens/${tl.id}`, { method: 'DELETE' }); tulis(`- token S3 sementara akun lama dihapus: ${d.success ? 'ya' : 'GAGAL'}`); }
    if (tb) { const d = await cf(BARU, `/user/tokens/${tb.id}`, { method: 'DELETE' }); tulis(`- token S3 sementara akun baru dihapus: ${d.success ? 'ya' : 'GAGAL'}`); }
    ringkas();
  }
}

if (process.argv[1] && /pindah-cf\.mjs$/.test(process.argv[1])) await main();
