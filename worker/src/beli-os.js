/**
 * Beli NFT yang dilisting di OpenSea LANGSUNG dari axto.io (pemilik, 2 Des 2026: „seluruh NFT yg blm tampil di opensea …
 * di jual di axto.io“ · „mana detilsnya dan gimana cara belinya“).
 *
 * Worker hanya meneruskan ke API OpenSea (kunci di secret worker OPENSEA_API_KEY): listing terbaik token itu lalu data
 * pemenuhannya (pesanan Seaport yang sudah ditandatangani penjual), dan menyusun calldata (worker/src/abi.js, diuji sama
 * dengan ethers). Pembeli menandatangani & membayar sendiri di wallet-nya; NFT langsung masuk wallet pembeli di rantai
 * Base. Tanpa penyimpanan, tanpa kustodi, tanpa kunci penjual di Cloudflare. Hanya kontrak koleksi AXTO yang diterima.
 */
import { calldata } from './abi.js';

const OS = 'https://api.opensea.io';
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a ?? ''));

/** Siapkan transaksi beli: { ok, tx:{to,value,data}, harga:{value,decimals,currency}, berakhir } atau { ok:false, alasan }. */
export async function siapkanBeli(env, { kontrak, id, wallet }, { izinkan = new Set(), f = fetch } = {}) {
  if (!isAddr(kontrak) || !isAddr(wallet) || !/^\d{1,30}$/.test(String(id ?? ''))) return { ok: false, alasan: 'masukan' };
  if (!izinkan.has(String(kontrak).toLowerCase())) return { ok: false, alasan: 'bukan-koleksi-axto' };
  if (!env.OPENSEA_API_KEY) return { ok: false, alasan: 'layanan' };
  const h = { accept: 'application/json', 'x-api-key': env.OPENSEA_API_KEY };
  const ambil = async (url, init = {}) => {
    for (let i = 0; i < 3; i += 1) {
      const r = await f(url, { ...init, headers: { ...h, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
      if (r && r.status !== 429 && r.status < 500) return r;
      await new Promise((s) => setTimeout(s, 800 * (i + 1)));
    }
    return null;
  };
  const n = await ambil(`${OS}/api/v2/chain/base/contract/${kontrak}/nfts/${id}`);
  if (!n) return { ok: false, alasan: 'layanan' };
  if (n.status === 404) return { ok: false, alasan: 'belum-terbaca' };
  const slug = (await n.json().catch(() => ({})))?.nft?.collection;
  if (!slug) return { ok: false, alasan: 'belum-terbaca' };
  const b = await ambil(`${OS}/api/v2/listings/collection/${encodeURIComponent(slug)}/nfts/${id}/best`);
  if (!b) return { ok: false, alasan: 'layanan' };
  if (b.status === 404) return { ok: false, alasan: 'belum-dilisting' };
  const L = await b.json().catch(() => null);
  if (!L?.order_hash || !L?.protocol_address) return { ok: false, alasan: 'belum-dilisting' };
  const r = await ambil(`${OS}/api/v2/listings/fulfillment_data`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ listing: { hash: L.order_hash, chain: 'base', protocol_address: L.protocol_address }, fulfiller: { address: wallet } }),
  });
  if (!r?.ok) return { ok: false, alasan: 'pesanan' };
  const t = (await r.json().catch(() => ({})))?.fulfillment_data?.transaction;
  if (!t?.function || !isAddr(t.to) || Number(t.chain ?? 8453) !== 8453) return { ok: false, alasan: 'pesanan' };
  let data;
  try {
    data = calldata(t.function, t.input_data) + String(t.calldata_suffix ?? '').replace(/^0x/, '');
  } catch {
    return { ok: false, alasan: 'pesanan' };
  }
  return {
    ok: true,
    tx: { to: t.to, value: `0x${BigInt(t.value ?? 0).toString(16)}`, data },
    harga: L.price?.current ?? null,
    berakhir: Number(L.protocol_data?.parameters?.endTime ?? 0) || null,
    opensea: `https://opensea.io/item/base/${kontrak}/${id}`,
  };
}
