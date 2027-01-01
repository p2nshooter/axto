/**
 * The nine th website contracts (repository p2nshooter/th), deployed in ONE run from the gas wallet — owner, 22 Dec 2026:
 * "sekaligus, sekali run"; "harganya $10 semuanya, menggunakan usdc/eth base, buybacknya non aktifin".
 *
 * The plan is read from the th repository at a fixed commit (app/public/terbit/rencana.json): two calls to the deterministic
 * deployment proxy (websites 1–5 and 6–9, each far under the per-transaction gas cap). Before anything is sent, this script
 * recomputes each deployer address from its data (CREATE2), checks the constructor arguments inside the data (treasury,
 * USDC, Chainlink ETH/USD feed, price $10, website range) and the nine website addresses, and checks the feed and the
 * treasury on chain. No other wallet has to sign anything: each contract pays the treasury's OWNER directly.
 *   MODE=simulasi (default): checks, estimates gas and fee, checks the gas wallet's balance. Sends nothing.
 *   MODE=terbit: sends the transactions still missing, waits for each, then reads all nine contracts back.
 * Logs show contract addresses, gas and ETH amounts only: no wallet address, balance or transaction hash is printed.
 */
import { ethers } from 'ethers';

const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = process.env.MODE || 'simulasi';
const KOMIT = process.env.TH_KOMIT || '6af32168879cd74706c918287fcdbd0c24d0c3c9';
if (!['simulasi', 'terbit'].includes(MODE)) throw new Error('MODE harus simulasi atau terbit');

const PROXY = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const FEED = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70';
const HARGA = 10_000_000n;
const R = await (await fetch(`https://raw.githubusercontent.com/p2nshooter/th/${KOMIT}/app/public/terbit/rencana.json`)).json();
if (ethers.getAddress(R.proxy) !== PROXY || R.chainId !== 8453) throw new Error('rencana bukan untuk proxy CREATE2 di Base');
if (ethers.getAddress(R.usdc) !== USDC || ethers.getAddress(R.hargaEth) !== FEED || BigInt(R.harga) !== HARGA) throw new Error('USDC, feed atau harga di rencana tidak sesuai');
const kas = ethers.getAddress(R.kas);
const abi = ethers.AbiCoder.defaultAbiCoder();
const kelompok = R.penerbit.map((k) => {
  const salt = ethers.dataSlice(k.data, 0, 32);
  const kodeInit = ethers.dataSlice(k.data, 32);
  const penerbit = ethers.getCreate2Address(PROXY, salt, ethers.keccak256(kodeInit));
  if (penerbit !== ethers.getAddress(k.penerbit)) throw new Error('alamat penerbit tidak cocok dengan datanya');
  const [a, u, f, h, dari, sampai] = abi.decode(['address', 'address', 'address', 'uint256', 'uint256', 'uint256'], ethers.dataSlice(kodeInit, ethers.dataLength(kodeInit) - 192));
  if (a !== kas || u !== USDC || f !== FEED || h !== HARGA || Number(dari) !== k.dari || Number(sampai) !== k.sampai) throw new Error('argumen di data tidak sama dengan rencana');
  return { ...k, penerbit };
});
R.th.forEach((s, i) => {
  const k = kelompok.find((x) => i + 1 >= x.dari && i + 1 <= x.sampai);
  if (!k || ethers.getCreateAddress({ from: k.penerbit, nonce: i + 2 - k.dari }) !== ethers.getAddress(s.alamat)) throw new Error(`${s.domain}: alamat tidak cocok`);
});
console.log(`Rencana th @ ${KOMIT}: harga $10 per NFT (USDC/ETH), pembayaran langsung ke OWNER Kas v3 ${kas}`);
R.th.forEach((s) => console.log(`  ${s.domain.padEnd(10)} ${s.nama.padEnd(10)} ${s.alamat}`));

