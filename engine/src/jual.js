/**
 * Jual langsung di axto.io — SATU tanda tangan Seaport „bulk order“ per koleksi (pemilik, 2 Des 2026: „Semua karya dan
 * mahakarya yg blm tampil di opensea, jual semua ke axto.io, pastikan tidak jadi beban worker dan CF“ · „Bisa di beli
 * dengan stable coin di axto.io“).
 *
 * Wallet toko 0xc619 menandatangani (sekali per koleksi, di GitHub Actions) akar pohon Merkle berisi SATU pesanan Seaport
 * per token: token itu ↔ USDC seharga mesin (tokenInfo().priceUsd — sama dengan harga OpenSea), uang langsung ke 0xc619,
 * NFT dipindah conduit OpenSea (satu-satunya operator yang diizinkan validator kontrak koleksi). Pembeli menghitung bukti
 * Merkle tokennya sendiri di browser (8.192 pesanan sebongkah + akar bongkahan dari berkas statis), lalu memanggil Seaport
 * `fulfillBasicOrder` dari wallet-nya: bayar dan terima NFT dalam satu transaksi. Tanpa server, tanpa database, tanpa
 * beban worker/CF. Token yang sudah terjual otomatis tidak bisa dibeli lagi (bukan milik 0xc619 lagi).
 *
 * Murni & deterministik; keccak disuntikkan (Node: @noble/hashes, browser: bundel) — penanda tangan dan browser memakai
 * fungsi yang sama. Format pohon = Seaport 1.6 (`_computeBulkOrderProof`): daun = orderHash (EIP-712 OrderComponents),
 * simpul = keccak(kiri ‖ kanan) menurut posisi, daun kosong = 0x00…00; tanda tangan pemenuhan =
 * sig(65 bita) ‖ indeks daun (3 bita) ‖ bukti (tinggi × 32 bita, dari bawah ke atas).
 */
import { PRICE_MIN_USD, PRICE_MAX_USD } from './editions.js';

export const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395'; // Seaport 1.6
export const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71'; // conduit OpenSea (operator yang diizinkan validator)
export const CONDUIT_KEY = '0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000';
export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'; // USDC native Base
export const TOKO = '0xc619eD31EE18543431479895Ff0C137B1934a94B'; // wallet toko (pemegang semua edisi cetak awal)
export const CHAIN_ID = 8453;
/** Domain EIP-712 Seaport 1.6 di Base — dibaca dari `information()` di rantai (2 Des 2026). */
export const DOMAIN_SEPARATOR = '0x1965c52d779fea3b2c530bc1bbedc135c9671ade2fa4748307d92dbcdb47b2e0';
/** Ukuran bongkahan: 2^13 = 8.192 pesanan dihitung browser untuk bukti satu token. */
export const BONGKAH = 13;
export const TINGGI_MAKS = 24; // batas Seaport (2^24 = 16.777.216 pesanan per tanda tangan)
/** BasicOrderType ERC20_TO_ERC721_FULL_OPEN (rute 2, FULL_OPEN). */
export const BASIC_USDC = 8;

const OFFER_ITEM = 'OfferItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)';
const CONS_ITEM = 'ConsiderationItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)';
const ORDER = 'OrderComponents(address offerer,address zone,OfferItem[] offer,ConsiderationItem[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)';
/** String tipe EIP-712 (tipe utama lalu tipe rujukan urut abjad). */
export const TIPE = {
  offer: OFFER_ITEM,
  cons: CONS_ITEM,
  order: ORDER + CONS_ITEM + OFFER_ITEM,
  bulk: (h) => `BulkOrder(OrderComponents${'[2]'.repeat(h)} tree)${CONS_ITEM}${OFFER_ITEM}${ORDER}`,
};

