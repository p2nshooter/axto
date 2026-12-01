/**
 * Saldo SEMUA wallet AXTO (pemilik, 1 Des 2026: „Cek aja semua saldo sy, mana yg cukup“). Baca saja, tanpa transaksi:
 * ETH di Base & Ethereum untuk wallet sistem (gas, penerbit, deployer) dan wallet pemilik yang tercatat (admin, treasury,
 * presale, vesting, hold, buyback, deposit Indodax). Alamat dari kode & konfigurasi R2; kunci tidak pernah dibuka.
 */
import { ethers } from 'ethers';
import { writeFileSync } from 'node:fs';
import { realIO } from './opensea-list.mjs';

const io = realIO();
const W = {
  'wallet gas (sistem)': '0x2AB7f55Be9412a42556484Cf38Fd9B91fA34Fed8',
  'penerbit NFT 0xc619 (sistem)': '0xc619ed31ee18543431479895ff0c137b1934a94b',
  'deployer (sistem)': '0x1d9DEE978bfeD718C08e12A5b16830276b2cC747',
  'admin / MetaMask pemilik': '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166',
  'treasury pemilik': '0xDC39C04E704b1fec2BE648c49c842B2B17AfEBDA',
  'presale pemilik': '0x114aa45B77f06C07B6Ee0aB03F89FAdaCDc6614C',
  'vesting pemilik': '0x61A0CD9c14EDF48948E39144cc5d8aB4e8A17c62',
  'hold pemilik': '0xeef8b1c3BDE202A77Fe3B24d1f43EbA10498a94c',
};
try {
  const priv = JSON.parse(io.r2get('axto-nft-data/private/config.json') || '{}');
  for (const [k, a] of Object.entries(priv.wallets ?? {})) if (ethers.isAddress(a) && !Object.values(W).some((x) => x.toLowerCase() === a.toLowerCase())) W[`${k} (konfigurasi)`] = a;
} catch { /* tanpa konfigurasi privat */ }
try {
  const pc = JSON.parse(io.r2get('axto-nft-data/pay/cfg.json') || '{}');
  const a = pc.opts?.find((o) => o.coin === 'eth')?.nets?.find((n) => n.net === 'base')?.addr ?? '';
  if (ethers.isAddress(a)) W['deposit ETH Indodax (Base)'] = a;
} catch { /* */ }
const NET = { Base: ['https://mainnet.base.org', 'https://base.llamarpc.com'], Ethereum: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'] };
const prov = Object.fromEntries(Object.entries(NET).map(([n, urls]) => [n, urls.map((u) => new ethers.JsonRpcProvider(u, undefined, { staticNetwork: true }))]));
async function saldo(net, a) {
  for (const p of prov[net]) { try { return await p.getBalance(a); } catch { /* coba RPC lain */ } }
  return null;
}
const out = ['# Saldo semua wallet (dibaca langsung dari rantai)', '', '| Wallet | Alamat | Base (ETH) | Ethereum (ETH) |', '|---|---|---|---|'];
let base = 0n;
for (const [nama, a] of Object.entries(W)) {
  const [b, e] = await Promise.all([saldo('Base', a), saldo('Ethereum', a)]);
  if (b) base += b;
  out.push(`| ${nama} | ${a} | ${b === null ? '?' : ethers.formatEther(b)} | ${e === null ? '?' : ethers.formatEther(e)} |`);
}
out.push('', `Total di Base: ${ethers.formatEther(base)} ETH`);
console.log(out.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
