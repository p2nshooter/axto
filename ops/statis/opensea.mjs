/**
 * Build time: the AXTO works that are listed on OpenSea right now. Read from the marketplace's listing data with the build's
 * API key, so the OpenSea menu of axto.io shows exactly the works a visitor can buy there — never a whole collection.
 * Only public listing facts are kept (collection, token, price, end time); no wallet is printed or written.
 *
 *   const r = await bacaListing({ kunci, kontrak, akun, rpc, f })
 *     kontrak  contract addresses known to the museum (seeds)          akun  wallets read on chain (owner() of the seeds)
 *     rpc(to, data) → hex      eth_call on Base, used once per contract to learn where its token metadata lives
 */
import * as OSX from '../../engine/src/opensea.js';
import { designOf } from '../../engine/src/editions.js';
import { COLLECTIONS } from '../../engine/src/core.js';
import { stakeDesign, validStake } from '../../engine/src/stake.js';
import { bagianListing } from './beli-os.mjs';

const OS = 'https://api.opensea.io';
const tidur = (ms) => new Promise((ok) => setTimeout(ok, ms));
const alamatSah = (a) => /^0x[0-9a-f]{40}$/.test(String(a ?? '').toLowerCase());
const slugSah = (s) => /^[a-z0-9][a-z0-9_-]{0,98}$/.test(String(s ?? ''));
// the coin belongs to its own site; this museum lists NFTs only
const bukanNft = (c) => /\bcoin\b|-coin\b|^coin-/i.test(`${c.collection ?? ''} ${c.name ?? ''}`);

/** Where a token of an AXTO collection is drawn on this site: { k, id } for the browser renderer, or null. */
export function petaToken(uri, tokenId) {
  const m = /^https:\/\/axto\.io\/(?:api\/(token|meta|edition)\/([a-z0-9-]+)\/(\d+)|heroes\/(heroes-\d{1,2})\/(\d+))(?:\.svg)?$/.exec(String(uri ?? ''));
  if (!m) return null;
  if (m[4]) return { k: m[4], id: Number(m[5]) };
  const [jenis, kunci, n] = [m[1], m[2], Number(m[3])];
  if (jenis === 'meta') return COLLECTIONS[kunci] ? { k: kunci, id: n } : null;
  if (jenis === 'edition') return COLLECTIONS[kunci] ? { k: kunci, id: COLLECTIONS[kunci].exclusive ? n : designOf(kunci, n) } : null;
  if (/^heroes-\d{1,2}$/.test(kunci)) return { k: kunci, id: n };
  if (kunci === 'stake') { if (!validStake(n)) return null; const s = stakeDesign(n); return { k: s.key, id: s.id }; }
  const info = OSX.tokenInfo(kunci, n);
  return info ? { k: info.base, id: info.work } : null;
}

/** Turns a token URI into a template with {t} for the token id, when the id is the last number in it. */
export function cetakan(uri, tokenId) {
  const s = String(uri ?? '');
  const t = String(tokenId);
  const m = new RegExp(`^(.*\\D)${t}((?:\\.json|\\.svg)?)$`).exec(s);
  return m ? `${m[1]}{t}${m[2]}` : null;
}

const desimal = (v, d) => { const n = BigInt(v); const s = 10n ** BigInt(d); return Number(n / s) + Number(n % s) / Number(s); };

