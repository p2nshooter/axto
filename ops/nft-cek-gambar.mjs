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
const SLUG = ((process.env.SLUG || '').trim() || 'axto-mahakarya').split(/\s+/);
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

// Koleksi yang tidak tampil (mis. Heroes): apa yang dicatat OpenSea untuk kontraknya (KONTRAK="alamat:slug …")
for (const pasangan of (process.env.KONTRAK || '').split(/\s+/).filter(Boolean)) {
  const [a, slugIn] = pasangan.split(':');
  console.log(`\n# Kontrak ${a}`);
  const k = await os(`/chain/base/contract/${a}`);
  console.log(`- kontrak di OpenSea: ${k.galat ? `galat ${k.galat}` : `koleksi ${k.collection ?? '-'} · standar ${k.contract_standard ?? '-'} · nama ${k.name ?? '-'} · total_supply ${k.total_supply ?? '-'}`}`);
  const slug = slugIn || k.collection;
  if (slug) {
    const c = await os(`/collections/${slug}`);
    console.log(`- koleksi ${slug}: ${c.galat ? `galat ${c.galat}` : `total_supply ${c.total_supply ?? '-'} · disembunyikan/NSFW ${c.is_disabled ?? '-'}/${c.is_nsfw ?? '-'} · status ${c.safelist_status ?? '-'} · pemilik ${c.owner ?? '-'}`}`);
    const st = await os(`/collections/${slug}/stats`);
    console.log(`- statistik: ${st.galat ? `galat ${st.galat}` : JSON.stringify(st.total ?? st).slice(0, 220)}`);
    const akun = await os(`/chain/base/account/0xc619ed31ee18543431479895ff0c137b1934a94b/nfts?collection=${slug}&limit=5`);
    console.log(`- di akun 0xc619 menurut OpenSea: ${akun.galat ? `galat ${akun.galat}` : `${(akun.nfts ?? []).length} (halaman pertama)`}`);
  }
  for (const id of [1, 2, 50000, 100000]) {
    const j = await os(`/chain/base/contract/${a}/nfts/${id}`);
    const x = j.nft ?? {};
    console.log(`- #${id}: ${j.galat ? `galat ${j.galat}` : `ada · pemilik ${(x.owners ?? []).map((o) => o.address).join(',') || '-'} · gambar ${asal(x.display_image_url)} · metadata ${x.metadata_url ?? '-'} · disembunyikan ${x.is_disabled ?? '-'}`}`);
  }
}
if (process.env.KONTRAK) process.exit(0);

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

// Koleksi besar (10 juta token): daftar per koleksi di OpenSea galat 500 → baca token contoh langsung lewat alamat kontrak.
const CONTOH = { quran: [9580340, 9939287, 1], time: [9560266, 9997390], stamp: [9566315, 9970169], model: [9585145, 9998334] };
const r2json = async (key) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/axto-nft-data/objects/${encodeURIComponent(key)}`, { headers: { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key } });
  return r.ok ? r.json() : {};
};
const kontrak = (await r2json('cfg/contracts-8453.json')).collections ?? {};
console.log(`\n# Token contoh koleksi besar (lewat alamat kontrak) — kontrak di cfg: ${Object.keys(kontrak).join(' ')}`);
for (const [k, ids] of Object.entries(CONTOH)) {
  const a = kontrak[k];
  if (!a) { console.log(`\n## ${k}: alamat kontrak tidak ada di cfg`); continue; }
  console.log(`\n## ${k} ${a}`);
  for (const id of ids) {
    const j = await os(`/chain/base/contract/${a}/nfts/${id}`);
    const x = j.nft ?? {};
    if (j.galat) { console.log(`- #${id}: galat ${j.galat}`); continue; }
    console.log(`- #${id}: gambar tampil dari ${asal(x.display_image_url)} · animasi ${asal(x.display_animation_url)} · metadata ${asal(x.metadata_url)}`);
    console.log(`    image_url=${x.image_url ?? '-'} · display_image=${x.display_image_url ?? '-'} · animation=${x.display_animation_url ?? x.animation_url ?? '-'}`);
  }
}

// Sampel lebih besar: NFT milik 0xc619 per koleksi (dari mana OpenSea menampilkan gambar & animasinya)
const PEMILIK_TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b';
console.log('\n# Sampel NFT milik 0xc619 per koleksi (sumber gambar / animasi yang dipakai OpenSea)');
for (const slug of ['axto-quran', 'axto-time', 'axto-stamp', 'axto-model']) {
  const hit = { gambar: {}, animasi: {} };
  let next = '';
  let n = 0;
  for (let hal = 0; hal < 4; hal += 1) {
    const j = await os(`/chain/base/account/${PEMILIK_TOKO}/nfts?collection=${slug}&limit=50${next ? `&next=${next}` : ''}`);
    if (j.galat) { console.log(`## ${slug}: galat ${j.galat}`); break; }
    for (const x of j.nfts ?? []) {
      n += 1;
      const g = asal(x.display_image_url); hit.gambar[g] = (hit.gambar[g] ?? 0) + 1;
      const a = asal(x.display_animation_url ?? x.animation_url); hit.animasi[a] = (hit.animasi[a] ?? 0) + 1;
    }
    next = j.next ?? '';
    if (!next) break;
  }
  const f = (o) => Object.entries(o).map(([k, v]) => `${k} ×${v}`).join(', ');
  console.log(`## ${slug}: ${n} token · gambar: ${f(hit.gambar)} · animasi: ${f(hit.animasi)}`);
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
if (process.env.LEWATI_R2 === '1') process.exit(0);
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
