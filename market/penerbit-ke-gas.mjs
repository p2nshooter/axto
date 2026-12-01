/**
 * Pindahkan SELURUH saldo wallet penerbit (0xc619…a94b) ke wallet gas axto.io (0x2AB7…Fed8)
 * (pemilik, 1 Des 2026: „Pindahkan seluruh saldo penerbit ke gasfee“). Dana gas berpusat di wallet gas; mesin cetak
 * mengisi penerbit secukupnya dari sana tepat sebelum transaksi. Kunci penerbit dari vault R2 tersegel, tidak dicetak.
 */
import { ethers } from 'ethers';
import { writeFileSync } from 'node:fs';
import { realIO, openSealed, baseProvider } from './opensea-list.mjs';
import { biayaNyata, biayaL1, PENERBIT } from './mahakarya-terbit.mjs';
import { GAS_WALLET } from './gas-relay.mjs';

const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const fmt = (x) => ethers.formatEther(x);

async function main() {
  const io = realIO();
  const prov = baseProvider({ chain: 'base' });
  const sealed = io.r2get('axto-vault-data/store.enc');
  if (!sealed) throw new Error('kunci penerbit tidak ada di vault');
  const w = new ethers.Wallet(openSealed(sealed), prov);
  if (w.address.toLowerCase() !== PENERBIT) throw new Error('kunci vault bukan wallet penerbit');
  const fee = await biayaNyata(prov);
  const l1 = (await biayaL1(prov, 120)) * 2n;
  const saldo = await prov.getBalance(w.address);
  const ongkos = 21_000n * fee.maxFeePerGas + l1;
  tulis(`# Penerbit ${w.address} → wallet gas ${GAS_WALLET}`);
  tulis(`- saldo penerbit: ${fmt(saldo)} ETH · ongkos transfer ±${fmt(ongkos)} ETH`);
  if (saldo <= ongkos) { tulis('- saldo terlalu kecil untuk dipindah'); return; }
  const tx = await w.sendTransaction({ to: GAS_WALLET, value: saldo - ongkos, gasLimit: 21_000n, ...fee });
  const rc = await tx.wait();
  tulis(`- pindah ${fmt(saldo - ongkos)} ETH · tx ${tx.hash} · status ${rc.status === 1 ? 'BERHASIL' : 'GAGAL'}`);
  tulis(`- saldo akhir (rantai Base): penerbit ${fmt(await prov.getBalance(w.address))} ETH · wallet gas ${fmt(await prov.getBalance(GAS_WALLET))} ETH`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
}

if (process.argv[1] && /penerbit-ke-gas\.mjs$/.test(process.argv[1])) await main();
