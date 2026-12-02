/**
 * Kunci layanan pemilik yang TERKUNCI di vault R2 (pemilik, 2 Des 2026: „save key nya di R2, dan lock, karena nanti kita mau
 * migrasi CF, ambil dan sambung ke situ IPFS dari situ“). Berkas `private/kunci-*.json.enc` (RSA-4096) dibuka saluran privat
 * lalu disegel ulang AES-256-GCM di `axto-vault-data/kunci/<nama>` (ops/private-bundle.mjs). Di sini dibuka HANYA di
 * memori runner GitHub; setiap nilai didaftarkan `::add-mask::` agar tidak pernah tampil di log.
 * Kunci sandi = HMAC-SHA256(Global API Key akun Cloudflare lama, "axto:BUNDLE_KEY") — sama dengan saluran privat.
 */
import { createHmac, createDecipheriv } from 'node:crypto';

export function bukaSegel(teks, cfKey) {
  const j = JSON.parse(teks);
  const k = createHmac('sha256', cfKey).update('axto:BUNDLE_KEY').digest();
  const d = createDecipheriv('aes-256-gcm', k, Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]).toString('utf8'));
}

/** Sembunyikan setiap string bernilai di log GitHub Actions (rekursif). */
export function samarkan(obj, tulis = (s) => process.stdout.write(`${s}\n`)) {
  const jalan = (v) => {
    if (typeof v === 'string' && v.length >= 8 && !/\s/.test(v)) tulis(`::add-mask::${v}`);
    else if (v && typeof v === 'object') Object.values(v).forEach(jalan);
  };
  if (process.env.GITHUB_ACTIONS === 'true') jalan(obj);
}

/** Baca & buka satu berkas kunci dari vault R2 akun lama. null bila belum ada / tidak bisa dibuka. */
export async function bukaKunciVault(nama, env = process.env, f = fetch) {
  const acc = env.CF_LAMA_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
  const email = env.CF_LAMA_EMAIL || env.CLOUDFLARE_EMAIL;
  const key = env.CF_LAMA_API_KEY || env.CLOUDFLARE_API_KEY;
  if (!acc || !email || !key || !/^kunci-[a-z0-9._-]+$/.test(nama)) return null;
  const r = await f(`https://api.cloudflare.com/client/v4/accounts/${acc}/r2/buckets/axto-vault-data/objects/${encodeURIComponent(`kunci/${nama}`)}`, { headers: { 'X-Auth-Email': email, 'X-Auth-Key': key }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
  if (!r?.ok) return null;
  try {
    const isi = bukaSegel(await r.text(), key);
    samarkan(isi);
    return isi;
  } catch {
    return null;
  }
}
