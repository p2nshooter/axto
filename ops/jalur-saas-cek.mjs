/**
 * CEK SAJA (tanpa mengubah apa pun) — persiapan „jalur SaaS“ setelah 1 Des 2026 ±13.00 UTC semua host jembatan menjawab
 * galat 1027 (jatah gratis Workers akun baru, 100.000 permintaan/hari, habis). Hanya permintaan GET ke API Cloudflare dan
 * permintaan uji ke situs:
 *  1. pemakaian Workers akun baru hari ini per worker (GraphQL) — memastikan penyebabnya;
 *  2. akun lama: apakah zona ZONA_SAAS (bawaan 1fr.fr) bisa memakai Cloudflare for SaaS (custom hostname), fallback origin,
 *     route yang ada;
 *  3. akun baru: custom domain yang dipegang worker `jembatan`;
 *  4. jawaban nyata beberapa host.
 * Pemindahan sungguhan (custom hostname + CNAME DNS-only, melepas jembatan) baru dibuat setelah pemilik setuju.
 */
import { writeFileSync } from 'node:fs';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const ZONA_SAAS = process.env.ZONA_SAAS || '1fr.fr';
const UJI = ['axto.io', 'www.axto.io', 'ulyah.com', 'xad.es', 'yapida.sch.id', 'luaja.com', 'zevok.de', 'dawo.es'];
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };

async function cf(akun, path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { ...init, headers: { 'X-Auth-Email': akun.email, 'X-Auth-Key': akun.key, 'content-type': 'application/json' } }).catch((e) => ({ text: async () => JSON.stringify({ success: false, errors: [{ message: e.message }] }) }));
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { success: false, errors: [{ message: t.slice(0, 200) }] }; }
}
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ') || 'tanpa pesan';

async function pemakaianWorkers(akun, nama) {
  const hari = new Date().toISOString().slice(0, 10);
  const q = 'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:50,filter:{date:$d},orderBy:[sum_requests_DESC]){sum{requests errors}dimensions{scriptName}}}}}';
  const j = await cf(akun, '/graphql', { method: 'POST', body: JSON.stringify({ query: q, variables: { a: akun.acc, d: hari } }) });
  if (j.errors?.length) { tulis(`- ${nama}: GraphQL ${j.errors[0].message}`); return; }
  const g = j.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [];
  const total = g.reduce((n, x) => n + Number(x.sum?.requests ?? 0), 0);
  tulis(`- ${nama}: ${total.toLocaleString('id-ID')} permintaan Workers hari ini (UTC) · ${g.slice(0, 8).map((x) => `${x.dimensions?.scriptName} ${Number(x.sum?.requests ?? 0).toLocaleString('id-ID')} (galat ${Number(x.sum?.errors ?? 0).toLocaleString('id-ID')})`).join(' · ')}`);
}

async function main() {
  tulis(`# Cek jalur SaaS (baca saja) — ${new Date().toISOString().slice(0, 16)} UTC`);
  tulis('\n## 1. Pemakaian Workers hari ini');
  await pemakaianWorkers(BARU, 'akun BARU (jatah gratis 100.000/hari)');
  await pemakaianWorkers(LAMA, 'akun LAMA (Workers Paid)');
  tulis(`\n## 2. Akun lama — zona ${ZONA_SAAS}`);
  const zl = (await cf(LAMA, `/zones?name=${ZONA_SAAS}&account.id=${LAMA.acc}`)).result?.[0];
  if (!zl) tulis(`- zona ${ZONA_SAAS} tidak ada di akun lama`);
  else {
    tulis(`- ${ZONA_SAAS}: ${zl.status} · paket ${zl.plan?.name ?? '?'}`);
    const ch = await cf(LAMA, `/zones/${zl.id}/custom_hostnames?per_page=5`);
    tulis(`- Cloudflare for SaaS: ${ch.success ? `TERSEDIA · custom hostname terpasang ${ch.result_info?.total_count ?? 0}` : `tidak tersedia (${galat(ch)})`}`);
    const fo = await cf(LAMA, `/zones/${zl.id}/custom_hostnames/fallback_origin`);
    tulis(`- fallback origin: ${fo.success ? `${fo.result?.origin ?? '-'} ${fo.result?.status ?? ''}` : galat(fo)}`);
    const rt = await cf(LAMA, `/zones/${zl.id}/workers/routes`);
    tulis(`- route Workers di zona: ${rt.success ? rt.result.map((r) => `${r.pattern}→${r.script ?? '-'}`).join(', ') || 'tidak ada' : galat(rt)}`);
  }
  const zonaLama = (await cf(LAMA, `/zones?account.id=${LAMA.acc}&per_page=100`)).result ?? [];
  tulis(`- semua zona akun lama (${zonaLama.length}): ${zonaLama.map((z) => `${z.name} ${z.status}`).join(', ')}`);
  tulis('\n## 3. Akun baru — custom domain worker');
  const dom = (await cf(BARU, `/accounts/${BARU.acc}/workers/domains?per_page=500`)).result ?? [];
  const per = {};
  for (const d of dom) per[d.service] = (per[d.service] ?? 0) + 1;
  tulis(`- ${dom.length} custom domain: ${Object.entries(per).map(([s, n]) => `${s} ${n}`).join(' · ')}`);
  const zonaBaru = (await cf(BARU, `/zones?account.id=${BARU.acc}&per_page=100`)).result ?? [];
  tulis(`- zona akun baru (${zonaBaru.length}): ${zonaBaru.map((z) => `${z.name} ${z.status} (${z.plan?.name ?? '?'})`).join(', ')}`);
  tulis('\n## 4. Jawaban nyata');
  for (const h of UJI) {
    const r = await fetch(`https://${h}/ads.txt`, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; axto-cek/1.0)' } }).catch((e) => ({ status: `galat ${e.message.slice(0, 50)}`, text: async () => '' }));
    const t = typeof r.text === 'function' ? (await r.text()).slice(0, 60).replace(/\s+/g, ' ') : '';
    tulis(`- ${h}/ads.txt: ${r.status} ${t}`);
  }
}

await main();
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
