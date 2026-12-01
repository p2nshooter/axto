/**
 * Gas untuk tanda tangan IPFS mahakarya (pemilik, 1 Des 2026: „Kurang saldo gas nya“ · „ambil gas nya di saldo sy yg ada“).
 * Wallet gas 0x2AB7…Fed8 → wallet pemilik kontrak mahakarya 0xc619…a94b, jumlah tetap 0,0001 ETH di Base. Tujuan dan
 * jumlah tidak bisa diubah lewat input. Hanya dikirim bila saldo 0xc619 di bawah 0,0001 ETH.
 */
import { ethers } from 'ethers';
import { gasKey, GAS_WALLET } from './gas-relay.mjs';

const TUJUAN = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const JUMLAH = ethers.parseEther('0.0001');
const prov = new ethers.JsonRpcProvider('https://mainnet.base.org', 8453);
const key = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
if (!key) throw new Error('kunci wallet gas tidak ada');
const g = new ethers.Wallet(key, prov);
if (g.address.toLowerCase() !== GAS_WALLET.toLowerCase()) throw new Error('kunci bukan wallet gas pemilik');
const sebelum = await prov.getBalance(TUJUAN);
console.log(`saldo 0xc619 ${ethers.formatEther(sebelum)} ETH · wallet gas ${ethers.formatEther(await prov.getBalance(g.address))} ETH`);
if (sebelum >= JUMLAH) { console.log('saldo 0xc619 sudah cukup — tidak dikirim'); process.exit(0); }
const tx = await g.sendTransaction({ to: TUJUAN, value: JUMLAH });
await tx.wait();
console.log(`terkirim 0,0001 ETH → 0xc619 · tx https://basescan.org/tx/${tx.hash} · saldo 0xc619 kini ${ethers.formatEther(await prov.getBalance(TUJUAN))} ETH`);
