/**
 * Mahakarya lepas dari axto.io → GitHub Pages (pemilik, 1 Des 2026: „Harusnya yg sudah di opensea di putus, apa
 * hubunganya sama axto.io … lepaskan dari axto.io“ · „Jgn di lepas ke worker lg, lepas ke github pages kaya mahakarya“).
 * Semua berkas yang dibaca OpenSea untuk setiap mahakarya — metadata, gambar, pemutar (animation_url) dan foto-foto yang
 * dimuat pemutar — dibuat dari data R2 yang sama dengan worker, dengan alamat dasar GitHub Pages, lalu ditulis ke
 * folder situs statis (PAGES_DIR). Tautan di kontrak diganti oleh langkah terpisah (`--kontrak`).
 *  Tata letak (sama dengan jalur axto.io): api/<jalur>/<n> (metadata, tokenURI = dasar + n), api/<jalur>/koleksi,
 *  <jalur>/img/<n>.png, <jalur>/play/<n>/index.html, <jalur>/foto/<berkas>.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const PAGES = process.env.PAGES_BASE || 'https://p2nshooter.github.io/axto';
const DIR = process.env.PAGES_DIR || 'situs-nft';
const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY, bucket: 'axto-nft-data' };
const H = { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key };

/** Pengganti binding R2 `STORE` (hanya get) lewat REST API Cloudflare akun lama. */
const STORE = {
  async get(key) {
    for (let i = 0; i < 4; i += 1) {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}/objects/${encodeURIComponent(key)}`, { headers: H }).catch(() => null);
      if (r?.status === 404) return null;
      if (r?.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        return { body: buf, size: buf.length, httpMetadata: { contentType: r.headers.get('content-type') ?? undefined }, text: async () => buf.toString('utf8'), json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf };
      }
      await new Promise((s) => setTimeout(s, 1000 * (i + 1)));
    }
    throw new Error(`R2 ${key} tidak terbaca`);
  },
};
const env = { STORE, BASE_URL: PAGES };
const tulis = (rel, data) => { const f = join(DIR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); return Buffer.byteLength(data); };

const MH = await import('../worker/src/mahakarya.js');
const { DAFTAR_SERI, jalurSeri, JUMLAH } = await import('../engine/src/mahakarya.js');
let byte = 0;
const ringkas = [];
for (const seri of DAFTAR_SERI) {
  const J = jalurSeri(seri);
  let ada = 0;
  byte += tulis(`api/${J}/koleksi`, JSON.stringify(MH.koleksiJson(PAGES, seri)));
  for (let n = 1; n <= (JUMLAH ?? 50); n += 1) {
    const img = await MH.gambar(env, n, seri);
    if (img.status !== 200) continue;
    byte += tulis(`${J}/img/${n}.png`, Buffer.from(await img.arrayBuffer()));
    const meta = await MH.metadataJson(env, n, PAGES, seri);
    byte += tulis(`api/${J}/${n}`, JSON.stringify(meta));
    const pl = await MH.pemutar(env, n, seri);
    const html = await pl.text();
    byte += tulis(`${J}/play/${n}/index.html`, html);
    for (const m of html.matchAll(new RegExp(`${PAGES.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}/${J}/foto/([\\w.-]+)`, 'g'))) {
      const f = await MH.fotoPublik(env, seri, m[1]);
      if (f.status === 200) byte += tulis(`${J}/foto/${m[1]}`, Buffer.from(await f.arrayBuffer()));
    }
    ada += 1;
  }
  ringkas.push(`${J}: ${ada} karya`);
}
writeFileSync(join(DIR, '.nojekyll'), '');
writeFileSync(join(DIR, 'index.html'), `<!doctype html><meta charset="utf-8"><title>AXTO Masterpieces</title><h1>AXTO Masterpieces</h1><p>Permanent files for the AXTO one-of-one masterpieces on Base (${ringkas.join(' · ')}).</p>`);
console.log(`GitHub Pages: ${ringkas.join(' · ')} · ${(byte / 1e6).toFixed(1)} MB → ${PAGES}`);
