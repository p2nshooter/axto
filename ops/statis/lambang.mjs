/**
 * The AXTO Museum emblem: a gilded museum facade (pediment, two fluted columns, steps) around an arched niche in which
 * the museum's own works appear.
 *   lambang(id)       inline SVG for the header and footer; the niche is filled in the browser with works picked at
 *                     random from /lambang.json and changes every few seconds
 *   buatIkon(...)     favicon.svg, favicon.ico (16/32/48), ikon-192/512.png and apple-touch-icon.png (logo-512.png stays: contract metadata points at it); the larger icons
 *                     carry a random work of the day in the niche, the favicon a jewel-toned glass
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RELUNG = 'M30,66 A20,20 0 0 1 70,66 V82 H30 Z'; // the arched niche
const EMAS = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dc8e"/><stop offset=".28" stop-color="#c99a32"/><stop offset=".5" stop-color="#f6e3a0"/><stop offset=".74" stop-color="#a77a1c"/><stop offset="1" stop-color="#e4c46a"/></linearGradient>`;

/** The facade drawn over the niche. `isi` fills the niche (images or a jewel glass). */
function fasad(e, isi, garisRelung = 1.8) {
  const kolom = (x) => `<rect x="${x}" y="43" width="11" height="39" fill="url(#${e})"/><path d="M${x + 2.75},45V80M${x + 5.5},45V80M${x + 8.25},45V80" stroke="#6b4c10" stroke-opacity=".55" stroke-width=".9"/><rect x="${x - 1.5}" y="41" width="14" height="3" rx=".8" fill="url(#${e})"/><rect x="${x - 1.5}" y="81" width="14" height="2.6" rx=".8" fill="url(#${e})"/>`;
  return `${isi}
<path d="M50,6.5 L51.6,11.4 L56.5,13 L51.6,14.6 L50,19.5 L48.4,14.6 L43.5,13 L48.4,11.4Z" fill="url(#${e})"/>
<path fill-rule="evenodd" fill="url(#${e})" d="M8,35 L50,16 L92,35Z M20,32.2 L50,19.6 L80,32.2Z"/>
<circle cx="50" cy="27" r="3.1" fill="url(#${e})"/>
<rect x="6" y="35.5" width="88" height="5" rx="1" fill="url(#${e})"/>
${kolom(12)}${kolom(77)}
<path d="${RELUNG}" fill="none" stroke="url(#${e})" stroke-width="${garisRelung}"/>
<rect x="6" y="84" width="88" height="4.2" rx="1" fill="url(#${e})"/><rect x="2" y="89.6" width="96" height="4.4" rx="1.2" fill="url(#${e})"/>`;
}

/** Inline emblem for the page header/footer; ids are suffixed so two emblems can share a page. */
export function lambang(id) {
  const e = `le-${id}`, k = `lk-${id}`, g = `lg-${id}`;
  return `<svg class="lambang" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>${EMAS(e)}<clipPath id="${k}"><path d="${RELUNG}"/></clipPath><radialGradient id="${g}" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#2f6f62"/><stop offset=".55" stop-color="#173c4f"/><stop offset="1" stop-color="#2a1430"/></radialGradient></defs>${fasad(e, `<g clip-path="url(#${k})"><rect x="28" y="44" width="44" height="40" fill="url(#${g})"/><image class="lk" x="28" y="44" width="44" height="40" preserveAspectRatio="xMidYMid slice"/><image class="lk" x="28" y="44" width="44" height="40" preserveAspectRatio="xMidYMid slice"/></g>`)}</svg>`;
}

