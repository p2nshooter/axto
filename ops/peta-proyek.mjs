/**
 * PETA PENYIMPANAN PROYEK NFT di database (R2 `axto-nft-data/cfg/peta-proyek.json`) — pemilik, 2 Des 2026: „rapikan dulu
 * di dalam databasenya agar AI berikutnya tau kemana setiap project di ambil dan disimpan“ · „Gunakan IPFS yg di file td
 * untuk menyimpan project NFT“.
 *
 * Untuk setiap proyek: kode sumbernya, dari mana karyanya diambil/dibuat, di mana berkasnya disimpan (CID IPFS nyata),
 * catatan R2-nya, kontrak di Base, dan workflow yang mengurusnya. Bagian tetap ditulis di sini; angka & alamat dibaca
 * NYATA dari catatan R2 (cfg/*.json) setiap kali dijalankan (`peta-proyek.yml`: setiap push, harian 09:37 UTC).
 * Penjelasan manusia: docs/PETA-PENYIMPANAN.md. Tidak ada kunci/rahasia di peta ini — hanya NAMA tempat kunci disimpan.
 */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const ATURAN = [
  'Berkas NFT (gambar, foto, video, pemutar) disimpan di IPFS; Cloudflare R2 hanya catatan (JSON) dan tempat singgah karya baru sampai disalin harian (pemilik, 2 Des 2026: „Semua file NFT pindahin ke ipfs, jgn di save di CF“).',
  'Database = Cloudflare R2 bucket axto-nft-data (akun Cloudflare lama). Tidak pernah D1. KV hanya cache pendek.',
  'Koleksi generatif tidak punya berkas: digambar dari nomor token oleh engine/src (sama di worker, browser, dan mesin listing).',
  'Kunci layanan pemilik terkunci di vault R2 axto-vault-data/kunci/ (tersegel AES-256-GCM); dibuka hanya di runner oleh ops/kunci-vault.mjs. Repo publik hanya memuat berkas tersegel private/*.enc.',
  'Hanya layanan GRATIS (CLAUDE.md): Filebase ≤ 5 GB per akun, Pinata ≤ 1 GB & 500 berkas, Workers AI ≤ 10.000 neuron/hari per akun.',
];

