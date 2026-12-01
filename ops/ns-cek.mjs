/**
 * Daftar nameserver per domain (BACA SAJA) — pemilik, 1 Des 2026: „Semua website masih down, hubungkan dulu worker akun
 * lama sambil tetap di migrasi database nya … Sambungkan dulu ke D1 lama“. Situs kembali ke worker + D1/R2/KV akun lama
 * cukup dengan mengembalikan nameserver domain (di registrar) ke pasangan NS akun Cloudflare LAMA. Skrip ini menulis
 * daftar lengkapnya: status zona di kedua akun, NS akun lama, NS akun baru, NS yang aktif sekarang (DNS publik),
 * registrar asal. Tidak ada yang diubah.
 */
import { writeFileSync } from 'node:fs';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
async function cf(a, path) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: { 'X-Auth-Email': a.email, 'X-Auth-Key': a.key } });
  return r.json().catch(() => ({}));
}
async function semua(a) {
  const z = [];
  for (let p = 1; p < 10; p += 1) { const j = await cf(a, `/zones?account.id=${a.acc}&per_page=50&page=${p}`); z.push(...(j.result ?? [])); if ((j.result ?? []).length < 50) break; }
  return new Map(z.map((x) => [x.name, x]));
}
async function nsPublik(d) {
  const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${d}&type=NS`, { headers: { accept: 'application/dns-json' } }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  return (j.Answer ?? []).filter((x) => x.type === 2).map((x) => x.data.replace(/\.$/, '')).sort().join(', ') || '-';
}
const lama = await semua(LAMA);
const baru = await semua(BARU);
const nama = [...new Set([...lama.keys(), ...baru.keys()])].sort();
tulis(`# Nameserver per domain — ${new Date().toISOString().slice(0, 16)} UTC (${nama.length} domain)`);
tulis('domain | status akun LAMA | NS akun LAMA (pasang ini untuk kembali ke worker & D1 lama) | status akun BARU | NS akun BARU | NS aktif sekarang | registrar asal');
for (const d of nama) {
  const l = lama.get(d); const b = baru.get(d);
  tulis(`${d} | ${l?.status ?? '-'} | ${(l?.name_servers ?? []).join(', ') || '-'} | ${b?.status ?? '-'} | ${(b?.name_servers ?? []).join(', ') || '-'} | ${await nsPublik(d)} | ${l?.original_registrar ?? b?.original_registrar ?? '-'}`);
}
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
