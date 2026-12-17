/**
 * Terbitkan AxtoLelang (auctions.my.id) di Base — dijalankan oleh workflow manual `lelang-terbit.yml`.
 *  - Kunci penerbit: env ETH_KUNCI (dari secret dompet gas). Tidak pernah dicetak.
 *  - Alamat pengelola tidak tertulis di repo publik: dibuka dari segel/pengelola-lelang.json (scripts/segel.mjs), yang
 *    hanya bisa dibuka kunci penerbit. Begitu kontrak terbit, alamat itu tentu terbaca di rantai, sebagaimana setiap
 *    penerima pembayaran di blockchain; log workflow tetap tidak mencetaknya.
 *  - MODE=simulasi (bawaan): periksa segel, AXTO, perkiraan gas dan kecukupan saldo; tidak ada yang dikirim.
 *    MODE=terbit: kirim transaksi terbit sekali, periksa isi kontrak, lalu verifikasi kode di Sourcify (dan BaseScan bila
 *    kuncinya ada).
 *  - Log hanya memuat alamat kontrak (publik). Alamat dompet dan hash transaksi tidak pernah dicetak.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { buka } from './segel.mjs';
import { verifikasiKontrak } from './verifikasi.mjs';

const AXTO = '0xa9c94851F7eF17217326287DC7827966e4d14d55'; // koin AXTO di Base (kontrak publik)
const ORACLE_L1 = '0x420000000000000000000000000000000000000F'; // GasPriceOracle OP Stack
const BIAYA_MASUK = ethers.parseEther('100');
const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = process.env.MODE === 'terbit' ? 'terbit' : 'simulasi';
const CATATAN = new URL('../terbit/AxtoLelang.json', import.meta.url);

const publik = new Set([AXTO.toLowerCase(), ORACLE_L1.toLowerCase()]);
/** sembunyikan alamat dompet dan hash dari pesan galat sebelum dicetak */
const bersih = (s) => String(s ?? '')
  .replace(/0x[0-9a-fA-F]{64}/g, '0x…')
  .replace(/0x[0-9a-fA-F]{40}/g, (a) => (publik.has(a.toLowerCase()) ? a : '0x…'))
  .slice(0, 300);
