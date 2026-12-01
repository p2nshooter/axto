/**
 * CADANGAN LENGKAP AKUN CLOUDFLARE, disusun per situs (pemilik, 1 Des 2026: „Backup semua database yg ada di CF semua
 * domain, pastikan bisa di download disini, bikin dalam satu zip dan 1 link yg siap download, rapihin semuanya per domain
 * dan perwebsite, catat jg nama2 workernya dan DNS“).
 *
 * Tahap (semua BACA, kecuali token R2 sementara yang dibuat lalu DIHAPUS lagi):
 *  1. Inventaris: domain, DNS (BIND + JSON), Worker (pengaturan, binding, kode), custom domain & rute.
 *  2. Peta situs: binding Worker → bucket R2 / database D1 / namespace KV milik situs itu.
 *  3. Data: R2 lewat API S3 (token baca sementara), D1 lewat ekspor SQL resmi, KV daftar kunci (cache saja).
 *  4. Hasil di folder OUT (bawaan ./cadangan) → dizip terenkripsi oleh workflow.
 * Dilewati: folder salinan `backup/` di dalam bucket & bucket cache/build (bisa dibuat ulang).
 * Rahasia Worker (secret) tidak bisa dibaca API mana pun — hanya NAMA-nya yang dicatat.
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const H = { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL ?? '', 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY ?? '' };
const ACC = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
const API = 'https://api.cloudflare.com/client/v4';
const OUT = process.env.OUT || 'cadangan';
const LEWATI_BUCKET = /(-cache|-build|opennext-cache)$/;
const catatan = [];
const log = (s) => { console.log(s); catatan.push(s); };
const aman = (s) => String(s).replace(/[^A-Za-z0-9._-]/g, '_');
const tulis = (path, isi) => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, typeof isi === 'string' ? isi : JSON.stringify(isi, null, 2)); };

async function api(path, init = {}) {
  for (let i = 0; i < 5; i += 1) {
    const r = await fetch(`${API}${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 2000 * (i + 1))); continue; }
    return r;
  }
  throw new Error(`API gagal: ${path}`);
}
async function json(path, init) { const j = await (await api(path, init)).json().catch(() => ({})); return j; }
async function semua(path, per = 50) {
  const out = [];
  for (let page = 1; page < 500; page += 1) {
    const j = await json(`${path}${path.includes('?') ? '&' : '?'}per_page=${per}&page=${page}`);
    if (!j.success) break;
    const rows = Array.isArray(j.result) ? j.result : [];
    out.push(...rows);
    if (!j.result_info?.total_pages || page >= j.result_info.total_pages || rows.length < per) break;
  }
  return out;
}

// ───────────── 1. inventaris ─────────────
const zones = (await semua('/zones', 50)).sort((a, b) => a.name.localeCompare(b.name));
const scripts = await semua(`/accounts/${ACC}/workers/scripts`, 100);
const wdom = await semua(`/accounts/${ACC}/workers/domains`, 100);
const buckets = ((await json(`/accounts/${ACC}/r2/buckets?per_page=1000`)).result?.buckets ?? []).map((b) => b.name);
const d1s = await semua(`/accounts/${ACC}/d1/database`, 100);
const kvs = await semua(`/accounts/${ACC}/storage/kv/namespaces`, 100);
log(`Inventaris: ${zones.length} domain · ${scripts.length} worker · ${buckets.length} bucket R2 · ${d1s.length} D1 · ${kvs.length} KV`);

// zona untuk sebuah hostname
const zonaDari = (host) => zones.map((z) => z.name).filter((z) => host === z || host.endsWith(`.${z}`)).sort((a, b) => b.length - a.length)[0] ?? null;

// worker → situs (domain) lewat custom domain & rute
const situsWorker = {};
for (const d of wdom) { const z = zonaDari(d.hostname); if (z) (situsWorker[d.service] ??= new Set()).add(z); }
const rute = {};
for (const z of zones) {
  const rs = await semua(`/zones/${z.id}/workers/routes`, 100);
  rute[z.name] = rs;
  for (const r of rs) if (r.script) (situsWorker[r.script] ??= new Set()).add(z.name);
}

// ───────────── 2. per situs: DNS + Worker ─────────────
const pemilikData = {}; // 'r2:bucket' | 'd1:uuid' | 'kv:id' → situs pertama
const workerInfo = {};
for (const s of scripts) {
  const set = await json(`/accounts/${ACC}/workers/scripts/${s.id}/settings`);
  const bindings = set.result?.bindings ?? [];
  const situs = [...(situsWorker[s.id] ?? ['_tanpa-domain'])].sort();
  workerInfo[s.id] = { situs, bindings: bindings.map((b) => ({ ...b, ...(b.type === 'secret_text' ? { text: undefined } : {}) })), compatibility_date: set.result?.compatibility_date, modified_on: s.modified_on };
  for (const b of bindings) {
    const kunci = b.type === 'r2_bucket' ? `r2:${b.bucket_name}` : b.type === 'd1' ? `d1:${b.id ?? b.database_id}` : b.type === 'kv_namespace' ? `kv:${b.namespace_id}` : null;
    if (kunci && !pemilikData[kunci]) pemilikData[kunci] = situs[0];
  }
  for (const z of situs) {
    const dir = join(OUT, 'situs', z, 'worker', aman(s.id));
    tulis(join(dir, 'pengaturan.json'), workerInfo[s.id]);
    // kode worker (bila API mengizinkan unduh)
    const r = await api(`/accounts/${ACC}/workers/scripts/${s.id}/content/v2`).catch(() => null);
    if (r?.ok) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'kode-worker.bin'), Buffer.from(await r.arrayBuffer())); }
  }
}
for (const z of zones) {
  const dir = join(OUT, 'situs', z.name);
  const bind = await api(`/zones/${z.id}/dns_records/export`);
  tulis(join(dir, 'dns.bind'), bind.ok ? await bind.text() : `; ekspor gagal HTTP ${bind.status}\n`);
  tulis(join(dir, 'dns.json'), await semua(`/zones/${z.id}/dns_records`, 500));
  tulis(join(dir, 'zona.json'), { name: z.name, status: z.status, plan: z.plan?.name, name_servers: z.name_servers, original_name_servers: z.original_name_servers, original_registrar: z.original_registrar, created_on: z.created_on });
  tulis(join(dir, 'rute-worker.json'), { rute: rute[z.name], custom_domain: wdom.filter((d) => zonaDari(d.hostname) === z.name) });
}

// ───────────── 3a. R2 lewat API S3 dengan token baca sementara ─────────────
const grup = (await json('/user/tokens/permission_groups')).result ?? [];
const baca = grup.find((g) => /Workers R2 Storage Read/i.test(g.name)) ?? grup.find((g) => /R2.*Read/i.test(g.name));
let token = null;
if (baca) {
  const t = await json('/user/tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: `cadangan-sementara-${Date.now()}`, policies: [{ effect: 'allow', resources: { [`com.cloudflare.api.account.${ACC}`]: '*' }, permission_groups: [{ id: baca.id }] }], expires_on: new Date(Date.now() + 6 * 3600_000).toISOString().replace(/\.\d+Z$/, 'Z') }) });
  token = t.success ? t.result : null;
  if (!token) log(`Token R2 sementara gagal dibuat: ${(t.errors ?? []).map((e) => e.message).join('; ')}`);
} else log('Grup izin "Workers R2 Storage Read" tidak ditemukan — R2 tidak dicadangkan');
try {
  if (token) {
    const env = { ...process.env, AWS_ACCESS_KEY_ID: token.id, AWS_SECRET_ACCESS_KEY: createHash('sha256').update(token.value).digest('hex'), AWS_DEFAULT_REGION: 'auto', AWS_EC2_METADATA_DISABLED: 'true' };
    const ep = `https://${ACC}.r2.cloudflarestorage.com`;
    execFileSync('aws', ['configure', 'set', 'default.s3.max_concurrent_requests', '64'], { env });
    await new Promise((s) => setTimeout(s, 5000)); // token baru perlu beberapa detik
    for (const b of buckets.sort()) {
      if (LEWATI_BUCKET.test(b)) { log(`R2 ${b}: dilewati (cache/build, bisa dibuat ulang)`); continue; }
      const situs = pemilikData[`r2:${b}`] ?? '_lainnya';
      const dir = join(OUT, 'situs', situs, 'r2', b);
      mkdirSync(dir, { recursive: true });
      try {
        execFileSync('aws', ['s3', 'sync', `s3://${b}`, dir, '--endpoint-url', ep, '--exclude', 'backup/*', '--only-show-errors'], { env, stdio: ['ignore', 'ignore', 'inherit'], timeout: 4 * 3600_000 });
        const n = Number(execFileSync('bash', ['-c', `find "${dir}" -type f | wc -l`]).toString().trim());
        log(`R2 ${b} → situs/${situs}/r2/${b}: ${n.toLocaleString('id-ID')} berkas`);
      } catch (e) { log(`R2 ${b}: GAGAL (${String(e.message).slice(0, 160)})`); }
    }
  }
} finally {
  if (token) { const d = await json(`/user/tokens/${token.id}`, { method: 'DELETE' }); log(`Token R2 sementara dihapus: ${d.success ? 'ya' : 'GAGAL — hapus manual di dash.cloudflare.com → My Profile → API Tokens'}`); }
}

// ───────────── 3b. D1: ekspor SQL resmi ─────────────
for (const d of d1s) {
  const situs = pemilikData[`d1:${d.uuid}`] ?? '_lainnya';
  const file = join(OUT, 'situs', situs, 'd1', `${aman(d.name)}.sql`);
  let ok = false;
  let bookmark;
  for (let i = 0; i < 120 && !ok; i += 1) {
    const j = await json(`/accounts/${ACC}/d1/database/${d.uuid}/export`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ output_format: 'polling', ...(bookmark ? { current_bookmark: bookmark } : {}) }) });
    const r = j.result ?? {};
    bookmark = r.at_bookmark ?? bookmark;
    if (r.status === 'complete' && r.result?.signed_url) {
      const f = await fetch(r.result.signed_url);
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, Buffer.from(await f.arrayBuffer()));
      ok = true;
    } else if (r.status === 'error' || !j.success) { log(`D1 ${d.name}: ekspor gagal (${r.error ?? (j.errors ?? []).map((e) => e.message).join('; ')})`); break; }
    else await new Promise((s) => setTimeout(s, 5000));
  }
  if (ok) log(`D1 ${d.name} → situs/${situs}/d1/${aman(d.name)}.sql`);
}

// ───────────── 3c. KV: daftar kunci saja (isinya cache & pembatas laju) ─────────────
for (const k of kvs) {
  const situs = pemilikData[`kv:${k.id}`] ?? '_lainnya';
  const keys = [];
  let cursor = '';
  for (let i = 0; i < 50; i += 1) {
    const j = await json(`/accounts/${ACC}/storage/kv/namespaces/${k.id}/keys?limit=1000${cursor ? `&cursor=${cursor}` : ''}`);
    keys.push(...(j.result ?? []).map((x) => x.name));
    cursor = j.result_info?.cursor;
    if (!cursor) break;
  }
  tulis(join(OUT, 'situs', situs, 'kv', `${aman(k.title)}.json`), { namespace: k.title, id: k.id, catatan: 'KV hanya cache & pembatas laju (aturan pemilik) — yang dicatat daftar kuncinya', jumlah_kunci_tercatat: keys.length, kunci: keys });
}

// ───────────── 4. BACA-SAYA ─────────────
const baris = [
  `CADANGAN AKUN CLOUDFLARE — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  '',
  `${zones.length} domain · ${scripts.length} worker · ${buckets.length} bucket R2 · ${d1s.length} database D1 · ${kvs.length} namespace KV`,
  '',
  'Susunan:',
  '  situs/<domain>/dns.bind         — DNS siap impor ke akun Cloudflare lain (Add site → DNS → Import)',
  '  situs/<domain>/dns.json, zona.json, rute-worker.json',
  '  situs/<domain>/worker/<nama>/   — pengaturan & binding (nama rahasia saja, nilainya tidak bisa dibaca API) + kode',
  '  situs/<domain>/r2/<bucket>/     — isi bucket R2 milik situs itu (tanpa folder salinan backup/)',
  '  situs/<domain>/d1/<db>.sql      — ekspor SQL database D1 warisan',
  '  situs/<domain>/kv/<ns>.json     — daftar kunci KV (cache)',
  '  situs/_lainnya/                 — data yang tidak terikat ke worker mana pun',
  '',
  'Worker per situs:',
  ...Object.entries(workerInfo).sort().map(([w, i]) => `  ${w.padEnd(22)} → ${i.situs.join(', ')}`),
  '',
  'Log:',
  ...catatan.map((c) => `  ${c}`),
];
tulis(join(OUT, 'BACA-SAYA.txt'), `${baris.join('\n')}\n`);
if (!existsSync(join(OUT, 'situs'))) throw new Error('tidak ada yang tercadang');
log('Cadangan selesai.');
