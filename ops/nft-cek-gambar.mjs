/**
 * Cek NFT di OpenSea & isi R2 NFT (BACA SAJA) — pemilik, 1 Des 2026: „Coba cek database R2 NFT, coba usahakan supaya bisa
 * pindah ke ipfs, krn di opensea skrg klo axto.io down yg ga bisa axto alquran yg lain aman“.
 *  1. Per koleksi OpenSea: beberapa NFT contoh — image_url, display_image_url (salinan CDN OpenSea atau langsung axto.io),
 *     display_animation_url, metadata_url.
 *  2. Isi bucket R2 akun lama `axto-nft-data`: awalan teratas dan per awalan jumlah objek & ukuran (dibatasi agar cepat).
 * Tidak ada yang diubah.
 */
const OS = process.env.OPENSEA_API_KEY;
const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY };
const SLUG = ((process.env.SLUG || '').trim() || 'axto-quran axto-time axto-stamp axto-model axto-mahakarya axto-1-1-quran-calligraphy axto-g-quran').split(/\s+/);
const tunggu = (ms) => new Promise((s) => setTimeout(s, ms));

async function os(path) {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io/api/v2${path}`, { headers: { 'x-api-key': OS, accept: 'application/json' } });
    if (r.status === 429) { await tunggu(3000 * (i + 1)); continue; }
    return r.ok ? r.json() : { galat: r.status };
  }
  return { galat: 429 };
}
const asal = (u) => (!u ? '-' : u.includes('seadn.io') ? 'CDN OpenSea' : u.includes('axto.io') ? 'LANGSUNG axto.io' : u.startsWith('ipfs') || u.includes('/ipfs/') ? 'IPFS' : u.slice(0, 40));

console.log('# NFT di OpenSea (contoh)');
for (const s of SLUG) {
  const j = await os(`/collection/${s}/nfts?limit=6`);
  if (j.galat) { console.log(`\n## ${s}: galat ${j.galat}`); continue; }
  const n = j.nfts ?? [];
  const ringkas = {};
  for (const x of n) { const k = asal(x.display_image_url); ringkas[k] = (ringkas[k] ?? 0) + 1; }
  console.log(`\n## ${s}: ${n.length} contoh · gambar tampil dari: ${Object.entries(ringkas).map(([k, v]) => `${k} ×${v}`).join(', ') || '-'}`);
  for (const x of n.slice(0, 3)) {
    console.log(`- #${x.identifier} image_url=${x.image_url ?? '-'}`);
    console.log(`    display_image=${x.display_image_url ?? '-'} · animation=${x.display_animation_url ?? '-'} · metadata=${x.metadata_url ?? '-'}`);
  }
}

async function daftar(prefix, delimiter, cursor) {
  const q = new URLSearchParams({ per_page: '1000', ...(prefix ? { prefix } : {}), ...(delimiter ? { delimiter } : {}), ...(cursor ? { cursor } : {}) });
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/axto-nft-data/objects?${q}`, { headers: { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key } });
    if (r.status === 429) { await tunggu(5000 * (i + 1)); continue; }
    return r.json();
  }
  return {};
}
console.log('\n# R2 akun lama: axto-nft-data');
const akar = await daftar('', '/');
const awalan = akar.result_info?.delimited ?? [];
const lepas = (akar.result ?? []).map((o) => `${o.key} (${(o.size / 1024).toFixed(0)} KB)`);
console.log(`awalan teratas: ${awalan.join(' ') || '-'}${lepas.length ? ` · berkas di akar: ${lepas.slice(0, 20).join(', ')}` : ''}`);
const MAKS = Number(process.env.MAKS_HALAMAN || 40);
for (const p of awalan) {
  let n = 0;
  let byte = 0;
  let cur;
  let hal = 0;
  const sub = new Set();
  do {
    const j = await daftar(p, '', cur);
    for (const o of j.result ?? []) { n += 1; byte += Number(o.size ?? 0); sub.add(o.key.slice(p.length).split('/')[0]); }
    cur = j.result_info?.is_truncated ? j.result_info.cursor : null;
    hal += 1;
  } while (cur && hal < MAKS);
  console.log(`- ${p}: ${cur ? '≥' : ''}${n.toLocaleString('id-ID')} objek · ${(byte / 1e6).toFixed(1)} MB${cur ? ' (dihitung sebagian)' : ''} · sub: ${[...sub].slice(0, 12).join(' ')}${sub.size > 12 ? ' …' : ''}`);
}