const enc = new TextEncoder();
export function hexKe(h) {
  const s = String(h).replace(/^0x/i, '');
  if (s.length % 2 || /[^0-9a-f]/i.test(s)) throw new Error(`hex tidak sah: ${String(h).slice(0, 20)}`);
  const u = new Uint8Array(s.length / 2);
  for (let i = 0; i < u.length; i += 1) u[i] = parseInt(s.slice(2 * i, 2 * i + 2), 16);
  return u;
}
export const keHex = (u) => `0x${Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('')}`;
function kata(buf, off, v) {
  let x = BigInt(v);
  if (x < 0n || x >= 1n << 256n) throw new RangeError('uint256 di luar rentang');
  for (let i = 31; i >= 0; i -= 1) { buf[off + i] = Number(x & 0xffn); x >>= 8n; }
}
function alamat(buf, off, a) {
  const b = hexKe(a);
  if (b.length !== 20) throw new Error(`alamat tidak sah: ${a}`);
  buf.fill(0, off, off + 12);
  buf.set(b, off + 12);
}

/** Harga USD (bilangan bulat $1.000–$100.000) → satuan USDC (6 desimal). Di luar rentang = galat (tidak pernah ditandatangani). */
export function satuanUsdc(usd) {
  if (!Number.isSafeInteger(usd) || usd < PRICE_MIN_USD || usd > PRICE_MAX_USD) throw new RangeError(`harga di luar rentang: ${usd}`);
  return BigInt(usd) * 1_000_000n;
}

/**
 * Pembuat daun (orderHash) untuk satu koleksi.
 *  o = { kontrak, counter, mulai, akhir, salt, toko?, usdc?, conduitKey? } · harga(t) = harga USD token t (dari mesin).
 * Pesanan token t: offer [ERC721 kontrak #t ×1], consideration [USDC harga → toko], zone 0, FULL_OPEN, conduit OpenSea.
 */
export function pembuatDaun(keccak, o, harga) {
  const toko = o.toko ?? TOKO;
  const offer = new Uint8Array(192); // OfferItem: typehash, itemType, token, identifier, startAmount, endAmount
  offer.set(keccak(enc.encode(TIPE.offer)), 0);
  kata(offer, 32, 2); // ERC721
  alamat(offer, 64, o.kontrak);
  kata(offer, 128, 1);
  kata(offer, 160, 1);
  const order = new Uint8Array(384); // OrderComponents (12 kata)
  order.set(keccak(enc.encode(TIPE.order)), 0);
  alamat(order, 32, toko);
  alamat(order, 64, '0x0000000000000000000000000000000000000000'); // zone
  kata(order, 160, 0); // FULL_OPEN
  kata(order, 192, o.mulai);
  kata(order, 224, o.akhir);
  // kata 8 (zoneHash) = 0
  kata(order, 288, o.salt);
  order.set(hexKe(o.conduitKey ?? CONDUIT_KEY), 320);
  kata(order, 352, o.counter);
  const thCons = keccak(enc.encode(TIPE.cons));
  const cons = new Map();
  const hashCons = (usd) => {
    let h = cons.get(usd);
    if (!h) {
      const b = new Uint8Array(224);
      b.set(thCons, 0);
      kata(b, 32, 1); // ERC20
      alamat(b, 64, o.usdc ?? USDC);
      kata(b, 128, satuanUsdc(usd));
      kata(b, 160, satuanUsdc(usd));
      alamat(b, 192, toko);
      h = keccak(keccak(b)); // hash item → hash larik (1 item)
      cons.set(usd, h);
    }
    return h;
  };
  return {
    /** orderHash pesanan token t (1-based). */
    daun(t) {
      if (!Number.isSafeInteger(t) || t < 1 || t > 0xffffffff) throw new RangeError(`token tidak sah: ${t}`);
      offer[124] = (t >>> 24) & 255;
      offer[125] = (t >>> 16) & 255;
      offer[126] = (t >>> 8) & 255;
      offer[127] = t & 255;
      order.set(keccak(keccak(offer)), 96);
      order.set(hashCons(harga(t)), 128);
      return keccak(order);
    },
  };
}