/** Standalone icon SVG: a deep ink tile with a thin gold rule, the facade, and in the niche a work or a jewel glass. */
function ikonSvg({ karya = null, kecil = false } = {}) {
  const niche = karya
    ? `<g clip-path="url(#k)"><image x="28" y="44" width="44" height="40" preserveAspectRatio="xMidYMid slice" href="${karya}"/></g>`
    : `<path d="${RELUNG}" fill="url(#j)"/><path d="M36,62 Q50,52 64,62" stroke="#f6e3a0" stroke-opacity=".35" stroke-width="1.2" fill="none"/>`;
  // the favicon drops the fine fluting and frame weight is raised so the shape reads at 16 px
  const s = kecil ? 1.04 : 0.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${EMAS('e')}<radialGradient id="bg" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#2a2012"/><stop offset=".6" stop-color="#15100a"/><stop offset="1" stop-color="#0a0805"/></radialGradient><radialGradient id="j" cx=".45" cy=".3" r=".9"><stop offset="0" stop-color="#3fa38a"/><stop offset=".5" stop-color="#1b4f73"/><stop offset="1" stop-color="#5a1f4a"/></radialGradient><clipPath id="k"><path d="${RELUNG}"/></clipPath></defs>
<rect width="100" height="100" rx="${kecil ? 14 : 22}" fill="url(#bg)"/>${kecil ? '' : '<rect x="3.5" y="3.5" width="93" height="93" rx="19" fill="none" stroke="url(#e)" stroke-opacity=".55" stroke-width=".8"/>'}
<g transform="translate(50 50) scale(${s}) translate(-50 -50)">${fasad('e', niche, kecil ? 3 : 1.8)}</g></svg>`;
}

/** ICO container holding PNG images (PNG-in-ICO is supported by every current browser). */
function ico(pngs) {
  const kepala = Buffer.alloc(6 + 16 * pngs.length);
  kepala.writeUInt16LE(0, 0); kepala.writeUInt16LE(1, 2); kepala.writeUInt16LE(pngs.length, 4);
  let off = kepala.length;
  pngs.forEach(([ukuran, buf], n) => {
    const p = 6 + 16 * n;
    kepala.writeUInt8(ukuran >= 256 ? 0 : ukuran, p); kepala.writeUInt8(ukuran >= 256 ? 0 : ukuran, p + 1);
    kepala.writeUInt8(0, p + 2); kepala.writeUInt8(0, p + 3); kepala.writeUInt16LE(1, p + 4); kepala.writeUInt16LE(32, p + 6);
    kepala.writeUInt32LE(buf.length, p + 8); kepala.writeUInt32LE(off, p + 12);
    off += buf.length;
  });
  return Buffer.concat([kepala, ...pngs.map(([, b]) => b)]);
}

/**
 * Writes the icons and the emblem's picture list.
 *   berkas   local image files of works (already in KELUAR); a few are shrunk for the emblem's niche
 *   acak     the build's seeded random function
 */
export async function buatIkon({ sharp, KELUAR, berkas, acak }) {
  const kocok = berkas.slice();
  for (let k = kocok.length - 1; k > 0; k--) { const j = Math.floor(acak() * (k + 1)); [kocok[k], kocok[j]] = [kocok[j], kocok[k]]; }
  // small square crops for the niche, named by content so they can be cached for good
  const daftar = [];
  mkdirSync(join(KELUAR, 'thumb', 'lambang'), { recursive: true });
  for (const f of kocok) {
    if (daftar.length >= 36) break;
    try {
      const buf = await sharp(f).resize({ width: 176, height: 160, fit: 'cover' }).webp({ quality: 70 }).toBuffer();
      const nama = `${createHash('sha256').update(buf).digest('hex').slice(0, 16)}.webp`;
      writeFileSync(join(KELUAR, 'thumb', 'lambang', nama), buf);
      daftar.push({ f, u: `/thumb/lambang/${nama}` });
    } catch { /* an unreadable picture is simply skipped */ }
  }
  writeFileSync(join(KELUAR, 'lambang.json'), JSON.stringify(daftar.map((d) => d.u)));

  // the icons: a work of the day in the niche of the large ones
  const dataUri = async (f) => `data:image/png;base64,${(await sharp(f).resize({ width: 440, height: 400, fit: 'cover' }).png().toBuffer()).toString('base64')}`;
  const pilihan = daftar[0] ? await dataUri(daftar[0].f) : null;
  const besar = Buffer.from(ikonSvg({ karya: pilihan }));
  const kecilSvg = ikonSvg({ kecil: true });
  writeFileSync(join(KELUAR, 'favicon.svg'), kecilSvg);
  writeFileSync(join(KELUAR, 'ikon-512.png'), await sharp(besar, { density: 400 }).resize(512, 512).png().toBuffer());
  writeFileSync(join(KELUAR, 'ikon-192.png'), await sharp(besar, { density: 200 }).resize(192, 192).png().toBuffer());
  // the home-screen icon is square and opaque (iOS rounds the corners itself)
  writeFileSync(join(KELUAR, 'apple-touch-icon.png'), await sharp(besar, { density: 200 }).resize(180, 180).flatten({ background: '#0a0805' }).png().toBuffer());
  const png = async (n) => [n, await sharp(Buffer.from(kecilSvg), { density: 300 }).resize(n, n).png().toBuffer()];
  writeFileSync(join(KELUAR, 'favicon.ico'), ico([await png(16), await png(32), await png(48)]));
  return daftar.length;
}
