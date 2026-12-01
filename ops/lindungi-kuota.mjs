/**
 * Situs tidak boleh mati lagi (pemilik, 1 Des 2026: „pastikan tidak ada website down lg“). Kuota gratis Workers akun baru
 * (100.000 permintaan/hari, dipakai bersama semua situs yang lewat jembatan) habis oleh crawler OpenSea yang membaca
 * metadata & gambar jutaan NFT generatif axto.io → galat 1027 di semua situs. Aturan firewall (custom rule, gratis) di zona
 * axto.io akun BARU menolak permintaan SERVER (tanpa header Sec-Fetch-Mode — dikirim setiap browser) ke jalur pembuat NFT
 * generatif. Firewall berjalan sebelum worker, jadi permintaan yang ditolak tidak memakai kuota. Pengunjung (browser) tetap
 * dilayani; mahakarya & pemutar Heroes sudah di IPFS/GitHub Pages. MODE=pasang (bawaan) atau lepas.
 */
import { writeFileSync } from 'node:fs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const REF = 'axto-lindungi-kuota';
const JALUR = ['/api/token/', '/api/meta/', '/api/contract/', '/img/', '/play/', '/gplay/', '/gpu/', '/heroes/'];
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
async function cf(path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { ...init, headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key, 'content-type': 'application/json' } });
  return r.json().catch(() => ({}));
}
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ') || 'tanpa pesan';

const z = (await cf(`/zones?name=axto.io&account.id=${A.acc}`)).result?.[0];
if (!z) { tulis('- zona axto.io tidak ada di akun baru'); process.exit(0); }
const ep = await cf(`/zones/${z.id}/rulesets/phases/http_request_firewall_custom/entrypoint`);
const lain = (ep.result?.rules ?? []).filter((r) => r.ref !== REF).map(({ id, version, last_updated, ...r }) => r);
const aturan = {
  ref: REF,
  description: 'Lindungi kuota Workers: crawler server ke jalur NFT generatif ditolak (browser tetap dilayani)',
  expression: `(http.host in {"axto.io" "www.axto.io"}) and (${JALUR.map((p) => `starts_with(http.request.uri.path, "${p}")`).join(' or ')}) and not any(http.request.headers["sec-fetch-mode"][*] ne "")`,
  action: 'block',
  enabled: true,
};
const rules = process.env.MODE === 'lepas' ? lain : [...lain, aturan];
const put = await cf(`/zones/${z.id}/rulesets/phases/http_request_firewall_custom/entrypoint`, { method: 'PUT', body: JSON.stringify({ rules }) });
tulis(`- aturan pelindung kuota di zona axto.io: ${put.success ? (process.env.MODE === 'lepas' ? 'DILEPAS' : 'TERPASANG') : `GAGAL ${galat(put)}`}`);
await new Promise((s) => setTimeout(s, 15_000));
for (const [u, h] of [['https://axto.io/api/token/heroes-34/1', {}], ['https://axto.io/api/token/heroes-34/1', { 'sec-fetch-mode': 'no-cors' }], ['https://axto.io/ads.txt', {}]]) {
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; axto-uji/1.0)', ...h }, redirect: 'manual' }).catch(() => ({ status: 'galat' }));
  tulis(`- uji ${u} ${h['sec-fetch-mode'] ? '(browser)' : '(server)'}: ${r.status}`);
}
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
