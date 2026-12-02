/**
 * Kenapa koleksi Heroes tidak tampil di profil OpenSea (baca saja, tanpa transaksi). Pemilik, 2 Des 2026 (tangkapan layar
 * tab Created profil HuwaAlghoniy): „NFT ini yg sudah punya supply 90rb tidak tampil di toko dan tidak tampil disini jg“.
 * Dicek per koleksi Heroes: pemilik koleksi menurut OpenSea (menentukan tab Created), status (disabled / nsfw / safelist),
 * jumlah terbaca, pemegang & tanda spam pada token contoh, holdings 0xc619 untuk koleksi itu, listing aktif — lalu daftar
 * koleksi „Created“ milik HuwaAlghoniy apa adanya dari API.
 */
import { realIO } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const PENJUAL = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const ADMIN = '0x38cd3f76a132f70b12c9e4ea6adafacf62483166';
const NAMA = process.env.OS_USERNAME || 'HuwaAlghoniy';
const HANYA = (process.env.KOLEKSI || '').split(',').map((s) => s.trim()).filter(Boolean); // mis. heroes-34
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const id = (n) => Number(n).toLocaleString('id-ID');
const os = async (path) => {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': KEY } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 1500 * (i + 1))); continue; }
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch { /* bukan JSON */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 220) };
  }
  return { s: 429, j: null, t: 'gagal' };
};
const siapa = (a) => { const x = String(a ?? '').toLowerCase(); return x === PENJUAL ? '0xc619 (penjual)' : x === ADMIN ? '0x38Cd (owner)' : x ? `${x.slice(0, 8)}…${x.slice(-4)}` : '—'; };

const io = realIO();
const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
const daftar = Object.entries(hc.collections ?? {}).filter(([k]) => !HANYA.length || HANYA.includes(k));
tulis(`# Cek koleksi Heroes di OpenSea (${new Date().toISOString().slice(0, 16)} UTC) — ${daftar.length} kontrak`);

// 1) tab „Created“ profil: koleksi yang dibuat username ini (termasuk yang disembunyikan)
const dibuat = new Map();
let next = '';
for (let hal = 0; hal < 20; hal += 1) {
  const r = await os(`/api/v2/collections?chain=base&creator_username=${encodeURIComponent(NAMA)}&include_hidden=true&limit=100${next ? `&next=${encodeURIComponent(next)}` : ''}`);
  if (r.s !== 200) { tulis(`- daftar Created ${NAMA}: galat ${r.s} ${r.t}`); break; }
  for (const c of r.j?.collections ?? []) dibuat.set(c.collection, c);
  next = r.j?.next;
  if (!next) break;
}
tulis(`\n## Tab Created ${NAMA}: ${dibuat.size} koleksi (termasuk tersembunyi)`);

// 2) per koleksi Heroes
tulis('\n## Per koleksi: slug · pemilik koleksi menurut OpenSea · ada di Created? · status · terbaca · token contoh · holdings 0xc619 · listing');
const masalah = [];
for (const [k, addr] of daftar) {
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  if (!slug) { tulis(`- ${k} ${addr}: OpenSea belum mengenal kontrak (${kon.s} ${kon.t})`); masalah.push(`${k}: kontrak belum dikenal`); continue; }
  const [kol, st] = await Promise.all([os(`/api/v2/collections/${slug}`), os(`/api/v2/collections/${slug}/stats`)]);
  const c = kol.j ?? {};
  const sup = Number(c.total_supply ?? 0);
  const contoh = [];
  for (const t of [1, Math.max(1, Math.floor(sup / 2)), Math.max(1, sup)]) {
    const n = await os(`/api/v2/chain/base/contract/${addr}/nfts/${t}`);
    const x = n.j?.nft;
    contoh.push(x ? `#${t}: pemegang ${(x.owners ?? []).map((o) => siapa(o.address)).join('/') || '—'}${x.is_suspicious ? ' · SPAM' : ''}${x.is_disabled ? ' · DISABLED' : ''}${x.is_nsfw ? ' · NSFW' : ''}${x.image_url ? '' : ' · tanpa gambar'}` : `#${t}: ${n.s}`);
  }
  const pegang = await os(`/api/v2/chain/base/account/${PENJUAL}/nfts?collection=${slug}&limit=50`);
  const nPegang = (pegang.j?.nfts ?? []).length;
  const lis = await os(`/api/v2/listings/collection/${slug}/all?limit=50`);
  const nL = (lis.j?.listings ?? []).length;
  const pembuat = [...new Set((lis.j?.listings ?? []).map((l) => siapa(l.protocol_data?.parameters?.offerer)))].join('/') || '—';
  const diCreated = dibuat.has(slug);
  const tanda = [c.is_disabled ? 'DISABLED' : '', c.is_nsfw ? 'NSFW' : '', c.safelist_status ? `safelist ${c.safelist_status}` : ''].filter(Boolean).join(', ');
  tulis(`- ${k} · ${c.name ?? slug} (${slug}): pemilik ${siapa(c.owner)} · Created ${diCreated ? 'YA' : 'TIDAK'} · ${tanda || '—'} · terbaca ${id(sup)} · pemilik unik ${id(st.j?.total?.num_owners ?? 0)} · ${contoh.join(' · ')} · holdings 0xc619 ${nPegang >= 50 ? '50+' : nPegang} · listing ${nL >= 50 ? '50+' : nL} oleh ${pembuat} · lantai ${st.j?.total?.floor_price ?? '—'} ${st.j?.total?.floor_price_symbol ?? ''}`);
  if (!diCreated) masalah.push(`${k}: tidak ada di tab Created (pemilik koleksi ${siapa(c.owner)})`);
  if (!nPegang) masalah.push(`${k}: holdings 0xc619 kosong untuk koleksi ini`);
  if (c.is_disabled || c.is_nsfw) masalah.push(`${k}: ${tanda}`);
  if (contoh.some((s) => s.includes('SPAM'))) masalah.push(`${k}: token ditandai spam`);
}
tulis(`\n## Ringkasan masalah (${masalah.length})`);
for (const m of masalah) tulis(`- ${m}`);
const lain = [...dibuat.values()].filter((c) => !daftar.some(([, a]) => (c.contracts ?? []).some((x) => x.address?.toLowerCase() === a.toLowerCase())));
tulis(`\n## Koleksi lain di Created (${lain.length}): ${lain.slice(0, 60).map((c) => c.name).join(' · ')}`);
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' });
