/**
 * Kirim gas ke wallet PEMILIK kontrak koleksi agar pemilik bisa menandatangani creator fee 2,5% di axto.io/fee
 * (pemilik, 1 Des 2026: „Lah kan blm ada saldo nya“ → „Coba kirim dr deployer“).
 * - Tujuan TETAP: wallet pemilik 0x38Cd…3166 (tidak bisa diubah lewat input).
 * - Sumber: seluruh saldo deployer dulu; bila belum mencapai target, kekurangannya dari wallet gas 0x2AB7…Fed8 (pemilik,
 *   1 Des 2026: semua dana gas berpusat di sana; „Tp ini g cukup gas fee nya“), lalu wallet penerbit — hanya secukupnya.
 * - Kunci hanya dibuka di runner dari vault R2 tersegel; tidak pernah dicetak.
 */
import { ethers } from 'ethers';
import { realIO, openSealed, baseProvider } from './opensea-list.mjs';
import { biayaNyata, biayaL1 } from './mahakarya-terbit.mjs';
import { writeFileSync } from 'node:fs';

export const PEMILIK = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
export const TARGET = ethers.parseEther('0.00003'); // cukup untuk setRoyalty di ±25 koleksi + cadangan (Base)
export const CADANGAN_MAHAKARYA = ethers.parseEther('0.00001'); // selalu tersisa di penerbit (25 mahakarya ±0,000005 ETH)
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const fmt = (x) => ethers.formatEther(x);

/** Jumlah yang bisa dikirim dari `saldo` setelah ongkos transfer sendiri; 0n bila tidak cukup. */
export function bisaKirim(saldo, ongkos) { return saldo > ongkos ? saldo - ongkos : 0n; }

async function main() {
  const io = realIO();
  const prov = baseProvider({ chain: 'base' });
  const fee = await biayaNyata(prov);
  const ongkos = 120_000n * fee.maxFeePerGas + (await biayaL1(prov, 120)) * 2n;
  let pemilik = await prov.getBalance(PEMILIK);
  tulis(`# Gas untuk wallet pemilik ${PEMILIK}`);
  tulis(`- saldo awal pemilik: ${fmt(pemilik)} ETH · target ${fmt(TARGET)} ETH · ongkos satu transfer ±${fmt(ongkos)} ETH`);
  const { gasKey } = await import('./gas-relay.mjs');
  const kunciGas = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
  for (const [nama, kunci] of [['deployer', 'axto-vault-data/deployer.enc'], ['wallet gas', null], ['penerbit', 'axto-vault-data/store.enc']]) {
    if (pemilik >= TARGET) break;
    const sealed = kunci ? io.r2get(kunci) : null;
    if (kunci ? !sealed : !kunciGas) { tulis(`- ${nama}: kunci tidak ada`); continue; }
    const w = new ethers.Wallet(kunci ? openSealed(sealed) : kunciGas, prov);
    const saldo = await prov.getBalance(w.address);
    const kurang = TARGET - pemilik;
    let nilai = bisaKirim(saldo, ongkos + (nama === 'penerbit' ? CADANGAN_MAHAKARYA : 0n));
    if (nama !== 'deployer' && nilai > kurang) nilai = kurang; // dari wallet gas & penerbit hanya secukupnya
    tulis(`- ${nama} ${w.address}: saldo ${fmt(saldo)} ETH → kirim ${fmt(nilai)} ETH`);
    if (nilai === 0n) continue;
    // wallet pemilik kini smart account MetaMask (EIP-7702, sejak tanda tangan berkelompok di /fee): menerima ETH menjalankan
    // kode, jadi 21.000 gas tidak cukup (1 Des 2026: transfer 21.000 gas revert) → gas diperkirakan dari rantai + 30%
    const batas = ((await prov.estimateGas({ from: w.address, to: PEMILIK, value: nilai }).catch(() => 80_000n)) * 13n) / 10n;
    const tx = await w.sendTransaction({ to: PEMILIK, value: nilai, gasLimit: batas, ...fee });
    const rc = await tx.wait();
    tulis(`  tx ${tx.hash} · status ${rc.status === 1 ? 'BERHASIL' : 'GAGAL'}`);
    pemilik = await prov.getBalance(PEMILIK);
  }
  tulis(`- saldo akhir pemilik (dibaca dari rantai Base): ${fmt(pemilik)} ETH`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
}

if (process.argv[1] && /kirim-gas-pemilik\.mjs$/.test(process.argv[1])) await main();