export async function bacaListing({ kunci, kontrak = [], akun = [], rpc, f = fetch, sampai = Date.now() + 15 * 60000, log = () => {} }) {
  const hasil = { koleksi: [], item: [], lengkap: true };
  if (!kunci) { hasil.lengkap = false; return hasil; }
  let panggilan = 0;
  const os = async (path) => {
    for (let i = 0; i < 8; i++) {
      if (Date.now() > sampai) throw Object.assign(new Error('time budget'), { waktu: true });
      panggilan++;
      const r = await f(OS + path, { headers: { accept: 'application/json', 'x-api-key': kunci }, signal: AbortSignal.timeout(30000) }).catch(() => null);
      if (!r) { await tidur(1000 * (i + 1)); continue; }
      if (r.status === 429) { await tidur(Math.min(60, Number(r.headers.get('retry-after')) || 2 * (i + 1)) * 1000); continue; }
      if (r.status >= 500) { await tidur(1500 * (i + 1)); continue; }
      if (r.status === 404 || r.status === 400) return null;
      if (!r.ok) throw new Error(`marketplace ${r.status}`);
      return r.json();
    }
    throw new Error('marketplace did not answer');
  };

  // 1. collections: the museum's own contracts, then every collection created by the accounts that own or list them
  const koleksi = new Map(); // slug → { slug, nama, kontrak:Set }
  const tambah = (c) => {
    if (!slugSah(c?.collection) || bukanNft(c)) return;
    const ada = koleksi.get(c.collection) ?? { slug: c.collection, nama: String(c.name || c.collection).slice(0, 120), kontrak: new Set() };
    for (const k of c.contracts ?? []) if ((k.chain ?? 'base') === 'base' && alamatSah(k.address)) ada.kontrak.add(k.address.toLowerCase());
    koleksi.set(c.collection, ada);
  };
  const akunSet = new Set(akun.filter(alamatSah).map((a) => a.toLowerCase()));
  for (const a of kontrak.filter(alamatSah)) {
    const j = await os(`/api/v2/chain/base/contract/${a}`);
    if (!slugSah(j?.collection)) continue;
    const c = await os(`/api/v2/collections/${j.collection}`);
    tambah({ ...(c ?? {}), collection: j.collection, name: c?.name ?? j.name, contracts: c?.contracts ?? [{ address: a, chain: 'base' }] });
    if (alamatSah(c?.owner)) akunSet.add(c.owner.toLowerCase());
  }
  const pengguna = new Set();
  for (const a of akunSet) {
    const j = await os(`/api/v2/accounts/${a}`);
    if (j?.username) pengguna.add(j.username);
  }
  for (const u of pengguna) {
    let next = '';
    for (let hal = 0; hal < 30; hal++) {
      const j = await os(`/api/v2/collections?chain=base&creator_username=${encodeURIComponent(u)}&limit=100${next ? `&next=${encodeURIComponent(next)}` : ''}`);
      for (const c of j?.collections ?? []) tambah(c);
      next = j?.next;
      if (!next) break;
    }
  }

  // 2. every active listing of those collections (cheapest per token)
  const terbaik = new Map(); // contract:token → item
  for (const c of koleksi.values()) {
    let next = '';
    try {
      for (let hal = 0; hal < 400; hal++) {
        const j = await os(`/api/v2/listings/collection/${c.slug}/all?limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
        for (const L of j?.listings ?? []) {
          if (L.status && L.status !== 'ACTIVE') continue;
          if (Number(L.remaining_quantity ?? 1) < 1 || (L.chain && L.chain !== 'base')) continue;
          const tawar = L.protocol_data?.parameters?.offer?.[0];
          const a = String(L.asset?.contract ?? tawar?.token ?? '').toLowerCase();
          const t = String(L.asset?.identifier ?? tawar?.identifierOrCriteria ?? '');
          const h = L.price_per_item ?? L.price?.current;
          if (!alamatSah(a) || !/^\d{1,40}$/.test(t) || !h?.value || !/^\d+$/.test(String(h.value))) continue;
          const akhir = Number(L.protocol_data?.parameters?.endTime ?? 0);
          if (akhir && akhir * 1000 < Date.now()) continue;
          const { banyak, total } = bagianListing(L); // a multi-edition lot is shown, and bought, one unit at a time
          const v = banyak > 1n && total > 0n ? String(total / banyak) : String(h.value);
          const it = { s: c.slug, a, t, v, d: Number(h.decimals ?? 18), c: String(h.currency || 'ETH').slice(0, 8), e: akhir || null };
          const lama = terbaik.get(`${a}:${t}`);
          if (!lama || desimal(it.v, it.d) < desimal(lama.v, lama.d)) terbaik.set(`${a}:${t}`, it);
          c.kontrak.add(a);
        }
        next = j?.next;
        if (!next) break;
      }
    } catch (e) {
      if (!e.waktu) throw e;
      hasil.lengkap = false;
      break;
    }
    if (next) hasil.lengkap = false;
  }

  // 3. where each token is drawn: one metadata lookup per contract
  const peta = new Map(); // contract → template or null
  if (rpc) {
    const pertama = new Map();
    for (const it of terbaik.values()) if (!pertama.has(it.a)) pertama.set(it.a, it.t);
    for (const [a, t] of pertama) {
      const id = BigInt(t).toString(16).padStart(64, '0');
      let uri = '';
      for (const sel of ['0xc87b56dd', '0x0e89341c']) { // tokenURI(uint256), uri(uint256)
        try { uri = teks(await rpc(a, sel + id)); } catch { uri = ''; }
        if (uri) break;
      }
      peta.set(a, uri.includes('{id}') ? uri.replace('{id}', '{t}') : cetakan(uri, t));
    }
  }
  for (const it of terbaik.values()) {
    const c = peta.get(it.a);
    const x = c ? petaToken(c.replace('{t}', it.t), it.t) : null;
    if (x) { it.k = x.k; it.i = x.id; }
  }

  // 4. per collection: count and floor, items cheapest first
  const semua = [...terbaik.values()].sort((x, y) => desimal(x.v, x.d) - desimal(y.v, y.d));
  for (const c of koleksi.values()) {
    const isi = semua.filter((it) => it.s === c.slug);
    if (!isi.length) continue;
    hasil.koleksi.push({ slug: c.slug, nama: c.nama, kontrak: [...c.kontrak], jumlah: isi.length, lantai: { v: isi[0].v, d: isi[0].d, c: isi[0].c } });
  }
  hasil.koleksi.sort((x, y) => y.jumlah - x.jumlah || x.nama.localeCompare(y.nama));
  hasil.item = semua;
  log(`OpenSea: ${hasil.koleksi.length} collections with listings, ${semua.length} listed works, ${panggilan} requests${hasil.lengkap ? '' : ' (partial)'}`);
  return hasil;
}

/** ABI string return value → text. */
function teks(h) {
  if (!h || h === '0x' || h.length < 130) return '';
  const b = Buffer.from(h.slice(2), 'hex');
  const off = Number(BigInt('0x' + b.subarray(0, 32).toString('hex')));
  const len = Number(BigInt('0x' + b.subarray(off, off + 32).toString('hex')));
  return b.subarray(off + 32, off + 32 + len).toString('utf8');
}

/** Human price: "0.582 ETH". */
export function hargaTeks(v, d, c) {
  const x = desimal(v, d);
  const s = x >= 100 ? x.toLocaleString('en-US', { maximumFractionDigits: 2 }) : x.toLocaleString('en-US', { maximumSignificantDigits: 4 });
  return `${s} ${c}`;
}
export const nilai = desimal;
