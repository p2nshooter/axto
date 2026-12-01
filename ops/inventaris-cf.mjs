/**
 * Inventaris akun Cloudflare (BACA SAJA): semua domain (zona), status, nameserver, registrar, catatan DNS, rute & custom
 * domain Worker, daftar Worker, bucket R2, database D1, namespace KV, proyek Pages, domain Registrar.
 * Pemilik, 1 Des 2026: „Backup semua database yg ada di CF semua domain … catat jg nama2 workernya dan DNS“ · „Coba ada brp
 * domain di dalam situ kirim make file txt“. Hasil: inventaris-cf.txt (dicetak ke log & diunggah sebagai artefak).
 */
import { writeFileSync } from 'node:fs';

const H = { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL ?? '', 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY ?? '' };
const ACC = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
const API = 'https://api.cloudflare.com/client/v4';
const out = [];
const tulis = (s = '') => { out.push(s); };

async function semua(path, per = 50) {
  const hasil = [];
  for (let page = 1; page < 200; page += 1) {
    const sep = path.includes('?') ? '&' : '?';
    const r = await fetch(`${API}${path}${sep}per_page=${per}&page=${page}`, { headers: H });
    const j = await r.json().catch(() => ({}));
    if (!j.success) return { galat: (j.errors ?? []).map((e) => e.message).join('; ') || `HTTP ${r.status}`, hasil };
    const rows = Array.isArray(j.result) ? j.result : (j.result?.buckets ?? j.result?.items ?? []);
    hasil.push(...rows);
    const info = j.result_info;
    if (!info || !info.total_pages || page >= info.total_pages || rows.length < per) break;
  }
  return { hasil };
}
async function satu(path) {
  const r = await fetch(`${API}${path}`, { headers: H });
  const j = await r.json().catch(() => ({}));
  return j.success ? { hasil: j.result } : { galat: (j.errors ?? []).map((e) => e.message).join('; ') || `HTTP ${r.status}` };
}

const tgl = new Date().toISOString().slice(0, 16).replace('T', ' ');
tulis(`INVENTARIS AKUN CLOUDFLARE — ${tgl} UTC (dibaca langsung dari API Cloudflare, baca saja)`);
tulis('='.repeat(100));

const zones = await semua('/zones', 50);
const reg = await semua(`/accounts/${ACC}/registrar/domains`, 50);
const regSet = new Set((reg.hasil ?? []).map((d) => d.name ?? d.id));
const wdom = await semua(`/accounts/${ACC}/workers/domains`, 100);
const scripts = await semua(`/accounts/${ACC}/workers/scripts`, 100);
const r2 = await satu(`/accounts/${ACC}/r2/buckets?per_page=1000`);
const d1 = await semua(`/accounts/${ACC}/d1/database`, 100);
const kv = await semua(`/accounts/${ACC}/storage/kv/namespaces`, 100);
const pages = await semua(`/accounts/${ACC}/pages/projects`, 10);

const zs = (zones.hasil ?? []).sort((a, b) => a.name.localeCompare(b.name));
tulis(`\nJUMLAH DOMAIN (zona) DI AKUN: ${zs.length}${zones.galat ? `  [galat: ${zones.galat}]` : ''}`);
tulis(`Domain terdaftar di Cloudflare Registrar: ${regSet.size}${reg.galat ? `  [tidak terbaca: ${reg.galat}]` : ''}`);
tulis('');
zs.forEach((z, i) => tulis(`${String(i + 1).padStart(3)}. ${z.name.padEnd(34)} status: ${String(z.status).padEnd(8)} paket: ${z.plan?.name ?? '-'}${regSet.has(z.name) ? ' · Registrar: Cloudflare' : (z.original_registrar ? ` · registrar: ${z.original_registrar}` : '')}`));