/** Tinggi pohon untuk n pesanan (≥ 1, ≤ 24). */
export function tinggi(n) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 2 ** TINGGI_MAKS) throw new RangeError(`jumlah pesanan tidak sah: ${n}`);
  return Math.max(1, Math.ceil(Math.log2(n)));
}
/** Akar subpohon kosong setinggi 0..h: Z[0] = 0x00…, Z[k+1] = keccak(Z[k] ‖ Z[k]). */
export function akarKosong(keccak, h) {
  const z = [new Uint8Array(32)];
  const b = new Uint8Array(64);
  for (let k = 0; k < h; k += 1) { b.set(z[k], 0); b.set(z[k], 32); z.push(keccak(b)); }
  return z;
}
/** Naikkan satu lapis: simpul (Uint8Array n×32) → lapis atas (⌈n/2⌉×32); simpul ganjil terakhir dipasangkan dengan `kosong`. */
function naik(keccak, simpul, kosong) {
  const n = simpul.length / 32;
  const atas = new Uint8Array(Math.ceil(n / 2) * 32);
  const b = new Uint8Array(64);
  for (let i = 0; i < n; i += 2) {
    b.set(simpul.subarray(i * 32, i * 32 + 32), 0);
    if (i + 1 < n) b.set(simpul.subarray(i * 32 + 32, i * 32 + 64), 32); else b.set(kosong, 32);
    atas.set(keccak(b), (i / 2) * 32);
  }
  return atas;
}

/**
 * Bongkahan c (daun c·2^b … (c+1)·2^b − 1; indeks ≥ n kosong). Mengembalikan { akar, lapis } — lapis[k] = simpul lapis k
 * di dalam bongkahan (untuk bukti). daun(t) = orderHash token t = indeks + 1.
 */
export function bongkahan(keccak, daun, n, c, b, simpanLapis = false) {
  const ukuran = 2 ** b;
  const awal = c * ukuran;
  const isi = Math.max(0, Math.min(ukuran, n - awal));
  let simpul = new Uint8Array(ukuran * 32); // daun kosong = nol
  for (let i = 0; i < isi; i += 1) simpul.set(daun(awal + i + 1), i * 32);
  const z = akarKosong(keccak, b);
  const lapis = simpanLapis ? [simpul] : null;
  for (let k = 0; k < b; k += 1) { simpul = naik(keccak, simpul, z[k]); if (lapis) lapis.push(simpul); }
  return { akar: simpul.subarray(0, 32), lapis };
}

/** Pohon atas dari akar bongkahan (Uint8Array m×32) untuk pohon setinggi h dengan bongkahan setinggi b → { akar, lapis }. */
export function pohonAtas(keccak, akarB, h, b) {
  const z = akarKosong(keccak, h);
  let simpul = akarB;
  const lapis = [simpul];
  for (let k = b; k < h; k += 1) { simpul = naik(keccak, simpul, z[k]); lapis.push(simpul); }
  if (simpul.length === 0) simpul = z[h];
  return { akar: simpul.subarray(0, 32), lapis };
}

/** Digest EIP-712 BulkOrder untuk akar pohon setinggi h (yang ditandatangani wallet toko). */
export function digestBulk(keccak, akar, h, domainSeparator = DOMAIN_SEPARATOR) {
  const s = new Uint8Array(64);
  s.set(keccak(enc.encode(TIPE.bulk(h))), 0);
  s.set(akar, 32);
  const d = new Uint8Array(66);
  d[0] = 0x19;
  d[1] = 0x01;
  d.set(hexKe(domainSeparator), 2);
  d.set(keccak(s), 34);
  return keccak(d);
}

/** Salt pesanan koleksi (deterministik dari koleksi & waktu mulai). */
export const saltKoleksi = (keccak, koleksi, mulai) => BigInt(keHex(keccak(enc.encode(`axto.io/jual/v1:${koleksi}:${mulai}`)).subarray(0, 16)));

