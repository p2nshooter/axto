/**
 * Retires the old Pages projects of the branch websites that moved to the th repository — owner, 22 Dec 2026: „Mangkanya
 * pastikan migrasi berhasil 100%, file lamanya hapus klo sudah d migrasi, cek lg aja“.
 *
 * For every moved domain (PINDAH_TH in ops/cabang/bangun.mjs), in this order, and only while each check passes:
 *  1. the domain answers from the th Worker (https://<domain>/api/sehat gives {"situs":"<domain>"}) and www.<domain> still
 *     redirects to it; otherwise nothing of that domain is touched;
 *  2. a www record still pointing at the old project (<project>.pages.dev) becomes the redirect-only AAAA 100:: (proxied):
 *     the zone's Single Redirect answers www before any origin, so www keeps working without the old project;
 *  3. the old project's custom domains are removed, then the project with its old files (its deployments first when
 *     Cloudflare asks for that);
 *  4. the domain and its www are checked again from outside.
 * Idempotent: a project already gone is reported and skipped. Logs show domain and project names only, never an account id,
 * a key or an address: Cloudflare paths carry the account as {akun}, filled in only inside the request.
 *
 *   node ops/cabang/pensiun.mjs   (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL; LAMA = the old account's id)
 */
import { fileURLToPath } from 'node:url';
import { PINDAH_TH, proyek } from './bangun.mjs';

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ')
  .replace(/[^\s@'"]+@[^\s@'"]+/g, '…@…').replace(/\b[0-9a-f]{32}\b/gi, '…');

/** Cloudflare API with the account as {akun} in every path. */
export function klienCf({ acc, key, email }, ambil = fetch) {
  return async (jalur, init = {}) => {
    const r = await ambil(`https://api.cloudflare.com/client/v4${jalur.replaceAll('{akun}', acc)}`, {
      ...init,
      headers: { 'X-Auth-Email': email, 'X-Auth-Key': key, ...(typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}) },
    });
    const t = await r.text();
    try { return { http: r.status, ...JSON.parse(t) }; } catch { return { http: r.status, success: false, errors: [{ message: t.slice(0, 160) }] }; }
  };
}

/** The domain is served by the th Worker. */
export async function dariWorkerTh(d, ambil = fetch) {
  try {
    const r = await ambil(`https://${d}/api/sehat?t=${Date.now()}`, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15_000) });
    if (r.status !== 200) return false;
    return (await r.json())?.situs === d;
  } catch {
    return false;
  }
}

