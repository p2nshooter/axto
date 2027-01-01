/**
 * axto.io member and admin portal (/api/akun/*), part of the site's function (_worker.js).
 *
 * Members sign up and sign in with e-mail and password or with their wallet (a signed message, no transaction), link
 * their wallets, and see their works and buyback status. The admin desk opens from the logo; the admin signs in with
 * axto.io's own admin account (e-mail, password and a code from axto.io's own 2FA key, all checked here) or with the
 * wallet that owns the museum's collections on chain. Records live in the site's private R2 bucket (binding ANGGOTA): one JSON object per document,
 * unique values claimed with create-once writes, updates by compare-and-swap. No key is stored in the repository: the
 * session key is created once inside the private bucket.
 */
import { suratAdmin } from './surat.mjs';
// signature libraries load on first use (bundled into _worker.js; the build imports this module without them)
let _kripto;
const kripto = () => (_kripto ||= Promise.all([import('@noble/curves/secp256k1'), import('@noble/hashes/sha3')]).then(([c, h]) => ({ secp256k1: c.secp256k1, keccak_256: h.keccak_256 })));

const enc = new TextEncoder();
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h) => { const s = String(h).replace(/^0x/, ''); if (!/^([0-9a-f]{2})*$/i.test(s)) throw new Error('hex'); return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16)); };
const b64u = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const acak = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (s) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
const KUKI = 'axto_sesi';
const SESI_MS = 30 * 86400_000;
const SESI_ADMIN_MS = 12 * 3600_000;
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://1rpc.io/base'];
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const ALAMAT = /^0x[0-9a-fA-F]{40}$/;

const jawabJson = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', ...headers } });
const tolak = (alasan, status = 400) => jawabJson({ ok: false, alasan }, status);

// ── R2 documents ───────────────────────────────────────────────────────────────────────────────────────────────────
const JSONH = { httpMetadata: { contentType: 'application/json' } };
async function baca(B, k) { const o = await B.get(k); return o ? { data: await o.json(), etag: o.etag } : null; }
async function buatSekali(B, k, data, customMetadata) { return (await B.put(k, JSON.stringify(data), { ...JSONH, customMetadata, onlyIf: { etagDoesNotMatch: '*' } })) !== null; }
/** compare-and-swap: `ubah` receives the current document and returns the next one (or null to leave it) */
async function perbarui(B, k, ubah, meta) {
  for (let i = 0; i < 6; i += 1) {
    const cur = await baca(B, k);
    if (!cur) return null;
    const next = ubah(structuredClone(cur.data));
    if (!next) return cur.data;
    const r = await B.put(k, JSON.stringify(next), { ...JSONH, customMetadata: meta?.(next), onlyIf: { etagMatches: cur.etag } });
    if (r) return next;
    await new Promise((ok) => setTimeout(ok, 150 * (i + 1)));
  }
  throw new Error('sibuk');
}

