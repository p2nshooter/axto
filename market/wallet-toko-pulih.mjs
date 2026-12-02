/**
 * Diagnosa & pemulihan kunci WALLET TOKO di vault (pemilik, 2 Des 2026: „yg ke listing jg masih sedikit … harusnya … lebih
 * dari 50rb“). Mesin listing gagal sejak 1 Des 2026 14:55 UTC: „wallet toko tidak cocok dengan kontrak“ — kunci di vault
 * (`axto-vault-data/store.enc`) bukan lagi kunci wallet toko yang tercatat di kontrak. Penyebab yang mungkin:
 * contracts/scripts/auto-deploy.mjs membuat kunci acak BARU bila pembacaan R2 gagal sesaat (sekarang diperketat).
 *
 * Kunci asli wallet toko = 0xc619…a94b (dipegang pemilik di MetaMask & secret GitHub PENJUAL_PRIVATE_KEY).
 *  MODE=cek (bawaan): cetak HANYA alamat publik & saldo — cfg kontrak, catatan deploy, kunci vault, kunci secret.
 *  MODE=pulihkan: bila kunci secret = alamat toko di kontrak dan kunci vault berbeda → kunci vault yang sekarang DISIMPAN
 *    dulu sebagai cadangan tersegel (`store.enc.cadangan-<waktu>`, tidak ada kunci yang hilang), lalu store.enc diisi kunci
 *    0xc619 (disegel sama persis) dan catatan deploy diselaraskan. Tidak ada transaksi, tidak ada kunci di log.
 */
import { appendFileSync } from 'node:fs';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import { ethers } from 'ethers';
import { realIO, baseProvider, openSealed } from './opensea-list.mjs';

const TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const encKey = () => createHmac('sha256', process.env.CLOUDFLARE_API_KEY || 'local').update('axto:DEPLOYER_ENC').digest();
/** Segel sama persis dengan openSealed (AES-256-GCM, kunci dari Global API Key akun Cloudflare lama). */
export function seal(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', encKey(), iv);
  const ct = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

if (process.argv[1] && /wallet-toko-pulih\.mjs$/.test(process.argv[1])) {
  const io = realIO();
  const prov = baseProvider({ chain: 'base' });
  const saldo = async (a) => (a ? `${ethers.formatEther(await prov.getBalance(a))} ETH` : '-');
  const pendek = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '—');
  try {
    const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
    const dep = JSON.parse(io.r2get('axto-vault-data/deploy-8453.json') || '{}');
    const sealed = io.r2get('axto-vault-data/store.enc');
    let vault = null;
    try { vault = sealed ? new ethers.Wallet(openSealed(sealed)).address : null; } catch { vault = 'TIDAK BISA DIBUKA'; }
    const mentah = (process.env.PENJUAL_PRIVATE_KEY || '').trim().replace(/^0x/i, '');
    const penjual = /^[0-9a-fA-F]{64}$/.test(mentah) ? new ethers.Wallet(`0x${mentah}`) : null;
    tulis(`# Wallet toko (${new Date().toISOString().slice(0, 16)} UTC)`);
    tulis(`- kontrak (cfg/contracts-8453.json store): ${cfg.store ?? '—'} · saldo ${await saldo(cfg.store)}`);
    tulis(`- catatan deploy (vault deploy-8453.json store): ${dep.store ?? '—'}`);
    tulis(`- kunci di vault (store.enc): ${vault ?? 'TIDAK ADA'}${ethers.isAddress(vault ?? '') ? ` · saldo ${await saldo(vault)}` : ''}`);
    tulis(`- kunci secret PENJUAL_PRIVATE_KEY: ${penjual ? penjual.address : 'TIDAK ADA'}`);
    // siapa pemegang kustodi koleksi publik (contoh token #1 tiap koleksi)
    for (const [k, a] of Object.entries(cfg.collections ?? {}).slice(0, 6)) {
      const o = await new ethers.Contract(a, ['function ownerOf(uint256) view returns (address)'], prov).ownerOf(1).catch(() => '');
      tulis(`- ${k} #1 dipegang: ${pendek(o)}`);
    }
    const cocok = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
    if ((process.env.MODE || 'cek') === 'pulihkan') {
      if (!penjual || !cocok(penjual.address, TOKO)) throw new Error('kunci secret bukan 0xc619 — tidak ada yang diubah');
      if (cfg.store && !cocok(cfg.store, penjual.address)) throw new Error('alamat toko di kontrak bukan 0xc619 — tidak ada yang diubah');
      if (cocok(vault, penjual.address)) tulis('- kunci vault sudah benar — tidak ada yang diubah');
      else {
        if (sealed) {
          const cad = `axto-vault-data/store.enc.cadangan-${new Date().toISOString().replace(/[:.]/g, '-')}`;
          io.r2put(cad, sealed);
          if (io.r2get(cad) !== sealed) throw new Error('cadangan kunci vault lama gagal disimpan — tidak ada yang diubah');
          tulis(`- kunci vault lama (${pendek(vault)}) disimpan tersegel: ${cad.split('/').pop()}`);
        }
        io.r2put('axto-vault-data/store.enc', seal(`0x${mentah}`));
        const cek = new ethers.Wallet(openSealed(io.r2get('axto-vault-data/store.enc'))).address;
        if (!cocok(cek, TOKO)) throw new Error('verifikasi store.enc baru gagal');
        tulis(`- store.enc dipulihkan ke wallet toko ${pendek(cek)} ✓`);
      }
      if (!cocok(dep.store, TOKO)) {
        io.r2put('axto-vault-data/deploy-8453.json', JSON.stringify({ ...dep, store: penjual.address, storeDipulihkan: new Date().toISOString() }));
        tulis(`- catatan deploy diselaraskan ke ${pendek(penjual.address)}`);
      }
    }
  } catch (e) {
    tulis(`- GAGAL: ${String(e?.message ?? e).slice(0, 240)}`);
    process.exitCode = 1;
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
}
