/**
 * Buying a Kas work on axto.io and axto.my.id (owner, 22 Dec 2026: „Pastiin semua bisa di beli dari platform axto.io dan
 * axto.my.id, tombol belinya langsung muncul“). The site signs a price quote (EIP-712 `Kutipan` of the Kas v3); the buyer
 * sends it to the Kas from their own wallet on Base and pays in ETH or USDC; the Kas mints the work to the buyer and pays the
 * two final wallets in the same transaction. The site never holds funds.
 *
 * The quote carries the public terms only: the first price, the buyback percentage of the published opening promotion and
 * an admin voucher. ETH prices follow the Chainlink ETH/USD feed on Base at the moment of the quote. The signing key is a
 * Pages secret (KAS_PENANDA), the quote signer the Kas was deployed with; it holds no funds.
 */

// signature libraries load on first use (bundled into _worker.js; the build and the tests import this module without them)
let _kripto;
const kriptoBawaan = () => (_kripto ||= Promise.all([import('@noble/curves/secp256k1'), import('@noble/hashes/sha3')]).then(([c, h]) => ({ secp256k1: c.secp256k1, keccak_256: h.keccak_256 })));

export const CHAIN_ID = 8453n;
// free public Base nodes; a Worker's address is often refused by one of them for a while, so they are asked together
export const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://base-mainnet.public.blastapi.io', 'https://base-pokt.nodies.app'];
/** Chainlink ETH / USD on Base (8 decimals) */
export const FEED_ETH_USD = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70';
export const BPS = 10_000;
export const FEE_BPS = 350; // 2.5 % creator + 1 % platform, as in the Kas
export const BATAS_DETIK = 20 * 60; // a quote stays valid 20 minutes
/** the published opening promotion: 55 % from $100k, 60 % from $250k, 65 % from $500k, until 31 Dec 2030; 50 % otherwise */
export const PROMO_SAMPAI = Date.UTC(2030, 11, 31, 23, 59, 59);
export function persenBuyback(hargaUsd, sekarang = Date.now()) {
  if (sekarang > PROMO_SAMPAI) return 5000;
  if (hargaUsd >= 500_000) return 6500;
  if (hargaUsd >= 250_000) return 6000;
  if (hargaUsd >= 100_000) return 5500;
  return 5000;
}

const enc = new TextEncoder();
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const dariHex = (h) => { const s = String(h).replace(/^0x/, ''); return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16)); };
const kata = (n) => BigInt(n).toString(16).padStart(64, '0');
const kataAlamat = (a) => String(a).toLowerCase().replace(/^0x/, '').padStart(64, '0');
export const sahAlamat = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || ''));

/** keccak256 of the EIP-712 digest of a quote for the Kas at `kas` */
export function intisari(k, kas, { keccak_256 }) {
  const h = (s) => keccak_256(typeof s === 'string' ? enc.encode(s) : s);
  const tipeDomain = h('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)');
  const domain = h(dariHex(hex(tipeDomain) + hex(h('AXTO Kas NFT')) + hex(h('3')) + kata(CHAIN_ID) + kataAlamat(kas)));
  const tipe = h('Kutipan(address pembeli,address galeri,uint256 nomor,uint256 harga,bool eth,uint16 g,uint16 v,bool gift,uint64 batas,uint256 nonce)');
  const isi = h(dariHex(hex(tipe) + kataAlamat(k.pembeli) + kataAlamat(k.galeri) + kata(k.nomor) + kata(k.harga) + kata(k.eth ? 1 : 0) + kata(k.g) + kata(k.v) + kata(k.gift ? 1 : 0) + kata(k.batas) + kata(k.nonce)));
  return h(dariHex(`1901${hex(domain)}${hex(isi)}`));
}

/** 65-byte signature (r ‖ s ‖ v, v = 27/28) of a quote, as the Kas recovers it with ECDSA.recover */
export function tandaiKutipan(k, kas, kunci, kripto) {
  const s = kripto.secp256k1.sign(intisari(k, kas, kripto), dariHex(kunci));
  return `0x${s.r.toString(16).padStart(64, '0')}${s.s.toString(16).padStart(64, '0')}${(27 + s.recovery).toString(16)}`;
}

/** the address of a private key (for the build's check against the Kas) */
export function alamatKunci(kunci, { secp256k1, keccak_256 }) {
  const pub = secp256k1.getPublicKey(dariHex(kunci), false).slice(1);
  return `0x${hex(keccak_256(pub)).slice(-40)}`;
}

/** the quote signer's key: derived from the deployer key, as contracts/scripts/terbit-nft.mjs `kunciPenanda` does */
export const kunciPenanda = (kunciPenerbit, { keccak_256 }) => {
  const a = dariHex(kunciPenerbit), b = enc.encode('axto-penanda-kutipan');
  const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length);
  return `0x${hex(keccak_256(c))}`;
};

/**
 * ETH/USD from Chainlink on Base: [price × 1e8, updatedAt seconds]; null when no node answers. Every node is asked at once
 * and the first sound answer wins (a node that refuses or hangs costs nothing); the answer is kept for a minute per list,
 * so a burst of quotes asks the nodes once. The feed itself moves at most every 20 minutes.
 */