/** Bagian tetap: dari mana tiap proyek diambil & disimpan (kode dan rute). */
export const PROYEK = [
  {
    id: 'generatif', nama: 'Koleksi generatif OpenSea (time, stamp, quran, model, hadith, one-*, eksklusif ex-*)',
    dibuat_oleh: 'engine/src (dna.js, render/*, catalog/*) — digambar dari nomor token, tanpa berkas',
    metadata_dan_gambar: 'worker axto-web: /api/token/<koleksi>/<id>, /img/<koleksi>/<id>.svg, /play/<koleksi>/<id> (cache tepi)',
    data_pendukung: 'teks Al-Qur\'an worker/public/quran, hadits worker/public/hadith (aset statis), terjemah R2 quran/tr/',
    berkas: 'tidak ada — OpenSea menyalin gambar & pemutar mandiri ke CDN-nya (docs/MAHAKARYA-ATURAN.md §4b)',
    catatan_r2: 'cfg/contracts-8453.json (alamat kontrak), os/showcase-*.json (etalase), e/* (edisi), x/* (toko eksklusif)',
    workflow: ['deploy.yml (worker)', 'auto-deploy kontrak (contracts/scripts/auto-deploy.mjs)', 'opensea-list.yml (market/opensea-list.mjs)', 'quran-segarkan.yml (penyegaran OpenSea)'],
  },
  {
    id: 'seri-g', nama: 'Seri G- & eksklusif bergambar GPU (lukisan FLUX, jatah gratis)',
    dibuat_oleh: 'worker/src/gpu.js (Cron 5 menit, Workers AI gratis) + ops/gpu-sync.mjs (video)',
    berkas: 'IPFS — catatan R2 cfg/ipfs-berkas.json → berkas["gpu/<koleksi>/<id>.png|mp4"] = [CID/jalur, ukuran]; R2 gpu/ hanya singgahan ≤ 1 hari',
    catatan_r2: 'os/gpu-<koleksi>.json (daftar karya, serial, cap mutu), gpu/sig/ (tanda tangan prompt)',
    dibaca_oleh: 'worker/src/ipfs-berkas.js (R2 → IPFS, gateway Filebase/dweb.link/ipfs.io)',
    workflow: ['nft-ke-ipfs.yml (harian 08:47 UTC: salin → cek SHA-256 → hapus dari R2)'],
  },
  {
    id: 'mahakarya', nama: 'Mahakarya Seri I–VI (50 karya per seri, AxtoMahakarya di Base)',
    dibuat_oleh: 'mahakarya/produksi.mjs (mesin mandiri) + mahakarya/foto.mjs (foto) — aturan docs/MAHAKARYA-ATURAN.md',
    resep: 'R2 <jalur>/karya/<nn>.json + <jalur>/indeks.json (catatan, tetap di R2)',
    berkas: 'IPFS per seri: folder media (img/<n>.webp, play/<n>/index.html, foto/) + folder metadata (<n>, koleksi); pratinjau asli PNG & foto lain di cfg/ipfs-berkas.json',
    kontrak: 'tokenURI = ipfs://<cidMeta>/<n> (ditandatangani pemilik 0xc619 lewat halaman IPFS)',
    catatan_r2: 'cfg/ipfs-hasil.json (CID per seri), cfg/<jalur>-8453.json (kontrak, listing), cfg/tanda-tangan.json',
    workflow: ['mahakarya.yml', 'mahakarya-ipfs.yml (07:37 UTC, mahakarya/ke-ipfs.mjs)', 'nft-ke-ipfs.yml'],
  },
  {
    id: 'heroes', nama: 'AXTO Heroes (10 jt karya, 34 koleksi)',
    dibuat_oleh: 'engine/src/heroes.js (SVG dari kode, tanpa berkas)',
    metadata_dan_gambar: 'worker axto-web /heroes/<koleksi>/<id> (pemutar mandiri), galeri /id/heroes',
    catatan_r2: 'cfg/heroes-8453.json (34 alamat kontrak)',
    workflow: ['heroes.yml (market/heroes-terbit.mjs)', 'heroes-indeks.yml', 'opensea-koleksi-cek.yml (diagnosa)'],
  },
  {
    id: 'quran30', nama: 'Mahakarya Al-Qur\'an 30 Juz (1 kanvas, belum dicetak)',
    dibuat_oleh: 'mahakarya/quran30/', berkas: 'worker/public/quran30 (aset statis; ke IPFS saat dicetak)',
    workflow: ['belum — jangan ke OpenSea sebelum pemilik meminta'],
  },
  {
    id: 'koin', nama: 'AXTO Coin (voucher ERC-1155 AxtoCoinVoucher, Base)',
    dibuat_oleh: 'contracts/src/AxtoCoinVoucher.sol (tidak bisa diubah) — aturan docs/KOIN-AXTO.md',
    kasir: 'worker/public/kasir.js (wallet ↔ kontrak, tanpa server)',
    catatan_r2: 'cfg/koin-opensea-8453.json (alamat, verifikasi), cfg/coin.json (staking: stakeVisible, stakePercent)',
    workflow: ['koin-terbit.yml', 'koin-dompet-ipfs.yml'],
  },
];

export const TEMPAT = {
  r2_data: 'axto-nft-data (akun Cloudflare lama) — catatan & singgahan; prefiks: cfg/ (pengaturan & peta), os/ (seri G- & etalase), e/ x/ (edisi & toko), <jalur>/ (resep mahakarya), quran/tr/ (terjemah), log/ backup/ (log & cadangan harian 35 hari), private/ (tersegel/privat)',
  r2_vault: 'axto-vault-data — kunci sistem tersegel (bundle-key.enc, deployer.enc, store.enc) + kunci/kunci-penyimpanan.json (Storacha, Backblaze akun 1 & 2, Vercel, Runway; tersegel)',
  ipfs: 'Filebase (secret FILEBASE_API_TOKEN/SECRET; FILEBASE2_* bila ada) + akun dari berkas pemilik (vault, „Storacha“) yang didahulukan bila diterima; Pinata (secret PINATA_JWT) cadangan mahakarya. Gateway baca: ipfs.filebase.io, dweb.link, ipfs.io',
  rahasia_github: 'CF_LAMA_* / CLOUDFLARE_* (Cloudflare), FILEBASE_*, PINATA_JWT, OPENSEA_API_KEY, PENJUAL_PRIVATE_KEY (0xc619), GAS_WALLET_*, ETHERSCAN_API_KEY — nilai tidak pernah ditulis',
  cadangan: 'R2 backup/ (harian, 35 hari), R2 private/cadangan/ (zip AES-256 per situs, cadangan-cf.yml), Google Drive pemilik (setelah pemindahan 100%)',
};

