/**
 * Serah-terima kunci wallet toko OpenSea ke pemilik (pemilik, 28 Nov 2026: „sy minta phareses eth akun opense untuk sy
 * pasang di meta … Dalam bentuk file txt saja, klo sudah sy download lalu hapus“).
 *
 * Wallet toko dibuat sistem dengan kunci privat acak (tanpa 12 kata). Kuncinya hanya ada terenkripsi di R2 privat
 * (axto-vault-data/store.enc) dan hanya bisa dibuka di runner ini. Jalur aman, tanpa chat/log/GitHub:
 *   1. Portal admin axto.io (login wallet pemilik) membuat pasangan kunci RSA di browser pemilik, pemilik menandatangani
 *      pesan berisi sidik kunci publik itu dengan MetaMask wallet pemilik (owner kontrak NFT).
 *   2. Runner ini memeriksa tanda tangan = wallet pemilik, membuka kunci toko, MENGENKRIPSINYA untuk kunci publik browser
 *      itu (RSA-OAEP-256), lalu menaruh sandinya di R2 privat. Teks asli tidak pernah ditulis ke mana pun.
 *   3. Browser pemilik mengambil sandi, membukanya sendiri, mengunduhkannya sebagai .txt, lalu sandi di R2 dihapus.
 *      Tanpa diunduh, sandi kedaluwarsa & dihapus setelah 24 jam.
 * ENV: CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID
 */
import { createHash, publicEncrypt, constants } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ethers } from 'ethers';
import { realIO, openSealed } from './opensea-list.mjs';

/** Wallet pemilik = owner kontrak NFT (contracts/scripts/auto-deploy.mjs ADMIN, worker ADMIN_WALLET). */
export const OWNER = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
const REQ = 'axto-nft-data/private/handover/req.json';
const RES = 'axto-nft-data/private/handover/res.json';
const MAX_AGE_MS = 2 * 3600_000;

/** Isi pesan yang ditandatangani pemilik (dibangun sama persis di browser, worker dan di sini). */
export const handoverMessage = (store, pubSha, at) =>
  `axto.io — serah-terima kunci wallet toko OpenSea\nWallet toko: ${store}\nSidik kunci browser (SHA-256): ${pubSha}\nWaktu: ${at}`;

/** Periksa permintaan; kembalikan alasan penolakan atau null. Murni (bisa diuji tanpa jaringan). */
export function checkRequest(req, store, now = Date.now(), owner = OWNER) {
  if (!req?.pub || !req?.sig || !req?.at) return 'permintaan tidak lengkap';
  const pubSha = createHash('sha256').update(Buffer.from(req.pub, 'base64')).digest('hex');
  const msg = handoverMessage(store, pubSha, req.at);
  let who = '';
  try { who = ethers.verifyMessage(msg, req.sig); } catch { return 'tanda tangan rusak'; }
  if (who.toLowerCase() !== owner.toLowerCase()) return 'bukan wallet pemilik';
  const age = now - Date.parse(req.at);
  if (!(age >= -300_000 && age <= MAX_AGE_MS)) return 'permintaan kedaluwarsa';
  return null;
}

/** Sandikan kunci untuk kunci publik browser (SPKI base64, RSA-OAEP SHA-256). */
export const sealFor = (pubB64, text) =>
  publicEncrypt({ key: Buffer.from(pubB64, 'base64'), format: 'der', type: 'spki', padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(text, 'utf8')).toString('base64');

export async function run({ io = realIO(), now = Date.now(), log = console.log, owner = OWNER } = {}) {
  const raw = io.r2get(REQ);
  if (!raw) { log('Tidak ada permintaan serah-terima.'); return { idle: true }; }
  let req = null;
  try { req = JSON.parse(raw); } catch { req = null; }
  const sealed = io.r2get('axto-vault-data/store.enc');
  if (!sealed) { log('Wallet toko belum ada.'); return { error: 'no_store' }; }
  const pk = openSealed(sealed);
  const store = new ethers.Wallet(pk).address;
  const bad = checkRequest(req, store, now, owner);
  io.r2del(REQ);
  if (bad) { io.r2put(RES, JSON.stringify({ error: bad, at: new Date(now).toISOString() })); log(`Permintaan ditolak: ${bad}`); return { error: bad }; }
  const body = `${store}\n${pk}`;
  io.r2put(RES, JSON.stringify({ store, ct: sealFor(req.pub, body), at: new Date(now).toISOString() }));
  log(`Serah-terima disiapkan untuk wallet toko ${store} (tersandi untuk browser pemilik).`);
  return { ok: true, store };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const io = realIO();
  io.r2del = (bucketKey) => { try { execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'delete', bucketKey, '--remote'], { stdio: 'pipe' }); } catch { /* sudah tidak ada */ } };
  run({ io }).catch((e) => { console.error(String(e.message || e).slice(0, 200)); process.exit(1); });
}
