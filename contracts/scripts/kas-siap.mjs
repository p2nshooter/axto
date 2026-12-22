/**
 * Kas v3 readiness (owner, 21 Dec 2026): what is still missing before the Kas can sell and buy back, and what each step costs.
 *
 * The Kas needs three things from three wallets. Their addresses are read from the Kas contract itself, never written here:
 *   1. OWNER   : daftarGaleri(g) for each gallery and partner contract       (the owner signs this herself)
 *   2. MUSEUM  : setApprovalForAll(Kas, true) on each gallery and partner   (this workflow, mode "kirim", with the gas wallet)
 *   3. BUYBACK : approve(Kas) for USDC and WETH                             (the owner signs this herself)
 *
 * MODE=simulasi (default): read only. Checks every contract, estimates gas and fees for every missing step. Needs no secret.
 * MODE=kirim: sends only step 2, and only if the gas wallet is the Kas's MUSEUM. Nothing else is ever signed here.
 * Logs show counts, gas and ETH amounts only: no wallet address, balance or transaction hash is printed.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { ethers } from 'ethers';

const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = process.env.MODE || 'simulasi';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const WETH = '0x4200000000000000000000000000000000000006';
const ORACLE = '0x420000000000000000000000000000000000000F';
const MAKS = ethers.MaxUint256;

const KAS_ABI = [
  'function OWNER() view returns (address)',
  'function MUSEUM() view returns (address)',
  'function BUYBACK() view returns (address)',
  'function galeri(address) view returns (bool)',
  'function daftarGaleri(address g)',
];
const NFT_ABI = [
  'function KAS() view returns (address)',
  'function isApprovedForAll(address pemilik, address operator) view returns (bool)',
  'function setApprovalForAll(address operator, bool ok)',
];
const ERC20_ABI = ['function allowance(address, address) view returns (uint256)', 'function approve(address, uint256) returns (bool)'];
const ORACLE_ABI = ['function getL1Fee(bytes) view returns (uint256)'];

const log = (...a) => console.log(...a);
const eth = (wei) => `${Number(ethers.formatEther(wei)).toFixed(8)} ETH`;

if (!['simulasi', 'kirim'].includes(MODE)) throw new Error('MODE harus simulasi atau kirim');

const catatan = JSON.parse(readFileSync(new URL('../terbit/nft.json', import.meta.url), 'utf8'));
const kasAlamat = ethers.getAddress(catatan.kas);
const kontrak = [
  ...Object.entries(catatan.galeri).map(([n, a]) => [n, ethers.getAddress(a)]),
  ...Object.entries(catatan.mitra).map(([n, a]) => [`mitra ${n}`, ethers.getAddress(a)]),
];

const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true });
const kas = new ethers.Contract(kasAlamat, KAS_ABI, provider);
const oracle = new ethers.Contract(ORACLE, ORACLE_ABI, provider);
const [OWNER, MUSEUM, BUYBACK] = await Promise.all([kas.OWNER(), kas.MUSEUM(), kas.BUYBACK()]);
const fee = await provider.getFeeData();
const hargaGas = (fee.maxFeePerGas ?? fee.gasPrice) || 0n;

/** gas and fee of one call from one wallet: L2 gas x max fee, plus Base's L1 data fee */
async function biaya(dari, ke, data) {
  const gas = await provider.estimateGas({ from: dari, to: ke, data });
  const tx = ethers.Transaction.from({ chainId: 8453, type: 2, to: ke, data, nonce: 0, gasLimit: gas, maxFeePerGas: hargaGas, maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 0n });
  const l1 = await oracle.getL1Fee(tx.unsignedSerialized).catch(() => 0n);
  return { gas, wei: gas * hargaGas + l1 };
}

