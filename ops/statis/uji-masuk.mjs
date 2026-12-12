// Temporary, read-only check of the live sign-in path (never merged). Prints only route, status and reason codes.
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
const req = createRequire(new URL('../../worker/package.json', import.meta.url));
const { secp256k1 } = req('@noble/curves/secp256k1');
const { keccak_256 } = req('@noble/hashes/sha3');
const B = 'https://axto.io';
const hex = (u) => Buffer.from(u).toString('hex');
async function coba(nama, jalur, body) {
  const t0 = Date.now();
  const r = await fetch(B + jalur, { method: body ? 'POST' : 'GET', headers: { 'user-agent': 'axto-uji/1', ...(body ? { 'content-type': 'application/json', origin: B } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual', signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch {}
  console.log(`${nama}: ${r.status} ${j ? `ok=${j.ok}${j.alasan ? ` alasan=${j.alasan}` : ''}` : `bukan JSON: ${t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 90)}`} (${Date.now() - t0} ms)`);
  return j;
}
const kunci = secp256k1.utils.randomPrivateKey();
const alamat = `0x${hex(keccak_256(secp256k1.getPublicKey(kunci, false).slice(1)).slice(-20))}`;
const tanda = (pesan) => { const m = Buffer.from(pesan); const h = keccak_256(Buffer.concat([Buffer.from(`\x19Ethereum Signed Message:\n${m.length}`), m])); const s = secp256k1.sign(h, kunci); return `0x${s.toCompactHex()}${(27 + s.recovery).toString(16)}`; };
await coba('sesi', '/api/akun/sesi');
const c = await coba('tantangan', `/api/akun/tantangan?alamat=${alamat}`);
if (c?.ok) await coba('admin dompet (dompet acak, harus bukan-admin)', '/api/akun/admin/masuk', { pesan: c.pesan, tanda: tanda(c.pesan) });
await coba('admin email (kode salah, harus kode-2fa)', '/api/akun/admin/masuk', { email: 'uji@example.com', sandi: 'bukan-sandi-asli', kode: '000000' });
await coba('anggota email (tak terdaftar, harus kredensial)', '/api/akun/masuk', { email: `uji-${hex(randomBytes(6))}@example.com`, sandi: 'bukan-sandi-asli' });

// analytics: what the sign-in routes answered in the last 23 hours (counts only)
const AKUN = process.env.CLOUDFLARE_ACCOUNT_ID;
const gql = async (query, variables) => {
  const r = await (await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL, 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) })).json();
  if (r.errors?.length) console.log(`  (GraphQL: ${r.errors.map((e) => e.message).join('; ').slice(0, 200)})`);
  return r.data?.viewer;
};
const z = (await (await fetch(`https://api.cloudflare.com/client/v4/zones?name=axto.io&account.id=${AKUN}`, { headers: { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL, 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY } })).json()).result?.[0];
const t = new Date(); const s = new Date(t - 23 * 3600000);
const v = z && await gql(`query($z:String!,$s:Time!,$t:Time!){viewer{zones(filter:{zoneTag:$z}){h:httpRequestsAdaptiveGroups(limit:500,filter:{datetime_geq:$s,datetime_leq:$t,clientRequestPath_like:"/api/akun/%"},orderBy:[datetimeHour_ASC]){count dimensions{datetimeHour clientRequestPath clientRequestHTTPMethodName edgeResponseStatus}}}}}`, { z: z.id, s: s.toISOString(), t: t.toISOString() });
console.log('jalur masuk, 23 jam terakhir (jam UTC · metode · jalur · status · jumlah):');
for (const x of v?.zones?.[0]?.h ?? []) console.log(`  ${x.dimensions.datetimeHour.slice(5, 13)} ${x.dimensions.clientRequestHTTPMethodName.padEnd(4)} ${x.dimensions.clientRequestPath} ${x.dimensions.edgeResponseStatus} ×${x.count}`);
const a = await gql(`query($a:String!,$s:Time!,$t:Time!){viewer{accounts(filter:{accountTag:$a}){p:pagesFunctionsInvocationsAdaptiveGroups(limit:200,filter:{datetime_geq:$s,datetime_leq:$t}){sum{requests errors}dimensions{scriptName status}}}}}`, { a: AKUN, s: s.toISOString(), t: t.toISOString() });
console.log('fungsi Pages, 23 jam terakhir (skrip · status · permintaan · galat):');
for (const x of a?.accounts?.[0]?.p ?? []) console.log(`  ${x.dimensions.scriptName} ${x.dimensions.status} ${x.sum.requests} ${x.sum.errors}`);