/** Ambil akar bongkahan ke-c dari manifes (base64 berurutan, 32 bita per bongkahan). */
export function akarDariManifes(m) {
  const bin = typeof atob === 'function' ? atob(m.akar) : Buffer.from(m.akar, 'base64').toString('binary');
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) u[i] = bin.charCodeAt(i);
  if (u.length !== Math.ceil(m.n / 2 ** m.b) * 32) throw new Error('manifes: jumlah akar bongkahan tidak cocok');
  return u;
}

/**
 * Tanda tangan pemenuhan token t: sig ‖ indeks (3 bita) ‖ bukti — dihitung dari manifes koleksi (browser / uji).
 * Bukti dicek ulang sampai akar manifes; tidak cocok = galat (tidak pernah mengirim transaksi yang pasti gagal).
 */
export function tandaTanganToken(keccak, m, harga, t) {
  if (!Number.isSafeInteger(t) || t < 1 || t > m.n) throw new RangeError('token di luar koleksi');
  const pd = pembuatDaun(keccak, m, harga);
  const i = t - 1;
  const c = Math.floor(i / 2 ** m.b);
  const { akar, lapis } = bongkahan(keccak, pd.daun, m.n, c, m.b, true);
  const akarB = akarDariManifes(m);
  if (keHex(akar) !== keHex(akarB.subarray(c * 32, c * 32 + 32))) throw new Error('akar bongkahan tidak cocok dengan manifes (harga/pesanan berubah?)');
  const atas = pohonAtas(keccak, akarB, m.h, m.b);
  if (keHex(atas.akar) !== m.root) throw new Error('akar pohon tidak cocok dengan manifes');
  const z = akarKosong(keccak, m.h);
  const bukti = [];
  for (let k = 0; k < m.b; k += 1) { const j = ((i % 2 ** m.b) >> k) ^ 1; bukti.push(lapis[k].subarray(j * 32, j * 32 + 32)); }
  for (let k = m.b; k < m.h; k += 1) {
    const j = Math.floor(i / 2 ** k) ^ 1;
    const l = atas.lapis[k - m.b];
    bukti.push(j * 32 < l.length ? l.subarray(j * 32, j * 32 + 32) : z[k]);
  }
  // cek: naik dari daun dengan bukti → akar
  let x = pd.daun(t);
  const b = new Uint8Array(64);
  for (let k = 0; k < m.h; k += 1) {
    if ((Math.floor(i / 2 ** k) & 1) === 1) { b.set(bukti[k], 0); b.set(x, 32); } else { b.set(x, 0); b.set(bukti[k], 32); }
    x = keccak(b);
  }
  if (keHex(x) !== m.root) throw new Error('bukti tidak sampai ke akar');
  const sig = hexKe(m.sig);
  if (sig.length !== 65) throw new Error('tanda tangan manifes harus 65 bita');
  const out = new Uint8Array(65 + 3 + 32 * m.h);
  out.set(sig, 0);
  out[65] = (i >>> 16) & 255;
  out[66] = (i >>> 8) & 255;
  out[67] = i & 255;
  bukti.forEach((p, k) => out.set(p, 68 + 32 * k));
  return keHex(out);
}

/** BasicOrderParameters (urutan medan Seaport) untuk membeli token t dengan USDC — dipakai worker/abi.js `calldata`. */
export function parameterBeli(m, t, usd, tandaTangan, fulfillerConduitKey = `0x${'0'.repeat(64)}`) {
  return [
    m.usdc ?? USDC, 0, satuanUsdc(usd).toString(), m.toko ?? TOKO, '0x0000000000000000000000000000000000000000',
    m.kontrak, t, 1, BASIC_USDC, m.mulai, m.akhir, `0x${'0'.repeat(64)}`, String(m.salt), m.conduitKey ?? CONDUIT_KEY,
    fulfillerConduitKey, 0, [], tandaTangan,
  ];
}
export const SIG_BELI = 'fulfillBasicOrder_efficient_6GL6yc((address,uint256,uint256,address,address,address,uint256,uint256,uint8,uint256,uint256,bytes32,uint256,bytes32,bytes32,uint256,(uint256,address)[],bytes))';
