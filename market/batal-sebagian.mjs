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
  `function getOrderHash(${KOMP} order) view returns (bytes32 orderHash)`,
  'function getCounter(address offerer) view returns (uint256 counter)',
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
 * get(path) = GET API OpenSea v2 (JSON). Listing tiap token dibaca dari `/listings/collection/<slug>/nfts/<id>/best`
 * (endpoint lama `/orders/base/seaport/listings` kini 405). Mengembalikan [{ hash, token, komponen }].
 */
export async function pilihPesanan({ get, pemilik, kontrak, slug, n, maksHalaman = 40, maksCek = 400 }) {
  const pilih = [];
  const sudah = new Set();
  let next = '';
  let dicek = 0;
  for (let hal = 0; hal < maksHalaman && pilih.length < n && dicek < maksCek; hal += 1) {
    const j = await get(`/chain/base/account/${pemilik}/nfts?collection=${encodeURIComponent(slug)}&limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    const kosong = (j.nfts ?? [])
      .filter((x) => !(x.display_image_url || x.image_url) && (!x.contract || x.contract.toLowerCase() === kontrak.toLowerCase()))
      .map((x) => String(x.identifier));
    for (const id of kosong) {
      if (pilih.length >= n || dicek >= maksCek) break;
      dicek += 1;
      const x = await get(`/listings/collection/${encodeURIComponent(slug)}/nfts/${id}/best`).catch(() => null); // 404 = tidak terlisting
      if (!x?.order_hash || sudah.has(x.order_hash)) continue;
      const k = komponen(x);
      if (!k || k.offerer.toLowerCase() !== pemilik.toLowerCase()) continue;
      const o = k.offer[0];
      // hanya pesanan yang menawarkan token tanpa gambar itu, dari kontrak itu
      if (k.offer.length !== 1 || String(o?.identifierOrCriteria ?? '') !== id || String(o?.token ?? '').toLowerCase() !== kontrak.toLowerCase()) continue;
      sudah.add(x.order_hash);
      pilih.push({ hash: x.order_hash, token: id, komponen: k });
    }
    next = j.next ?? '';
    if (!next) break;
  }
  return pilih;
}

/**
 * SEMUA listing aktif `pemilik` di kontrak `kontrak` (slug `slug`): `/listings/collection/<slug>/all` (berhalaman), lalu
 * listing terbaik per token `ids` sebagai cadangan. Dipakai saat kontrak galeri diganti versi baru: listing versi lama
 * dibatalkan agar harga lama tidak bisa dibeli lagi. Mengembalikan [{ hash, token, komponen }] tanpa duplikat.
 */
export async function pesananKontrak({ get, pemilik, kontrak, slug, ids = [], maksHalaman = 20 }) {
  const pilih = new Map();
  const ambil = (x) => {
    const k = komponen(x);
    if (!x?.order_hash || !k || k.offerer.toLowerCase() !== pemilik.toLowerCase()) return;
    if (!k.offer.length || k.offer.some((o) => String(o.token).toLowerCase() !== kontrak.toLowerCase())) return;
    pilih.set(String(x.order_hash).toLowerCase(), { hash: x.order_hash, token: String(k.offer[0].identifierOrCriteria), komponen: k });
  };
  let next = '';
  for (let h = 0; h < maksHalaman; h += 1) {
    const j = await get(`/listings/collection/${encodeURIComponent(slug)}/all?limit=100${next ? `&next=${encodeURIComponent(next)}` : ''}`).catch(() => null);
    if (!j) break;
    for (const x of j.listings ?? []) ambil(x);
    next = j.next ?? '';
    if (!next) break;
  }
  for (const id of ids) ambil(await get(`/listings/collection/${encodeURIComponent(slug)}/nfts/${id}/best`).catch(() => null)); // 404 = tidak terlisting
  return [...pilih.values()];
}

/** Hash pesanan yang MASIH aktif di Seaport (belum batal, belum terisi penuh) — pemeriksa bahwa listing lama sudah mati. */
export async function hashAktif(provider, hashes, seaport = SEAPORT) {
  const c = new ethers.Contract(seaport, SEAPORT_ABI, provider);
  const aktif = [];
  for (const h of hashes) {
    const s = await c.getOrderStatus(h).catch(() => null);
    if (!s || (!s.isCancelled && (s.totalSize === 0n || s.totalFilled < s.totalSize))) aktif.push(h);
  }
  return aktif;
}

/**
 * Batalkan pesanan terpilih dalam SATU transaksi bila biayanya di bawah batas. wallet = signer 0xc619.
 * Mengembalikan { dikirim, tx, biayaEth, batal: [hash…], token: [id…] } atau { dikirim: false, alasan }.
 */
/** Cek satu pesanan di Seaport: null = aktif & hash komponen sama dengan hash API (counter benar); selain itu alasannya. */
export async function cekSeaport(c, x) {
  const h = await c.getOrderHash(x.komponen).catch(() => null);
  if (!h) return 'hash tidak terbaca';
  if (h.toLowerCase() !== String(x.hash).toLowerCase()) return 'hash tidak cocok (counter/medan beda)';
  const s = await c.getOrderStatus(h).catch(() => null);
  if (!s) return 'status tidak terbaca';
  if (s.isCancelled || s.totalFilled > 0n) return 'sudah tidak aktif';
  return null;
}

export async function batalkan({ wallet, pesanan, seaport = SEAPORT, batasBiayaWei = 30_000_000_000_000n, cadanganWei = 20_000_000_000_000n, log = console.log, cek = cekSeaport }) {
  if (!pesanan.length) return { dikirim: false, alasan: 'tidak ada pesanan terpilih' };
  const prov = wallet.provider;
  const c = new ethers.Contract(seaport, SEAPORT_ABI, wallet);
  // Sebelum bayar gas: hash setiap komponen dihitung Seaport sendiri harus sama dengan hash dari API (counter benar) dan
  // pesanan masih aktif — selain itu dibuang, supaya tidak ada gas terbuang untuk pesanan yang salah/sudah mati.
  // Counter Seaport 0xc619 besar (> 2^53; incrementCounter menambah angka acak) — angka JSON dari API bisa kehilangan
  // presisi. Hanya pesanan ber-counter TERKINI yang masih hidup, jadi counter diambil dari rantai.
  const counter = await c.getCounter(wallet.address).catch(() => null);
  if (counter !== null) for (const x of pesanan) x.komponen = { ...x.komponen, counter: counter.toString() };
  const sah = [];
  for (const x of pesanan) {
    const alasan = await cek(c, x);
    if (alasan) log(`Lewati ${String(x.hash).slice(0, 12)}… (token ${x.token}): ${alasan}`);
    else sah.push(x);
  }
  pesanan = sah;
  if (!pesanan.length) return { dikirim: false, alasan: 'tidak ada pesanan aktif yang cocok di Seaport' };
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
