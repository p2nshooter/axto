/**
 * OAuth 2.0 X untuk 3 akun (pemilik, 30 Nov 2026: „Tolong buatin axto.io/x/callback nya, untuk 3 akun sekaligus saja“).
 *  - /x/mulai?akun=<akun>  (Portal admin saja) → PKCE S256 + state bertanda tangan → halaman izin X.
 *  - /x/callback           → tukar kode dengan token (client id/secret akun dari R2 privat), cocokkan @username dengan akun
 *                            yang dipilih, simpan token ke R2 privat `private/x-oauth/<akun>.json`. Token tidak pernah
 *                            ditampilkan atau dikirim ke peramban.
 * Kredensial aplikasi: R2 privat `private/x-oauth2-awal.json` (saluran tersegel). Verifier PKCE hanya di KV 10 menit.
 */
import { readJSON, putJSON } from './r2.js';
import { esc } from './html.js';

export const AKUN = ['axtodigital', 'KPinisi', 'Flagship_2026'];
export const REDIRECT = 'https://axto.io/x/callback';
export const SCOPE = 'tweet.read tweet.write users.read follows.read follows.write offline.access media.write';
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const acak = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));

async function tanda(key, data) {
  const k = await crypto.subtle.importKey('raw', enc.encode(`x-oauth:${key}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}
export async function buatState(key, akun, id, ts = Date.now()) {
  const isi = `${akun}.${id}.${ts}`;
  return `${isi}.${await tanda(key, isi)}`;
}
export async function bacaState(key, state, now = Date.now()) {
  const m = /^([A-Za-z0-9_]{1,30})\.([A-Za-z0-9_-]{16,64})\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(String(state ?? ''));
  if (!m) return null;
  const [, akun, id, ts, sig] = m;
  if (!AKUN.includes(akun) || now - Number(ts) > 600_000) return null;
  const benar = await tanda(key, `${akun}.${id}.${ts}`);
  if (benar.length !== sig.length) return null;
  let beda = 0;
  for (let i = 0; i < sig.length; i += 1) beda |= benar.charCodeAt(i) ^ sig.charCodeAt(i);
  return beda === 0 ? { akun, id } : null;
}
export async function tantangan(verifier) {
  return b64u(await crypto.subtle.digest('SHA-256', enc.encode(verifier)));
}

const halaman = (judul, isi, ok) => new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(judul)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(800px 400px at 20% 0%,#1d2b55,transparent),#07080f;color:#ececf4;font:16px/1.6 system-ui,sans-serif}main{max-width:520px;margin:24px;padding:28px;border-radius:20px;background:rgba(20,20,37,.8);border:1px solid #2a2a44}h1{margin:.2em 0;font-size:1.4rem}.ok{color:#9be3c4}.no{color:#ff9fb8}a{color:#f3d77a}</style></head>
<body><main><h1 class="${ok ? 'ok' : 'no'}">${esc(judul)}</h1>${isi}<p><a href="/id/admin">Kembali ke Portal admin</a></p></main></body></html>`, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });

async function kredensial(env, akun) {
  const c = await readJSON(env.STORE, 'private/x-oauth2-awal.json').catch(() => null);
  const a = c?.akun?.[akun];
  return a?.client_id ? a : null;
}

/** /x/mulai — hanya admin. */
export async function mulai(request, env, url, admin) {
  if (!admin) return halaman('Hanya admin', '<p>Masuk ke Portal admin axto.io terlebih dahulu, lalu tekan tombol sambungkan akun X.</p>', false);
  const akun = url.searchParams.get('akun') ?? '';
  if (!AKUN.includes(akun)) return halaman('Akun tidak dikenal', `<p>Pilih salah satu: ${AKUN.map((a) => `@${esc(a)}`).join(', ')}.</p>`, false);
  const cred = await kredensial(env, akun);
  if (!cred) return halaman('Client ID belum ada', `<p>Client ID aplikasi X untuk @${esc(akun)} belum tersimpan di brankas R2. Kirim Client ID (dan Client Secret bila jenis aplikasinya Web App) untuk akun ini.</p>`, false);
  const id = acak(18);
  const verifier = acak(48);
  await env.CACHE.put(`xpkce:${id}`, verifier, { expirationTtl: 600 });
  const state = await buatState(env.DATA_KEY, akun, id);
  const q = new URLSearchParams({ response_type: 'code', client_id: cred.client_id, redirect_uri: REDIRECT, scope: SCOPE, state, code_challenge: await tantangan(verifier), code_challenge_method: 'S256' });
  return new Response(null, { status: 302, headers: { location: `https://x.com/i/oauth2/authorize?${q}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

/** /x/callback — tukar kode, cocokkan akun, simpan token di R2 privat. */
export async function callback(request, env, url, fetchImpl = fetch) {
  if (url.searchParams.get('error')) return halaman('Izin dibatalkan', `<p>X mengembalikan: ${esc(url.searchParams.get('error'))}.</p>`, false);
  const st = await bacaState(env.DATA_KEY, url.searchParams.get('state'));
  if (!st) return halaman('Tautan kedaluwarsa', '<p>Mulai lagi dari Portal admin (batas 10 menit).</p>', false);
  const verifier = await env.CACHE.get(`xpkce:${st.id}`);
  await env.CACHE.delete(`xpkce:${st.id}`);
  if (!verifier) return halaman('Tautan sudah dipakai', '<p>Mulai lagi dari Portal admin.</p>', false);
  const code = url.searchParams.get('code') ?? '';
  const cred = await kredensial(env, st.akun);
  if (!code || !cred) return halaman('Data tidak lengkap', '<p>Kode atau Client ID tidak ada.</p>', false);
  const headers = { 'content-type': 'application/x-www-form-urlencoded' };
  if (cred.client_secret && cred.jenis_aplikasi !== 'native') headers.authorization = `Basic ${btoa(`${cred.client_id}:${cred.client_secret}`)}`;
  const r = await fetchImpl('https://api.x.com/2/oauth2/token', { method: 'POST', headers, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: verifier, client_id: cred.client_id }).toString() });
  const tok = await r.json().catch(() => ({}));
  if (!r.ok || !tok.access_token) return halaman('Penukaran token ditolak X', `<p>Status ${r.status}: ${esc(tok.error_description ?? tok.error ?? 'tanpa keterangan')}. Pastikan Callback URI di console.x.com persis <code>${REDIRECT}</code> (https).</p>`, false);
  const me = await fetchImpl('https://api.x.com/2/users/me', { headers: { authorization: `Bearer ${tok.access_token}` } }).then((x) => x.json()).catch(() => ({}));
  const username = me?.data?.username ?? '';
  if (username && username.toLowerCase() !== st.akun.toLowerCase()) return halaman('Akun X tidak cocok', `<p>Anda masuk sebagai @${esc(username)}, padahal yang disambungkan @${esc(st.akun)}. Keluar dari X, masuk dengan @${esc(st.akun)}, lalu ulangi.</p>`, false);
  const now = Date.now();
  await putJSON(env.STORE, `private/x-oauth/${st.akun}.json`, { akun: st.akun, user_id: me?.data?.id ?? null, username: username || st.akun, access_token: tok.access_token, refresh_token: tok.refresh_token ?? null, scope: tok.scope ?? SCOPE, kedaluwarsa: now + (Number(tok.expires_in) || 7200) * 1000, disambungkan: new Date(now).toISOString(), sumber: 'callback' });
  return halaman(`@${username || st.akun} tersambung`, `<p>Token OAuth 2.0 tersimpan aman di brankas R2 axto.io (tidak ditampilkan). Izin: ${esc(tok.scope ?? SCOPE)}.</p>`, true);
}
