/**
 * Diagnosa OpenSea (baca saja, tanpa transaksi): mengapa token koleksi AXTO tidak terbaca API OpenSea.
 * Untuk tiap koleksi: status API item token 1 & token acak, status kontrak/koleksi di OpenSea (slug, jumlah), pemilik
 * on-chain token 1; lalu isi holding wallet penerbit per kontrak (halaman pertama API akun). Tidak mencetak rahasia.
 */
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const PENERBIT = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const os = async (path) => {
  const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': KEY } });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ }
  return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 220) };
};
const io = realIO();
const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
const prov = baseProvider({ chain: 'base' });
console.log(`Kunci API OpenSea: ${KEY ? `ada (${KEY.length} karakter)` : 'TIDAK ADA'}`);
console.log(`Standar kontrak: ${cfg.standard} · koleksi: ${Object.keys(cfg.collections ?? {}).length} · wallet toko = penerbit? ${String(cfg.store ?? '').toLowerCase() === PENERBIT}`);
const me = await os(`/api/v2/accounts/${PENERBIT}`);
console.log(`Akun penerbit di OpenSea: ${me.s} ${me.j?.username ?? ''} ${me.s !== 200 ? me.t : ''}`);
for (const [k, addr] of Object.entries(cfg.collections ?? {})) {
  const c = new ethers.Contract(addr, ['function ownerOf(uint256) view returns (address)', 'function maxSupply() view returns (uint256)', 'function premint() view returns (uint256)'], prov);
  const own = await c.ownerOf(1).then((a) => (a.toLowerCase() === PENERBIT ? 'penerbit' : a.slice(0, 8))).catch((e) => `galat ${e.shortMessage ?? e.message}`.slice(0, 60));
  const pre = await c.premint().then(String).catch(() => '?');
  const it1 = await os(`/api/v2/chain/base/contract/${addr}/nfts/1`);
  const it7 = await os(`/api/v2/chain/base/contract/${addr}/nfts/777`);
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  const kol = slug ? await os(`/api/v2/collections/${slug}`) : null;
  const st = slug ? await os(`/api/v2/collections/${slug}/stats`) : null;
  console.log(`\n[${k}] ${addr.slice(0, 10)}… premint=${pre} pemilik#1=${own}`);
  console.log(`  item #1: ${it1.s} ${it1.s === 200 ? `${it1.j?.nft?.name ?? ''} · koleksi ${it1.j?.nft?.collection}` : it1.t}`);
  console.log(`  item #777: ${it7.s} ${it7.s === 200 ? 'ada' : it7.t}`);
  console.log(`  kontrak: ${kon.s} ${kon.s === 200 ? `slug=${slug} standar=${kon.j?.contract_standard}` : kon.t}`);
  if (kol) console.log(`  koleksi: ${kol.s} ${kol.s === 200 ? `supply=${kol.j?.total_supply} owner=${String(kol.j?.owner ?? '').slice(0, 10)} fee=${JSON.stringify(kol.j?.fees ?? []).slice(0, 120)}` : kol.t}`);
  if (st) console.log(`  statistik: ${st.s} ${st.s === 200 ? `pemilik=${st.j?.total?.num_owners} floor=${st.j?.total?.floor_price}` : st.t}`);
}
for (const slug of ['axto-time', 'axto-stamp', 'axto-quran', 'axto-model']) {
  const l = await os(`/api/v2/collection/${slug}/nfts?limit=50`);
  const ids = (l.j?.nfts ?? []).map((n) => Number(n.identifier)).sort((a, b) => a - b);
  console.log(`\n${slug}: ${l.s} · contoh nomor terindeks: ${ids.slice(0, 12).join(',')} … ${ids.slice(-5).join(',')} (min ${ids[0]}, max ${ids.at(-1)})`);
  const n0 = (l.j?.nfts ?? [])[0];
  if (n0) {
    const it = await os(`/api/v2/chain/base/contract/${n0.contract}/nfts/${n0.identifier}`);
    console.log(`  item API untuk #${n0.identifier}: ${it.s} ${it.s === 200 ? 'ada' : it.t}`);
    const lst = await os(`/api/v2/listings/collection/${slug}/all?limit=20`);
    console.log(`  listing aktif: ${lst.s} ${(lst.j?.listings ?? []).length} contoh ${(lst.j?.listings ?? []).slice(0, 3).map((x) => x.protocol_data?.parameters?.offer?.[0]?.identifierOrCriteria).join(',')}`);
  }
}
const h = await os(`/api/v2/chain/base/account/${PENERBIT}/nfts?limit=200`);
const per = {};
for (const n of h.j?.nfts ?? []) per[n.contract] = (per[n.contract] ?? 0) + 1;
console.log(`\nHolding penerbit (halaman 1, maks 200): ${h.s} · ${JSON.stringify(per)} · next=${h.j?.next ? 'ada' : 'tidak'}`);
const hid = (h.j?.nfts ?? []).map((n) => Number(n.identifier)).sort((a, b) => a - b);
console.log(`  nomor di holding: ${hid.slice(0, 15).join(',')} … ${hid.slice(-5).join(',')}`);
for (const n of (h.j?.nfts ?? []).slice(0, 3)) {
  const it = await os(`/api/v2/chain/base/contract/${n.contract}/nfts/${n.identifier}`);
  console.log(`  item API #${n.identifier}: ${it.s} ${it.s === 200 ? `ada · ${it.j?.nft?.name}` : it.t}`);
}
let cur = h.j?.next; let tot = (h.j?.nfts ?? []).length; const perK = { ...per };
for (let i = 0; i < 20 && cur; i += 1) {
  const x = await os(`/api/v2/chain/base/account/${PENERBIT}/nfts?limit=200&next=${encodeURIComponent(cur)}`);
  for (const n of x.j?.nfts ?? []) perK[n.contract] = (perK[n.contract] ?? 0) + 1;
  tot += (x.j?.nfts ?? []).length; cur = x.j?.next;
}
console.log(`  21 halaman holding: ${tot} item · per kontrak ${JSON.stringify(perK)}`);
const kol = await os(`/api/v2/collections?creator_username=${encodeURIComponent(me.j?.username ?? '')}&chain=base&limit=50`);
console.log(`Koleksi milik akun: ${kol.s} ${(kol.j?.collections ?? []).map((c) => `${c.collection}`).join(', ').slice(0, 900)}`);
