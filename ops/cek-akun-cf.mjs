// Pemeriksa akun Cloudflare dari GitHub Actions (pemilik, 3 Des 2026: „Skrg axto.io sudah punya CF nya sendiri tanpa
// domain lain, api globalnya sudah sy tanam di repo CoinAxto dan axto“).
//
// Hanya MEMBACA. Untuk setiap set secret (CLOUDFLARE_* dan CF_LAMA_*): nama akun, zona (status, paket, nameserver),
// worker + domainnya, bucket R2, namespace KV, Pages, pemakaian Workers hari ini. Tidak pernah mencetak nilai kunci,
// email, atau ID akun utuh; kunci hanya dikirim ke api.cloudflare.com.
const SET = ['CLOUDFLARE', 'CF_LAMA'];
const v = (n) => String(process.env[n] ?? '').trim();
const samar = (s) => (s && s.length > 10 ? `${s.slice(0, 4)}…${s.slice(-4)}` : '?');
const tanpaEmail = (s) => String(s || '').replace(/[^\s@'"]+@[^\s@'"]+/g, '…@…');

console.log(`Email sama antar-set: ${v('CLOUDFLARE_EMAIL') !== '' && v('CLOUDFLARE_EMAIL') === v('CF_LAMA_EMAIL')}`);
console.log(`ID akun sama antar-set: ${v('CLOUDFLARE_ACCOUNT_ID') !== '' && v('CLOUDFLARE_ACCOUNT_ID') === v('CF_LAMA_ACCOUNT_ID')}`);

async function api(p, jalur, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${jalur}`, {
    ...init,
    headers: { 'X-Auth-Key': v(`${p}_API_KEY`), 'X-Auth-Email': v(`${p}_EMAIL`), 'content-type': 'application/json', ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.success !== false, status: r.status, j };
}

const hariIni = new Date().toISOString().slice(0, 10);
for (const p of SET) {
  console.log(`\n══ Set ${p}_*: kunci ${v(`${p}_API_KEY`) ? `ada (${v(`${p}_API_KEY`).length} karakter)` : 'KOSONG'}, email ${v(`${p}_EMAIL`) ? 'ada' : 'KOSONG'}, ID akun ${samar(v(`${p}_ACCOUNT_ID`))}`);
  if (!v(`${p}_API_KEY`)) continue;
  const u = await api(p, '/user');
  if (!u.ok) { console.log(`  /user gagal (${u.status}): ${tanpaEmail(u.j.errors?.[0]?.message)}`); continue; }
  const ak = await api(p, '/accounts?per_page=50');
  for (const a of ak.j.result || []) {
    const milik = a.id.toLowerCase() === v(`${p}_ACCOUNT_ID`).toLowerCase() ? '  ← ID akun secret ini' : '';
    console.log(`  Akun „${tanpaEmail(a.name)}“ id ${samar(a.id)}${milik}`);
    const z = await api(p, `/zones?account.id=${a.id}&per_page=50`);
    for (const zo of z.j.result || []) {
      console.log(`    zona ${zo.name}: status=${zo.status} paket=${zo.plan?.name} ns=${(zo.name_servers || []).join(',')}`);
    }
    if (!(z.j.result || []).length) console.log('    zona: (tidak ada)');
    const w = await api(p, `/accounts/${a.id}/workers/scripts`);
    console.log(`    worker (${(w.j.result || []).length}): ${(w.j.result || []).map((s) => s.id).join(', ') || '-'}`);
    const d = await api(p, `/accounts/${a.id}/workers/domains`);
    console.log(`    domain worker: ${(d.j.result || []).map((x) => `${x.hostname}→${x.service}`).join(', ') || '-'}`);
    const r2 = await api(p, `/accounts/${a.id}/r2/buckets`);
    console.log(`    R2: ${(r2.j.result?.buckets || []).map((b) => b.name).join(', ') || (r2.ok ? '-' : `belum aktif (${r2.status})`)}`);
    const kv = await api(p, `/accounts/${a.id}/storage/kv/namespaces?per_page=100`);
    console.log(`    KV: ${(kv.j.result || []).map((n) => `${n.title}`).join(', ') || '-'}`);
    const pg = await api(p, `/accounts/${a.id}/pages/projects`);
    console.log(`    Pages: ${(pg.j.result || []).map((x) => x.name).join(', ') || '-'}`);
    const q = `query($a:String!,$s:Time!,$t:Time!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:100,filter:{datetime_geq:$s,datetime_leq:$t}){sum{requests errors}dimensions{scriptName}}}}}`;
    const g = await api(p, '/graphql', {
      method: 'POST',
      body: JSON.stringify({ query: q, variables: { a: a.id, s: `${hariIni}T00:00:00Z`, t: new Date().toISOString() } }),
    });
    const baris = g.j.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive || [];
    const total = baris.reduce((s, b) => s + (b.sum?.requests || 0), 0);
    console.log(`    permintaan Workers hari ini (UTC): ${total}${g.j.errors ? ` (galat GraphQL: ${tanpaEmail(g.j.errors[0]?.message)})` : ''}`);
    for (const b of baris.sort((x, y) => y.sum.requests - x.sum.requests).slice(0, 8)) {
      console.log(`      ${b.dimensions.scriptName}: ${b.sum.requests} (galat ${b.sum.errors})`);
    }
  }
}
