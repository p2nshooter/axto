/**
 * The Pavilion of Nine Worlds (owner, 22–23 Dec 2026: the th websites close as NFT sites and every one of their works moves
 * to axto.io „dengan galerry nya masing2“). Nine worlds — AURELITH, VERDANTIA, TEMPORAYA, ARKAVIA, SONORIA, LUMENARA,
 * KULTURAVA, ASTRAVERA, ETHEREON — each one gallery of the museum, its halls named as before, every work with its own
 * painting, story, traits and its token on the world's own contract on Base (bought from the buyer's wallet straight to that
 * contract; see dunia-klien.mjs).
 *
 * Owner, 24 Dec 2026: „bikin lebih profesional Aula nya, sama total nya, trus sifat dan rasanya kurang detil dan kurang
 * banyak“ · „Harganya juga d rubah dari $10 menjadi $50K dan bisa buyback mengikuti contract axto.io/axto.my.id“. So each
 * world is a gallery with ten wings (its former galleries) of ten halls each, plus its Masterpieces; every work is sold
 * through the Kas on the Atelier contract (token: kas-nomor.mjs `nomorPaviliun`) and carries traits read from its own
 * painting (colours, light, contrast, saturation and the feel they give) next to its place and its story.
 *
 * muatDunia({ KELUAR, SIMPAN }) reads the collection archive (DUNIA_ARSIP, a .tar.gz of koleksi.json + karya/<domain>/…),
 * copies every picture into KELUAR/media/dunia/<slug>/<n>{,-k}.webp and returns the worlds for the pages; null when there is
 * no archive (the pages are then simply not written).
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { nomorPaviliun } from './kas-nomor.mjs';

export const HARGA_DUNIA = 50_000; // USD, first price of every Pavilion work, sold through the Kas (owner, 24 Dec 2026)
export const ARSIP = process.env.DUNIA_ARSIP || 'https://github.com/p2nshooter/th/releases/download/koleksi-th/koleksi-th.tar.gz';
export const slugDunia = (brand) => String(brand).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ALAMAT = /^0x[0-9a-fA-F]{40}$/;

/** the wings of one world (its former galleries, ten halls each) and its Masterpieces, with only what is on view */
export function sayapDunia(s) {
  const sayap = s.galeri.map((g, k) => {
    const akar = g.nama.replace(/ Gallery$/, '');
    return { ke: k + 1, slug: slugDunia(akar), nama: akar, tema: g.tema, aula: Array.from({ length: 10 }, (_, a) => ({ ke: a + 1, slug: `aula-${String(a + 1).padStart(2, '0')}`, nama: `Aula ${String(a + 1).padStart(2, '0')}`, karya: [] })), karya: [] };
  });
  const puncak = { ke: 0, slug: 'mahakarya', nama: s.mahakarya, tema: 'Masterpiece', mahakarya: true, aula: [], karya: [] };
  for (const k of s.karya) {
    if (k.mahakarya) { puncak.karya.push(k); continue; }
    const w = sayap[k.galeri - 1];
    if (!w) continue;
    w.karya.push(k);
    w.aula[k.aula - 1]?.karya.push(k);
  }
  for (const w of [puncak, ...sayap]) { w.karya.sort((a, b) => a.n - b.n); w.aula = w.aula.filter((a) => a.karya.length); for (const a of w.aula) a.karya.sort((x, y) => x.n - y.n); }
  return [...(puncak.karya.length ? [puncak] : []), ...sayap.filter((w) => w.karya.length)];
}
/** kept for older callers: every wing with works as one "hall" */
export const aulaDunia = (s) => sayapDunia(s).map((w) => ({ ...w, nama: w.mahakarya ? w.nama : `Sayap ${w.nama}` }));

