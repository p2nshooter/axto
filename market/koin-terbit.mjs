/**
 * Koin AXTO di OpenSea (pemilik, 1 Des 2026): terbitkan kontrak voucher `AxtoCoinVoucher` di Base lalu listing paket di
 * OpenSea. Alamat-alamat dari pemilik:
 *  - penjual 0xc619…a94b (wallet toko; kuncinya dibuka dari vault) — menerima 50.000.000 voucher;
 *  - gas 0x2AB7…Fed8 (GAS_WALLET_PRIVATE_KEY / GAS_WALLET_MNEMONIC) — membayar deploy;
 *  - hasil jual & beli 0x38Cd…3166 — owner kontrak + penerima royalti 2,5%;
 *  - bakar 0x2896…d5fA — voucher yang ditukar NFT.
 * Paket listing (harga $10/koin, ETH dari Chainlink Base, 180 hari): 10 · 100 · 1.000 · 10.000 koin. Listing hanya
 * tanda tangan (tanpa gas): conduit OpenSea sudah disetujui kontrak untuk penjual.
 * Tahap: (1) deploy bila cfg/koin-opensea-8453.json belum ada · (2) listing bila OpenSea sudah mengenal kontrak.
 */
import { readFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { realIO, baseProvider, openSealed, usdToEth } from './opensea-list.mjs';
import { gasKey, GAS_WALLET } from './gas-relay.mjs';

const PENJUAL = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
const BAKAR = '0x289632A9be37336EF9Cce7e5958bC6BB5382d5fA';
const FEED = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70';
const HARGA_USD = 10;
const PAKET = (process.env.KOIN_PAKET || '10,100,1000,10000').split(',').map(Number).filter((x) => x > 0);
const HARI = 180;
const CFG = 'axto-nft-data/cfg/koin-opensea-8453.json';
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };

const io = realIO();
const prov = baseProvider({ chain: 'base' });
let cfg = {};
try { cfg = JSON.parse(io.r2get(CFG) || '{}'); } catch { cfg = {}; }

// 1) deploy — hanya bila diminta lewat workflow_dispatch (terbit=ya); jadwal rutin hanya melisting ulang
if ((!cfg.address || (await prov.getCode(cfg.address)) === '0x') && process.env.KOIN_TERBIT !== 'ya') {
  tulis('- kontrak voucher belum terbit — menunggu perintah terbit (workflow_dispatch terbit=ya)');
  process.exit(0);
}
if (!cfg.address || (await prov.getCode(cfg.address)) === '0x') {
  const key = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
  if (!key) throw new Error('kunci wallet gas tidak ada');
  const gas = new ethers.Wallet(key, prov);
  if (gas.address.toLowerCase() !== GAS_WALLET.toLowerCase()) throw new Error('kunci bukan wallet gas pemilik');
  const toko = new ethers.Wallet(openSealed(io.r2get('axto-vault-data/store.enc')), prov);
  if (toko.address.toLowerCase() !== PENJUAL) throw new Error('wallet toko di vault bukan 0xc619…a94b');
  const art = JSON.parse(readFileSync(new URL('../contracts/out/AxtoCoinVoucher.json', import.meta.url), 'utf8'));
  const f = new ethers.ContractFactory(art.abi, art.bytecode, gas);
  const args = [PENJUAL, ADMIN, BAKAR, 'https://axto.io/api/koin/{id}', 'https://axto.io/api/koin/kontrak'];
  const tx0 = await f.getDeployTransaction(...args);
  const est = await prov.estimateGas({ ...tx0, from: gas.address });
  const fee = await prov.getFeeData();
  const perlu = est * ((fee.maxFeePerGas ?? fee.gasPrice ?? 0n) || 1n);
  const saldo = await prov.getBalance(gas.address);
  tulis(`- deploy: perkiraan ${est} gas · biaya L2 maks ±${ethers.formatEther(perlu)} ETH (+ biaya data L1) · saldo wallet gas ${ethers.formatEther(saldo)} ETH`);
  if (saldo < perlu * 2n) throw new Error('saldo wallet gas tidak cukup — tidak ada yang dikirim');
  const c = await f.deploy(...args, { gasLimit: (est * 12n) / 10n });
  const rc = await c.deploymentTransaction().wait();
  cfg = { address: await c.getAddress(), tx: rc.hash, block: rc.blockNumber, at: new Date().toISOString(), penjual: PENJUAL, admin: ADMIN, bakar: BAKAR, biayaEth: ethers.formatEther(rc.fee ?? 0n) };
  io.r2put(CFG, JSON.stringify(cfg));
  tulis(`- TERBIT: ${cfg.address} · tx ${rc.hash} · biaya nyata ${cfg.biayaEth} ETH`);
}
const v = new ethers.Contract(cfg.address, ['function balanceOf(address,uint256) view returns (uint256)', 'function isApprovedForAll(address,address) view returns (bool)'], prov);
tulis(`- kontrak ${cfg.address}: saldo penjual ${await v.balanceOf(PENJUAL, 1)} voucher · conduit disetujui ${await v.isApprovedForAll(PENJUAL, '0x1E0049783F008A0085193E00003D00cd54003c71')}`);

// 2) listing paket di OpenSea
const os = async (path) => { const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } }); return { s: r.status, j: await r.json().catch(() => null) }; };
const kenal = await os(`/api/v2/chain/base/contract/${cfg.address}`);
if (!kenal.j?.collection) {
  tulis(`- OpenSea belum mengenal kontrak (${kenal.s}) — listing di putaran berikutnya`);
} else {
  cfg.opensea = `https://opensea.io/collection/${kenal.j.collection}`;
  const feed = new ethers.Contract(FEED, ['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'], prov);
  const [, harga, , waktu] = await feed.latestRoundData();
  if (harga <= 0n || Date.now() / 1000 - Number(waktu) > 86_400) throw new Error('harga ETH/USD Chainlink basi');
  const toko = new ethers.Wallet(openSealed(io.r2get('axto-vault-data/store.enc')), prov);
  const sdk = await io.sdk(toko, 'base');
  const exp = Math.floor(Date.now() / 1000) + HARI * 86_400;
  const aktif = cfg.listing ?? {};
  for (const q of PAKET) {
    if ((aktif[q] ?? 0) > Date.now() / 1000 + 86_400) continue;
    try {
      await sdk.createListing({ asset: { tokenAddress: cfg.address, tokenId: '1' }, accountAddress: toko.address, amount: usdToEth(HARGA_USD * q, BigInt(harga)), quantity: q, expirationTime: exp });
      aktif[q] = exp;
      tulis(`- listing paket ${q.toLocaleString('id-ID')} AXTO = $${(HARGA_USD * q).toLocaleString('id-ID')} (${usdToEth(HARGA_USD * q, BigInt(harga))} ETH)`);
    } catch (e) { tulis(`- listing paket ${q}: GAGAL ${String(e.message).slice(0, 200)}`); }
  }
  cfg.listing = aktif;
  io.r2put(CFG, JSON.stringify(cfg));
  tulis(`- koleksi: ${cfg.opensea}`);
}
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