const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true });
const kasC = new ethers.Contract(kas, ['function OWNER() view returns (address)'], provider);
const OWNER = await kasC.OWNER();
if (OWNER === ethers.ZeroAddress) throw new Error('OWNER Kas tidak terbaca');
const feed = new ethers.Contract(FEED, ['function description() view returns (string)', 'function decimals() view returns (uint8)', 'function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'], provider);
const [, jawab, , waktu] = await feed.latestRoundData();
if ((await feed.description()) !== 'ETH / USD' || (await feed.decimals()) !== 8n || jawab <= 0n || Date.now() / 1000 - Number(waktu) > 3600) throw new Error('feed ETH/USD tidak sesuai atau terlalu lama');
console.log(`Feed ETH/USD: $${(Number(jawab) / 1e8).toFixed(2)}`);

const belum = [];
for (const k of kelompok) {
  if ((await provider.getCode(k.penerbit)) !== '0x') console.log(`Situs ${k.dari}–${k.sampai}: sudah terbit, dilewati.`);
  else belum.push(k);
}
if (!belum.length) { console.log('\nSudah terbit semua: kesembilan kontrak sudah ada di Base. Tidak ada yang dikirim.'); process.exit(0); }

const fee = await provider.getFeeData();
const harga = (fee.maxFeePerGas ?? fee.gasPrice) || 0n;
const oracle = new ethers.Contract(ethers.getAddress(`0x42${'0'.repeat(37)}f`), // Base GasPriceOracle predeploy
   ['function getL1Fee(bytes) view returns (uint256)'], provider);
let total = 0n;
for (const k of belum) {
  k.gas = await provider.estimateGas({ to: PROXY, data: k.data });
  k.batas = (k.gas * 12n) / 10n;
  if (k.batas >= 16_777_216n) throw new Error('batas gas melewati batas per transaksi');
  const ser = ethers.Transaction.from({ chainId: 8453, type: 2, to: PROXY, data: k.data, nonce: 0, gasLimit: k.batas, maxFeePerGas: harga, maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 0n }).unsignedSerialized;
  const l1 = await oracle.getL1Fee(ser).catch(() => 0n);
  k.biaya = k.batas * harga + l1;
  total += k.biaya;
  console.log(`Situs ${k.dari}–${k.sampai}: ${k.gas} gas (batas ${k.batas}), sekitar ${ethers.formatEther(k.biaya)} ETH`);
}
console.log(`\nTotal ${belum.length} transaksi: sekitar ${ethers.formatEther(total)} ETH (batas atas)`);

if (!process.env.ETH_KUNCI) throw new Error('secret dompet gas tidak tersedia');
const dompet = new ethers.Wallet(process.env.ETH_KUNCI, provider);
const cukup = (await provider.getBalance(dompet.address)) >= total;
console.log(`Saldo dompet gas: ${cukup ? 'cukup' : 'belum cukup'}`);
if (MODE !== 'terbit') { console.log('\nSimulasi selesai. Tidak ada transaksi yang dikirim.'); process.exit(0); }
if (!cukup) throw new Error('saldo dompet gas belum cukup: tidak ada yang dikirim');

for (const k of belum) {
  const tx = await dompet.sendTransaction({ to: PROXY, data: k.data, gasLimit: k.batas });
  const rc = await tx.wait(1, 300_000);
  if (rc?.status !== 1) throw new Error(`transaksi situs ${k.dari}–${k.sampai} gagal`);
  console.log(`Situs ${k.dari}–${k.sampai}: terkonfirmasi di blok ${rc.blockNumber}, ${rc.gasUsed} gas.`);
}
await new Promise((t) => setTimeout(t, 4000));
const nftAbi = ['function name() view returns (string)', 'function situs() view returns (string)', 'function PENERIMA() view returns (address)', 'function HARGA() view returns (uint256)', 'function hargaEth() view returns (uint256)'];
for (const s of R.th) {
  const c = new ethers.Contract(s.alamat, nftAbi, provider);
  const ok = (await c.name()) === s.nama && (await c.situs()) === s.domain && (await c.PENERIMA()) === OWNER && (await c.HARGA()) === HARGA && (await c.hargaEth()) > 0n;
  console.log(`  ${s.domain.padEnd(10)} ${ok ? 'aktif dan sesuai' : 'TIDAK SESUAI'} ${s.alamat}`);
  if (!ok) process.exitCode = 1;
}
