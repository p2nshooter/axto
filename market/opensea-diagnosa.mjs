/**
 * Diagnosa koin AXTO (baca saja, 1 Des 2026 — persiapan penjualan koin di Base/OpenSea atas perintah pemilik):
 * alamat dari cfg R2 + keadaan nyata kontrak token di rantai Base. Tanpa transaksi.
 */
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';

const io = realIO();
const prov = baseProvider({ chain: 'base' });
const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
const ringkas = Object.fromEntries(Object.entries(cfg).filter(([k]) => k !== 'collections').map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v).slice(0, 300) : v]));
console.log('cfg contracts-8453 (tanpa daftar koleksi):', JSON.stringify(ringkas, null, 1));
const coin = JSON.parse(io.r2get('axto-nft-data/cfg/coin.json') || io.r2get('axto-data/cfg/coin.json') || '{}');
console.log('cfg coin.json:', JSON.stringify(coin));
const W = { penerbit: '0xc619ed31ee18543431479895ff0c137b1934a94b', gas: '0x2AB7f55Be9412a42556484Cf38Fd9B91fA34Fed8', admin: '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166', burn: '0x289632A9be37336EF9Cce7e5958bC6BB5382d5fA' };
for (const [n, a] of Object.entries(W)) console.log(`saldo ETH ${n} ${a}: ${ethers.formatEther(await prov.getBalance(a))}`);
const tok = cfg.token;
if (tok && (await prov.getCode(tok)) !== '0x') {
  const T = new ethers.Contract(tok, ['function name() view returns (string)', 'function symbol() view returns (string)', 'function totalSupply() view returns (uint256)', 'function owner() view returns (address)', 'function tradingEnabled() view returns (bool)', 'function balanceOf(address) view returns (uint256)'], prov);
  console.log(`token ${tok}: ${await T.name().catch(() => '?')} ${await T.symbol().catch(() => '?')} · supply ${ethers.formatEther(await T.totalSupply().catch(() => 0n))} · owner ${await T.owner().catch(() => '?')} · trading ${await T.tradingEnabled().catch(() => '?')}`);
  for (const [n, a] of Object.entries(W)) console.log(`  saldo AXTO ${n}: ${ethers.formatEther(await T.balanceOf(a).catch(() => 0n))}`);
} else console.log(`token: ${tok ? `${tok} (TIDAK ADA KODE di Base)` : 'belum ada di cfg'}`);
