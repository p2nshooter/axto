/**
 * Pindah ke akun Cloudflare BARU (pemilik, 1 Des 2026: „Skrg pindahkan ke CF yg baru … gunakan api key global … pindahkan
 * semua sambil sy bertahap memindahkan domain“). Aman diulang; setiap putaran melanjutkan yang belum selesai.
 *
 *  1. Akun baru = secret CLOUDFLARE_ACCOUNT_ID/API_KEY/EMAIL; akun lama = CF_LAMA_ACCOUNT_ID/API_KEY/EMAIL.
 *  2. R2: setiap bucket akun lama (kecuali cache/build) dibuat di akun baru dengan nama sama, lalu isinya disalin
 *     langsung bucket→bucket (rclone, metadata ikut: content-type & customMetadata indeks R2 Store). Token S3 sementara
 *     dibuat lewat Global API Key masing-masing akun dan DIHAPUS di akhir.
 *  3. Vault `axto-vault-data`: berkas tersegel AES-256-GCM yang kuncinya diturunkan dari Global API Key LAMA
 *     (axto:DEPLOYER_ENC, axto:BUNDLE_KEY) dibuka lalu disegel ulang dengan kunci turunan Global API Key BARU. Isi terbuka
 *     tidak pernah dicetak/ditulis ke disk.
 *  4. D1 TIDAK pernah dibuat (aturan pemilik: wajib R2). KV dibuat oleh deploy masing-masing repo.
 *  5. Status → R2 baru `axto-nft-data/cfg/pindah-cf.json` + ringkasan Actions.
 */
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const LEWATI = /(-cache|-build|opennext-cache)$/;
const LABEL = ['axto:DEPLOYER_ENC', 'axto:BUNDLE_KEY'];
const MAKS_MENIT = Number(process.env.PINDAH_MENIT || 300);
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const ringkas = () => process.env.GITHUB_STEP_SUMMARY && writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);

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
function buka(teks, apiKey) {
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
function segel(isi, apiKey, label) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci(apiKey, label), iv);
  const ct = Buffer.concat([c.update(isi), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

async function main() {
  const t0 = Date.now();
  tulis('# Pindah ke akun Cloudflare baru');
  if (!BARU.acc || !BARU.key || !BARU.email) { tulis('- Secret akun baru (CLOUDFLARE_*) belum lengkap.'); return ringkas(); }
  if (!LAMA.acc || !LAMA.key || !LAMA.email) { tulis('- MENUNGGU: secret akun LAMA (CF_LAMA_ACCOUNT_ID, CF_LAMA_API_KEY, CF_LAMA_EMAIL) belum ada di repo axto.'); return ringkas(); }
  if (LAMA.acc === BARU.acc) { tulis('- CF_LAMA_ACCOUNT_ID sama dengan akun baru — periksa secret.'); return ringkas(); }
  const r2Baru = await cf(BARU, `/accounts/${BARU.acc}/r2/buckets?per_page=1000`);
  if (!r2Baru.success) { tulis(`- MENUNGGU: R2 akun baru belum aktif (${galat(r2Baru)}). Aktifkan di dash.cloudflare.com → R2.`); return ringkas(); }
  const r2Lama = await cf(LAMA, `/accounts/${LAMA.acc}/r2/buckets?per_page=1000`);
  if (!r2Lama.success) { tulis(`- Akun lama tidak terbaca: ${galat(r2Lama)}`); return ringkas(); }
  const ada = new Set((r2Baru.result?.buckets ?? []).map((b) => b.name));
  const bucket = (r2Lama.result?.buckets ?? []).map((b) => b.name).filter((b) => !LEWATI.test(b)).sort();
  for (const b of bucket) {
    if (ada.has(b)) continue;
    const j = await cf(BARU, `/accounts/${BARU.acc}/r2/buckets`, { method: 'POST', body: JSON.stringify({ name: b }) });
    tulis(`- bucket ${b}: ${j.success ? 'dibuat di akun baru' : `GAGAL dibuat (${galat(j)})`}`);
  }

  let tl = null;
  let tb = null;
  const status = { at: new Date().toISOString(), bucket: {}, vault: {} };
  try {
    tl = await tokenS3(LAMA, false);
    tb = await tokenS3(BARU, true);
    await new Promise((s) => setTimeout(s, 8000)); // token baru perlu beberapa detik
    const env = {
      ...process.env,
      RCLONE_CONFIG_LAMA_TYPE: 's3', RCLONE_CONFIG_LAMA_PROVIDER: 'Cloudflare', RCLONE_CONFIG_LAMA_ACCESS_KEY_ID: tl.id, RCLONE_CONFIG_LAMA_SECRET_ACCESS_KEY: tl.rahasia,
      RCLONE_CONFIG_LAMA_ENDPOINT: `https://${LAMA.acc}.r2.cloudflarestorage.com`, RCLONE_CONFIG_LAMA_NO_CHECK_BUCKET: 'true',
      RCLONE_CONFIG_BARU_TYPE: 's3', RCLONE_CONFIG_BARU_PROVIDER: 'Cloudflare', RCLONE_CONFIG_BARU_ACCESS_KEY_ID: tb.id, RCLONE_CONFIG_BARU_SECRET_ACCESS_KEY: tb.rahasia,
      RCLONE_CONFIG_BARU_ENDPOINT: `https://${BARU.acc}.r2.cloudflarestorage.com`, RCLONE_CONFIG_BARU_NO_CHECK_BUCKET: 'true',
    };
    // vault dulu (kecil & paling penting), lalu bucket lain dari yang terkecil
    const urut = ['axto-vault-data', ...bucket.filter((b) => b !== 'axto-vault-data')];
    for (const b of urut) {
      const sisa = MAKS_MENIT * 60_000 - (Date.now() - t0);
      if (sisa < 120_000) { status.bucket[b] = 'menunggu putaran berikutnya'; continue; }
      try {
        execFileSync('rclone', ['copy', `lama:${b}`, `baru:${b}`, '--metadata', '--transfers', '48', '--checkers', '64', '--fast-list', '--retries', '5', '--low-level-retries', '20', '--stats', '0', '--max-duration', `${Math.floor(sisa / 60_000) - 1}m`, '--exclude', 'backup/**'], { env, stdio: ['ignore', 'ignore', 'inherit'], timeout: sisa });
        const hitung = (r) => { try { return JSON.parse(execFileSync('rclone', ['size', `${r}:${b}`, '--json', '--fast-list', '--exclude', 'backup/**'], { env }).toString()); } catch { return null; } };
        const a = hitung('lama');
        const z = hitung('baru');
        const sama = a && z && a.count === z.count && a.bytes === z.bytes;
        status.bucket[b] = sama ? `selesai (${a.count.toLocaleString('id-ID')} objek)` : `sebagian (${z?.count ?? '?'} / ${a?.count ?? '?'})`;
      } catch (e) { status.bucket[b] = `belum selesai (${String(e.message).slice(0, 80)})`; }
      tulis(`- R2 ${b}: ${status.bucket[b]}`);
    }

    // vault: segel ulang dengan kunci turunan Global API Key BARU
    const daftar = execFileSync('rclone', ['lsf', 'lama:axto-vault-data', '--files-only'], { env }).toString().split('\n').filter(Boolean);
    for (const f of daftar) {
      const teks = execFileSync('rclone', ['cat', `lama:axto-vault-data/${f}`], { env, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
      const hasil = buka(teks, LAMA.key);
      if (hasil === null) { status.vault[f] = 'bukan berkas tersegel (disalin apa adanya)'; continue; }
      if (!hasil.label) {
        // mungkin sudah disegel ulang di putaran sebelumnya
        const baru = execFileSync('rclone', ['cat', `baru:axto-vault-data/${f}`], { env, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
        status.vault[f] = buka(baru, BARU.key)?.label ? 'sudah tersegel kunci baru' : 'TIDAK terbuka dengan kunci lama';
        continue;
      }
      const s = segel(hasil.isi, BARU.key, hasil.label);
      execFileSync('rclone', ['rcat', `baru:axto-vault-data/${f}`], { env, input: s });
      const cek = execFileSync('rclone', ['cat', `baru:axto-vault-data/${f}`], { env, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
      const ok = buka(cek, BARU.key)?.isi?.equals(hasil.isi);
      status.vault[f] = ok ? `disegel ulang (${hasil.label.replace('axto:', '')})` : 'GAGAL verifikasi segel ulang';
    }
    tulis(`- vault: ${JSON.stringify(status.vault)}`);
  } catch (e) {
    tulis(`- GAGAL: ${String(e.message).slice(0, 300)}`);
  } finally {
    if (tl) { const d = await cf(LAMA, `/user/tokens/${tl.id}`, { method: 'DELETE' }); tulis(`- token S3 sementara akun lama dihapus: ${d.success ? 'ya' : 'GAGAL'}`); }
    if (tb) { const d = await cf(BARU, `/user/tokens/${tb.id}`, { method: 'DELETE' }); tulis(`- token S3 sementara akun baru dihapus: ${d.success ? 'ya' : 'GAGAL'}`); }
  }
  status.selesai = Object.values(status.bucket).every((v) => String(v).startsWith('selesai')) && Object.values(status.vault).every((v) => !/GAGAL|TIDAK/.test(v));
  tulis(`\n${status.selesai ? 'SELESAI: semua bucket tersalin & vault tersegel ulang.' : 'BELUM selesai — putaran berikutnya melanjutkan.'}`);
  try {
    execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', 'axto-nft-data/cfg/pindah-cf.json', '--pipe', '--content-type', 'application/json', '--remote'], { input: JSON.stringify(status), stdio: ['pipe', 'ignore', 'ignore'] });
  } catch { /* status tetap di ringkasan */ }
  ringkas();
}

await main();