const topeng = (s) => { if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${s}`); };
const log = (m) => console.log(bersih(m));

async function main() {
  const art = JSON.parse(readFileSync(new URL('../out/AxtoLelang.json', import.meta.url), 'utf8'));
  const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true });
  log(`Mode: ${MODE} · jaringan Base (8453)`);

  const kode = await provider.getCode(AXTO);
  const koin = new ethers.Contract(AXTO, ['function symbol() view returns (string)', 'function decimals() view returns (uint8)'], provider);
  if (kode === '0x' || (await koin.symbol()) !== 'AXTO' || (await koin.decimals()) !== 18n) throw new Error('kontrak AXTO tidak sesuai');
  log(`Koin pembayaran: AXTO ${AXTO} · biaya keanggotaan ${ethers.formatEther(BIAYA_MASUK)} AXTO`);

  const kunci = String(process.env.ETH_KUNCI ?? '').trim();
  if (!kunci) {
    log('Kunci penerbit tidak tersedia di repo ini: tidak ada yang bisa diterbitkan.');
    if (MODE === 'terbit') process.exit(1);
    return;
  }
  const dompet = new ethers.Wallet(kunci.startsWith('0x') ? kunci : `0x${kunci}`, provider);
  topeng(dompet.address);

  let pengelola;
  try {
    pengelola = buka(JSON.parse(readFileSync(new URL('../segel/pengelola-lelang.json', import.meta.url), 'utf8')), dompet.privateKey).trim();
  } catch {
    throw new Error('segel alamat pengelola tidak bisa dibuka dengan kunci penerbit ini');
  }
  topeng(pengelola);
  if (!ethers.isAddress(pengelola) || pengelola === ethers.ZeroAddress) throw new Error('isi segel bukan alamat');
  if ((await provider.getCode(pengelola)) !== '0x') log('Catatan: alamat pengelola adalah kontrak, bukan dompet biasa.');
  log('Segel alamat pengelola: terbuka dan sah (alamat tidak dicetak).');

  const pabrik = new ethers.ContractFactory(art.abi, art.bytecode, dompet);
  const tx = await pabrik.getDeployTransaction(AXTO, pengelola, BIAYA_MASUK);
  const gas = await provider.estimateGas({ ...tx, from: dompet.address });
  const fee = await provider.getFeeData();
  const maxFee = (fee.maxFeePerGas ?? fee.gasPrice ?? 0n) * 2n;
  const prioritas = fee.maxPriorityFeePerGas ?? 1_000_000n;
  let l1 = 0n;
  try {
    const oracle = new ethers.Contract(ORACLE_L1, ['function getL1FeeUpperBound(uint256) view returns (uint256)'], provider);
    l1 = await oracle.getL1FeeUpperBound(ethers.dataLength(tx.data) + 68);
  } catch { /* perkiraan L1 tidak tersedia */ }
  const biaya = gas * maxFee + l1;
  const saldo = await provider.getBalance(dompet.address);
  log(`Perkiraan gas: ${gas} unit · biaya maksimum ≈ ${ethers.formatEther(biaya)} ETH (termasuk data L1 ≈ ${ethers.formatEther(l1)} ETH)`);
  log(`Saldo dompet gas cukup: ${saldo >= biaya ? 'ya' : 'TIDAK'}`);
  if (MODE !== 'terbit') return;

  if (existsSync(CATATAN)) throw new Error('AxtoLelang sudah pernah diterbitkan (contracts/terbit/AxtoLelang.json ada) — tidak diulang');
  if (saldo < biaya) throw new Error('saldo dompet gas tidak cukup');
  const kontrak = await pabrik.deploy(AXTO, pengelola, BIAYA_MASUK, { gasLimit: (gas * 12n) / 10n, maxFeePerGas: maxFee, maxPriorityFeePerGas: prioritas });
  const kirim = kontrak.deploymentTransaction();
  const struk = await kirim.wait(2);
  if (struk.status !== 1) throw new Error('transaksi terbit gagal');
  const alamat = await kontrak.getAddress();
  publik.add(alamat.toLowerCase());
  const implementasi = await kontrak.implementasiKotak();
  publik.add(implementasi.toLowerCase());

  const cek = [
    (await kontrak.axto()) === AXTO,
    (await kontrak.pengelola()) === pengelola,
    (await kontrak.biayaMasuk()) === BIAYA_MASUK,
    (await provider.getCode(implementasi)) !== '0x',
    (await kontrak.jumlahLelang()) === 0n,
  ];
  log(`AxtoLelang terbit: ${alamat}`);
  log(`Kotak bayar (implementasi): ${implementasi}`);
  log(`Isi kontrak sesuai: ${cek.every(Boolean) ? 'ya' : `TIDAK ${JSON.stringify(cek)}`}`);
  log(`Gas terpakai: ${struk.gasUsed} unit · biaya ≈ ${ethers.formatEther(struk.gasUsed * struk.gasPrice + (struk.l1Fee ?? 0n))} ETH`);
  log(`https://basescan.org/address/${alamat}`);
  writeFileSync(new URL('../out/terbit-lelang.json', import.meta.url), JSON.stringify({ AxtoLelang: alamat, KotakBayarAnggota: implementasi, blok: struk.blockNumber }));

  await new Promise((s) => setTimeout(s, 15_000));
  await verifikasiKontrak({ address: alamat, txDeploy: kirim.hash, nama: 'AxtoLelang', log }).catch((e) => log(`Verifikasi: ${e?.message ?? e}`));
  if (!cek.every(Boolean)) process.exit(1);
}

main().catch((e) => {
  console.error(`Gagal: ${bersih(e?.shortMessage ?? e?.message ?? e)}`);
  process.exit(1);
});
