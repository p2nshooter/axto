/**
 * Isi gas wallet PENERBIT (0xc619…a94b) dari wallet gas axto.io 0x2AB7…Fed8 (pemilik, 1 Des 2026: „kerjakan ambil gas
 * fee dr sini 0x2AB7f55Be9412a42556484Cf38Fd9B91fA34Fed8“). Hanya secukupnya: saldo penerbit dinaikkan sampai TARGET
 * (deploy kontrak + cetak 50 mahakarya AXTO Worlds + cadangan); sisa tetap di wallet gas untuk WD member.
 * Kunci wallet gas dari secret GitHub (GAS_WALLET_PRIVATE_KEY / GAS_WALLET_MNEMONIC), tidak pernah dicetak.
 */
import { ethers } from 'ethers';
import { writeFileSync } from 'node:fs';
import { gasKey, GAS_WALLET } from './gas-relay.mjs';
import { baseProvider } from './opensea-list.mjs';
import { biayaNyata, biayaL1, PENERBIT } from './mahakarya-terbit.mjs';

export const TARGET = ethers.parseEther(process.env.TARGET_ETH || '0.00006');
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const fmt = (x) => ethers.formatEther(x);

/** Jumlah kiriman: kekurangan penerbit, dibatasi saldo wallet gas dikurangi ongkos transfer. */
export function jumlahKirim({ penerbit, gas, ongkos, target = TARGET }) {
  if (penerbit >= target) return 0n;
  const kurang = target - penerbit;
  const bisa = gas > ongkos ? gas - ongkos : 0n;
  return kurang < bisa ? kurang : bisa;
}

async function main() {
  const prov = baseProvider({ chain: 'base' });
  const key = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
  tulis(`# Isi gas penerbit ${PENERBIT} dari wallet gas ${GAS_WALLET}`);
  if (!key) { tulis('- kunci wallet gas belum ada di secret GitHub — tidak ada yang dikirim'); return; }
  const w = new ethers.Wallet(key, prov);
  if (w.address.toLowerCase() !== GAS_WALLET.toLowerCase()) throw new Error('kunci tidak cocok dengan wallet gas yang ditetapkan pemilik');
  const fee = await biayaNyata(prov);
  const ongkos = 21_000n * fee.maxFeePerGas + (await biayaL1(prov, 120)) * 2n;
  const sp = await prov.getBalance(PENERBIT);
  const sg = await prov.getBalance(w.address);
  tulis(`- saldo awal: penerbit ${fmt(sp)} ETH · wallet gas ${fmt(sg)} ETH · target penerbit ${fmt(TARGET)} ETH`);
  const nilai = jumlahKirim({ penerbit: sp, gas: sg, ongkos });
  if (nilai === 0n) { tulis(sp >= TARGET ? '- penerbit sudah cukup, tidak perlu kiriman' : '- saldo wallet gas tidak cukup untuk dikirim'); }
  else {
    const tx = await w.sendTransaction({ to: PENERBIT, value: nilai, gasLimit: 21_000n, ...fee });
    const rc = await tx.wait();
    tulis(`- kirim ${fmt(nilai)} ETH · tx ${tx.hash} · status ${rc.status === 1 ? 'BERHASIL' : 'GAGAL'}`);
  }
  tulis(`- saldo akhir (dibaca dari rantai Base): penerbit ${fmt(await prov.getBalance(PENERBIT))} ETH · wallet gas ${fmt(await prov.getBalance(w.address))} ETH`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
}

if (process.argv[1] && /isi-gas-penerbit\.mjs$/.test(process.argv[1])) await main();