// ── keys, passwords, sessions ──────────────────────────────────────────────────────────────────────────────────────
let kunciSesi;
async function kunci(B) {
  if (kunciSesi) return kunciSesi;
  let k = await baca(B, 'sistem/kunci.json');
  if (!k) { await buatSekali(B, 'sistem/kunci.json', { sesi: hex(acak(32)), dibuat: Date.now() }); k = await baca(B, 'sistem/kunci.json'); }
  kunciSesi = await crypto.subtle.importKey('raw', unhex(k.data.sesi), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return kunciSesi;
}
const hmac = async (B, s) => b64u(new Uint8Array(await crypto.subtle.sign('HMAC', await kunci(B), enc.encode(s))));
async function hashSandi(sandi, garam = acak(16), putaran = 100_000) {
  const k = await crypto.subtle.importKey('raw', enc.encode(sandi), 'PBKDF2', false, ['deriveBits']);
  const h = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: garam, iterations: putaran }, k, 256));
  return `pbkdf2$${putaran}$${hex(garam)}$${hex(h)}`;
}
async function cocokSandi(sandi, simpan) {
  const [, putaran, garam, h] = String(simpan || '').split('$');
  if (!h) return false;
  const coba = (await hashSandi(sandi, unhex(garam), Number(putaran))).split('$')[3];
  let beda = coba.length ^ h.length;
  for (let i = 0; i < Math.min(coba.length, h.length); i += 1) beda |= coba.charCodeAt(i) ^ h.charCodeAt(i);
  return beda === 0;
}
async function kukiSesi(B, isi, lama) {
  const p = b64u(enc.encode(JSON.stringify({ ...isi, e: Date.now() + lama })));
  return `${KUKI}=${p}.${await hmac(B, p)}; Path=/; Max-Age=${Math.floor(lama / 1000)}; HttpOnly; Secure; SameSite=Lax`;
}
const kukiHapus = `${KUKI}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
async function sesi(request, B) {
  const m = new RegExp(`(?:^|;\\s*)${KUKI}=([A-Za-z0-9_-]+)\\.([A-Za-z0-9_-]+)`).exec(request.headers.get('cookie') || '');
  if (!m || (await hmac(B, m[1])) !== m[2]) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    return s.e > Date.now() ? s : null;
  } catch { return null; }
}

// ── wallet signatures (personal_sign) ──────────────────────────────────────────────────────────────────────────────
export async function pulihkanAlamat(pesan, tanda) {
  const { secp256k1, keccak_256 } = await kripto();
  const m = enc.encode(pesan);
  const h = keccak_256(new Uint8Array([...enc.encode(`\x19Ethereum Signed Message:\n${m.length}`), ...m]));
  const s = unhex(tanda);
  if (s.length !== 65) throw new Error('tanda');
  const v = s[64] >= 27 ? s[64] - 27 : s[64];
  const pub = secp256k1.Signature.fromCompact(s.slice(0, 64)).addRecoveryBit(v).recoverPublicKey(h).toRawBytes(false);
  return `0x${hex(keccak_256(pub.slice(1)).slice(-20))}`;
}
export const pesanMasuk = (host, alamat, nonce, waktu) => `${host} — masuk dengan dompet / sign in with your wallet\n\nAlamat / Address: ${alamat}\nNonce: ${nonce}\nWaktu / Issued at: ${waktu}\n\nTanpa transaksi dan tanpa biaya. / No transaction, no fee.`;
async function periksaTanda(B, host, pesan, tanda) {
  const baris = Object.fromEntries(String(pesan).split('\n').map((l) => l.split(': ')).filter((x) => x.length === 2));
  const alamat = baris['Alamat / Address'], nonce = baris.Nonce;
  if (!String(pesan).startsWith(`${host} — `) || !ALAMAT.test(alamat || '') || !nonce) throw new Error('pesan');
  const [n, t, sig] = nonce.split('.');
  if (!sig || (await hmac(B, `${n}.${t}`)) !== sig || Date.now() - Number(t) > 10 * 60_000) throw new Error('kedaluwarsa');
  if ((await pulihkanAlamat(pesan, tanda)) !== alamat.toLowerCase()) throw new Error('tanda');
  if (!(await buatSekali(B, `nonce/${n}.json`, { t: Date.now() }))) throw new Error('kedaluwarsa');
  return alamat.toLowerCase();
}

// ── admin: the wallet that owns the museum's collections on chain, or axto.io's own admin account ──────────────────
let pemilikKoleksi = { t: 0, set: new Set() };
async function pemilikRantai(env, origin) {
  if (Date.now() - pemilikKoleksi.t < 10 * 60_000 && pemilikKoleksi.set.size) return pemilikKoleksi.set;
  const k = await (await env.ASSETS.fetch(new Request(`${origin}/katalog.json`))).json();
  const set = new Set();
  for (const c of k.koleksi ?? []) {
    for (const url of RPC) {
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: c.alamat, data: '0x8da5cb5b' }, 'latest'] }) });
        const h = (await r.json())?.result;
        if (h && h.length >= 66) { set.add(`0x${h.slice(-40)}`.toLowerCase()); break; }
      } catch {}
    }
  }
  // the chain could not be read at all: say so, instead of telling the owner their wallet is not the owner's
  if (!set.size) throw new Error('layanan');
  pemilikKoleksi = { t: Date.now(), set };
  return set;
}
// axto.io's own admin: e-mail + password (sistem/admin.json) and a code from axto.io's own 2FA key (sistem/admin-2fa.json),
// both in this private bucket. The first sign-in with a valid code sets the admin e-mail and password; after that all
// three must match. A code works once. Failed attempts are counted per ten minutes for the whole site.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const dariB32 = (s) => {
  let bit = '';
  for (const ch of String(s).toUpperCase().replace(/[^A-Z2-7]/g, '')) bit += B32.indexOf(ch).toString(2).padStart(5, '0');
  return Uint8Array.from({ length: Math.floor(bit.length / 8) }, (_, i) => parseInt(bit.slice(i * 8, i * 8 + 8), 2));
};
const keB32 = (b) => {
  let bit = '';
  for (const x of b) bit += x.toString(2).padStart(8, '0');
  let s = '';
  for (let i = 0; i < bit.length; i += 5) s += B32[parseInt(bit.slice(i, i + 5).padEnd(5, '0'), 2)];
  return s;
};
/** TOTP (RFC 6238: SHA-1, 6 digits, 30 s): the time step the code belongs to, or -1. A code typed slowly on a phone
 *  is still accepted a step late. */
export async function langkahTotp(rahasia, kode, kini = Date.now()) {
  const kunciT = dariB32(rahasia);
  if (kunciT.length < 10 || !/^\d{6}$/.test(String(kode ?? ''))) return -1;
  const k = await crypto.subtle.importKey('raw', kunciT, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const langkah = Math.floor(kini / 30_000);
  for (const d of [0, -1, 1, -2]) {
    const m = new Uint8Array(8);
    let c = langkah + d;
    for (let i = 7; i >= 0; i -= 1) { m[i] = c & 0xff; c = Math.floor(c / 256); }
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, m));
    const o = h[19] & 0xf;
    const v = (((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000;
    if (String(v).padStart(6, '0') === String(kode)) return langkah + d;
  }
  return -1;
}
const uriTotp = (rahasia) => `otpauth://totp/${encodeURIComponent('AXTO Museum')}:admin?secret=${rahasia}&issuer=${encodeURIComponent('AXTO Museum')}&algorithm=SHA1&digits=6&period=30`;
const GAGAL = 'sistem/admin-gagal.json';
async function catatGagal(B, alasan) {
  const slot = Math.floor(Date.now() / 600_000);
  try { const g = await baca(B, GAGAL); await B.put(GAGAL, JSON.stringify({ slot, n: g?.data?.slot === slot ? g.data.n + 1 : 1 }), JSONH); } catch {}
  return new Error(alasan);
}
/** Checks a code against the admin 2FA key and spends it, so the same code cannot be used twice. */
async function kodeAdmin(B, kode, { pakai = true } = {}) {
  const f = await baca(B, 'sistem/admin-2fa.json');
  if (!f?.data?.totp) throw new Error('2fa-belum');
  const langkah = await langkahTotp(f.data.totp, kode);
  if (langkah < 0) throw await catatGagal(B, 'kode-2fa');
  if (pakai && !(await buatSekali(B, `nonce/totp-${langkah}.json`, { t: Date.now() }))) throw new Error('kode-terpakai');
  return f.data.totp;
}
async function adminSendiri(B, { email, sandi, kode }) {
  const g = await baca(B, GAGAL);
  if (g?.data?.slot === Math.floor(Date.now() / 600_000) && g.data.n >= 20) throw new Error('terlalu-sering');
  const e = String(email ?? '').trim().toLowerCase(), p = String(sandi ?? '');
  if (!EMAIL.test(e) || p.length < 8 || p.length > 200) throw await catatGagal(B, 'kredensial');
  await kodeAdmin(B, kode, { pakai: false });
  const a = await baca(B, 'sistem/admin.json');
  if (a) { if (a.data.email !== e || !(await cocokSandi(p, a.data.sandi))) throw await catatGagal(B, 'kredensial'); }
  else if (!(await buatSekali(B, 'sistem/admin.json', { email: e, sandi: await hashSandi(p), dibuat: Date.now() }))) throw await catatGagal(B, 'kredensial');
  await kodeAdmin(B, kode);
  return e;
}

