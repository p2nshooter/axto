/**
 * CEK HASIL NYATA (pemilik, 30 Nov 2026: „Di cek yg bener ke opensea nya, bukan perkiraan atau tebak2 dari engine, cek hasil
 * produksi engine apakah hanya berhasil disisi script tanpa hasil dan produksi nyata“). Baca saja, tanpa transaksi.
 * Sumber kebenaran: API OpenSea (item, koleksi, listing aktif), rantai Base (kode kontrak, pemilik token), situs live axto.io.
 * Catatan mesin di R2 hanya dipakai untuk mengetahui alamat kontrak — angkanya TIDAK dilaporkan sebagai hasil.
 */
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';
import { DAFTAR_SERI, SERI, jalurSeri, hargaSeri } from '../engine/src/mahakarya.js';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const os = async (path) => {
  for (let i = 0; i < 4; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': KEY } });
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 1500 * (i + 1))); continue; }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 200) };
  }
  return { s: 429, j: null, t: 'rate limit' };
};
const io = realIO();
const ABI_FEE = ['function royaltyInfo(uint256,uint256) view returns (address,uint256)'];
/** Creator fee NYATA dari kontrak (ERC-2981) dan dari OpenSea (fees koleksi). */
async function feeNyata(addr, tokenId, kol) {
  const r = await new ethers.Contract(addr, ABI_FEE, prov).royaltyInfo(tokenId, 10000n).catch(() => null);
  const rantai = r ? `${Number(r[1]) / 100}%` : '?';
  const fees = kol?.fees ?? [];
  const os2 = fees.length ? fees.map((f) => `${f.fee}%${f.required ? '' : ' (opsional)'}`).join(' + ') : '?';
  return `creator fee: rantai ${rantai} · OpenSea ${os2}`;
}
const prov = baseProvider({ chain: 'base' });
const tgl = (s) => new Date(Number(s) * 1000).toISOString().slice(0, 10);
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };

async function hitungListing(slug, maksHal = 60) {
  let n = 0; let next = ''; const habis = []; const harga = [];
  for (let i = 0; i < maksHal; i += 1) {
    const r = await os(`/api/v2/listings/collection/${slug}/all?limit=100${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    if (r.s !== 200) return { n, galat: `${r.s} ${r.t}` };
    for (const l of r.j?.listings ?? []) {
      n += 1;
      const p = l.protocol_data?.parameters;
      if (p?.endTime) habis.push(Number(p.endTime));
      if (l.price?.current?.value && harga.length < 3) harga.push(`${Number(l.price.current.value) / 10 ** (l.price.current.decimals ?? 18)} ${l.price.current.currency}`);
    }
    next = r.j?.next;
    if (!next) return { n, habis, harga };
  }
  return { n, lebih: true, habis, harga };
}

const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
tulis('# Hasil NYATA di OpenSea (API OpenSea langsung)');
let totIdx = 0; let totList = 0; let totRantai = 0;
for (const [k, addr] of Object.entries(cfg.collections ?? {})) {
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  if (!slug) { tulis(`- ${k}: kontrak belum dikenal OpenSea (${kon.s})`); continue; }
  const kol = await os(`/api/v2/collections/${slug}`);
  const sup = Number(kol.j?.total_supply ?? 0);
  const L = await hitungListing(slug, 150);
  const C = new ethers.Contract(addr, ['function premint() view returns (uint256)'], prov);
  const rantai = Number(await C.premint().catch(() => 0n));
  totIdx += sup; totList += L.n; totRantai += rantai;
  const rentang = L.habis?.length ? ` · listing berakhir ${tgl(Math.min(...L.habis))} s/d ${tgl(Math.max(...L.habis))}` : '';
  const fee = await feeNyata(addr, 1n, kol.j);
  tulis(`- ${k} (${slug}): ${fee} · di rantai ${rantai.toLocaleString('id-ID')} · terbaca OpenSea ${sup.toLocaleString('id-ID')} item · listing aktif ${L.n}${L.lebih ? '+' : ''}${L.galat ? ` (galat ${L.galat})` : ''}${rentang}${L.harga?.length ? ` · contoh harga ${L.harga.join(', ')}` : ''}`);
}
tulis(`\nTOTAL: di rantai Base ${totRantai.toLocaleString('id-ID')} token · terbaca OpenSea ${totIdx.toLocaleString('id-ID')} item · listing aktif ${totList.toLocaleString('id-ID')}`);

// AXTO Heroes (pemilik 1 Des 2026: 10 jt NFT, dikirim per 300 rb): per koleksi — rantai, terbaca OpenSea, ujung atas/bawah, listing
{
  const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
  const { HERO_COLS } = await import('../engine/src/heroes.js');
  tulis(`\n# AXTO Heroes — ${Object.keys(hc.collections ?? {}).length}/${HERO_COLS.length} koleksi aktif (${hc.step ?? '-'})`);
  let hR = 0; let hI = 0; let hL = 0;
  for (const c of HERO_COLS) {
    const addr = hc.collections?.[c.key];
    if (!addr) continue;
    const C = new ethers.Contract(addr, ['function premint() view returns (uint256)'], prov);
    const rantai = Number(await C.premint().catch(() => 0n));
    hR += rantai;
    const kon = await os(`/api/v2/chain/base/contract/${addr}`);
    const slug = kon.j?.collection;
    if (!slug) { tulis(`- ${c.key} ${addr}: di rantai ${rantai.toLocaleString('id-ID')} · OpenSea belum mengenal kontrak (${kon.s})`); continue; }
    const kol = await os(`/api/v2/collections/${slug}`);
    const sup = Number(kol.j?.total_supply ?? 0);
    const atas = (await os(`/api/v2/chain/base/contract/${addr}/nfts/${c.works}`)).s === 200;
    const bawah = (await os(`/api/v2/chain/base/contract/${addr}/nfts/1`)).s === 200;
    const L = await hitungListing(slug, 20);
    hI += sup; hL += L.n;
    tulis(`- ${c.key} (${slug}): di rantai ${rantai.toLocaleString('id-ID')} · terbaca OpenSea ${sup.toLocaleString('id-ID')} · token #${c.works.toLocaleString('id-ID')} ${atas ? 'ADA' : 'belum'} · token #1 ${bawah ? 'ADA' : 'belum'} · listing aktif ${L.n}${L.lebih ? '+' : ''}${L.harga?.length ? ` · ${L.harga.join(', ')}` : ''} · ${await feeNyata(addr, 1n, kol.j)}`);
  }
  tulis(`TOTAL HEROES: di rantai ${hR.toLocaleString('id-ID')} · terbaca OpenSea ${hI.toLocaleString('id-ID')} · listing aktif ${hL.toLocaleString('id-ID')}`);
}
tulis('\n# Mahakarya (rantai Base + OpenSea), per seri');
for (const seri of DAFTAR_SERI) {
  const J = jalurSeri(seri);
  const mk = JSON.parse(io.r2get(`axto-nft-data/cfg/${J}-8453.json`) || '{}');
  const lahir = io.r2get(`axto-nft-data/${J}/indeks.json`);
  tulis(`\n## Seri ${seri} — ${SERI[seri].judul} ($${hargaSeri(seri).toLocaleString('en-US')})`);
  tulis(`- berkas karya tersimpan (R2): ${lahir ? Object.keys(JSON.parse(lahir).karya ?? {}).length : 0} dari 50 · kontrak ${mk.address ?? '(belum ada)'}`);
  if (!mk.address) continue;
  const code = await prov.getCode(mk.address);
  if (!code || code === '0x') { tulis('- kode kontrak di rantai: TIDAK ADA'); continue; }
  const c = new ethers.Contract(mk.address, ['function totalSupply() view returns (uint256)', 'function owner() view returns (address)'], prov);
  tulis(`- rantai Base: kontrak ADA · owner ${await c.owner().catch(() => '?')} · totalSupply ${await c.totalSupply().catch(() => '?')}`);
  const kon = await os(`/api/v2/chain/base/contract/${mk.address}`);
  if (!kon.j?.collection) { tulis(`- OpenSea: belum dikenal (${kon.s})`); continue; }
  const kol = await os(`/api/v2/collections/${kon.j.collection}`);
  const L = await hitungListing(kon.j.collection, 2);
  tulis(`- OpenSea ${kon.j.collection}: terbaca ${kol.j?.total_supply ?? '?'} item · listing aktif ${L.n}${L.harga?.length ? ` · ${L.harga.join(', ')}` : ''} · ${await feeNyata(mk.address, 1n, kol.j)}`);
}
const st = await prov.getBalance('0xc619ed31ee18543431479895ff0c137b1934a94b');
tulis(`\n- saldo gas wallet penerbit 0xc619…a94b: ${ethers.formatEther(st)} ETH`);

tulis('\n# Situs live axto.io');
for (const u of ['/id', '/en/masterpieces', '/en/masterpieces/cosmos/1', '/api/mahakarya5/1', '/mahakarya5/img/1.png', '/mahakarya5/play/1', '/sitemap.xml', '/ads.txt']) {
  const r = await fetch(`https://axto.io${u}`, { redirect: 'manual' });
  tulis(`- ${u}: ${r.status}`);
}
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