// ── traits read from the painting itself: the colours it is made of, its light, contrast, saturation and their feel ──
const WARNA = [
  ['Emas', 'Gold', [201, 162, 74]], ['Kuning', 'Yellow', [232, 206, 72]], ['Jingga', 'Orange', [222, 128, 48]], ['Merah', 'Red', [190, 42, 44]],
  ['Merah marun', 'Maroon', [112, 28, 36]], ['Merah muda', 'Pink', [226, 140, 170]], ['Ungu', 'Purple', [112, 62, 150]], ['Lembayung', 'Violet', [150, 110, 200]],
  ['Biru tua', 'Navy', [24, 40, 96]], ['Biru', 'Blue', [52, 104, 190]], ['Biru langit', 'Sky blue', [120, 176, 226]], ['Toska', 'Teal', [36, 140, 140]],
  ['Hijau', 'Green', [62, 140, 70]], ['Hijau zaitun', 'Olive', [118, 120, 52]], ['Cokelat', 'Brown', [120, 78, 44]], ['Krem', 'Cream', [232, 216, 180]],
  ['Putih', 'White', [240, 240, 236]], ['Abu-abu', 'Grey', [128, 128, 128]], ['Arang', 'Charcoal', [44, 44, 50]], ['Hitam', 'Black', [12, 12, 16]],
];
const jarak = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11;
const WARNA_NETRAL = WARNA.filter((w) => ['Putih', 'Abu-abu', 'Arang', 'Hitam', 'Krem'].includes(w[0]));
const WARNA_HIDUP = WARNA.filter((w) => !['Putih', 'Abu-abu', 'Arang', 'Hitam'].includes(w[0]));
const namaWarna = (rgb, daftar = WARNA) => daftar.reduce((t, w) => (jarak(rgb, w[2]) < jarak(rgb, t[2]) ? w : t), daftar[0]);
const tingkat = (x, batas, nama) => nama[batas.findIndex((b) => x < b) === -1 ? nama.length - 1 : batas.findIndex((b) => x < b)];

// a coloured pixel is named by its hue (as a painter would), then by how light and how strong it is
const W = Object.fromEntries(WARNA.map((w) => [w[1], w]));
export function warnaHue(r, g, b) {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = mx - mn, v = mx, sat = mx ? d / mx : 0;
  let h = 0;
  if (d) h = mx === r / 255 ? 60 * (((g - b) / 255 / d) % 6) : mx === g / 255 ? 60 * ((b - r) / 255 / d + 2) : 60 * ((r - g) / 255 / d + 4);
  if (h < 0) h += 360;
  if (h >= 345 || h < 15) return v < 0.45 ? W.Maroon : sat < 0.45 && v > 0.75 ? W.Pink : W.Red;
  if (h < 32) return v < 0.55 ? W.Brown : sat < 0.35 ? W.Cream : W.Orange;
  if (h < 65) return v < 0.35 ? W.Brown : sat < 0.3 ? W.Cream : sat < 0.6 || v < 0.85 ? W.Gold : W.Yellow;
  if (h < 160) return h < 95 && v < 0.6 ? W.Olive : W.Green;
  if (h < 195) return W.Teal;
  if (h < 250) return v < 0.45 ? W.Navy : sat < 0.5 && v > 0.7 ? W['Sky blue'] : W.Blue;
  if (h < 290) return v > 0.7 && sat < 0.55 ? W.Violet : W.Purple;
  return v > 0.65 ? W.Pink : W.Purple;
}

/** traits of one picture from its pixels: { latar, warna: [{ nama: [id, en], bagian }], suhu, terang, kontras, pekat, rasa, getar } */
export async function ciriLukisan(berkas, sharp) {
  const { data, info } = await sharp(berkas).resize(64, 64, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const warnaan = new Map(), netral = new Map();
  let jl = 0, jl2 = 0, js = 0, hangat = 0, nW = 0;
  const n = info.width * info.height;
  for (let p = 0; p < data.length; p += 3) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    jl += l; jl2 += l * l;
    // the colours of a painting are read from its coloured pixels; near-black, near-white and grey ones are its ground
    if (mx > 40 && sat > 0.18) {
      const w = warnaHue(r, g, b);
      warnaan.set(w, (warnaan.get(w) ?? 0) + 1);
      js += sat; hangat += (r - b) / 255; nW++;
    } else {
      const w = namaWarna([r, g, b], WARNA_NETRAL);
      netral.set(w, (netral.get(w) ?? 0) + 1);
    }
  }
  const terang = jl / n, kontras = Math.sqrt(Math.max(0, jl2 / n - terang * terang));
  const pekat = nW ? (js / nW) * Math.min(1, (nW / n) * 3) : 0, suhu = nW ? hangat / nW : 0;
  const urut = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([w, c]) => ({ nama: [w[0], w[1]], bagian: c / n }));
  const latar = urut(netral)[0]?.nama ?? ['Netral', 'Neutral'];
  const warna = urut(warnaan).filter((x) => x.bagian >= 0.01).slice(0, 3);
  if (!warna.length) warna.push({ nama: latar, bagian: 1 });
  const T = tingkat(terang, [55, 95, 150], [['Gelap', 'Dark'], ['Redup', 'Dim'], ['Terang', 'Bright'], ['Bercahaya', 'Luminous']]);
  const K = tingkat(kontras, [34, 56], [['Lembut', 'Soft'], ['Seimbang', 'Balanced'], ['Dramatis', 'Dramatic']]);
  const P = tingkat(pekat, [0.12, 0.25, 0.4], [['Pudar', 'Muted'], ['Kalem', 'Subdued'], ['Kaya', 'Rich'], ['Pekat', 'Vivid']]);
  const S = tingkat(suhu, [-0.08, 0.12], [['Sejuk', 'Cool'], ['Netral', 'Neutral'], ['Hangat', 'Warm']]);
  // the feel of the picture, read from its light and its warmth (a reading of the colours, not of the subject)
  const RASA = { Sejuk: [['Misterius', 'Mysterious'], ['Hening', 'Hushed'], ['Segar', 'Fresh'], ['Jernih', 'Crystalline']], Netral: [['Khidmat', 'Solemn'], ['Tenang', 'Serene'], ['Damai', 'Peaceful'], ['Lapang', 'Airy']], Hangat: [['Syahdu', 'Wistful'], ['Akrab', 'Intimate'], ['Ceria', 'Joyful'], ['Megah', 'Radiant']] };
  const rasa = RASA[S[0]][tingkat(terang, [55, 95, 150], [0, 1, 2, 3])];
  const getar = K[0] === 'Dramatis' ? (P[0] === 'Pekat' || P[0] === 'Kaya' ? ['Bergelora', 'Stirring'] : ['Tegas', 'Bold']) : P[0] === 'Pekat' ? ['Semarak', 'Lively'] : K[0] === 'Lembut' ? ['Lembut', 'Gentle'] : ['Teduh', 'Calm'];
  return { latar, warna, terang: T, kontras: K, pekat: P, suhu: S, rasa, getar };
}

