#!/usr/bin/env node
/**
 * Salinan kode vault (repo coinaxto `src/methods.js` + `src/sign.js`) untuk uji ujung-ke-ujung `test/e2e.test.mjs`.
 *
 * Sejak 3 Des 2026 repo axto dan coinaxto PRIVAT (pemilik). Token bawaan GitHub Actions hanya bisa membaca repo sendiri,
 * jadi CI axto tidak lagi bisa meng-checkout coinaxto. Uji e2e tetap berjalan penuh dengan salinan PERSIS di
 * `test/vault-salinan/src/`. Setiap kali kode vault asli tersedia (sesi lokal dengan kedua repo, atau CI dengan secret
 * `VAULT_REPO_TOKEN`), salinan dibandingkan byte-per-byte — beda sedikit saja = gagal, sampai salinan diperbarui.
 *
 *   node scripts/salin-vault.mjs [folder-coinaxto]          → salin ulang dari repo coinaxto
 *   node scripts/salin-vault.mjs --cek [folder-coinaxto]    → bandingkan saja (kode keluar 1 bila berbeda)
 * Folder bawaan: ../../coinaxto (di samping repo axto).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BERKAS = ['src/methods.js', 'src/sign.js'];
const cek = process.argv.includes('--cek');
const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const asal = resolve(arg || new URL('../../../coinaxto', import.meta.url).pathname);
const salinan = new URL('../test/vault-salinan/', import.meta.url).pathname;

if (!BERKAS.every((b) => existsSync(resolve(asal, b)))) {
  console.error(`kode vault tidak ditemukan di ${asal}`);
  process.exit(cek ? 1 : 2);
}
let beda = 0;
for (const b of BERKAS) {
  const a = readFileSync(resolve(asal, b));
  const tujuan = resolve(salinan, b);
  const lama = existsSync(tujuan) ? readFileSync(tujuan) : null;
  const sama = lama !== null && Buffer.compare(a, lama) === 0;
  if (cek) {
    console.log(`${sama ? '✓' : '✗'} ${b}${sama ? ' sama dengan coinaxto' : ' BERBEDA dari coinaxto — jalankan: node contracts/scripts/salin-vault.mjs'}`);
    if (!sama) beda += 1;
  } else if (!sama) {
    mkdirSync(resolve(salinan, 'src'), { recursive: true });
    writeFileSync(tujuan, a);
    console.log(`diperbarui: ${b}`);
  }
}
process.exit(beda ? 1 : 0);
