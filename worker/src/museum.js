/**
 * AXTO MUSEUM — axto.io sebagai museum galeri NFT miliknya sendiri di OpenSea (pemilik, 1 Des 2026: „jadi axto.io cuma
 * nampilin NFT dari opensea … Axto.io jadiin Museum Galery NFT milik nya sendiri di opensea. Bikin yg bagus, indah, menarik
 * CSS nya, supaya R2 nya kosong dari foto2 NFT dan lebih ringan, tetep design yg indah dengan axtocoin dengan promosi2nya“).
 *
 * Setiap „ruang“ museum = satu koleksi AXTO di OpenSea. Daftar karya dibaca dari API OpenSea (NFT yang benar-benar dikenal
 * OpenSea), gambar dari CDN OpenSea — axto.io tidak menyajikan foto NFT dari R2 untuk galeri. Jawaban API disimpan singkat
 * (15 menit) di KV CACHE — hanya cache, bukan data tahan lama (aturan R2-only). Harga dihitung dari mesin yang sama dengan
 * listing (editions.js / harga seri mahakarya), jadi sama dengan harga di OpenSea.
 */
import { readJSON } from './r2.js';
import { tokenInfo } from '../../engine/src/opensea.js';
import { SERI, DAFTAR_SERI, hargaSeri, jalurSeri } from '../../engine/src/mahakarya.js';

const OS = 'https://api.opensea.io/api/v2';
const TTL = 900;

/** Ruang museum: [kunci, judul EN, judul ID, jenis]. Urutan = urutan tampil. */
export const RUANG = [
  ...DAFTAR_SERI.map((s) => [`mh${s}`, SERI[s].nama, SERI[s].nama, 'mahakarya']),
  ['time', 'AXTO Time — Living Clocks', 'AXTO Time — Jam Hidup', 'koleksi'],
  ['quran', "AXTO Qur'an Calligraphy", 'AXTO Kaligrafi Al-Qur\'an', 'koleksi'],
  ['hadith', 'AXTO Hadith Calligraphy', 'AXTO Kaligrafi Hadits', 'koleksi'],
  ['stamp', 'AXTO Stamp — Universe of Stamps', 'AXTO Prangko Semesta', 'koleksi'],
  ['model', 'AXTO Model Figures', 'AXTO Figur Model', 'koleksi'],
  ['g-time', 'AXTO G- Time (GPU)', 'AXTO G- Time (GPU)', 'koleksi'],
  ['g-quran', "AXTO G- Qur'an (GPU)", "AXTO G- Qur'an (GPU)", 'koleksi'],
  ['g-stamp', 'AXTO G- Stamp (GPU)', 'AXTO G- Stamp (GPU)', 'koleksi'],
];

async function alamatRuang(env, key) {
  if (key.startsWith('mh')) {
    const s = Number(key.slice(2));
    if (!DAFTAR_SERI.includes(s)) return null;
    const cfg = await readJSON(env.STORE, `cfg/${jalurSeri(s)}-8453.json`).catch(() => null);
    return cfg?.address ? { address: cfg.address, harga: () => hargaSeri(s) } : null;
  }
  const cfg = await readJSON(env.STORE, 'cfg/active.json').catch(() => null);
  const a = cfg?.collections?.[key];
  return a ? { address: a, harga: (id) => tokenInfo(key, Number(id))?.priceUsd ?? null } : null;
}

async function osGet(env, url) {
  const r = await fetch(url, { headers: { accept: 'application/json', 'x-api-key': env.OPENSEA_API_KEY ?? '' }, cf: { cacheTtl: 300 } });
  if (!r.ok) throw new Error(`opensea ${r.status}`);
  return r.json();
}

/** Isi satu ruang: { items: [{ id, name, img, url, usd }], next, address }. */
export async function isiRuang(env, key, next = '') {
  if (!RUANG.some(([k]) => k === key)) return { error: 'ruang' };
  if (next && !/^[\w=-]{1,400}$/.test(next)) return { error: 'next' };
  const ck = `museum:${key}:${next}`;
  const c = await env.CACHE?.get(ck, 'json').catch(() => null);
  if (c) return c;
  const r = await alamatRuang(env, key);
  if (!r) return { items: [], next: null, segera: true };
  let j;
  try { j = await osGet(env, `${OS}/chain/base/contract/${r.address}/nfts?limit=24${next ? `&next=${encodeURIComponent(next)}` : ''}`); } catch (e) { return { items: [], next: null, error: String(e.message) }; }
  const items = (j.nfts ?? []).filter((n) => n.display_image_url || n.image_url).map((n) => ({
    id: String(n.identifier),
    name: String(n.name ?? `#${n.identifier}`).slice(0, 120),
    img: n.display_image_url || n.image_url,
    url: n.opensea_url || `https://opensea.io/item/base/${r.address}/${n.identifier}`,
    usd: r.harga(n.identifier),
  }));
  const out = { items, next: j.next ?? null, address: r.address };
  await env.CACHE?.put(ck, JSON.stringify(out), { expirationTtl: TTL }).catch(() => {});
  return out;
}
