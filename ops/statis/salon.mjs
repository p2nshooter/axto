/**
 * The AXTO Salon: one-of-one works in three halls (Classical Fine Art, Conceptual Art, Digital Cinematic Art). The studio
 * engine (ops/studio/mesin.mjs) writes the catalogue and the pictures; this step copies every exhibited work into the
 * build (KELUAR/media/salon/<n>-{besar,sedang,kecil}.webp, cached in SIMPAN) and returns the halls for the pages. With no
 * catalogue yet, the halls are still returned, empty, so their pages and places are ready.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AULA } from '../studio/mesin.mjs';
import { rantaiSalon } from './rantai.mjs';
import { cariGudang } from '../studio/gudang.mjs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
let GUDANG = null;
const AWALAN = (process.env.STUDIO_PREFIX || 'studio').replace(/\/+$/, '');

async function ambil(key) {
  // local test: a folder laid out like the storage (katalog.json, karya/<n>/<size>.webp)
  if (process.env.SALON_LOKAL) { const f = join(process.env.SALON_LOKAL, key); return existsSync(f) ? readFileSync(f) : null; }
  if (GUDANG === null) GUDANG = await cariGudang(A);
  if (!A.acc || !A.key || !GUDANG) return null;
  for (let i = 0; i < 3; i += 1) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/r2/buckets/${GUDANG}/objects/${encodeURIComponent(`${AWALAN}/${key}`)}`, { headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
    if (r?.status === 404) return null;
    await new Promise((s) => setTimeout(s, 1000 * (i + 1)));
  }
  return null;
}

export async function siapkanSalon({ KELUAR, SIMPAN, tulisBerkas, galeriKas }) {
  const CACHE = join(SIMPAN, 'salon');
  mkdirSync(CACHE, { recursive: true });
  const mentah = await ambil('katalog.json');
  let karya = [];
  try { karya = mentah ? JSON.parse(mentah.toString('utf8')).karya ?? [] : []; } catch { karya = []; }
  karya = karya.filter((k) => k.status === 'pajang');
  let baru = 0;
  const siap = [];
  for (const k of karya) {
    let ok = true;
    for (const uk of ['besar', 'sedang', 'kecil']) {
      const c = join(CACHE, `${k.n}-${uk}.webp`);
      if (!existsSync(c)) {
        const b = await ambil(`karya/${k.n}/${uk}.webp`);
        if (!b) { ok = false; break; }
        writeFileSync(c, b);
        baru += 1;
      }
      tulisBerkas(`media/salon/${k.n}-${uk}.webp`, readFileSync(c));
    }
    // every work carries its contract and token number from the day it is exhibited (the hall contract, token = work number)
    if (ok) siap.push({ ...k, besar: `/media/salon/${k.n}-besar.webp`, sedang: `/media/salon/${k.n}-sedang.webp`, kecil: `/media/salon/${k.n}-kecil.webp`, rantai: rantaiSalon(k.n, galeriKas) });
  }
  // token metadata for the Salon gallery contract (tokenURI = https://axto.io/api/salon/<n>, served by fungsi.mjs)
  const SITUS = 'https://axto.io';
  for (const k of siap) {
    const aula = AULA.find((a) => a.slug === k.aula);
    tulisBerkas(`api/salon/${k.n}.json`, JSON.stringify({
      name: k.judul[1], description: `${k.desk[1]}\n\n${k.narasi[1]}`, image: `${SITUS}${k.besar}`,
      external_url: `${SITUS}/en/salon/${k.aula}/${k.n}/`, created_by: 'AXTO',
      attributes: [...k.sifat.map(([trait_type, value]) => ({ trait_type, value })), { trait_type: 'Hall', value: aula?.nama[1] ?? k.aula }].filter((x, i, xs) => xs.findIndex((y) => y.trait_type === x.trait_type) === i),
    }));
  }
  tulisBerkas('api/salon/contract.json', JSON.stringify({
    name: 'AXTO Salon', description: 'One-of-one works in three halls — Classical Fine Art, Conceptual Art and Digital Cinematic Art — each existing once, with a 2.5% creator fee on every resale. Curated by the AXTO museum.',
    image: `${SITUS}/logo-512.png`, external_link: `${SITUS}/en/salon/`, seller_fee_basis_points: 250,
  }));
  const aula = AULA.map((a) => ({ ...a, karya: siap.filter((k) => k.aula === a.slug).sort((p, q) => q.n - p.n) }));
  const tanpaKontrak = siap.filter((k) => !k.rantai).length;
  console.log(`salon: ${siap.length} work(s) exhibited${baru ? `, ${baru} new picture(s)` : ''}${tanpaKontrak ? ` · ${tanpaKontrak} without a contract yet` : siap.length ? ' · every work has its contract and token number' : ''}`);
  return { aula, baru };
}
