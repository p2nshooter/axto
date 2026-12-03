// Pemeriksa akun Cloudflare dari GitHub Actions (pemilik, 3 Des 2026: „Skrg axto.io sudah punya CF nya sendiri tanpa
// domain lain, api globalnya sudah sy tanam di repo CoinAxto dan axto“).
//
// Hanya MEMBACA. Mencetak: nama secret (tanpa nilai), lalu untuk setiap pasangan Global API Key + email Cloudflare yang
// sah: nama akun, zona (status, paket, nameserver), worker, bucket R2, namespace KV, dan pemakaian Workers hari ini.
// Tidak pernah mencetak nilai rahasia, email, atau ID akun utuh. Hanya secret bernama CF/CLOUDFLARE yang dikirim, dan
// hanya ke api.cloudflare.com.
const semua = JSON.parse(process.env.SEMUA_RAHASIA || '{}');
const nama = Object.keys(semua).filter((n) => n !== 'github_token').sort();
console.log(`Nama secret di repo ini (${nama.length}): ${nama.join(', ')}`);

const nilai = (n) => String(semua[n] ?? '').trim();
const cf = nama.filter((n) => /CF|CLOUDFLARE/i.test(n));
const kunciGlobal = cf.filter((n) => /^[0-9a-f]{37}$/i.test(nilai(n)));
const email = cf.filter((n) => nilai(n).includes('@'));
const idAkun = cf.filter((n) => /^[0-9a-f]{32}$/i.test(nilai(n)));
const token = cf.filter((n) => /^[A-Za-z0-9_-]{40,}$/.test(nilai(n)) && !kunciGlobal.includes(n));
console.log(`Kunci global: ${kunciGlobal.join(', ') || '-'}`);
console.log(`Email: ${email.join(', ') || '-'}`);
console.log(`ID akun: ${idAkun.join(', ') || '-'}`);
console.log(`Token API: ${token.join(', ') || '-'}`);

const samar = (s) => (s && s.length > 10 ? `${s.slice(0, 4)}…${s.slice(-4)}` : '?');
const tanpaEmail = (s) => String(s || '').replace(/[^\s@'"]+@[^\s@'"]+/g, '…@…');

async function api(k, e, jalur, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${jalur}`, {
    ...init,
    headers: { 'X-Auth-Key': nilai(k), 'X-Auth-Email': nilai(e), 'content-type': 'application/json', ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.success !== false, status: r.status, j };
}

const hariIni = new Date().toISOString().slice(0, 10);
const sudah = new Set();
for (const k of kunciGlobal) {
  for (const e of email) {
    const u = await api(k, e, '/user');
    if (!u.ok) continue;
    console.log(`\n══ Pasangan sah: ${k} + ${e}`);
    const ak = await api(k, e, '/accounts?per_page=50');
    for (const a of ak.j.result || []) {
      const cocok = idAkun.filter((n) => nilai(n).toLowerCase() === a.id.toLowerCase());
      console.log(`  Akun „${tanpaEmail(a.name)}“ id ${samar(a.id)} · secret ID yang cocok: ${cocok.join(', ') || '-'}`);
      if (sudah.has(a.id)) { console.log('    (sudah dirinci di atas)'); continue; }
      sudah.add(a.id);
      const z = await api(k, e, `/zones?account.id=${a.id}&per_page=50`);
      for (const zo of z.j.result || []) {
        console.log(`    zona ${zo.name}: status=${zo.status} paket=${zo.plan?.name} ns=${(zo.name_servers || []).join(',')} ns_asli=${(zo.original_name_servers || []).join(',')}`);
      }
      if (!(z.j.result || []).length) console.log('    zona: (tidak ada)');
      const w = await api(k, e, `/accounts/${a.id}/workers/scripts`);
      console.log(`    worker (${(w.j.result || []).length}): ${(w.j.result || []).map((s) => s.id).join(', ') || '-'}`);
      const d = await api(k, e, `/accounts/${a.id}/workers/domains`);
      console.log(`    domain worker: ${(d.j.result || []).map((x) => `${x.hostname}→${x.service}`).join(', ') || '-'}`);
      const sub = await api(k, e, `/accounts/${a.id}/workers/subdomain`);
      console.log(`    subdomain workers.dev: ${sub.j.result?.subdomain ? 'ada' : '-'}`);
      const r2 = await api(k, e, `/accounts/${a.id}/r2/buckets`);
      console.log(`    R2: ${(r2.j.result?.buckets || []).map((b) => b.name).join(', ') || (r2.ok ? '-' : `belum aktif (${r2.status})`)}`);
      const kv = await api(k, e, `/accounts/${a.id}/storage/kv/namespaces?per_page=100`);
      console.log(`    KV: ${(kv.j.result || []).map((n) => n.title).join(', ') || '-'}`);
      const pg = await api(k, e, `/accounts/${a.id}/pages/projects`);
      console.log(`    Pages: ${(pg.j.result || []).map((p) => p.name).join(', ') || '-'}`);
      const q = `query($a:String!,$s:Time!,$t:Time!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:100,filter:{datetime_geq:$s,datetime_leq:$t}){sum{requests errors}dimensions{scriptName}}}}}`;
      const g = await api(k, e, '/graphql', {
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
}
if (!sudah.size) console.log('\nTidak ada pasangan Global API Key + email Cloudflare yang sah.');