/** the data of every world, cleaned: only works with both pictures, contracts only when they are valid addresses */
export function rapikan(data, ada = () => true) {
  return (data?.situs ?? []).map((s, urutan) => {
    const slug = slugDunia(s.brand);
    const indeks = /^([1-9])th\./.test(s.domain ?? '') ? Number(s.domain[0]) - 1 : urutan;
    const karya = (s.karya ?? []).filter((k) => Number.isSafeInteger(k.n) && ada(s.domain, k.n)).map((k) => ({
      ...k,
      slug,
      besar: `/media/dunia/${slug}/${k.n}.webp`,
      kecil: `/media/dunia/${slug}/${k.n}-k.webp`,
      judulTampil: [k.cerita?.judul_id || k.cerita?.judul_en || k.judul, k.cerita?.judul_en || k.cerita?.judul_id || k.judul],
      narasi: [k.cerita?.narasi_id || k.cerita?.narasi_en || '', k.cerita?.narasi_en || k.cerita?.narasi_id || ''],
      token: nomorPaviliun(indeks, k.n),
    }));
    return { slug, indeks, domain: s.domain, brand: s.brand, tagline: s.tagline, identitas: s.identitas, mahakarya: s.mahakarya, palet: s.palet ?? {}, galeri: s.galeri ?? [], kontrak: ALAMAT.test(s.kontrak ?? '') ? s.kontrak : null, karya };
  }).filter((s) => s.karya.length);
}

/** the traits of one work, [name, value] pairs in one language (b: 0 Indonesian, 1 English) */
export function sifatKarya(s, k, b = 0) {
  const L = (id, en) => (b ? en : id);
  const c = k.ciri, sf = k.cerita?.sifat ?? {};
  const w = s.galeri?.[k.galeri - 1];
  const sayap = k.mahakarya ? s.mahakarya : (w?.nama ?? '').replace(/ Gallery$/, '');
  const kata = (k.narasi?.[b] || '').split(/\s+/).filter(Boolean).length;
  return [
    [L('Dunia', 'World'), s.brand],
    [L('Sayap', 'Wing'), sayap],
    ...(k.mahakarya ? [[L('Kelangkaan', 'Rarity'), 'Masterpiece'], [L('Nomor Masterpiece', 'Masterpiece number'), `${k.mahakarya} / 100`]] : [[L('Tema sayap', 'Wing theme'), w?.tema ?? ''], [L('Aula', 'Hall'), `Aula ${String(k.aula).padStart(2, '0')}`], [L('Kelangkaan', 'Rarity'), L('Karya aula', 'Hall work')]]),
    ...(c ? [
      [L('Latar', 'Ground'), c.latar?.[b]], [L('Warna utama', 'Main colour'), c.warna[0]?.nama[b]], [L('Warna kedua', 'Second colour'), c.warna[1]?.nama[b]], [L('Warna ketiga', 'Third colour'), c.warna[2]?.nama[b]],
      [L('Suhu warna', 'Colour temperature'), c.suhu[b]], [L('Cahaya', 'Light'), c.terang[b]], [L('Kontras', 'Contrast'), c.kontras[b]], [L('Saturasi', 'Saturation'), c.pekat[b]],
      [L('Rasa', 'Feel'), c.rasa[b]], [L('Getar', 'Energy'), c.getar[b]],
    ] : []),
    ...[['gaya', L('Gaya', 'Style')], ['palet', L('Palet', 'Palette')], ['suasana', L('Suasana', 'Mood')], ['era', 'Era'], ['subjek', L('Subjek', 'Subject')]].filter(([x]) => sf[x]).map(([x, nm]) => [nm, String(sf[x])]),
    [L('Medium', 'Medium'), L('Lukisan digital', 'Digital painting')], [L('Resolusi', 'Resolution'), '1024 × 1024'], [L('Orientasi', 'Orientation'), L('Persegi', 'Square')],
    ...(kata ? [[L('Kisah', 'Story'), L(`${kata} kata · Indonesia & Inggris`, `${kata} words · Indonesian & English`)]] : []),
    [L('Edisi', 'Edition'), '1/1'], [L('Kreator', 'Creator'), s.brand], [L('Tahun', 'Year'), (k.cerita?.dilukis ?? '').slice(0, 4) || '2026'],
  ].filter(([, v]) => v != null && v !== '');
}