/** Susun peta dari catatan R2 nyata. `baca(key)` → objek JSON atau null. */
export async function susunPeta(baca, sekarang = new Date().toISOString()) {
  const [kontrak, heroes, ipfsHasil, ipfsBerkas, koin] = await Promise.all(['cfg/contracts-8453.json', 'cfg/heroes-8453.json', 'cfg/ipfs-hasil.json', 'cfg/ipfs-berkas.json', 'cfg/koin-opensea-8453.json'].map((k) => baca(k).catch(() => null)));
  const proyek = PROYEK.map((p) => ({ ...p }));
  const cari = (id) => proyek.find((p) => p.id === id);
  cari('generatif').kontrak = kontrak?.collections ?? {};
  const gpu = Object.entries(ipfsBerkas?.berkas ?? {}).filter(([k]) => k.startsWith('gpu/'));
  Object.assign(cari('seri-g'), {
    berkas_di_ipfs: gpu.length,
    kelompok_ipfs: (ipfsBerkas?.kelompok ?? []).filter((k) => k.id.startsWith('gpu-')).map((k) => ({ cid: k.cid, berkas: k.berkas, akun: k.akun, at: k.at })),
  });
  const seri = {};
  for (const [j, s] of Object.entries(ipfsHasil?.seri ?? {})) {
    const cfg = await baca(`cfg/${j}-8453.json`).catch(() => null);
    const b = ipfsBerkas?.seri?.[j] ?? {};
    seri[j] = {
      karya: s.karya, layanan: s.layanan, ipfs_media: s.cidMedia ? `ipfs://${s.cidMedia}/` : null, ipfs_metadata: s.cidMeta ? `ipfs://${s.cidMeta}/` : null,
      ipfs_pratinjau_asli: b.asli ? `ipfs://${b.asli}/` : null, foto_di_ipfs: Boolean(b.foto), kontrak: cfg?.address ?? null,
    };
  }
  cari('mahakarya').seri = seri;
  cari('heroes').kontrak = heroes?.collections ?? {};
  cari('koin').kontrak = koin?.address ?? null;
  return {
    v: 1,
    diperbarui: sekarang,
    baca_dulu: ['CLAUDE.md', 'docs/PETA-PENYIMPANAN.md', 'docs/MAHAKARYA-ATURAN.md', 'docs/KOIN-AXTO.md', 'docs/BLUEPRINT.md'],
    aturan: ATURAN,
    tempat: TEMPAT,
    pemindahan_ipfs: {
      hapus_dari_r2_aktif: Boolean(ipfsBerkas?.hapusAktif),
      terakhir_hapus: ipfsBerkas?.terakhirHapus ?? null,
      berkas_tercatat: Object.keys(ipfsBerkas?.berkas ?? {}).length,
      seri_mahakarya: Object.keys(ipfsBerkas?.seri ?? {}),
    },
    proyek,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const acc = process.env.CF_LAMA_ACCOUNT_ID; const email = process.env.CF_LAMA_EMAIL; const key = process.env.CF_LAMA_API_KEY;
  if (!acc || !email || !key) throw new Error('kredensial Cloudflare lama tidak ada');
  const API = `https://api.cloudflare.com/client/v4/accounts/${acc}/r2/buckets/axto-nft-data/objects/`;
  const H = { 'X-Auth-Email': email, 'X-Auth-Key': key };
  const baca = async (k) => {
    for (let i = 0; i < 5; i += 1) {
      const r = await fetch(API + encodeURIComponent(k), { headers: H }).catch(() => null);
      if (r?.status === 404) return null;
      if (r?.ok) return JSON.parse(await r.text());
      await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
    }
    return null;
  };
  const peta = await susunPeta(baca);
  const r = await fetch(API + encodeURIComponent('cfg/peta-proyek.json'), { method: 'PUT', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(peta, null, 1) });
  if (!r.ok) throw new Error(`simpan cfg/peta-proyek.json gagal (${r.status})`);
  const ms = Object.entries(peta.proyek.find((p) => p.id === 'mahakarya').seri).map(([j, s]) => `${j} ${s.karya ?? '?'} karya ${s.ipfs_metadata ?? '-'}`);
  const out = [
    `# Peta penyimpanan proyek NFT → R2 cfg/peta-proyek.json (${peta.diperbarui.slice(0, 16)} UTC)`,
    `- generatif: ${Object.keys(peta.proyek[0].kontrak).length} kontrak · Heroes: ${Object.keys(peta.proyek.find((p) => p.id === 'heroes').kontrak).length} kontrak · koin: ${peta.proyek.find((p) => p.id === 'koin').kontrak ?? '-'}`,
    `- seri G-: ${peta.proyek.find((p) => p.id === 'seri-g').berkas_di_ipfs} berkas di IPFS`,
    ...ms.map((m) => `- ${m}`),
    `- pemindahan IPFS: ${peta.pemindahan_ipfs.berkas_tercatat} berkas tercatat · hapus dari R2 ${peta.pemindahan_ipfs.hapus_dari_r2_aktif ? 'aktif' : 'belum aktif'}`,
  ];
  console.log(out.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
}
