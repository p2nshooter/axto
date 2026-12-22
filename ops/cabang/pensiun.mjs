/**
 * Retires what this account still holds of the branch websites whose zones moved to other Cloudflare accounts — owner,
 * 22 Dec 2026: „Mangkanya pastikan migrasi berhasil 100%, file lamanya hapus klo sudah d migrasi, cek lg aja“ and „Yg sudah
 * moved mah apus aja, berarti sweep udah pindah ke CF lain“.
 *
 * For every domain in PINDAH (ops/cabang/bangun.mjs), only when this account's zone for it is reported "moved" by
 * Cloudflare (its nameservers point to another account, so nothing here serves it) or is already gone:
 *  1. the old Pages project <axto-…>: its custom domains are removed, then the project with its old files (its deployments
 *     first when Cloudflare asks for that);
 *  2. the moved zone itself is deleted from this account (Cloudflare drops a moved zone after a week anyway).
 * A zone still active or pending here is never touched. Idempotent: what is already gone is reported and skipped. Logs show
 * domain and project names only, never an account id, a key or an address: paths carry the account as {akun}, filled in
 * only inside the request.
 *
 *   node ops/cabang/pensiun.mjs   (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL; LAMA = the old account's id)
 */
import { fileURLToPath } from 'node:url';
import { PINDAH, proyek } from './bangun.mjs';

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

/** Deletes a Pages project with its custom domains (and its deployments when Cloudflare asks); true when it is gone. */
async function hapusProyek(cf, p, log) {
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
  return Boolean(h.success || h.http === 404);
}

export async function pensiun({ daftar = PINDAH.map((d) => [d, proyek(d)]), cf, ambil = fetch, log = console.log } = {}) {
  let dihapus = 0, dilewati = 0, gagal = 0;
  for (const [d, p] of daftar) {
    const zr = await cf(`/zones?name=${d}&account.id={akun}`);
    if (!zr.success) { log(`::error::${d}: zona tidak terbaca (${zr.http}) — tidak diubah`); gagal += 1; continue; }
    const z = zr.result?.[0];
    if (z && z.status !== 'moved') { log(`::warning::${d}: zona di akun ini masih "${z.status}" — tidak dihapus`); dilewati += 1; continue; }

    // 1) the old Pages project and its files
    const pr = await cf(`/accounts/{akun}/pages/projects/${p}`);
    if (pr.success && pr.result) {
      if (await hapusProyek(cf, p, log)) { log(`${d}: proyek Pages lama ${p} dihapus beserta file lamanya`); dihapus += 1; }
      else { log(`::error::${d}: proyek ${p} gagal dihapus`); gagal += 1; continue; }
    } else if (pr.http === 404) log(`${d}: proyek ${p} sudah tidak ada`);
    else { log(`::error::${d}: proyek ${p} tidak terbaca (${pr.http}) — tidak diubah`); gagal += 1; continue; }

    // 2) the moved zone
    if (z) {
      const h = await cf(`/zones/${z.id}`, { method: 'DELETE' });
      if (h.success || h.http === 404) { log(`${d}: zona "moved" di akun ini dihapus`); dihapus += 1; }
      else { log(`::error::${d}: zona "moved" gagal dihapus: ${galat(h)}`); gagal += 1; }
    } else log(`${d}: zona sudah tidak ada di akun ini`);

    // where the domain answers now (another account serves it; information only)
    let s = 'tidak menjawab';
    try { s = String((await ambil(`https://${d}/`, { redirect: 'manual', signal: AbortSignal.timeout(15_000) })).status); } catch { /* information only */ }
    log(`  https://${d}/ → ${s} (dilayani akun Cloudflare lain)`);
  }
  log(`ringkasan: ${dihapus} dihapus · ${dilewati} dilewati · ${gagal} gagal`);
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