const langkah = { owner: [], museum: [], buyback: [] };
let salah = 0;
const tertunda = [];
log(`Kas v3: ${kasAlamat}`);
for (const [nama, alamat] of kontrak) {
  const nft = new ethers.Contract(alamat, NFT_ABI, provider);
  const [kasNya, terdaftar, disetujui] = await Promise.all([nft.KAS(), kas.galeri(alamat), nft.isApprovedForAll(MUSEUM, kasAlamat)]);
  if (kasNya === ethers.ZeroAddress) {
    // NFT Partner contracts: their Kas and agreement are fixed by the owner once the agreement is final
    log(`  ${nama.padEnd(12)} belum dihubungkan ke Kas (menunggu perjanjian final), dilewati`);
    tertunda.push(nama);
    continue;
  }
  if (ethers.getAddress(kasNya) !== kasAlamat) {
    log(`  ${nama}: KAS() kontrak ini bukan Kas v3, dilewati`);
    salah++;
    continue;
  }
  log(`  ${nama.padEnd(12)} terdaftar di Kas: ${terdaftar ? 'ya' : 'belum'} | Museum menyetujui Kas: ${disetujui ? 'ya' : 'belum'}`);
  if (!terdaftar) langkah.owner.push({ nama, ke: kasAlamat, data: kas.interface.encodeFunctionData('daftarGaleri', [alamat]) });
  if (!disetujui) langkah.museum.push({ nama, ke: alamat, data: nft.interface.encodeFunctionData('setApprovalForAll', [kasAlamat, true]) });
}
for (const [nama, token] of [['USDC', USDC], ['WETH', WETH]]) {
  const t = new ethers.Contract(token, ERC20_ABI, provider);
  const izin = await t.allowance(BUYBACK, kasAlamat);
  log(`  izin ${nama} BUYBACK ke Kas: ${izin > 0n ? 'ada' : 'belum'}`);
  if (izin === 0n) langkah.buyback.push({ nama: `approve ${nama}`, ke: token, data: t.interface.encodeFunctionData('approve', [kasAlamat, MAKS]) });
}

const ringkasan = {};
log(`\nHarga gas sekarang: ${ethers.formatUnits(hargaGas, 'gwei')} gwei (batas atas)`);
for (const [peran, dari] of [['owner', OWNER], ['museum', MUSEUM], ['buyback', BUYBACK]]) {
  let gas = 0n;
  let wei = 0n;
  for (const l of langkah[peran]) {
    const b = await biaya(dari, l.ke, l.data);
    gas += b.gas;
    wei += b.wei;
  }
  const saldo = await provider.getBalance(dari);
  ringkasan[peran] = { langkah: langkah[peran].length, gas: Number(gas), eth: ethers.formatEther(wei), saldoCukup: saldo >= wei };
  log(`${peran.toUpperCase().padEnd(8)} ${langkah[peran].length} transaksi, ${gas} gas, sekitar ${eth(wei)}; saldo ${langkah[peran].length === 0 || saldo >= wei ? 'cukup' : 'belum cukup'}`);
}
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/kas-siap.json', import.meta.url), JSON.stringify({ waktu: new Date().toISOString(), mode: MODE, ringkasan, tertunda }, null, 2));
if (tertunda.length) log(`Menunggu perjanjian final: ${tertunda.join(', ')}`);

if (salah) throw new Error(`${salah} kontrak tidak menunjuk ke Kas v3`);
if (MODE !== 'kirim') {
  log('\nSimulasi selesai. Tidak ada transaksi yang dikirim.');
  process.exit(0);
}

// ---- kirim: only the MUSEUM step, only with the gas wallet, only if that wallet is the Kas's MUSEUM
if (!process.env.ETH_KUNCI) throw new Error('secret dompet gas tidak tersedia');
const dompet = new ethers.Wallet(process.env.ETH_KUNCI, provider);
if (dompet.address !== ethers.getAddress(MUSEUM)) throw new Error('kunci dompet gas di repo ini bukan kunci wallet Museum Kas v3, jadi tidak ada yang dikirim. Langkah Museum ditandatangani dari wallet Museum sendiri di https://axto.io/aktivasi/');
if (!ringkasan.museum.saldoCukup) throw new Error('saldo dompet gas belum cukup: tidak ada yang dikirim');
let nonce = await provider.getTransactionCount(dompet.address, 'pending');
for (const l of langkah.museum) {
  const tx = await dompet.sendTransaction({ to: l.ke, data: l.data, nonce: nonce++ });
  const r = await tx.wait(1, 180_000);
  if (r?.status !== 1) throw new Error(`${l.nama}: transaksi gagal`);
  log(`  ${l.nama}: Museum menyetujui Kas`);
}
// a fresh read, a moment later: the public RPC is a pool and the next node may lag one block
await new Promise((s) => setTimeout(s, 4000));
for (const l of langkah.museum) {
  const nft = new ethers.Contract(l.ke, NFT_ABI, provider);
  if (!(await nft.isApprovedForAll(MUSEUM, kasAlamat))) log(`  ${l.nama}: belum terbaca di rantai, cek lagi nanti`);
}
log(`\nSelesai: ${langkah.museum.length} persetujuan Museum dikirim.`);
