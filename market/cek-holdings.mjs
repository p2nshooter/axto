/**
 * CEK HOLDINGS NYATA 0xc619…a94b di OpenSea (pemilik, 1 Des 2026: „Cek yg bener
 * https://opensea.io/HuwaAlghoniy/holdings?addresses=0xc619ed31ee18543431479895ff0c137b1934a94b“). Baca saja, tanpa transaksi.
 * Sama dengan halaman holdings: API akun OpenSea (NFT yang dipegang alamat itu), dikelompokkan per koleksi, di semua rantai.
 * Lalu tiap koleksi milik kita: jumlah di rantai (premint) vs terbaca OpenSea vs dipegang 0xc619 menurut OpenSea.
 */
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const ALAMAT = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const HAL_MAKS = Number(process.env.HOLD_HAL || 400); // 400 × 200 = 80 rb NFT pertama di halaman holdings
const os = async (path) => {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': KEY } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 1500 * (i + 1))); continue; }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 200) };
  }
  return { s: 429, j: null, t: 'gagal' };
};
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const id = (n) => Number(n).toLocaleString('id-ID');

tulis(`# Holdings NYATA ${ALAMAT} di OpenSea (${new Date().toISOString().slice(0, 16)} UTC)`);
// 1) Persis seperti halaman holdings: semua NFT yang dipegang alamat, per rantai, dikelompokkan per koleksi.
for (const rantai of ['base', 'ethereum', 'polygon', 'arbitrum', 'optimism', 'zora', 'blast']) {
  const per = new Map(); let n = 0; let next = ''; let hal = 0; let galat = '';
  for (; hal < HAL_MAKS; hal += 1) {
    const r = await os(`/api/v2/chain/${rantai}/account/${ALAMAT}/nfts?limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    if (r.s !== 200) { galat = `${r.s} ${r.t}`; break; }
    for (const x of r.j?.nfts ?? []) { n += 1; const k = x.collection || '(tanpa koleksi)'; per.set(k, (per.get(k) ?? 0) + 1); }
    next = r.j?.next;
    if (!next) break;
  }
  if (!n && !galat) { tulis(`\n## ${rantai}: 0 NFT`); continue; }
  tulis(`\n## ${rantai}: ${id(n)} NFT terbaca dalam ${hal + 1} halaman${next ? ' (masih ada halaman berikutnya — batas cek tercapai)' : ' (habis, ini semua)'}${galat ? ` · galat ${galat}` : ''}`);
  for (const [k, v] of [...per.entries()].sort((a, b) => b[1] - a[1])) tulis(`- ${k}: ${id(v)}`);
}

// 2) Per koleksi milik kita: rantai vs OpenSea vs dipegang 0xc619 (contoh 1 halaman per koleksi).
const io = realIO();
const prov = baseProvider({ chain: 'base' });
const daftar = [];
const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
for (const [k, a] of Object.entries(cfg.collections ?? {})) daftar.push([k, a]);
const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
for (const [k, a] of Object.entries(hc.collections ?? {})) daftar.push([k, a]);
const { DAFTAR_SERI, jalurSeri } = await import('../engine/src/mahakarya.js');
for (const s of DAFTAR_SERI) { const m = JSON.parse(io.r2get(`axto-nft-data/cfg/${jalurSeri(s)}-8453.json`) || '{}'); if (m.address) daftar.push([`mahakarya-${s}`, m.address]); }

tulis(`\n# Per koleksi (${daftar.length} kontrak di Base): di rantai · terbaca OpenSea · dipegang 0xc619 menurut OpenSea · listing (contoh)`);
let tR = 0; let tO = 0; const kosong = [];
for (const [k, addr] of daftar) {
  const C = new ethers.Contract(addr, ['function premint() view returns (uint256)', 'function totalSupply() view returns (uint256)'], prov);
  const rantai = Number(await C.premint().catch(() => C.totalSupply().catch(() => 0n)));
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  tR += rantai;
  if (!slug) { tulis(`- ${k} ${addr}: di rantai ${id(rantai)} · OpenSea BELUM MENGENAL kontrak (${kon.s})`); kosong.push(k); continue; }
  const kol = await os(`/api/v2/collections/${slug}`);
  const sup = Number(kol.j?.total_supply ?? 0); tO += sup;
  const pegang = await os(`/api/v2/chain/base/account/${ALAMAT}/nfts?collection=${slug}&limit=200`);
  const ids = (pegang.j?.nfts ?? []).map((x) => Number(x.identifier)).sort((a, b) => a - b);
  const lis = await os(`/api/v2/listings/collection/${slug}/all?limit=100`);
  const nL = (lis.j?.listings ?? []).length;
  const harga = (lis.j?.listings ?? []).slice(0, 1).map((l) => `${Number(l.price?.current?.value ?? 0) / 10 ** (l.price?.current?.decimals ?? 18)} ${l.price?.current?.currency ?? ''}`)[0] ?? '-';
  tulis(`- ${k} (${slug}): di rantai ${id(rantai)} · terbaca OpenSea ${id(sup)} · dipegang 0xc619 ${ids.length ? `${ids.length >= 200 ? '200+' : ids.length} (contoh #${ids[0]}…#${ids.at(-1)})` : '0'} · listing ${nL >= 100 ? '100+' : nL} · contoh harga ${harga}`);
  if (!sup) kosong.push(k);
}
tulis(`\nTOTAL: di rantai Base ${id(tR)} token · terbaca OpenSea ${id(tO)} item · koleksi yang belum tampil sama sekali: ${kosong.length} (${kosong.join(', ') || '-'})`);
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