const hargaTersimpan = new WeakMap();
export async function hargaEth(daftar = RPC, ambil = fetch, { sekarang = Date.now(), umurMs = 60_000, batasMs = 4000 } = {}) {
  const ada = hargaTersimpan.get(daftar);
  if (ada && sekarang - ada.pada < umurMs) return ada.harga;
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: FEED_ETH_USD, data: '0xfeaf968c' }, 'latest'] });
  const satu = async (u) => {
    const r = await ambil(u, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'axto-kas/1' }, body, signal: AbortSignal.timeout(batasMs) });
    const d = String((await r.json())?.result || '').replace(/^0x/, '');
    if (d.length < 320) throw new Error('jawaban kosong');
    const harga = BigInt(`0x${d.slice(64, 128)}`), waktu = Number(BigInt(`0x${d.slice(192, 256)}`));
    if (harga <= 0n) throw new Error('harga nol');
    return [harga, waktu];
  };
  try {
    const harga = await Promise.any(daftar.map(satu));
    hargaTersimpan.set(daftar, { harga, pada: sekarang });
    return harga;
  } catch {
    return null;
  }
}

const bersihKode = (k) => String(k || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
export const KARYA_KAS = /^salon\/[a-z0-9-]{2,40}\/\d{1,8}$/;

// a few quotes per visitor per minute (one isolate's memory; the Kas itself refuses any misuse)
const jatah = new Map();
function boleh(ip) {
  const menit = Math.floor(Date.now() / 60000), k = `${ip}:${menit}`, n = (jatah.get(k) ?? 0) + 1;
  jatah.set(k, n);
  if (jatah.size > 5000) for (const x of jatah.keys()) if (!x.endsWith(`:${menit}`)) jatah.delete(x);
  return n <= 12;
}

let _daftar = null;
async function daftarKas(env, origin) {
  if (_daftar && _daftar.waktu > Date.now() - 300_000) return _daftar.isi;
  const r = await env.ASSETS.fetch(new Request(new URL('/kas-jual.json', origin)));
  const isi = r.ok ? await r.json() : null;
  if (isi) _daftar = { waktu: Date.now(), isi };
  return isi;
}

const jawab = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } });

/**
 * POST /api/kas/kutipan { karya: 'salon/<hall>/<n>', pembeli: '0x…', mata: 'eth' | 'usdc', voucher?: 'KODE' }
 * → { ok, kas, kutipan: { pembeli, galeri, nomor, harga, eth, g, v, gift, batas, nonce }, tanda, dibayar }
 */
export async function kutipanKas(request, env, alat = {}) {
  if (!boleh(request.headers.get('cf-connecting-ip') || 'x')) return jawab({ ok: false, alasan: 'terlalu-sering' }, 429);
  const kunci = String(env.KAS_PENANDA || '');
  if (!/^0x[0-9a-fA-F]{64}$/.test(kunci)) return jawab({ ok: false, alasan: 'kas-tutup' }, 503);
  let b;
  try { b = await request.json(); } catch { return jawab({ ok: false, alasan: 'isi' }, 400); }
  if (!sahAlamat(b?.pembeli)) return jawab({ ok: false, alasan: 'pembeli' }, 400);
  const karya = String(b?.karya || '');
  if (!KARYA_KAS.test(karya)) return jawab({ ok: false, alasan: 'karya' }, 400);
  const daftar = await daftarKas(env, new URL(request.url).origin);
  const item = daftar?.karya?.[karya];
  if (!item || !sahAlamat(daftar.kas)) return jawab({ ok: false, alasan: 'karya' }, 404);
  const [galeri, nomor, hargaUsd] = item;
  if (!sahAlamat(galeri) || !(Number(hargaUsd) > 0)) return jawab({ ok: false, alasan: 'karya' }, 404);

  const sekarang = alat.sekarang ?? Date.now();
  const eth = b?.mata === 'eth';
  let harga;
  if (eth) {
    const p = await (alat.hargaEth ?? hargaEth)();
    if (!p || sekarang / 1000 - p[1] > 3 * 3600) return jawab({ ok: false, alasan: 'harga-eth' }, 503);
    harga = (BigInt(Math.round(Number(hargaUsd))) * 10n ** 26n + p[0] - 1n) / p[0]; // wei, rounded up
  } else {
    harga = BigInt(Math.round(Number(hargaUsd))) * 1_000_000n; // USDC, 6 decimals
  }
  const g = persenBuyback(Number(hargaUsd), sekarang);
  let v = 0;
  if (b?.voucher) {
    const o = await env.ANGGOTA?.get(`voucher/${bersihKode(b.voucher)}.json`);
    const d = o ? await o.json().catch(() => null) : null;
    if (!d || !d.aktif || (d.sampai && sekarang > d.sampai)) return jawab({ ok: false, alasan: 'voucher' }, 400);
    v = Number(d.persen) > 0 ? Math.round(Number(d.persen) * 100) : Math.round((Number(d.potongan || 0) / Number(hargaUsd)) * BPS);
    // the Kas needs the payment to cover the buyback reserve: P × (1 − v) ≥ P × (g − fee)
    v = Math.max(0, Math.min(v, BPS - g + FEE_BPS));
  }
  const nonce = BigInt(`0x${hex(crypto.getRandomValues(new Uint8Array(32)))}`);
  const k = { pembeli: b.pembeli.toLowerCase(), galeri: galeri.toLowerCase(), nomor: BigInt(nomor), harga, eth, g, v, gift: false, batas: BigInt(Math.floor(sekarang / 1000) + BATAS_DETIK), nonce };
  const kripto = alat.kripto ?? (await kriptoBawaan());
  const tanda = tandaiKutipan(k, daftar.kas, kunci, kripto);
  const dibayar = (harga * BigInt(BPS - v)) / BigInt(BPS);
  return jawab({
    ok: true,
    kas: daftar.kas,
    kutipan: { ...k, nomor: String(k.nomor), harga: String(harga), batas: String(k.batas), nonce: String(nonce) },
    tanda,
    dibayar: String(dibayar),
  });
}