// ── rate limits (per isolate, per minute) ──────────────────────────────────────────────────────────────────────────
const jatah = new Map();
function boleh(kunciJatah, maks) {
  const menit = Math.floor(Date.now() / 60_000);
  const k = `${kunciJatah}:${menit}`;
  const n = (jatah.get(k) ?? 0) + 1;
  jatah.set(k, n);
  if (jatah.size > 5000) for (const x of jatah.keys()) if (!x.endsWith(`:${menit}`)) jatah.delete(x);
  return n <= maks;
}

// ── members ────────────────────────────────────────────────────────────────────────────────────────────────────────
const metaAnggota = (a) => ({ email: a.email ?? '', nama: (a.nama ?? '').slice(0, 60), dompet: (a.dompet ?? []).join(','), sejak: String(a.sejak) });
const profil = (a) => ({ id: a.id, email: a.email, nama: a.nama, dompet: a.dompet ?? [], sejak: a.sejak, sandi: Boolean(a.sandi) });
async function anggotaBaru(B, isi) {
  const a = { id: hex(acak(12)), email: null, nama: '', sandi: null, dompet: [], sejak: Date.now(), ...isi };
  await buatSekali(B, `anggota/${a.id}.json`, a, metaAnggota(a));
  return a;
}
async function tautkanDompet(B, id, alamat) {
  const klaim = await buatSekali(B, `indeks/dompet/${alamat}`, { id });
  if (!klaim) { const lama = await baca(B, `indeks/dompet/${alamat}`); if (lama?.data?.id !== id) throw new Error('dompet-terpakai'); }
  return perbarui(B, `anggota/${id}.json`, (a) => (a.dompet.includes(alamat) ? null : { ...a, dompet: [...a.dompet, alamat] }), metaAnggota);
}
// A member can order any work shown here. The key is the page path without the language prefix: Atelier and Salon by gallery and
// number, masterpieces by hall and number, generative galleries by collection key and token, instrument works by instrument and
// number, Qur'an canvases and hadith volumes by their id.
const KARYA_PESAN = /^(?:(?:atelier|salon|collections|galleries|instrumen-suci)\/[a-z0-9-]{2,40}\/\d{1,8}|(?:al-quran|kitab-hadits)\/[a-z0-9-]{1,80})$/;
const STATUS_PESAN = ['menunggu', 'dihubungi', 'lunas', 'batal'];
const metaPesan = (d) => ({ karya: d.karya, judul: d.judul ?? '', waktu: String(d.waktu), status: d.status });
const bersihKode = (k) => String(k || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);