/** ERC-721 metadata of one work, as the Atelier contract serves it (/api/atelier/<token>) */
export function metadataKarya(s, k, SITUS = 'https://axto.io') {
  return {
    name: k.cerita?.judul_en ? `${k.cerita.judul_en} — ${s.brand}` : k.judul,
    description: `${k.cerita?.narasi_en ? `${k.cerita.narasi_en}\n\n` : ''}${s.brand} — ${s.tagline}. ${k.tempat?.galeri ?? ''}. One of a kind, in the Pavilion of Nine Worlds at the AXTO museum.`,
    image: `${SITUS}/media/dunia/${s.slug}/${k.n}.webp`,
    external_url: `${SITUS}/en/paviliun/${s.slug}/${k.n}/`,
    created_by: s.brand,
    attributes: [{ trait_type: 'Hall', value: 'Pavilion of Nine Worlds' }, ...sifatKarya(s, k, 1).map(([t, v]) => ({ trait_type: t, value: v }))],
  };
}

/** one publication holds a limited number of files: the oldest MAKS_DUNIA works stay on view, the later ones wait */
export const MAKS_DUNIA = Number(process.env.MAKS_DUNIA || 1324);
export function batasi(data, ada = () => true, maks = MAKS_DUNIA) {
  const semua = (data?.situs ?? []).flatMap((s) => (s.karya ?? []).filter((k) => ada(s.domain, k.n)).map((k) => ({ kunci: `${s.domain}|${k.n}`, waktu: k.cerita?.dilukis ?? '' })));
  semua.sort((a, b) => a.waktu.localeCompare(b.waktu) || a.kunci.localeCompare(b.kunci));
  const pilih = new Set(semua.slice(0, maks).map((x) => x.kunci));
  if (semua.length > pilih.size) console.log(`Paviliun Sembilan Dunia: ${pilih.size} dari ${semua.length} karya ditayangkan`);
  return (d, n) => pilih.has(`${d}|${n}`);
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
  const dunia = rapikan(data, batasi(data, (d, n) => existsSync(sumber(d, n))));
  const asal = new Map((data.situs ?? []).map((s) => [slugDunia(s.brand), s.domain]));
  let sharp = null;
  try { sharp = createRequire(new URL('../../worker/package.json', import.meta.url))('sharp'); } catch { sharp = null; }
  if (!sharp) console.log('::warning::Paviliun Sembilan Dunia: sharp tidak ada, sifat warna tidak dibaca');
  for (const s of dunia) {
    mkdirSync(join(KELUAR, 'media', 'dunia', s.slug), { recursive: true });
    for (const k of s.karya) {
      const d = asal.get(s.slug);
      if (sharp) { try { k.ciri = await ciriLukisan(sumber(d, k.n), sharp); } catch { k.ciri = null; } }
      copyFileSync(sumber(d, k.n), join(KELUAR, 'media', 'dunia', s.slug, `${k.n}.webp`));
      copyFileSync(existsSync(sumber(d, k.n, '-k')) ? sumber(d, k.n, '-k') : sumber(d, k.n), join(KELUAR, 'media', 'dunia', s.slug, `${k.n}-k.webp`));
      // the token metadata of the work, kept here for good: the world's contract can point its old address here
      writeFileSync(join(KELUAR, 'media', 'dunia', s.slug, `${k.n}.json`), JSON.stringify(metadataKarya(s, k, SITUS)));
    }
  }
  console.log(`Paviliun Sembilan Dunia: ${dunia.length} dunia, ${dunia.reduce((a, s) => a + s.karya.length, 0)} karya`);
  return { dunia, dibuat: data.dibuat ?? null };
}
