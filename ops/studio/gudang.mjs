/**
 * Finds the studio's storage in the account without naming it anywhere: STUDIO_BUCKET when it is set, otherwise the
 * bucket that already holds the museum catalogue (museum/katalog.json). The name is never logged.
 */
export async function cariGudang({ acc, email, key }) {
  if (process.env.STUDIO_BUCKET) return process.env.STUDIO_BUCKET;
  if (!acc || !email || !key) return '';
  const h = { 'X-Auth-Email': email, 'X-Auth-Key': key };
  const api = `https://api.cloudflare.com/client/v4/accounts/${acc}/r2/buckets`;
  const r = await fetch(`${api}?per_page=100`, { headers: h, signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null);
  for (const b of r?.result?.buckets ?? []) {
    const o = await fetch(`${api}/${b.name}/objects?prefix=${encodeURIComponent('museum/katalog.json')}&per_page=1`, { headers: h, signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null);
    const isi = Array.isArray(o?.result) ? o.result : o?.result?.objects ?? [];
    if (isi.some((x) => x.key === 'museum/katalog.json')) return b.name;
  }
  return '';
}
