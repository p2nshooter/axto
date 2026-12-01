/**
 * NFT axto.io tetap tampil di OpenSea walau kuota Workers akun baru habis — pemilik, 1 Des 2026: „Ini gelap semua di
 * opensea“ · „lepaskan dari axto.io“ · „gmn pun caranya biar tetep terhubung ke dua CF“.
 * DNS & domain tetap di akun BARU. Aturan pengalihan (Single Redirect, fase http_request_dynamic_redirect) di zona axto.io
 * akun baru mengirim permintaan NFT publik (metadata, gambar, pemutar; GET/HEAD) langsung ke worker axto-web di akun
 * LAMA (alamat workers.dev, paket berbayar). Aturan ini dijalankan Cloudflare SEBELUM worker, jadi tidak memakai kuota
 * 100.000 permintaan/hari akun baru dan tetap jalan walau kuota itu habis. Halaman situs & API member tidak dialihkan.
 * Sebelum memasang, worker lama diuji menjawab 200; bila tidak, tidak ada yang diubah.
 */
import { writeFileSync } from 'node:fs';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
const REF = 'axto-nft-ke-akun-lama';
const AWALAN = ['/api/token/', '/api/contract/', '/api/meta/', '/api/mahakarya', '/api/koin/', '/api/quran30/', '/img/', '/play/', '/gplay/', '/gpu/', '/heroes/', '/mahakarya', '/quran30/', '/quran/', '/hadith/', '/brand/', '/fonts/'];
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
async function cf(a, path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { ...init, headers: { 'X-Auth-Email': a.email, 'X-Auth-Key': a.key, 'content-type': 'application/json' } });
  return { s: r.status, j: await r.json().catch(() => ({})) };
}
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ') || 'tanpa pesan';
async function uji(u) {
  const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; axto-uji/1.0)' } }).catch((e) => ({ status: `galat ${e.message.slice(0, 60)}`, headers: new Headers() }));
  return `${r.status}${r.headers.get('location') ? ` → ${r.headers.get('location')}` : ''}`;
}

async function main() {
  tulis(`# Pengalihan NFT axto.io → worker akun lama (${new Date().toISOString().slice(0, 16)} UTC)`);
  const sub = (await cf(LAMA, `/accounts/${LAMA.acc}/workers/subdomain`)).j.result?.subdomain;
  if (!sub) { tulis('- subdomain workers.dev akun lama tidak terbaca — tidak ada yang diubah'); return; }
  const asal = `https://axto-web.${sub}.workers.dev`;
  for (const p of ['/api/token/heroes-34/1', '/heroes/heroes-34/1.svg']) tulis(`- uji worker lama ${p}: ${await uji(asal + p)}`);
  const ok = await fetch(`${asal}/api/token/heroes-34/1`).then((r) => r.ok).catch(() => false);
  if (!ok) { tulis('- worker lama tidak menjawab 200 — tidak ada yang diubah'); return; }
  const zona = (await cf(BARU, `/zones?name=axto.io&account.id=${BARU.acc}`)).j.result?.[0];
  if (!zona) { tulis('- zona axto.io tidak ada di akun baru — tidak ada yang diubah'); return; }
  const ep = await cf(BARU, `/zones/${zona.id}/rulesets/phases/http_request_dynamic_redirect/entrypoint`);
  const lain = (ep.j.result?.rules ?? []).filter((r) => r.ref !== REF).map(({ id, version, last_updated, ...r }) => r);
  const aturan = {
    ref: REF,
    description: 'NFT axto.io (metadata, gambar, pemutar) ke worker akun lama — tanpa kuota Workers akun baru',
    expression: `(http.host in {"axto.io" "www.axto.io"}) and (http.request.method in {"GET" "HEAD"}) and (${AWALAN.map((x) => `starts_with(http.request.uri.path, "${x}")`).join(' or ')})`,
    action: 'redirect',
    action_parameters: { from_value: { status_code: 302, target_url: { expression: `concat("${asal}", http.request.uri.path)` }, preserve_query_string: true } },
    enabled: true,
  };
  const put = await cf(BARU, `/zones/${zona.id}/rulesets/phases/http_request_dynamic_redirect/entrypoint`, { method: 'PUT', body: JSON.stringify({ rules: [...lain, aturan] }) });
  tulis(`- aturan pengalihan di zona axto.io akun baru: ${put.j.success ? `TERPASANG (${(put.j.result?.rules ?? []).length} aturan di fase ini)` : `GAGAL ${galat(put.j)}`}`);
  if (!put.j.success) return;
  await new Promise((s) => setTimeout(s, 15_000));
  for (const p of ['/api/token/heroes-34/1', '/heroes/heroes-34/1.svg', '/api/mahakarya6/1', '/mahakarya5/play/1', '/en']) tulis(`- uji https://axto.io${p}: ${await uji(`https://axto.io${p}`)}`);
  const ikut = await fetch('https://axto.io/api/token/heroes-34/1').then(async (r) => `${r.status} ${(await r.text()).slice(0, 80)}`).catch((e) => `galat ${e.message}`);
  tulis(`- diikuti sampai akhir: ${ikut}`);
}

await main();
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
