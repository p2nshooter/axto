/**
 * Rincian pemakaian berbayar Cloudflare 30 hari terakhir (pemilik, 1 Des 2026: tagihan $225,56 — „Waduh ternyata berbayar“).
 * Baca saja: GraphQL Analytics (Workers AI per model, R2, Workers) + riwayat tagihan bila tersedia. Tidak mengubah apa pun.
 */
import { writeFileSync } from 'node:fs';

const H = { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL ?? '', 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY ?? '', 'content-type': 'application/json' };
const ACC = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const hari = (d) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);

async function gql(query, variables) {
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: H, body: JSON.stringify({ query, variables }) });
  const j = await r.json().catch(() => ({}));
  if (j.errors?.length) return { galat: j.errors.map((e) => e.message).join('; ').slice(0, 300) };
  return j.data?.viewer?.accounts?.[0] ?? {};
}

tulis('# Pemakaian Cloudflare 30 hari terakhir (data asli Cloudflare)');
const v = { acc: ACC, from: hari(30), to: hari(-1) };

// Workers AI per model (neuron; $0,011 per 1.000 neuron di atas 10.000 gratis/hari)
const ai = await gql(`query($acc:String!,$from:Date!,$to:Date!){viewer{accounts(filter:{accountTag:$acc}){
  aiInferenceAdaptiveGroups(limit:100, filter:{date_geq:$from, date_leq:$to}, orderBy:[sum_totalNeurons_DESC]){ sum{ totalNeurons } count dimensions{ modelId } } }}}`, v);
if (ai.galat) tulis(`- Workers AI: tidak terbaca (${ai.galat})`);
else {
  let total = 0;
  tulis('\n## Workers AI per model');
  for (const g of ai.aiInferenceAdaptiveGroups ?? []) {
    const n = Number(g.sum?.totalNeurons ?? 0); total += n;
    tulis(`- ${g.dimensions?.modelId}: ${Math.round(n).toLocaleString('id-ID')} neuron · ${g.count} panggilan · ±$${(n / 1000 * 0.011).toFixed(2)}`);
  }
  tulis(`- TOTAL: ${Math.round(total).toLocaleString('id-ID')} neuron · ±$${Math.max(0, (total - 300_000) / 1000 * 0.011).toFixed(2)} di atas kuota gratis (10.000/hari)`);
}
// per hari (untuk melihat kapan melonjak)
const aiHari = await gql(`query($acc:String!,$from:Date!,$to:Date!){viewer{accounts(filter:{accountTag:$acc}){
  aiInferenceAdaptiveGroups(limit:40, filter:{date_geq:$from, date_leq:$to}, orderBy:[date_ASC]){ sum{ totalNeurons } dimensions{ date } } }}}`, v);
if (!aiHari.galat) {
  tulis('\n## Workers AI per hari');
  for (const g of aiHari.aiInferenceAdaptiveGroups ?? []) tulis(`- ${g.dimensions?.date}: ${Math.round(Number(g.sum?.totalNeurons ?? 0)).toLocaleString('id-ID')} neuron`);
}

// R2: penyimpanan & operasi
const r2 = await gql(`query($acc:String!,$from:Date!,$to:Date!){viewer{accounts(filter:{accountTag:$acc}){
  r2StorageAdaptiveGroups(limit:50, filter:{date_geq:$from, date_leq:$to}, orderBy:[max_payloadSize_DESC]){ max{ payloadSize objectCount } dimensions{ bucketName } }
  r2OperationsAdaptiveGroups(limit:100, filter:{date_geq:$from, date_leq:$to}){ sum{ requests } dimensions{ actionType bucketName } } }}}`, v);
if (r2.galat) tulis(`- R2: tidak terbaca (${r2.galat})`);
else {
  tulis('\n## R2');
  const seen = new Set();
  for (const g of r2.r2StorageAdaptiveGroups ?? []) { const b = g.dimensions?.bucketName; if (seen.has(b)) continue; seen.add(b); tulis(`- ${b}: ${(Number(g.max?.payloadSize ?? 0) / 1e9).toFixed(2)} GB · ${Number(g.max?.objectCount ?? 0).toLocaleString('id-ID')} objek`); }
  const kelasA = new Set(['ListBuckets', 'PutBucket', 'ListObjects', 'PutObject', 'CopyObject', 'CompleteMultipartUpload', 'CreateMultipartUpload', 'UploadPart', 'UploadPartCopy', 'PutBucketEncryption', 'ListMultipartUploads', 'PutBucketCors', 'PutBucketLifecycleConfiguration', 'ListParts', 'PutBucketStorageClass', 'LifecycleStorageTierTransition']);
  let a = 0; let b = 0;
  for (const g of r2.r2OperationsAdaptiveGroups ?? []) { const n = Number(g.sum?.requests ?? 0); if (kelasA.has(g.dimensions?.actionType)) a += n; else b += n; }
  tulis(`- operasi kelas A: ${a.toLocaleString('id-ID')} (gratis 1 jt/bln, lalu $4,50/jt) · kelas B: ${b.toLocaleString('id-ID')} (gratis 10 jt/bln, lalu $0,36/jt)`);
}

// Workers: permintaan per skrip
const w = await gql(`query($acc:String!,$from:Date!,$to:Date!){viewer{accounts(filter:{accountTag:$acc}){
  workersInvocationsAdaptive(limit:50, filter:{date_geq:$from, date_leq:$to}){ sum{ requests } dimensions{ scriptName } } }}}`, v);
if (w.galat) tulis(`- Workers: tidak terbaca (${w.galat})`);
else {
  tulis('\n## Workers (permintaan)');
  const per = {};
  for (const g of w.workersInvocationsAdaptive ?? []) per[g.dimensions?.scriptName] = (per[g.dimensions?.scriptName] ?? 0) + Number(g.sum?.requests ?? 0);
  for (const [s, n] of Object.entries(per).sort((x, y) => y[1] - x[1])) tulis(`- ${s}: ${n.toLocaleString('id-ID')}`);
}

// riwayat tagihan (bila API mengizinkan)
const bh = await fetch('https://api.cloudflare.com/client/v4/user/billing/history?per_page=20&order=occurred_at&direction=desc', { headers: H }).then((r) => r.json()).catch(() => null);
if (bh?.success) {
  tulis('\n## Riwayat tagihan');
  for (const t of bh.result ?? []) tulis(`- ${String(t.occurred_at).slice(0, 10)} · ${t.type} · ${t.action} · ${t.description} · ${t.amount} ${t.currency}`);
} else tulis(`\n- Riwayat tagihan: tidak terbaca lewat API (${bh?.errors?.[0]?.message ?? 'ditolak'}) — lihat di dash.cloudflare.com → Billing.`);

if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