/** www.<domain> answers with a 301 to the same path on the apex. */
export async function wwwDialihkan(d, ambil = fetch) {
  try {
    const r = await ambil(`https://www.${d}/pensiun-uji?x=1`, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
    return r.status === 301 && String(r.headers.get('location') ?? '').startsWith(`https://${d}/`);
  } catch {
    return false;
  }
}

export async function pensiun({ daftar = PINDAH_TH.map((d) => [d, proyek(d)]), cf, ambil = fetch, log = console.log, jeda = tunggu } = {}) {
  let dihapus = 0, dilewati = 0, gagal = 0;
  for (const [d, p] of daftar) {
    // 1) the new home must already be complete
    if (!(await dariWorkerTh(d, ambil))) { log(`::warning::${d}: belum menjawab dari Worker th — proyek ${p} TIDAK dihapus`); dilewati += 1; continue; }
    if (!(await wwwDialihkan(d, ambil))) { log(`::warning::${d}: www belum dialihkan ke ${d} — proyek ${p} TIDAK dihapus`); dilewati += 1; continue; }
    const z = (await cf(`/zones?name=${d}&account.id={akun}`)).result?.[0];
    if (!z) { log(`::warning::${d}: zona tidak ada di akun ini — proyek ${p} TIDAK dihapus`); dilewati += 1; continue; }
    const pr = await cf(`/accounts/{akun}/pages/projects/${p}`);
    const ada = Boolean(pr.success && pr.result);
    if (!ada && pr.http !== 404) { log(`::error::${d}: proyek ${p} tidak terbaca (${pr.http}) — tidak diubah`); gagal += 1; continue; }
    const lama = new Set([String(pr.result?.subdomain || '').toLowerCase(), `${p}.pages.dev`].filter(Boolean));

    // 2) www without the old project
    const rec = (await cf(`/zones/${z.id}/dns_records?name=www.${d}&per_page=100`)).result ?? [];
    const keLama = rec.filter((r) => r.type === 'CNAME' && lama.has(String(r.content).toLowerCase()));
    let wwwGagal = false;
    for (const r of keLama) {
      const x = await cf(`/zones/${z.id}/dns_records/${r.id}`, { method: 'DELETE' });
      log(`  www.${d}: CNAME ke proyek lama dihapus: ${x.success ? 'ok' : `GAGAL ${galat(x)}`}`);
      if (!x.success) wwwGagal = true;
    }
    if (!wwwGagal && !rec.some((r) => ['A', 'AAAA', 'CNAME'].includes(r.type) && !keLama.includes(r))) {
      const c = await cf(`/zones/${z.id}/dns_records`, { method: 'POST', body: JSON.stringify({ type: 'AAAA', name: `www.${d}`, content: '100::', proxied: true, ttl: 1, comment: `www.${d} → ${d} (pengalihan saja)` }) });
      log(`  www.${d}: AAAA 100:: (pengalihan saja): ${c.success ? 'ok' : `GAGAL ${galat(c)}`}`);
      if (!c.success) wwwGagal = true;
    }
    if (wwwGagal) { log(`::error::${d}: www belum aman tanpa proyek lama — proyek ${p} TIDAK dihapus`); gagal += 1; continue; }

    // 3) the old project: its custom domains, then the project with its files
    if (!ada) log(`${d}: proyek ${p} sudah tidak ada`);
    else {
      const dom = (await cf(`/accounts/{akun}/pages/projects/${p}/domains`)).result ?? [];
      for (const x of dom) {
        const r = await cf(`/accounts/{akun}/pages/projects/${p}/domains/${x.name}`, { method: 'DELETE' });
        log(`  lepas domain Pages ${x.name}: ${r.success || r.http === 404 ? 'ok' : `GAGAL ${galat(r)}`}`);
      }
      let h = await cf(`/accounts/{akun}/pages/projects/${p}`, { method: 'DELETE' });
      if (!h.success && h.http !== 404) {
        log(`  ${p}: dihapus setelah deployment-nya (${galat(h)})`);
        for (let i = 0; i < 20; i += 1) {
          const dep = (await cf(`/accounts/{akun}/pages/projects/${p}/deployments?per_page=25`)).result ?? [];
          if (!dep.length) break;
          for (const x of dep) await cf(`/accounts/{akun}/pages/projects/${p}/deployments/${x.id}?force=true`, { method: 'DELETE' });
        }
        h = await cf(`/accounts/{akun}/pages/projects/${p}`, { method: 'DELETE' });
      }
      if (h.success || h.http === 404) { log(`${d}: proyek Pages lama ${p} dihapus beserta file lamanya`); dihapus += 1; }
      else { log(`::error::${d}: proyek ${p} gagal dihapus: ${galat(h)}`); gagal += 1; }
    }

    // 4) from outside again
    let ok = false;
    for (let i = 0; i < 12 && !ok; i += 1) {
      ok = (await dariWorkerTh(d, ambil)) && (await wwwDialihkan(d, ambil));
      if (!ok) await jeda(10_000);
    }
    log(`${d}: ${ok ? 'tetap hidup dari Worker th, www dialihkan ke apex' : 'TIDAK menjawab seperti seharusnya'}`);
    if (!ok) { log(`::error::${d}: periksa domain ini`); gagal += 1; }
  }
  log(`ringkasan: ${dihapus} proyek lama dihapus · ${dilewati} dilewati · ${gagal} gagal`);
  return { dihapus, dilewati, gagal };
}

async function utama() {
  const akun = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
  if (!akun.acc || !akun.key || !akun.email) throw new Error('secret Cloudflare belum lengkap');
  if (process.env.LAMA && process.env.LAMA === akun.acc) throw new Error('akun Cloudflare lama tidak pernah disentuh');
  const { gagal } = await pensiun({ cf: klienCf(akun) });
  if (gagal) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  utama().catch((e) => { console.error(`Gagal: ${e?.message ?? e}`); process.exit(1); });
}
