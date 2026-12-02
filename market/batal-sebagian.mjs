/**
 * Batalkan SEBAGIAN listing lama wallet toko 0xc619 supaya karya prioritas bisa dilisting (pemilik, 2 Des 2026: „Ya udah
 * batalin sebagian, yg penting alquran ke listing“ · „Lihat kemampuan gas sy jgn asal batalin“ · „cari gas nya yg paling
 * murah, yg hampir gratis“). OpenSea menolak listing baru di atas 50.000 listing aktif per wallet.
 *  - Yang dipilih HANYA listing token yang di OpenSea tidak bergambar („Content not available yet“) dari koleksi sumber
 *    (bawaan Qur'an) — karya yang tampil bagus tidak diturunkan.
 *  - Listing tanpa SignedZone hanya bisa dibatalkan on-chain → SATU transaksi Seaport `cancel` untuk semua pesanan terpilih
 *    (paling murah). Biaya dihitung dulu (gas Base nyata + biaya data L1); melebihi batas biaya atau menyentuh cadangan
 *    saldo → BERHENTI tanpa transaksi.
 *  - Sesudahnya status tiap pesanan dicek di Seaport (isCancelled) dan metadata token diminta dibaca ulang OpenSea (gratis)
 *    agar gambarnya muncul dan sapu penuh melistingnya lagi (listing = tanda tangan, tanpa gas).
 */
import { ethers } from 'ethers';
import { biayaNyata, biayaL1 } from './mahakarya-terbit.mjs';

export const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395';
const ITEM = 'tuple(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)';
const CONS = 'tuple(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)';
const KOMP = `tuple(address offerer,address zone,${ITEM}[] offer,${CONS}[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)`;
export const SEAPORT_ABI = [
  `function cancel(${KOMP}[] orders) returns (bool cancelled)`,
  'function getOrderStatus(bytes32 orderHash) view returns (bool isValidated, bool isCancelled, uint256 totalFilled, uint256 totalSize)',
];

/** Pesanan API OpenSea → OrderComponents Seaport (counter ikut; totalOriginalConsiderationItems dibuang). */
export function komponen(o) {
  const p = o?.protocol_data?.parameters;
  if (!p) return null;
  return {
    offerer: p.offerer, zone: p.zone,
    offer: p.offer.map((x) => ({ itemType: Number(x.itemType), token: x.token, identifierOrCriteria: String(x.identifierOrCriteria), startAmount: String(x.startAmount), endAmount: String(x.endAmount) })),
    consideration: p.consideration.map((x) => ({ itemType: Number(x.itemType), token: x.token, identifierOrCriteria: String(x.identifierOrCriteria), startAmount: String(x.startAmount), endAmount: String(x.endAmount), recipient: x.recipient })),
    orderType: Number(p.orderType), startTime: String(p.startTime), endTime: String(p.endTime), zoneHash: p.zoneHash, salt: String(p.salt), conduitKey: p.conduitKey, counter: String(p.counter ?? 0),
  };
}

/**
 * Pilih `n` pesanan aktif milik `pemilik` untuk token TANPA gambar di koleksi `kontrak` (slug OpenSea `slug`).
 * get(path) = GET API OpenSea v2 (JSON). Mengembalikan [{ hash, token, komponen }].
 */
export async function pilihPesanan({ get, pemilik, kontrak, slug, n, maksHalaman = 40 }) {
  const pilih = [];
  const sudah = new Set();
  let next = '';
  for (let hal = 0; hal < maksHalaman && pilih.length < n; hal += 1) {
    const j = await get(`/chain/base/account/${pemilik}/nfts?collection=${encodeURIComponent(slug)}&limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    const kosong = (j.nfts ?? []).filter((x) => !(x.display_image_url || x.image_url)).map((x) => String(x.identifier));
    for (let i = 0; i < kosong.length && pilih.length < n; i += 20) {
      const ids = kosong.slice(i, i + 20);
      const o = await get(`/orders/base/seaport/listings?asset_contract_address=${kontrak}&maker=${pemilik}&limit=50&${ids.map((t) => `token_ids=${t}`).join('&')}`);
      for (const x of o.orders ?? []) {
        if (pilih.length >= n || sudah.has(x.order_hash)) continue;
        const k = komponen(x);
        if (!k || k.offerer.toLowerCase() !== pemilik.toLowerCase()) continue;
        const token = String(k.offer[0]?.identifierOrCriteria ?? '');
        if (!ids.includes(token)) continue; // hanya pesanan yang menawarkan token tanpa gambar itu
        sudah.add(x.order_hash);
        pilih.push({ hash: x.order_hash, token, komponen: k });
      }
    }
    next = j.next ?? '';
    if (!next) break;
  }
  return pilih;
}

/**
 * Batalkan pesanan terpilih dalam SATU transaksi bila biayanya di bawah batas. wallet = signer 0xc619.
 * Mengembalikan { dikirim, tx, biayaEth, batal: [hash…], token: [id…] } atau { dikirim: false, alasan }.
 */
export async function batalkan({ wallet, pesanan, seaport = SEAPORT, batasBiayaWei = 30_000_000_000_000n, cadanganWei = 20_000_000_000_000n, log = console.log }) {
  if (!pesanan.length) return { dikirim: false, alasan: 'tidak ada pesanan terpilih' };
  const prov = wallet.provider;
  const c = new ethers.Contract(seaport, SEAPORT_ABI, wallet);
  const data = c.interface.encodeFunctionData('cancel', [pesanan.map((x) => x.komponen)]);
  const gas = ((await prov.estimateGas({ from: wallet.address, to: seaport, data })) * 12n) / 10n;
  const fee = await biayaNyata(prov);
  const biaya = gas * fee.maxFeePerGas + (await biayaL1(prov, (data.length - 2) / 2));
  const saldo = await prov.getBalance(wallet.address);
  log(`Batal ${pesanan.length} listing: gas ${gas} · perkiraan biaya ${ethers.formatEther(biaya)} ETH · saldo ${ethers.formatEther(saldo)} ETH`);
  if (biaya > batasBiayaWei) return { dikirim: false, alasan: `biaya ${ethers.formatEther(biaya)} ETH melebihi batas ${ethers.formatEther(batasBiayaWei)} ETH` };
  if (saldo - biaya < cadanganWei) return { dikirim: false, alasan: `saldo ${ethers.formatEther(saldo)} ETH tidak cukup (cadangan ${ethers.formatEther(cadanganWei)} ETH)` };
  const tx = await wallet.sendTransaction({ to: seaport, data, gasLimit: gas, ...fee });
  log(`Transaksi batal sebagian: ${tx.hash}`);
  const rc = await tx.wait();
  if (rc.status !== 1) return { dikirim: true, tx: tx.hash, gagal: true, alasan: 'transaksi gagal di rantai' };
  const batal = [];
  for (const x of pesanan) {
    const s = await c.getOrderStatus(x.hash).catch(() => null);
    if (s?.isCancelled) batal.push(x.hash);
  }
  const biayaNyataWei = rc.gasUsed * (rc.gasPrice ?? fee.maxFeePerGas) + (rc.l1Fee ? BigInt(rc.l1Fee) : 0n);
  return { dikirim: true, tx: tx.hash, biayaEth: ethers.formatEther(biayaNyataWei), batal, token: pesanan.filter((x) => batal.includes(x.hash)).map((x) => x.token) };
}
