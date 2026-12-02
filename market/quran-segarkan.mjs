/**
 * NFT Al-Qur'an: minta OpenSea memuat ulang pemutar ber-qari (pemilik, 2 Des 2026: „NFT alquran ini kmn qori, kok jadi
 * beda sama yg awal gw bikin“). Pemutar animation_url sudah kembali ke rancangan awal (qari pilihan + penunjuk tiap kata).
 * Token yang sempat disalin OpenSea ke CDN-nya selama 1–2 Des (display_animation_url di *.seadn.io = salinan versi mandiri
 * tanpa qari) diminta refresh dengan ignoreCachedItemUrls=true, supaya OpenSea memakai pemutar axto.io lagi.
 * Hanya API OpenSea (GET daftar token + POST refresh per token): tanpa transaksi, tanpa kunci wallet.
 *   TOKEN=quran:9915986,…  token tertentu (dicek & disegarkan lebih dulu)
 *   MENIT=40               batas waktu pindai token 0xc619 per koleksi Qur'an
 *   MAKS_SEGAR=5000        batas refresh per run (sisanya di run berikutnya)
 */
import { appendFileSync } from 'node:fs';
import { realIO } from './opensea-list.mjs';

const KEY = process.env.OPENSEA_API_KEY ?? '';
const PENJUAL = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const MENIT = Number(process.env.MENIT || 40);
const MAKS_SEGAR = Number(process.env.MAKS_SEGAR || 5000);
const TOKEN = (process.env.TOKEN || '').split(',').map((s) => s.trim()).filter(Boolean);
const tulis = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`); };
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));
const id = (n) => Number(n).toLocaleString('id-ID');

async function os(path, method = 'GET') {
  for (let i = 0; i < 8; i += 1) {
    const r = await fetch(`https://api.opensea.io${path}`, { method, headers: { accept: 'application/json', 'x-api-key': KEY } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) {
      await tidur(Math.min(30_000, (Number(r?.headers.get('retry-after')) || 0) * 1000 || 1500 * (i + 1)));
      continue;
    }
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch { /* bukan JSON */ }
    return { s: r.status, j, t: t.replace(/\s+/g, ' ').slice(0, 200) };
  }
  return { s: 429, j: null, t: 'gagal setelah 8 percobaan' };
}
const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const salinanCdn = (u) => host(u).endsWith('seadn.io');

if (!KEY) { tulis('OPENSEA_API_KEY tidak ada — berhenti.'); process.exit(1); }
const io = realIO();
const cfg = JSON.parse(io.r2get('axto-nft-data/cfg/contracts-8453.json') || '{}');
const kol = Object.entries(cfg.collections ?? {}).filter(([k]) => /quran/.test(k) && !/quran30/.test(k));
tulis(`# Segarkan NFT Al-Qur'an di OpenSea (${new Date().toISOString().slice(0, 16)} UTC) — ${kol.length} kontrak: ${kol.map(([k]) => k).join(', ') || '-'}`);
if (!kol.length) process.exit(1);

let totalSegar = 0;
let totalGagal = 0;
async function segarkan(addr, t) {
  if (totalSegar >= MAKS_SEGAR) return false;
  const r = await os(`/api/v2/chain/base/contract/${addr}/nfts/${t}/refresh?ignoreCachedItemUrls=true`, 'POST');
  await tidur(700); // ±1,4 permintaan/detik — di bawah batas API
  if (r.s >= 200 && r.s < 300) { totalSegar += 1; return true; }
  totalGagal += 1;
  if (totalGagal <= 5) tulis(`  · refresh #${t} ditolak: ${r.s} ${r.t}`);
  return false;
}

// 1) token yang disebut langsung (mis. contoh dari pemilik)
for (const x of TOKEN) {
  const [k, t] = x.includes(':') ? x.split(':') : ['quran', x];
  const addr = cfg.collections?.[k];
  if (!addr) { tulis(`- ${x}: koleksi ${k} tidak dikenal`); continue; }
  const n = await os(`/api/v2/chain/base/contract/${addr}/nfts/${t}`);
  const a = n.j?.nft?.display_animation_url ?? '';
  const ok = await segarkan(addr, t);
  tulis(`- ${k} #${t}: animasi tampil dari ${host(a) || '-'}${salinanCdn(a) ? ' (salinan CDN tanpa qari)' : ''} → refresh ${ok ? 'diminta ✓' : 'gagal'}`);
}

// 2) pindai token milik 0xc619 per koleksi Qur'an; yang animasinya salinan CDN → refresh
for (const [k, addr] of kol) {
  const kon = await os(`/api/v2/chain/base/contract/${addr}`);
  const slug = kon.j?.collection;
  if (!slug) { tulis(`- ${k}: OpenSea belum mengenal kontrak (${kon.s} ${kon.t})`); continue; }
  const akhir = Date.now() + MENIT * 60_000;
  const asal = {};
  let n = 0;
  let segar = 0;
  let next = '';
  let berhenti = '';
  do {
    const r = await os(`/api/v2/chain/base/account/${PENJUAL}/nfts?collection=${encodeURIComponent(slug)}&limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    if (r.s !== 200) { berhenti = `galat ${r.s} ${r.t}`; break; }
    for (const x of r.j?.nfts ?? []) {
      n += 1;
      const h = host(x.display_animation_url) || '-';
      asal[h] = (asal[h] ?? 0) + 1;
      if (salinanCdn(x.display_animation_url) && (await segarkan(addr, x.identifier))) segar += 1;
    }
    next = r.j?.next ?? '';
    if (totalSegar >= MAKS_SEGAR) berhenti = `batas ${id(MAKS_SEGAR)} refresh per run`;
  } while (next && !berhenti && Date.now() < akhir);
  if (next && !berhenti) berhenti = `batas waktu ${MENIT} menit`;
  const ringkas = Object.entries(asal).sort((a, b) => b[1] - a[1]).map(([h, c]) => `${h} ×${id(c)}`).join(', ');
  tulis(`- ${k} (${slug}): ${id(n)} token 0xc619 dipindai${berhenti ? ` — berhenti: ${berhenti}` : ' — selesai'} · animasi tampil dari: ${ringkas || '-'} · refresh diminta: ${id(segar)}`);
}
tulis(`\nTotal refresh diminta: ${id(totalSegar)}${totalGagal ? ` · ditolak ${id(totalGagal)}` : ''}. OpenSea memprosesnya di latar (biasanya beberapa menit per token).`);