tulis(`\nWORKER (${(scripts.hasil ?? []).length})${scripts.galat ? ` [galat: ${scripts.galat}]` : ''}`);
for (const s of (scripts.hasil ?? []).sort((a, b) => a.id.localeCompare(b.id))) tulis(`- ${s.id}  (diubah ${String(s.modified_on ?? '').slice(0, 10)})`);
tulis(`\nCUSTOM DOMAIN WORKER (${(wdom.hasil ?? []).length})${wdom.galat ? ` [galat: ${wdom.galat}]` : ''}`);
for (const d of (wdom.hasil ?? []).sort((a, b) => a.hostname.localeCompare(b.hostname))) tulis(`- ${d.hostname} → worker ${d.service} (${d.environment ?? 'production'})`);

const buckets = r2.hasil?.buckets ?? r2.hasil ?? [];
tulis(`\nBUCKET R2 (${Array.isArray(buckets) ? buckets.length : 0})${r2.galat ? ` [galat: ${r2.galat}]` : ''}`);
for (const b of (Array.isArray(buckets) ? buckets : []).sort((a, b2) => a.name.localeCompare(b2.name))) tulis(`- ${b.name}  (dibuat ${String(b.creation_date ?? '').slice(0, 10)}${b.location ? `, lokasi ${b.location}` : ''})`);
tulis(`\nDATABASE D1 (${(d1.hasil ?? []).length}) — warisan; aturan pemilik: data baru hanya R2${d1.galat ? ` [galat: ${d1.galat}]` : ''}`);
for (const d of d1.hasil ?? []) tulis(`- ${d.name}  (uuid ${d.uuid}, ${d.num_tables ?? '?'} tabel, ${d.file_size ? `${(d.file_size / 1e6).toFixed(1)} MB` : 'ukuran ?'})`);
tulis(`\nNAMESPACE KV (${(kv.hasil ?? []).length}) — cache & pembatas laju saja${kv.galat ? ` [galat: ${kv.galat}]` : ''}`);
for (const k of (kv.hasil ?? []).sort((a, b) => a.title.localeCompare(b.title))) tulis(`- ${k.title}  (id ${k.id})`);
tulis(`\nPROYEK PAGES (${(pages.hasil ?? []).length})${pages.galat ? ` [galat: ${pages.galat}]` : ''}`);
for (const p of pages.hasil ?? []) tulis(`- ${p.name} → ${(p.domains ?? []).join(', ')}`);

tulis(`\n${'='.repeat(100)}\nRINCIAN PER DOMAIN (nameserver, catatan DNS, rute Worker)`);
for (const z of zs) {
  tulis(`\n### ${z.name}  [${z.status}]`);
  tulis(`Nameserver Cloudflare: ${(z.name_servers ?? []).join(', ')}`);
  if (z.original_name_servers?.length) tulis(`Nameserver asal: ${z.original_name_servers.join(', ')}`);
  const routes = await semua(`/zones/${z.id}/workers/routes`, 100);
  const custom = (wdom.hasil ?? []).filter((d) => d.zone_name === z.name || d.hostname === z.name || d.hostname.endsWith(`.${z.name}`));
  if (routes.hasil?.length || custom.length) {
    tulis('Worker:');
    for (const r of routes.hasil ?? []) tulis(`  - rute ${r.pattern} → ${r.script ?? '(tanpa worker)'}`);
    for (const d of custom) tulis(`  - custom domain ${d.hostname} → ${d.service}`);
  }
  const dns = await semua(`/zones/${z.id}/dns_records`, 500);
  tulis(`DNS (${(dns.hasil ?? []).length} catatan)${dns.galat ? ` [galat: ${dns.galat}]` : ''}:`);
  for (const r of (dns.hasil ?? []).sort((a, b) => (a.type + a.name).localeCompare(b.type + b.name))) {
    const isi = String(r.content ?? '').replace(/\s+/g, ' ');
    tulis(`  ${r.type.padEnd(6)} ${r.name.padEnd(40)} ${isi.length > 90 ? `${isi.slice(0, 90)}…` : isi}${r.proxied ? '  [proxied]' : ''}${r.priority != null ? `  prio ${r.priority}` : ''}`);
  }
}
const teks = `${out.join('\n')}\n`;
writeFileSync('inventaris-cf.txt', teks);
console.log(teks);
