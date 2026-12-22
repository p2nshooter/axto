/**
 * The nine th website contracts (repository p2nshooter/th), sent in ONE transaction from the gas wallet — owner, 22 Dec 2026:
 * "sekaligus, sekali run". Her wallet app flagged the browser page, so the same transaction can be sent from here instead.
 *
 * The transaction is read from the th repository at a fixed commit (app/public/terbit/rencana.json): one call to the
 * deterministic deployment proxy with a fixed salt. Before anything is sent, this script recomputes the deployer address
 * from the data itself (CREATE2) and the nine website addresses from it, and checks them against the plan.
 *   MODE=simulasi (default): checks, estimates gas and fee, checks the gas wallet's balance. Sends nothing.
 *   MODE=terbit: sends that one transaction, waits for it, then reads all nine contracts back.
 * Logs show contract addresses, gas and ETH amounts only: no wallet address, balance or transaction hash is printed.
 */
import { ethers } from 'ethers';

const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = process.env.MODE || 'simulasi';
const KOMIT = process.env.TH_KOMIT || 'b3551d6';
if (!['simulasi', 'terbit'].includes(MODE)) throw new Error('MODE harus simulasi atau terbit');

const url = `https://raw.githubusercontent.com/p2nshooter/th/${KOMIT}/app/public/terbit/rencana.json`;
const R = await (await fetch(url)).json();
const PROXY = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
if (ethers.getAddress(R.proxy) !== PROXY || R.chainId !== 8453) throw new Error('rencana bukan untuk proxy CREATE2 di Base');
const salt = ethers.dataSlice(R.data, 0, 32);
const kodeInit = ethers.dataSlice(R.data, 32);
const penerbit = ethers.getCreate2Address(PROXY, salt, ethers.keccak256(kodeInit));
if (penerbit !== ethers.getAddress(R.penerbit)) throw new Error('alamat penerbit tidak cocok dengan datanya');
const kas = ethers.getAddress(R.kas);
if (!ethers.dataSlice(kodeInit, ethers.dataLength(kodeInit) - 32).toLowerCase().endsWith(kas.slice(2).toLowerCase())) throw new Error('kas di data tidak sama dengan rencana');
R.th.forEach((s, i) => { if (ethers.getCreateAddress({ from: penerbit, nonce: i + 1 }) !== ethers.getAddress(s.alamat)) throw new Error(`${s.domain}: alamat tidak cocok`); });
console.log(`Rencana th @ ${KOMIT}: penerbit ${penerbit}, Kas v3 ${kas}`);
R.th.forEach((s) => console.log(`  ${s.domain.padEnd(10)} ${s.nama.padEnd(10)} ${s.alamat}`));

const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true });
if ((await provider.getCode(kas)) === '0x') throw new Error('Kas v3 tidak ada di rantai');
if ((await provider.getCode(penerbit)) !== '0x') {
  console.log('\nSudah terbit: penerbit dan kesembilan kontrak sudah ada di Base. Tidak ada yang dikirim.');
  process.exit(0);
}
const gas = await provider.estimateGas({ to: PROXY, data: R.data });
const fee = await provider.getFeeData();
const harga = (fee.maxFeePerGas ?? fee.gasPrice) || 0n;
const oracle = new ethers.Contract('0x[REDACTED-PAN]F', ['function getL1Fee(bytes) view returns (uint256)'], provider);
const ser = ethers.Transaction.from({ chainId: 8453, type: 2, to: PROXY, data: R.data, nonce: 0, gasLimit: gas, maxFeePerGas: harga, maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 0n }).unsignedSerialized;
const l1 = await oracle.getL1Fee(ser).catch(() => 0n);
const biaya = ((gas * 12n) / 10n) * harga + l1;
console.log(`\nSatu transaksi: ${gas} gas (batas dikirim ${(gas * 12n) / 10n}), sekitar ${ethers.formatEther(biaya)} ETH`);

if (!process.env.ETH_KUNCI) throw new Error('secret dompet gas tidak tersedia');
const dompet = new ethers.Wallet(process.env.ETH_KUNCI, provider);
const cukup = (await provider.getBalance(dompet.address)) >= biaya;
console.log(`Saldo dompet gas: ${cukup ? 'cukup' : 'belum cukup'}`);
if (MODE !== 'terbit') { console.log('\nSimulasi selesai. Tidak ada transaksi yang dikirim.'); process.exit(0); }
if (!cukup) throw new Error('saldo dompet gas belum cukup: tidak ada yang dikirim');

const tx = await dompet.sendTransaction({ to: PROXY, data: R.data, gasLimit: (gas * 12n) / 10n });
const rc = await tx.wait(1, 300_000);
if (rc?.status !== 1) throw new Error('transaksi terbit gagal');
console.log(`\nTerkonfirmasi di blok ${rc.blockNumber}, ${rc.gasUsed} gas.`);
await new Promise((t) => setTimeout(t, 4000));
const abi = ['function name() view returns (string)', 'function situs() view returns (string)', 'function KAS() view returns (address)'];
for (const s of R.th) {
  const c = new ethers.Contract(s.alamat, abi, provider);
  const ok = (await c.name()) === s.nama && (await c.situs()) === s.domain && (await c.KAS()) === kas;
  console.log(`  ${s.domain.padEnd(10)} ${ok ? 'aktif dan sesuai' : 'TIDAK SESUAI'} ${s.alamat}`);
  if (!ok) process.exitCode = 1;
}
