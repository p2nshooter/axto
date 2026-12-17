/**
 * Segel kecil untuk data yang tidak boleh terbaca di repo publik (misalnya alamat penerima yang harus masuk ke konstruktor
 * kontrak saat terbit): ECIES secp256k1 (ECDH) + HKDF-SHA256 + AES-256-GCM.
 *  - `tutup` mengunci teks untuk kunci publik sebuah dompet; hanya kunci privat dompet itu (disimpan sebagai secret GitHub)
 *    yang bisa membukanya. Berkas segel aman disimpan di repo publik.
 *  - `buka` gagal (tag GCM tidak cocok) bila kuncinya salah; isi segel tidak pernah dicetak.
 *
 * CLI (dijalankan di mesin sendiri, bukan di workflow): TEKS=… node scripts/segel.mjs tutup <kunci-publik-hex> > segel.json
 */
import { secp256k1 } from '@noble/curves/secp256k1';
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const INFO = 'axto-segel-v1';
const SKEMA = 'secp256k1-ecdh+hkdf-sha256+aes-256-gcm';
const hex = (b) => Buffer.from(b).toString('hex');
const bytes = (h) => Buffer.from(String(h).trim().replace(/^0x/, ''), 'hex');
const kunciAES = (rahasia, efemeral) => Buffer.from(hkdfSync('sha256', rahasia, efemeral, INFO, 32));

export function tutup(teks, kunciPublik) {
  const efemeral = secp256k1.utils.randomPrivateKey();
  const efemeralPub = secp256k1.getPublicKey(efemeral, true);
  const rahasia = secp256k1.getSharedSecret(efemeral, bytes(kunciPublik), true).slice(1);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunciAES(rahasia, efemeralPub), iv);
  c.setAAD(Buffer.from(INFO));
  const data = Buffer.concat([c.update(String(teks), 'utf8'), c.final()]);
  return { v: 1, skema: SKEMA, efemeral: hex(efemeralPub), iv: hex(iv), data: hex(data), tag: hex(c.getAuthTag()) };
}

export function buka(segel, kunciPrivat) {
  if (segel?.v !== 1 || segel?.skema !== SKEMA) throw new Error('format segel tidak dikenal');
  const efemeralPub = bytes(segel.efemeral);
  const rahasia = secp256k1.getSharedSecret(bytes(kunciPrivat), efemeralPub, true).slice(1);
  const d = createDecipheriv('aes-256-gcm', kunciAES(rahasia, efemeralPub), bytes(segel.iv));
  d.setAAD(Buffer.from(INFO));
  d.setAuthTag(bytes(segel.tag));
  return Buffer.concat([d.update(bytes(segel.data)), d.final()]).toString('utf8');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [perintah, kunciPublik] = process.argv.slice(2);
  if (perintah !== 'tutup' || !kunciPublik || !process.env.TEKS) {
    console.error('pakai: TEKS=… node scripts/segel.mjs tutup <kunci-publik-hex>');
    process.exit(2);
  }
  console.log(JSON.stringify(tutup(process.env.TEKS, kunciPublik), null, 2));
}
