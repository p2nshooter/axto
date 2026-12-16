/**
 * Buy an AXTO work that is listed on OpenSea directly from axto.io. The function only asks the marketplace for the best
 * listing of that token and its fulfilment data (the seller-signed Seaport order) and encodes the calldata; the buyer
 * signs and pays in their own wallet and the NFT goes straight to the buyer on Base. No storage, no custody, no seller key.
 * Only contracts of AXTO collections are accepted.
 */
import { calldata } from './abi.mjs';

const OS = 'https://api.opensea.io';
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a ?? ''));
const bulat = (v) => (/^\d+$/.test(String(v ?? '')) ? BigInt(v) : 0n);

/** From the seller-signed order itself: how many units the listing holds and what the whole order costs (wei). The
 *  marketplace's fulfilment data buys every remaining unit unless told otherwise, and its price field is per order. */
export function bagianListing(L) {
  const p = L?.protocol_data?.parameters;
  const banyak = bulat(p?.offer?.[0]?.startAmount);
  const total = (p?.consideration ?? []).reduce((a, c) => {
    if (Number(c.itemType) > 1) return a; // money only: ETH or a token, never the NFT
    const [awal, akhir] = [bulat(c.startAmount), bulat(c.endAmount)];
    return a + (awal > akhir ? awal : akhir);
  }, 0n);
  return { banyak: banyak > 1n ? banyak : 1n, total };
}

/** The share of the seller's order that the fulfilment calldata fills, as [numerator, denominator] (Seaport's partial
 *  fill), or null when the calldata carries none (a basic order always fills every unit). */
export function pecahanIsi(input) {
  let hasil = null;
  const cari = (o, dalam = 0) => {
    if (hasil || !o || typeof o !== 'object' || dalam > 8) return;
    if ('numerator' in o && 'denominator' in o) {
      hasil = [bulat(o.numerator), bulat(o.denominator)];
      return;
    }
    for (const v of Object.values(o)) cari(v, dalam + 1);
  };
  cari(input);
  return hasil;
}

/** Siapkan transaksi beli satu karya: { ok, tx:{to,value,data}, harga:{value,decimals,currency}, satuan, berakhir } atau
 *  { ok:false, alasan }. Listing ber-suplai lebih dari satu dibeli satu eksemplar per transaksi. */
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
  if (!/^(ETH|WETH)$/i.test(String(L.price?.current?.currency ?? 'ETH'))) return { ok: false, alasan: 'mata-uang' };
  const { banyak, total } = bagianListing(L);
  // the buyer only ever sees 'pesanan'; `rinci` says which check refused it, so a refusal can be traced without guessing
  const tolak = (rinci) => ({ ok: false, alasan: 'pesanan', rinci });
  if (banyak > 1n && total === 0n) return tolak('jumlah');
  const r = await ambil(`${OS}/api/v2/listings/fulfillment_data`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ listing: { hash: L.order_hash, chain: 'base', protocol_address: L.protocol_address }, fulfiller: { address: wallet }, ...(banyak > 1n ? { units_to_fill: 1 } : {}) }),
  });
  if (!r?.ok) {
    const e = r ? String(await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120) : '';
    return tolak(`os-${r ? r.status : 'tanpa-jawaban'}${e ? `:${e}` : ''}`);
  }
  const t = (await r.json().catch(() => ({})))?.fulfillment_data?.transaction;
  if (!t?.function || !isAddr(t.to) || Number(t.chain ?? 8453) !== 8453) return tolak('transaksi');
  let data;
  let bayar;
  try {
    data = calldata(t.function, t.input_data) + String(t.calldata_suffix ?? '').replace(/^0x/, '');
    bayar = BigInt(t.value ?? 0);
  } catch {
    return tolak('calldata');
  }
  // never ask the buyer for more than the seller's signed price of one unit
  if (total > 0n && bayar * banyak > total) return tolak('nilai');
  // owner, 16 Dec 2026: „jgn sampe … member jadi harus bayar seluru eksemplar yg ada, padahal hanya beli satu“ — with more
  // than one unit listed, the calldata itself must fill exactly one unit (numerator / denominator = 1 / units). This also
  // covers listings paid in WETH, where the transaction value is 0 and the price is pulled from the buyer's WETH.
  if (banyak > 1n) {
    const pc = pecahanIsi(t.input_data);
    if (!pc || pc[0] <= 0n || pc[1] <= 0n || pc[0] * banyak !== pc[1]) return tolak(`pecahan-${pc ? `${pc[0]}/${pc[1]}` : 'tidak-ada'}-dari-${banyak}`);
  }
  return {
    ok: true,
    tx: { to: t.to, value: `0x${bayar.toString(16)}`, data },
    harga: banyak > 1n ? { ...(L.price?.current ?? {}), value: String(total / banyak), decimals: Number(L.price?.current?.decimals ?? 18) } : L.price?.current ?? null,
    satuan: banyak > 1n,
    berakhir: Number(L.protocol_data?.parameters?.endTime ?? 0) || null,
    opensea: `https://opensea.io/item/base/${kontrak}/${id}`,
  };
}
