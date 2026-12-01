/**
 * Pemakaian NYATA Workers per worker, 24 jam & 30 hari terakhir (BACA SAJA) — pemilik, 1 Des 2026: „$5 itu dapetnya
 * 25Milyar bukan 10jt“. GraphQL workersInvocationsAdaptive; AKUN=lama|baru. Tidak ada yang diubah.
 */
const L = process.env.AKUN === 'baru';
const A = L ? { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL } : { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const iso = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 19) + 'Z';
async function q(since) {
  const query = `query($a:String!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:100,filter:{datetime_geq:$s,datetime_leq:$u},orderBy:[sum_requests_DESC]){sum{requests errors}dimensions{scriptName}}}}}`;
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { a: A.acc, s: since, u: iso(0) } }) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors.map((e) => e.message).join('; '));
  return j.data.viewer.accounts[0].workersInvocationsAdaptive;
}
const sub = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/subscriptions`, { headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key } }).then((r) => r.json()).catch(() => ({}));
console.log(`akun ${L ? 'baru' : 'lama'} · langganan: ${(sub.result ?? []).map((s) => `${s.rate_plan?.public_name ?? s.rate_plan?.id} ${s.price ?? ''}${s.currency ?? ''}/${s.frequency ?? ''}`).join(' · ') || '-'}`);
for (const [nama, hari] of [['24 jam', 1], ['7 hari', 7], ['30 hari', 30]]) {
  try {
    const rows = await q(iso(hari));
    const tot = rows.reduce((n, r) => n + r.sum.requests, 0);
    console.log(`\n${nama}: total ${tot.toLocaleString('id-ID')} permintaan`);
    for (const r of rows.slice(0, 12)) console.log(`  ${r.dimensions.scriptName}: ${r.sum.requests.toLocaleString('id-ID')}`);
  } catch (e) { console.log(`${nama}: ${e.message}`); }
}