// ── canvas claims (owner, 22 Dec 2026: „Itu claim di portal member, alamat yg d input buat kirim canvas, tracking jasa
// kirim“). The owner of a still work (a picture, never an animation or a video) priced at $100k or more claims one unframed
// painting canvas, printed and sent from Indonesia: free shipping worldwide with tracking; VAT and import duties are the
// buyer's. The address entered is where it goes; the courier and tracking number entered in the admin desk show in the member
// portal. The works that qualify are listed by the build (/kanvas.json, ops/statis/salon.mjs); ownership is read on chain.
const KANVAS_MIN = 100_000;
export const STATUS_KANVAS = ['diminta', 'dicetak', 'dikirim', 'diterima', 'batal'];
const KARYA_KANVAS = /^salon\/[a-z0-9-]{2,40}\/\d{1,8}$/;
const kunciKanvas = (karya) => `kanvas/${karya.replace(/\//g, '~')}.json`;
const judulInggris = (j) => String(Array.isArray(j) ? j[1] ?? j[0] ?? '' : j ?? '').slice(0, 120);
const metaKanvas = (d) => ({ karya: d.karya, judul: judulInggris(d.judul), anggota: d.anggota, status: d.status, waktu: String(d.waktu), kurir: d.kurir ?? '', resi: d.resi ?? '', tautan: d.tautan ?? '' });
const teks = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
async function daftarKanvas(env, origin) {
  const r = await env.ASSETS.fetch(new Request(`${origin}/kanvas.json`));
  if (!r.ok) return { min: KANVAS_MIN, karya: [] };
  const j = await r.json().catch(() => ({}));
  return { min: Math.max(KANVAS_MIN, Number(j.min) || 0), karya: Array.isArray(j.karya) ? j.karya : [] };
}
/** ownerOf(id) of an ERC-721 contract on Base, lower case; null when the token does not exist (yet) */
async function pemilikToken(kontrak, id) {
  const data = '0x6352211e' + BigInt(id).toString(16).padStart(64, '0');
  for (const u of RPC) {
    try {
      const j = await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: kontrak, data }, 'latest'] }) })).json();
      if (j.error) { if (/revert|nonexistent|invalid token/i.test(String(j.error.message))) return null; continue; }
      return typeof j.result === 'string' && j.result.length >= 66 ? `0x${j.result.slice(-40)}`.toLowerCase() : null;
    } catch {}
  }
  throw new Error('rantai');
}
/** the shipping address: name, street, postcode, city, country, phone and e-mail are required */
function alamatKirim(b) {
  const a = { nama: teks(b.nama, 80), jalan: teks(b.jalan, 120), tambahan: teks(b.tambahan, 120), kodepos: teks(b.kodepos, 16), kota: teks(b.kota, 60), wilayah: teks(b.wilayah, 60), negara: teks(b.negara, 60), telepon: teks(b.telepon, 30), email: teks(b.email, 120).toLowerCase() };
  if (a.nama.length < 2 || a.jalan.length < 3 || !a.kodepos || a.kota.length < 2 || a.negara.length < 2 || !/^\+?[0-9 ()./-]{6,30}$/.test(a.telepon) || !EMAIL.test(a.email)) return null;
  return a;
}

