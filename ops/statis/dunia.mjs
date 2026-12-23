/**
 * The Pavilion of Nine Worlds (owner, 22–23 Dec 2026: the th websites close as NFT sites and every one of their works moves
 * to axto.io „dengan galerry nya masing2“). Nine worlds — AURELITH, VERDANTIA, TEMPORAYA, ARKAVIA, SONORIA, LUMENARA,
 * KULTURAVA, ASTRAVERA, ETHEREON — each one gallery of the museum, its halls named as before, every work with its own
 * painting, story, traits and its token on the world's own contract on Base (bought from the buyer's wallet straight to that
 * contract; see dunia-klien.mjs).
 *
 * muatDunia({ KELUAR, SIMPAN }) reads the collection archive (DUNIA_ARSIP, a .tar.gz of koleksi.json + karya/<domain>/…),
 * copies every picture into KELUAR/media/dunia/<slug>/<n>{,-k}.webp and returns the worlds for the pages; null when there is
 * no archive (the pages are then simply not written).
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const ARSIP = process.env.DUNIA_ARSIP ?? 'https://github.com/p2nshooter/th/releases/download/koleksi-th/koleksi-th.tar.gz';
export const slugDunia = (brand) => String(brand).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ALAMAT = /^0x[0-9a-fA-F]{40}$/;

/** the halls of one world: its galleries (in th) become halls here; the Masterpieces are a hall of their own */
export function aulaDunia(s) {
  const aula = s.galeri.map((g, k) => ({ ke: k + 1, slug: slugDunia(g.nama.replace(/ Gallery$/, '')), nama: `Aula ${g.nama.replace(/ Gallery$/, '')}`, tema: g.tema, karya: [] }));
  const puncak = { ke: 0, slug: 'mahakarya', nama: s.mahakarya, tema: 'Masterpiece', karya: [] };
  for (const k of s.karya) (k.mahakarya ? puncak : aula[k.galeri - 1])?.karya.push(k);
  return [...(puncak.karya.length ? [puncak] : []), ...aula].filter((a) => a.karya.length);
}

/** the data of every world, cleaned: only works with both pictures, contracts only when they are valid addresses */
export function rapikan(data, ada = () => true) {
  return (data?.situs ?? []).map((s) => {
    const slug = slugDunia(s.brand);
    const karya = (s.karya ?? []).filter((k) => Number.isSafeInteger(k.n) && ada(s.domain, k.n)).map((k) => ({
      ...k,
      slug,
      besar: `/media/dunia/${slug}/${k.n}.webp`,
      kecil: `/media/dunia/${slug}/${k.n}-k.webp`,
      judulTampil: [k.cerita?.judul_id || k.cerita?.judul_en || k.judul, k.cerita?.judul_en || k.cerita?.judul_id || k.judul],
      narasi: [k.cerita?.narasi_id || k.cerita?.narasi_en || '', k.cerita?.narasi_en || k.cerita?.narasi_id || ''],
    }));
    return { slug, brand: s.brand, tagline: s.tagline, identitas: s.identitas, mahakarya: s.mahakarya, palet: s.palet ?? {}, galeri: s.galeri ?? [], kontrak: ALAMAT.test(s.kontrak ?? '') ? s.kontrak : null, karya };
  }).filter((s) => s.karya.length);
}

/** ERC-721 metadata of one work (same fields as the world's contract always served) */
export function metadataKarya(s, k, SITUS = 'https://axto.io') {
  const sf = k.cerita?.sifat ?? {};
  return {
    name: k.cerita?.judul_en ? `${k.cerita.judul_en} — ${k.judul}` : k.judul,
    description: `${k.cerita?.narasi_en ? `${k.cerita.narasi_en}\n\n` : ''}${s.brand} — ${s.tagline}. ${k.tempat?.galeri ?? ''}. One of a kind: token ${k.n} on Base${s.kontrak ? `, contract ${s.kontrak}` : ''}.`,
    image: `${SITUS}/media/dunia/${s.slug}/${k.n}.webp`,
    external_url: `${SITUS}/paviliun/${s.slug}/${k.n}/`,
    created_by: s.brand,
    attributes: [
      { trait_type: 'Gallery', value: s.brand },
      { trait_type: 'Hall', value: k.tempat?.aula ?? '' },
      ...(k.mahakarya ? [{ trait_type: 'Masterpiece', value: k.mahakarya, display_type: 'number' }] : [{ trait_type: 'Serial', value: k.urut, display_type: 'number' }]),
      ...[['Style', 'gaya'], ['Palette', 'palet'], ['Mood', 'suasana'], ['Era', 'era'], ['Subject', 'subjek']].filter(([, x]) => sf[x]).map(([n, x]) => ({ trait_type: n, value: String(sf[x]) })),
      { trait_type: 'Edition', value: '1/1' },
      { trait_type: 'Creator', value: s.brand },
    ],
  };
}

export async function muatDunia({ KELUAR, SIMPAN, SITUS = 'https://axto.io', arsip = ARSIP }) {
  const tempat = join(SIMPAN, 'dunia');
  const berkas = join(SIMPAN, 'dunia.tar.gz');
  mkdirSync(tempat, { recursive: true });
  try {
    if (/^https?:/.test(arsip)) {
      const r = await fetch(arsip, { redirect: 'follow', signal: AbortSignal.timeout(120_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      writeFileSync(berkas, Buffer.from(await r.arrayBuffer()));
    } else if (existsSync(arsip)) copyFileSync(arsip, berkas);
    execFileSync('tar', ['-xzf', berkas, '-C', tempat]);
  } catch (e) {
    console.log(`::warning::Paviliun Sembilan Dunia: arsip koleksi tidak terbaca (${String(e.message).slice(0, 80)}); memakai salinan terakhir bila ada`);
  }
  const f = join(tempat, 'koleksi.json');
  if (!existsSync(f)) return null;
  const data = JSON.parse(readFileSync(f, 'utf8'));
  const sumber = (domain, n, k = '') => join(tempat, 'karya', domain, `${n}${k}.webp`);
  const dunia = rapikan(data, (d, n) => existsSync(sumber(d, n)));
  const asal = new Map((data.situs ?? []).map((s) => [slugDunia(s.brand), s.domain]));
  for (const s of dunia) {
    mkdirSync(join(KELUAR, 'media', 'dunia', s.slug), { recursive: true });
    for (const k of s.karya) {
      const d = asal.get(s.slug);
      copyFileSync(sumber(d, k.n), join(KELUAR, 'media', 'dunia', s.slug, `${k.n}.webp`));
      copyFileSync(existsSync(sumber(d, k.n, '-k')) ? sumber(d, k.n, '-k') : sumber(d, k.n), join(KELUAR, 'media', 'dunia', s.slug, `${k.n}-k.webp`));
      // the token metadata of the work, kept here for good: the world's contract can point its old address here
      writeFileSync(join(KELUAR, 'media', 'dunia', s.slug, `${k.n}.json`), JSON.stringify(metadataKarya(s, k, SITUS)));
    }
  }
  console.log(`Paviliun Sembilan Dunia: ${dunia.length} dunia, ${dunia.reduce((a, s) => a + s.karya.length, 0)} karya`);
  return { dunia, dibuat: data.dibuat ?? null };
}
