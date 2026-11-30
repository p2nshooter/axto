/**
 * CEK HASIL NYATA (pemilik, 30 Nov 2026: „Di cek yg bener ke opensea nya, bukan perkiraan atau tebak2 dari engine, cek hasil
 * produksi engine apakah hanya berhasil disisi script tanpa hasil dan produksi nyata“). Baca saja, tanpa transaksi.
 * Sumber kebenaran: API OpenSea (item, koleksi, listing aktif), rantai Base (kode kontrak, pemilik token), situs live axto.io.
 * Catatan mesin di R2 hanya dipakai untuk mengetahui alamat kontrak — angkanya TIDAK dilaporkan sebagai hasil.
 */
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';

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
  tulis(`- ${k} (${slug}): di rantai ${rantai.toLocaleString('id-ID')} · terbaca OpenSea ${sup.toLocaleString('id-ID')} item · listing aktif ${L.n}${L.lebih ? '+' : ''}${L.galat ? ` (galat ${L.galat})` : ''}${rentang}${L.harga?.length ? ` · contoh harga ${L.harga.join(', ')}` : ''}`);
}
tulis(`\nTOTAL: di rantai Base ${totRantai.toLocaleString('id-ID')} token · terbaca OpenSea ${totIdx.toLocaleString('id-ID')} item · listing aktif ${totList.toLocaleString('id-ID')}`);

tulis('\n# Mahakarya (rantai Base + OpenSea)');
const mk = JSON.parse(io.r2get('axto-nft-data/cfg/mahakarya-8453.json') || '{}');
tulis(`- catatan mesin penerbit: langkah="${mk.step ?? '-'}" alamat=${mk.address ?? '(belum ada)'} tx=${mk.deployTx ?? '-'}`);
if (mk.address) {
  const code = await prov.getCode(mk.address);
  tulis(`- kode kontrak di rantai: ${code && code !== '0x' ? `ADA (${(code.length - 2) / 2} bita)` : 'TIDAK ADA'}`);
  if (code && code !== '0x') {
    const c = new ethers.Contract(mk.address, ['function totalSupply() view returns (uint256)', 'function ownerOf(uint256) view returns (address)', 'function owner() view returns (address)'], prov);
    tulis(`- owner kontrak: ${await c.owner().catch(() => '?')} · totalSupply: ${await c.totalSupply().catch(() => '?')}`);
    const kon = await os(`/api/v2/chain/base/contract/${mk.address}`);
    tulis(`- OpenSea: ${kon.s === 200 ? `koleksi ${kon.j?.collection}` : `belum dikenal (${kon.s})`}`);
    if (kon.j?.collection) { const L = await hitungListing(kon.j.collection, 2); tulis(`- listing aktif mahakarya: ${L.n}${L.harga?.length ? ` · ${L.harga.join(', ')}` : ''}`); }
  }
} else if (mk.deployTx) {
  const rc = await prov.getTransactionReceipt(mk.deployTx);
  tulis(`- transaksi deploy: ${rc ? `status ${rc.status}, kontrak ${rc.contractAddress}` : 'TIDAK ditemukan di rantai'}`);
}
const st = await prov.getBalance('0xc619ed31ee18543431479895ff0c137b1934a94b');
tulis(`- saldo gas wallet penerbit 0xc619…a94b: ${ethers.formatEther(st)} ETH`);
const lahir = io.r2get('axto-nft-data/mahakarya/indeks.json');
tulis(`- berkas karya tersimpan (R2): ${lahir ? Object.keys(JSON.parse(lahir).karya ?? {}).length : 0} dari 50`);

tulis('\n# Situs live axto.io');
for (const u of ['/id', '/id/mahakarya', '/api/mahakarya/1', '/mahakarya/img/1.png', '/mahakarya/play/1', '/sitemap.xml', '/ads.txt']) {
  const r = await fetch(`https://axto.io${u}`, { redirect: 'manual' });
  tulis(`- ${u}: ${r.status}`);
}
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