/** Handles /api/akun/*; returns null for any other path. */
export async function akun(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;
  if (!p.startsWith('/api/akun/')) return null;
  const B = env.ANGGOTA;
  if (!B) return tolak('belum-siap', 503);
  const host = url.host;
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (!boleh(`ip:${ip}`, 60)) return tolak('terlalu-sering', 429);
  const POST = request.method === 'POST' || request.method === 'DELETE';
  if (POST) {
    const asal = request.headers.get('origin');
    if (asal && new URL(asal).host !== host) return tolak('asal', 403);
  }
  let b = {};
  const besar = p.startsWith('/api/akun/admin/surat'); // mail written in the desk is longer than a form
  if (POST) { try { const t = await request.text(); if (t.length > (p === '/api/akun/admin/surat/draf' ? 1_500_000 : p === '/api/akun/admin/potret' ? 200_000 : besar ? 120_000 : 4096)) throw 0; b = t ? JSON.parse(t) : {}; } catch { return tolak('masukan'); } }
  const s = await sesi(request, B);
  const jalur = p.slice('/api/akun/'.length);
  try {
    // ── session ──
    if (jalur === 'sesi') {
      if (!s) return jawabJson({ ok: true, masuk: false });
      if (s.r === 'admin') return jawabJson({ ok: true, masuk: true, peran: 'admin', admin: s.i });
      const a = await baca(B, `anggota/${s.i}.json`);
      return a ? jawabJson({ ok: true, masuk: true, peran: 'anggota', profil: profil(a.data) }) : jawabJson({ ok: true, masuk: false }, 200, { 'set-cookie': kukiHapus });
    }
    if (jalur === 'keluar' && POST) return jawabJson({ ok: true }, 200, { 'set-cookie': kukiHapus });

    // ── e-mail and password ──
    if (jalur === 'daftar' && POST) {
      const email = String(b.email || '').trim().toLowerCase(), sandi = String(b.sandi || ''), nama = String(b.nama || '').trim().slice(0, 80);
      if (!EMAIL.test(email)) return tolak('email');
      if (sandi.length < 8 || sandi.length > 200) return tolak('sandi-pendek');
      if (!boleh(`daftar:${ip}`, 5)) return tolak('terlalu-sering', 429);
      const kE = `indeks/email/${await sha(email)}`;
      const id = hex(acak(12));
      if (!(await buatSekali(B, kE, { id }))) return tolak('email-terdaftar', 409);
      const a = await anggotaBaru(B, { id, email, nama, sandi: await hashSandi(sandi) });
      if (s?.r === 'anggota') { /* signed in by wallet: the e-mail account is new and separate */ }
      return jawabJson({ ok: true, profil: profil(a) }, 200, { 'set-cookie': await kukiSesi(B, { i: a.id, r: 'anggota' }, SESI_MS) });
    }
    if (jalur === 'masuk' && POST) {
      const email = String(b.email || '').trim().toLowerCase(), sandi = String(b.sandi || '');
      if (!EMAIL.test(email) || !sandi) return tolak('kredensial', 401);
      if (!boleh(`masuk:${email}`, 6) || !boleh(`masuk-ip:${ip}`, 12)) return tolak('terlalu-sering', 429);
      const i = await baca(B, `indeks/email/${await sha(email)}`);
      const a = i && (await baca(B, `anggota/${i.data.id}.json`));
      if (!a || !(await cocokSandi(sandi, a.data.sandi))) return tolak('kredensial', 401);
      return jawabJson({ ok: true, profil: profil(a.data) }, 200, { 'set-cookie': await kukiSesi(B, { i: a.data.id, r: 'anggota' }, SESI_MS) });
    }
    if (jalur === 'profil' && POST && s?.r === 'anggota') {
      const nama = String(b.nama || '').trim().slice(0, 80);
      const sandiBaru = b.sandi ? String(b.sandi) : null;
      if (sandiBaru && (sandiBaru.length < 8 || sandiBaru.length > 200)) return tolak('sandi-pendek');
      const h = sandiBaru ? await hashSandi(sandiBaru) : null;
      const a = await perbarui(B, `anggota/${s.i}.json`, (x) => ({ ...x, nama, ...(h ? { sandi: h } : {}) }), metaAnggota);
      return jawabJson({ ok: true, profil: profil(a) });
    }

    // ── wallet ──
    if (jalur === 'tantangan') {
      const alamat = String(url.searchParams.get('alamat') || '');
      if (!ALAMAT.test(alamat)) return tolak('alamat');
      const n = b64u(acak(12)), t = Date.now();
      return jawabJson({ ok: true, pesan: pesanMasuk(host, alamat, `${n}.${t}.${await hmac(B, `${n}.${t}`)}`, new Date(t).toISOString()) });
    }
    if (jalur === 'dompet' && POST) {
      if (!boleh(`dompet:${ip}`, 10)) return tolak('terlalu-sering', 429);
      const alamat = await periksaTanda(B, host, b.pesan, b.tanda);
      if (s?.r === 'anggota') {
        const a = await tautkanDompet(B, s.i, alamat);
        return jawabJson({ ok: true, profil: profil(a) });
      }
      const i = await baca(B, `indeks/dompet/${alamat}`);
      let a = i && (await baca(B, `anggota/${i.data.id}.json`))?.data;
      if (!a) {
        const id = hex(acak(12));
        if (await buatSekali(B, `indeks/dompet/${alamat}`, { id })) a = await anggotaBaru(B, { id, dompet: [alamat] });
        else a = (await baca(B, `anggota/${(await baca(B, `indeks/dompet/${alamat}`)).data.id}.json`)).data;
      }
      return jawabJson({ ok: true, profil: profil(a) }, 200, { 'set-cookie': await kukiSesi(B, { i: a.id, r: 'anggota' }, SESI_MS) });
    }

    // ── vouchers (public check) ──
    if (jalur === 'voucher' && request.method === 'GET') {
      const v = await baca(B, `voucher/${bersihKode(url.searchParams.get('kode'))}.json`);
      const d = v?.data;
      if (!d || !d.aktif || (d.sampai && Date.now() > d.sampai)) return jawabJson({ ok: false, alasan: 'voucher' });
      return jawabJson({ ok: true, kode: d.kode, persen: d.persen ?? 0, potongan: d.potongan ?? 0, catatan: d.catatan ?? '' });
    }

    // ── reservations: a member asks for a work sold through the portal (one per member per work) ──
    if (jalur === 'pesan') {
      if (s?.r !== 'anggota') return tolak('perlu-masuk', 401);
      if (request.method === 'GET') {
        const l = await B.list({ prefix: `pesanan/${s.i}/`, limit: 200, include: ['customMetadata'] });
        return jawabJson({ ok: true, pesanan: l.objects.map((o) => ({ ...o.customMetadata })) });
      }
      const karya = String(b.karya || '');
      if (!KARYA_PESAN.test(karya)) return tolak('karya');
      const k = `pesanan/${s.i}/${karya.replace(/\//g, '~')}.json`;
      if (request.method === 'DELETE') {
        const ada = await baca(B, k);
        if (ada && ada.data.status !== 'menunggu') return tolak('diproses', 409);
        await B.delete(k);
        return jawabJson({ ok: true });
      }
      if (!boleh(`pesan:${s.i}`, 20)) return tolak('terlalu-sering', 429);
      const d = { karya, anggota: s.i, judul: String(b.judul || '').slice(0, 120), waktu: Date.now(), status: 'menunggu' };
      const baru = await buatSekali(B, k, d, metaPesan(d));
      return jawabJson({ ok: true, baru, pesanan: baru ? metaPesan(d) : (await baca(B, k))?.data ?? d });
    }

    // ── canvas claims: the member's own, and a new one for a work held in one of the member's wallets ──
    if (jalur === 'kanvas') {
      if (s?.r !== 'anggota') return tolak('perlu-masuk', 401);
      if (request.method === 'GET') {
        const l = await B.list({ prefix: 'kanvas/', limit: 1000, include: ['customMetadata'] });
        return jawabJson({ ok: true, kanvas: l.objects.map((o) => o.customMetadata || {}).filter((m) => m.anggota === s.i) });
      }
      if (request.method !== 'POST') return tolak('tidak-ada', 404);
      if (!boleh(`kanvas:${s.i}`, 10)) return tolak('terlalu-sering', 429);
      const karya = String(b.karya || '');
      if (!KARYA_KANVAS.test(karya)) return tolak('karya');
      const daftarK = await daftarKanvas(env, url.origin);
      const w = daftarK.karya.find((x) => x.karya === karya);
      if (!w) return tolak('karya');
      if (!(Number(w.harga) >= daftarK.min)) return tolak('di-bawah-minimum');
      const kirim = alamatKirim(b);
      if (!kirim) return tolak('alamat-kirim');
      const a = (await baca(B, `anggota/${s.i}.json`))?.data;
      const milik = new Set((a?.dompet || []).map((x) => String(x).toLowerCase()));
      if (!milik.size) return tolak('perlu-dompet');
      const pemilik = await pemilikToken(w.kontrak, w.id);
      if (!pemilik || !milik.has(pemilik)) return tolak('bukan-pemilik', 403);
      const kini = Date.now();
      const d = { karya, judul: w.judul, harga: Number(w.harga), kontrak: w.kontrak, id: w.id, besar: w.besar, kecil: w.kecil, dompet: pemilik, anggota: s.i, alamat: kirim, status: 'diminta', waktu: kini, riwayat: [{ status: 'diminta', waktu: kini }] };
      if (!(await buatSekali(B, kunciKanvas(karya), d, metaKanvas(d)))) return tolak('kanvas-ada', 409);
      return jawabJson({ ok: true, kanvas: metaKanvas(d) });
    }

    // ── high-resolution download of a work: only for the museum (admin) and for the wallet that owns the work's token
    //    (owner, 24 Dec 2026: "Tombol unduh hanya untuk pemilik dan yg berhasil membeli"). The works are listed by the build
    //    (/unduh.json, situs.mjs: page → contract, token number, picture); ownership is read on chain at every request. The
    //    file is enlarged by the print Worker while it downloads, so no high-resolution copy is stored on the site.
    if (jalur === 'unduh' && request.method === 'GET') {
      if (!s) return tolak('perlu-masuk', 401);
      const hal = String(url.searchParams.get('jalur') || '').replace(/^\/en\//, '/');
      if (!/^\/[a-z0-9-]+(\/[a-z0-9-]+){0,4}\/$/.test(hal)) return tolak('masukan');
      const ru = await env.ASSETS.fetch(new Request(`${url.origin}/unduh.json`));
      const w = ru.ok ? (await ru.json().catch(() => ({})))[hal] : null;
      const film = /^[a-z0-9-]+\/[0-9a-f]{8}$/.test(String(w?.v || ''));
      if (!w || !ALAMAT.test(String(w.k || '')) || !/^\d{1,20}$/.test(String(w.n ?? '')) || (!film && (!/^\/media\/[0-9a-z/_-]+\.(webp|jpg|png)$/.test(String(w.g || '')) || String(w.g).includes('..')))) return tolak('tidak-ada', 404);
      if (s.r !== 'admin') {
        if (!boleh(`unduh:${s.i}`, 30)) return tolak('terlalu-sering', 429);
        const a = (await baca(B, `anggota/${s.i}.json`))?.data;
        const milik = new Set((a?.dompet || []).map((x) => String(x).toLowerCase()));
        if (!milik.size) return tolak('perlu-dompet', 403);
        const pemilik = await pemilikToken(w.k, w.n);
        if (!pemilik || !milik.has(pemilik)) return tolak('bukan-pemilik', 403);
      }
      if (url.searchParams.get('cek') === '1') return jawabJson({ ok: true, boleh: true });
      const nama = `axto-${hal.replace(/^\/|\/$/g, '').replace(/[^a-z0-9]+/gi, '-')}`;
      const kepala = (jenis, berkas, cara) => ({ 'content-type': jenis, 'content-disposition': `attachment; filename="${berkas}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-cetak': cara });
      // a film: its original file, whole, as it was filmed (owner, 27 Dec 2026: "agar bisa di buka dan di download pembeli")
      if (film) {
        const o = await B.get(`asli/atelier/${w.v}.mp4`);
        if (!o) return tolak('belum-siap', 404);
        return new Response(o.body, { headers: { ...kepala('video/mp4', `${nama}.mp4`, 'asli'), ...(o.size ? { 'content-length': String(o.size) } : {}) } });
      }
      const sumber = () => env.ASSETS.fetch(new Request(`${url.origin}${w.g}`));
      if (env.CETAK) {
        try {
          const asli = await sumber();
          if (asli.ok) {
            const r = await env.CETAK.fetch(new Request('https://cetak.axto/?panjang=4800', { method: 'POST', body: await asli.arrayBuffer(), headers: { 'content-type': asli.headers.get('content-type') || 'image/webp' } }));
            if (r.ok && r.body) return new Response(r.body, { headers: kepala('image/jpeg', `${nama}.jpg`, r.headers.get('x-cetak') || 'besar') });
          }
        } catch {}
      }
      const asli = await sumber();
      if (!asli.ok) return tolak('tidak-ada', 404);
      return new Response(asli.body, { headers: kepala(asli.headers.get('content-type') || 'image/webp', `${nama}.${(w.g.split('.').pop())}`, 'asli') });
    }

    // ── admin ──
    if (jalur === 'admin/masuk' && POST) {
      if (!boleh(`admin:${ip}`, 5)) return tolak('terlalu-sering', 429);
      let siapa;
      if (b.tanda) {
        const alamat = await periksaTanda(B, host, b.pesan, b.tanda);
        if (!(await pemilikRantai(env, url.origin)).has(alamat)) return tolak('bukan-admin', 403);
        siapa = alamat;
      } else siapa = await adminSendiri(B, { email: b.email, sandi: b.sandi, kode: b.kode });
      return jawabJson({ ok: true }, 200, { 'set-cookie': await kukiSesi(B, { i: siapa, r: 'admin' }, SESI_ADMIN_MS) });
    }
    if (jalur.startsWith('admin/')) {
      if (s?.r !== 'admin') return tolak('perlu-admin', 401);
      // ── security: the admin 2FA (shown again for more devices, or set up when none exists) and the admin password ──
      if (jalur === 'admin/keamanan' && request.method === 'GET') {
        const a = await baca(B, 'sistem/admin.json');
        return jawabJson({ ok: true, ada2fa: Boolean((await baca(B, 'sistem/admin-2fa.json'))?.data?.totp), email: a?.data?.email ?? null });
      }
      if (jalur === 'admin/2fa/tampil' && POST) {
        const rahasia = await kodeAdmin(B, b.kode);
        return jawabJson({ ok: true, rahasia, uri: uriTotp(rahasia) });
      }
      if (jalur === 'admin/2fa/baru' && POST) {
        if ((await baca(B, 'sistem/admin-2fa.json'))?.data?.totp) return tolak('2fa-ada', 409);
        const rahasia = keB32(acak(20));
        await B.put('sistem/admin-2fa-calon.json', JSON.stringify({ totp: rahasia, t: Date.now(), oleh: s.i }), JSONH);
        return jawabJson({ ok: true, rahasia, uri: uriTotp(rahasia) });
      }
      if (jalur === 'admin/2fa/aktifkan' && POST) {
        const c = await baca(B, 'sistem/admin-2fa-calon.json');
        if (!c?.data?.totp || Date.now() - c.data.t > 30 * 60_000) return tolak('kedaluwarsa');
        if ((await langkahTotp(c.data.totp, b.kode)) < 0) return tolak('kode-2fa');
        if (!(await buatSekali(B, 'sistem/admin-2fa.json', { totp: c.data.totp, dibuat: Date.now(), oleh: s.i }))) return tolak('2fa-ada', 409);
        await B.delete('sistem/admin-2fa-calon.json');
        return jawabJson({ ok: true });
      }
      if (jalur === 'admin/sandi' && POST) {
        const e = String(b.email ?? '').trim().toLowerCase(), p = String(b.sandi ?? '');
        if (!EMAIL.test(e)) return tolak('email');
        if (p.length < 10 || p.length > 200) return tolak('sandi-pendek');
        await kodeAdmin(B, b.kode);
        await B.put('sistem/admin.json', JSON.stringify({ email: e, sandi: await hashSandi(p), dibuat: Date.now(), oleh: s.i }), JSONH);
        return jawabJson({ ok: true });
      }
      if (jalur === 'admin/surat' || jalur.startsWith('admin/surat/')) return await suratAdmin({ jalur, request, b, B, env, admin: s.i });
    // model portraits (the face of a consenting model), kept private in this bucket and served by /potret/
    if (jalur === 'admin/potret' && request.method === 'POST') {
      const model = String(b.model || ''), pose = String(b.pose || '');
      if (!/^[a-z0-9-]{1,24}$/.test(model) || !/^p\d{1,2}$/.test(pose)) return tolak('masukan');
      let byte;
      try { byte = Uint8Array.from(atob(String(b.data || '')), (c) => c.charCodeAt(0)); } catch { return tolak('masukan'); }
      // a WebP file (RIFF….WEBP), at most 120 KB
      if (byte.length < 32 || byte.length > 120_000 || String.fromCharCode(...byte.subarray(0, 4)) !== 'RIFF' || String.fromCharCode(...byte.subarray(8, 12)) !== 'WEBP') return tolak('berkas');
      await B.put(`potret/${model}/${pose}.webp`, byte, { httpMetadata: { contentType: 'image/webp' }, customMetadata: { oleh: s.i, waktu: String(Date.now()) } });
      return jawabJson({ ok: true, model, pose, ukuran: byte.length });
    }
    if (jalur === 'admin/potret' && request.method === 'GET') {
      const l = await B.list({ prefix: 'potret/', limit: 200 });
      return jawabJson({ ok: true, potret: l.objects.map((o) => o.key.slice(7, -5)) });
    }
      if (jalur === 'admin/anggota') {
        const l = await B.list({ prefix: 'anggota/', limit: 100, cursor: url.searchParams.get('lanjut') || undefined, include: ['customMetadata'] });
        return jawabJson({ ok: true, anggota: l.objects.map((o) => ({ id: o.key.slice(8, -5), ...o.customMetadata })), lanjut: l.truncated ? l.cursor : null });
      }
      if (jalur === 'admin/pesanan' && request.method === 'GET') {
        const l = await B.list({ prefix: 'pesanan/', limit: 200, cursor: url.searchParams.get('lanjut') || undefined, include: ['customMetadata'] });
        return jawabJson({ ok: true, pesanan: l.objects.map((o) => ({ anggota: o.key.split('/')[1], ...o.customMetadata })), lanjut: l.truncated ? l.cursor : null });
      }
      if (jalur === 'admin/pesanan' && request.method === 'POST') {
        const karya = String(b.karya || ''), anggota = String(b.anggota || '');
        if (!KARYA_PESAN.test(karya) || !/^[a-z0-9]{8,40}$/i.test(anggota) || !STATUS_PESAN.includes(b.status)) return tolak('masukan');
        const d = await perbarui(B, `pesanan/${anggota}/${karya.replace(/\//g, '~')}.json`, (x) => (x.status === b.status ? null : { ...x, status: b.status, diubah: Date.now(), oleh: s.i }), metaPesan);
        return d ? jawabJson({ ok: true, pesanan: metaPesan(d) }) : tolak('tidak-ada', 404);
      }
      // canvas claims: every claim with its address, the print file (enlarged only while it is downloaded) and the tracking
      if (jalur === 'admin/kanvas' && request.method === 'GET') {
        const l = await B.list({ prefix: 'kanvas/', limit: 500 });
        const semua = (await Promise.all(l.objects.map((o) => baca(B, o.key)))).filter(Boolean).map((x) => x.data).sort((p, q) => q.waktu - p.waktu);
        return jawabJson({ ok: true, kanvas: semua });
      }
      if (jalur === 'admin/kanvas' && request.method === 'POST') {
        const karya = String(b.karya || ''), status = String(b.status || '');
        if (!KARYA_KANVAS.test(karya) || !STATUS_KANVAS.includes(status)) return tolak('masukan');
        const kurir = teks(b.kurir, 60), resi = teks(b.resi, 80), tautan = teks(b.tautan, 300);
        if (tautan && !/^https:\/\/[^\s"'<>]+$/i.test(tautan)) return tolak('tautan');
        const d = await perbarui(B, kunciKanvas(karya), (x) => {
          if (x.status === status && (x.kurir ?? '') === kurir && (x.resi ?? '') === resi && (x.tautan ?? '') === tautan) return null;
          const riwayat = x.status === status ? x.riwayat ?? [] : [...(x.riwayat ?? []), { status, waktu: Date.now(), oleh: s.i }];
          return { ...x, status, kurir, resi, tautan, riwayat, diubah: Date.now() };
        }, metaKanvas);
        return d ? jawabJson({ ok: true, kanvas: d }) : tolak('tidak-ada', 404);
      }
      if (jalur === 'admin/kanvas/unduh' && request.method === 'GET') {
        const karya = String(url.searchParams.get('karya') || '');
        if (!KARYA_KANVAS.test(karya)) return tolak('masukan');
        const c = (await baca(B, kunciKanvas(karya)))?.data;
        if (!c || !/^\/media\/salon\/[0-9a-z-]+\.webp$/.test(c.besar || '')) return tolak('tidak-ada', 404);
        const sumber = () => env.ASSETS.fetch(new Request(`${url.origin}${c.besar}`));
        const nama = `axto-${karya.replace(/[^a-z0-9]+/gi, '-')}`;
        const kepala = (jenis, berkas, cara) => ({ 'content-type': jenis, 'content-disposition': `attachment; filename="${berkas}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-cetak': cara });
        // the print file: enlarged by the print Worker (ops/cetak) while it is downloaded; the stored picture stays small
        if (url.searchParams.get('ringan') !== '1' && env.CETAK) {
          try {
            const asli = await sumber();
            if (asli.ok) {
              const r = await env.CETAK.fetch(new Request('https://cetak.axto/?panjang=9600', { method: 'POST', body: await asli.arrayBuffer(), headers: { 'content-type': 'image/webp' } }));
              if (r.ok && r.body) return new Response(r.body, { headers: kepala('image/jpeg', `${nama}-cetak.jpg`, r.headers.get('x-cetak') || 'besar') });
            }
          } catch {}
        }
        const asli = await sumber();
        if (!asli.ok) return tolak('tidak-ada', 404);
        return new Response(asli.body, { headers: kepala('image/webp', `${nama}.webp`, 'asli') });
      }
      if (jalur === 'admin/voucher' && request.method === 'GET') {
        const l = await B.list({ prefix: 'voucher/', limit: 500, include: ['customMetadata'] });
        return jawabJson({ ok: true, voucher: l.objects.map((o) => ({ kode: o.key.slice(8, -5), ...o.customMetadata })) });
      }
      if (jalur === 'admin/voucher' && request.method === 'POST') {
        const kode = bersihKode(b.kode);
        if (kode.length < 3) return tolak('kode');
        const d = { kode, persen: Math.max(0, Math.min(100, Number(b.persen) || 0)), potongan: Math.max(0, Number(b.potongan) || 0), sampai: b.sampai ? Date.parse(b.sampai) || null : null, aktif: b.aktif !== false, catatan: String(b.catatan || '').slice(0, 140), oleh: s.i, diubah: Date.now() };
        await B.put(`voucher/${kode}.json`, JSON.stringify(d), { ...JSONH, customMetadata: { persen: String(d.persen), potongan: String(d.potongan), sampai: d.sampai ? new Date(d.sampai).toISOString().slice(0, 10) : '', aktif: d.aktif ? '1' : '0', catatan: d.catatan } });
        return jawabJson({ ok: true, voucher: d });
      }
      if (jalur === 'admin/voucher' && request.method === 'DELETE') {
        await B.delete(`voucher/${bersihKode(url.searchParams.get('kode'))}.json`);
        return jawabJson({ ok: true });
      }
    }
    return tolak('tidak-ada', 404);
  } catch (e) {
    const alasan = String(e?.message || 'galat');
    return tolak(/^[a-z0-9-]{2,24}$/.test(alasan) ? alasan : 'galat', alasan === 'sibuk' ? 503 : 400);
  }
}
