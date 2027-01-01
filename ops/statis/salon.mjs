/**
 * The AXTO Salon: one-of-one works in its halls (Classical Fine Art, Conceptual Art, Digital Cinematic Art, ARCHEON) and the
 * NFT Partner gallery. The studio engine (ops/studio/mesin.mjs) writes the catalogue and the pictures; this step copies every
 * exhibited work into the build (KELUAR/media/salon/<n>-{besar,sedang,kecil}.webp, cached in SIMPAN) and returns the halls
 * and the NFT Partner gallery for the pages. With no catalogue yet, the halls are still returned, empty, so their pages and
 * places are ready.
 *
 * A work of $10M or more (owner, 16 Dec 2026) is shown here at a reduced size: its full-resolution picture is for its owner
 * alone („Hanya bisa di unduh oleh buyer, tidak bisa yg lain“), so the site and the token metadata never carry it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AULA, HARGA_MANFAAT } from '../studio/mesin.mjs';
import { AULA_MITRA, SLOT_MITRA, TERBIT, DIBUKA, NOMOR_TOKEN, benefitsFor, cariSlot, judulMitra } from '../studio/mitra.mjs';
import { rantaiSalon } from './rantai.mjs';
import { cariGudang } from '../studio/gudang.mjs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
let GUDANG = null;
const AWALAN = (process.env.STUDIO_PREFIX || 'studio').replace(/\/+$/, '');
const AKAR = fileURLToPath(new URL('../../', import.meta.url));
// the longest side of the picture shown for a work of $10M or more: sharp on a screen, far below its master
export const SISI_TAMPIL = 1400;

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

let _sharp;
function muatSharp() {
  if (_sharp !== undefined) return _sharp;
  for (const dasar of [join(AKAR, 'worker', 'package.json'), join(process.env.SHARP_DIR || '/tmp/sharp', 'x.js')]) {
    try { _sharp = createRequire(dasar)('sharp'); return _sharp; } catch {}
  }
  _sharp = null;
  return _sharp;
}

/** the picture shown for a work of $10M or more: at most SISI_TAMPIL on its longest side; null when it cannot be made */
export async function gambarTampil(besar) {
  const sharp = muatSharp();
  if (!sharp) return null;
  return sharp(besar).resize({ width: SISI_TAMPIL, height: SISI_TAMPIL, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' }).webp({ quality: 84 }).toBuffer();
}

const bernilai = (k) => Number(k.harga) >= HARGA_MANFAAT;
/** canvas claims: a work of this price or more gives its owner one unframed painting canvas (owner, 22 Dec 2026) */
export const KANVAS_MIN = 100_000;

export async function siapkanSalon({ KELUAR, SIMPAN, tulisBerkas, galeriKas }) {
  const CACHE = join(SIMPAN, 'salon');
  mkdirSync(CACHE, { recursive: true });
  const mentah = await ambil('katalog.json');
  let karya = [];
  try { karya = mentah ? JSON.parse(mentah.toString('utf8')).karya ?? [] : []; } catch { karya = []; }
  karya = karya.filter((k) => k.status === 'pajang');
  // halls the studio does not paint: { aula: [...], karya: [...] } in storage, same shape as the catalogue
  let lain = {};
  try { lain = JSON.parse((await ambil('aula-lain.json'))?.toString('utf8') || '{}'); } catch {}
  const SEMUA_AULA = [...AULA, ...(lain.aula ?? [])];
  // `luar`: no contract of the Salon sells them; they are shown until their own contract is published
  karya.push(...(lain.karya ?? []).filter((k) => k.status === 'pajang').map((k) => ({ ...k, luar: true })));
  let baru = 0;
  const siap = [];
  for (const k of karya) {
    let ok = true;
    const tampil = bernilai(k);
    for (const uk of ['besar', 'sedang', 'kecil']) {
      const c = join(CACHE, `${k.n}-${uk}.webp`);
      if (!existsSync(c)) {
        const b = await ambil(`karya/${k.n}/${uk}.webp`);
        if (!b) { ok = false; break; }
        writeFileSync(c, b);
        baru += 1;
      }
      if (uk === 'besar' && tampil) {
        // the shown picture, never the full-resolution one; without the image tool, the medium picture stands in
        const ct = join(CACHE, `${k.n}-besar-tampil${SISI_TAMPIL}.webp`);
        if (!existsSync(ct)) { const t = await gambarTampil(readFileSync(c)).catch(() => null); if (t) writeFileSync(ct, t); }
        if (!existsSync(ct)) continue;
        tulisBerkas(`media/salon/${k.n}-besar.webp`, readFileSync(ct));
        continue;
      }
      tulisBerkas(`media/salon/${k.n}-${uk}.webp`, readFileSync(c));
    }
    if (!ok) continue;
    const mitra = k.aula === AULA_MITRA.slug ? cariSlot(k.slot) : null;
    const besar = tampil && !existsSync(join(CACHE, `${k.n}-besar-tampil${SISI_TAMPIL}.webp`)) ? `/media/salon/${k.n}-sedang.webp` : `/media/salon/${k.n}-besar.webp`;
    // what comes with a work of $10M or more (and with every NFT Partner work), even when it was made before the threshold
    // the works are digital: what the engine called their medium ("oil on canvas") is the style they are painted in
    const sifat = (k.sifat ?? []).map(([t, v]) => (t === 'Medium' ? ['Style', v] : [t, v]));
    if ((mitra || tampil) && !sifat.some(([t]) => t === 'Benefit')) sifat.push(...benefitsFor(mitra).map(([, en]) => ['Benefit', en]));
    const dasar = { ...k, sifat, besar, sedang: `/media/salon/${k.n}-sedang.webp`, kecil: `/media/salon/${k.n}-kecil.webp`, manfaat: Boolean(mitra || tampil) };
    if (mitra) {
      // an NFT Partner work: its own contract (address fixed in advance), one token, live only when the contract is deployed
      siap.push({ ...dasar, judul: judulMitra(k), slot: mitra.slot, mitra, rantai: { kontrak: mitra.kontrak, id: NOMOR_TOKEN, simbol: mitra.simbol, terbit: Boolean(TERBIT[mitra.slot]) } });
    } else {
      // every work carries its contract and token number from the day it is exhibited (the hall contract, token = work number)
      siap.push({ ...dasar, rantai: k.luar ? null : rantaiSalon(k.n, galeriKas) });
    }
  }
  const SITUS = 'https://axto.io';
  const atribut = (k, aulaNama) => [...k.sifat.map(([trait_type, value]) => ({ trait_type, value })), { trait_type: 'Hall', value: aulaNama }].filter((x, i, xs) => xs.findIndex((y) => y.trait_type === x.trait_type && (x.trait_type !== 'Benefit' || y.value === x.value)) === i);
  // token metadata for the Salon gallery contract (tokenURI = https://axto.io/api/salon/<n>, served by fungsi.mjs)
  for (const k of siap.filter((x) => !x.mitra && !x.luar)) {
    const aula = SEMUA_AULA.find((a) => a.slug === k.aula);
    tulisBerkas(`api/salon/${k.n}.json`, JSON.stringify({
      name: k.judul[1], description: `${k.desk[1]}\n\n${k.narasi[1]}`, image: `${SITUS}${k.besar}`,
      external_url: `${SITUS}/en/salon/${k.aula}/${k.n}/`, created_by: 'AXTO',
      attributes: atribut(k, aula?.nama[1] ?? k.aula),
    }));
  }
  tulisBerkas('api/salon/contract.json', JSON.stringify({
    name: 'AXTO Salon', description: 'One-of-one works in the halls of the AXTO Salon — Classical Fine Art, Conceptual Art, Digital Cinematic Art and ARCHEON — each existing once, with a 2.5% creator fee on every resale. Curated by the AXTO museum.',
    image: `${SITUS}/logo-512.png`, external_link: `${SITUS}/en/salon/`, seller_fee_basis_points: 250,
  }));
  // NFT Partner: each work's own contract reads https://axto.io/api/nft-partner/<slot>/1 and …/contract (fixed inside it)
  const mitraKarya = siap.filter((x) => x.mitra).sort((p, q) => p.slot - q.slot);
  for (const s of SLOT_MITRA) {
    const k = mitraKarya.find((x) => x.slot === s.slot);
    if (k) {
      tulisBerkas(`api/nft-partner/${s.slot}/1.json`, JSON.stringify({
        name: k.judul[1], description: `${k.desk[1]}\n\n${k.narasi[1]}`, image: `${SITUS}${k.besar}`,
        external_url: `${SITUS}/en/salon/${AULA_MITRA.slug}/${k.n}/`, created_by: 'AXTO',
        attributes: [{ trait_type: 'Gallery', value: AULA_MITRA.nama[1] }, { trait_type: 'Slot', value: s.nama[1] }, ...atribut(k, AULA_MITRA.nama[1]).filter((x) => x.trait_type !== 'Hall')],
      }));
    }
    tulisBerkas(`api/nft-partner/${s.slot}/contract.json`, JSON.stringify({
      name: s.utama ? `AXTO ${s.nama[1]}` : `AXTO NFT ${s.nama[1]}`,
      description: `${s.nama[1]} of the AXTO NFT Partner gallery: one one-of-one work on its own contract, with a 2.5% creator fee on every resale.`,
      image: k ? `${SITUS}${k.kecil}` : `${SITUS}/logo-512.png`, external_link: `${SITUS}/en/salon/${AULA_MITRA.slug}/`, seller_fee_basis_points: 250,
    }));
  }
  // canvas claims (owner, 22 Dec 2026: „harga $100k ke atas dan yg berbentuk foto bukan video atau bukan yg beranimasi“): every
  // Salon work is a still picture; one priced at $100k or more, on a contract that exists, gives its owner one unframed painting
  // canvas, claimed in the member portal (ops/statis/akun.mjs reads this list; the hall masterpieces are animated, so not here)
  const kanvas = siap.filter((k) => Number(k.harga) >= KANVAS_MIN && k.rantai?.kontrak && (!k.mitra || k.rantai.terbit))
    .map((k) => ({ karya: `salon/${k.aula}/${k.n}`, judul: k.judul, harga: Number(k.harga), kecil: k.kecil, besar: k.besar, kontrak: k.rantai.kontrak, id: k.rantai.id }));
  tulisBerkas('kanvas.json', JSON.stringify({ min: KANVAS_MIN, karya: kanvas }));
  // the Salon's part of the Kas catalogue (owner, 22 Dec 2026: every work buyable on axto.io and axto.my.id): the hall
  // contract, the token number and the first price in USD; NFT Partner works stay out until their contracts join the Kas.
  // ops/statis/kas-katalog.mjs joins it with the other halls into kas-jual.json
  const jual = Object.fromEntries(siap.filter((k) => !k.mitra && k.rantai?.kontrak && Number(k.harga) > 0).map((k) => [`salon/${k.aula}/${k.n}`, [k.rantai.kontrak, k.rantai.id, Number(k.harga)]]));
  const aula = SEMUA_AULA.map((a) => ({ ...a, karya: siap.filter((k) => k.aula === a.slug).sort((p, q) => q.n - p.n) }));
  const mitra = { ...AULA_MITRA, slot: SLOT_MITRA, dibuka: DIBUKA, karya: mitraKarya };
  const tanpaKontrak = siap.filter((k) => !k.mitra && !k.rantai).length;
  console.log(`salon: ${siap.length - mitraKarya.length} work(s) exhibited · NFT Partner ${mitraKarya.length} of ${SLOT_MITRA.length}${baru ? `, ${baru} new picture(s)` : ''}${tanpaKontrak ? ` · ${tanpaKontrak} without a contract yet` : siap.length ? ' · every work has its contract and token number' : ''}`);
  return { aula, mitra, baru, jual };
}
