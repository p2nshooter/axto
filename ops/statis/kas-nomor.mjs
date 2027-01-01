/**
 * Token numbers of the works sold through the Kas (one AxtoMuseum721 per hall; tokenURI = https://axto.io/api/<hall>/<token>,
 * fixed inside each contract). A number never changes once its token exists, so nothing here is ever renumbered:
 *  - Salon: token = the work's number (ops/statis/rantai.mjs `rantaiSalon`).
 *  - Atelier (1/1): token = block × 1000 + the work's number in its gallery. Every gallery has its own block below; a new
 *    gallery takes the next free block and a block is never reused. A gallery's works keep their order (their pages are
 *    /atelier/<gallery>/<n>/); new works are appended at the end.
 *  - The Hadith Masterpieces (10,000 editions of each volume): token = (volume − 1) × 10,000 + edition.
 *  - The Sacred Instruments (10 editions of each style): token = ((block − 1) × 100 + style − 1) × 10 + edition.
 * An edition work is quoted at its lowest edition not yet minted (ops/statis/kas-jual.mjs `edisiBebas`).
 * This module has no imports from Node: the Pages function bundles it to answer the token metadata.
 */
import { ALAT_SUCI, INSTRUMEN, gayaAlat, no3 } from './instrumen-suci.mjs';

/** every hall contract was deployed with MAKS = 1,000,000 */
export const MAKS = 1_000_000;
export const PER_BLOK = 1000;
export const BLOK_ATELIER = {
  'kidung-krayon': 1, 'subuh-di-pematang': 2, 'kerajaan-yaser': 3, 'kerajaan-besi': 4, 'mahkota-muda': 5, 'kronik-kerajaan': 6,
  'sang-bijak-blockchain': 7, veilum: 8, 'seri-fantasi': 9, 'futurisme-nusantara': 10, 'bukti-keyakinan': 11, aurelion: 12, kemajemukan: 13,
  'sawah-desa-foto': 14, 'sawah-desa-video': 15,
};
export const BLOK_INSTRUMEN = { jam: 1, adzan: 2, ramadan: 3, kiblat: 4, radio: 5, tasbih: 6 };
export const HADITS_EDISI = 10_000;
export const HADITS_JILID_MAKS = MAKS / HADITS_EDISI;
export const INSTRUMEN_EDISI = INSTRUMEN.supply;
export const INSTRUMEN_GAYA = INSTRUMEN.gaya;
/** The token symbols of the four hall contracts, as their symbol() reads on Base. */
export const SIMBOL_AULA = { salon: 'AXSALON', atelier: 'AXATELIER', hadits: 'AXHADITS', instrumen: 'AXINSTRUMEN' };

const bulat = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const SLUG_ATELIER = Object.fromEntries(Object.entries(BLOK_ATELIER).map(([s, b]) => [b, s]));
const KUNCI_INSTRUMEN = Object.fromEntries(Object.entries(BLOK_INSTRUMEN).map(([k, b]) => [b, k]));

/**
 * The Pavilion of Nine Worlds is sold through the Kas on the Atelier contract (owner, 24 Dec 2026: price $50,000 with buyback
 * following the axto.io contract). Its tokens take the Atelier blocks 50–958, fixed by place so they never change:
 * world w (0–8, in the order 1th…9th) has 101 blocks from 50 + 101·w — one per hall (index 0–99), then one for its
 * Masterpieces. token = block × 1000 + (the work's number within its hall + 1), or + Masterpiece number (1–100).
 * A work whose number within its hall is above 998 has no token (it is shown, not sold). Atelier galleries never take
 * a block in this range (checked in the tests).
 */
export const PAVILIUN_BLOK_AWAL = 50;
export const PAVILIUN_BLOK_DUNIA = 101;
export const PAVILIUN_BLOK_AKHIR = PAVILIUN_BLOK_AWAL + 9 * PAVILIUN_BLOK_DUNIA - 1;
export function nomorPaviliun(w, n) {
  if (!bulat(w, 0, 8) || !Number.isSafeInteger(n) || n < 0) return 0;
  const dasar = PAVILIUN_BLOK_AWAL + w * PAVILIUN_BLOK_DUNIA;
  if (n > 1_000_000_000) return n <= 1_000_000_100 ? (dasar + 100) * PER_BLOK + (n - 1_000_000_000) : 0;
  if (n >= 1_000_000_000) return 0;
  const aula = Math.floor(n / 10_000_000), urut = n % 10_000_000;
  return urut <= PER_BLOK - 2 ? (dasar + aula) * PER_BLOK + urut + 1 : 0;
}

/** an Atelier work's token; 0 when its gallery has no block yet (then it is not sold) */
export const nomorAtelier = (slug, n) => (BLOK_ATELIER[slug] && bulat(n, 1, PER_BLOK - 1) ? BLOK_ATELIER[slug] * PER_BLOK + n : 0);
/** the token before a volume's first edition (its tokens are dasar + 1 … dasar + 10,000); −1 for no such volume */
export const dasarHadits = (id) => (bulat(id, 1, HADITS_JILID_MAKS) ? (id - 1) * HADITS_EDISI : -1);
/** the token before a style's first edition (its tokens are dasar + 1 … dasar + 10); −1 for no such style */
export const dasarInstrumen = (k, g) => (BLOK_INSTRUMEN[k] && bulat(g, 1, INSTRUMEN_GAYA) ? ((BLOK_INSTRUMEN[k] - 1) * INSTRUMEN_GAYA + g - 1) * INSTRUMEN_EDISI : -1);

/** which work a token is: { slug, n } (atelier) · { jilid, edisi } (hadits) · { k, gaya, edisi } (instrumen); null for none */
export function bacaToken(aula, nomor) {
  if (!bulat(nomor, 1, MAKS)) return null;
  if (aula === 'atelier') {
    const slug = SLUG_ATELIER[Math.floor(nomor / PER_BLOK)], n = nomor % PER_BLOK;
    return slug && n >= 1 ? { slug, n } : null;
  }
  if (aula === 'hadits') return { jilid: Math.floor((nomor - 1) / HADITS_EDISI) + 1, edisi: ((nomor - 1) % HADITS_EDISI) + 1 };
  if (aula === 'instrumen') {
    const x = nomor - 1, s = Math.floor(x / INSTRUMEN_EDISI), k = KUNCI_INSTRUMEN[Math.floor(s / INSTRUMEN_GAYA) + 1];
    return k && ALAT_SUCI.some((a) => a.k === k) ? { k, gaya: (s % INSTRUMEN_GAYA) + 1, edisi: (x % INSTRUMEN_EDISI) + 1 } : null;
  }
  return null;
}

/** one edition of a work: its own name and an Edition trait on top of the work's metadata */
export const metaEdisi = (dasar, edisi, dari) => ({
  ...dasar,
  name: `${dasar.name} · Edition ${edisi.toLocaleString('en-US')} of ${dari.toLocaleString('en-US')}`,
  attributes: [...(dasar.attributes || []).filter((a) => a.trait_type !== 'Edition'), { trait_type: 'Edition', display_type: 'number', value: edisi, max_value: dari }],
});

const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

/** a Sacred Instrument style as a still picture (its own colours), the image of its tokens; the living work is animation_url */
export function posterInstrumen(k, g) {
  const a = ALAT_SUCI.find((x) => x.k === k);
  if (!a || !bulat(g, 1, INSTRUMEN_GAYA)) return null;
  const s = gayaAlat(k, g), teks = s.terang ? '#1d1a14' : '#f4efe2';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
<defs><radialGradient id="l" cx="50%" cy="40%" r="78%"><stop offset="0" stop-color="${xml(s.latar[0])}"/><stop offset=".58" stop-color="${xml(s.latar[1])}"/><stop offset="1" stop-color="${xml(s.latar[2])}"/></radialGradient></defs>
<rect width="1000" height="1000" fill="url(#l)"/>
<rect x="38" y="38" width="924" height="924" fill="none" stroke="${xml(s.p)}" stroke-opacity=".6" stroke-width="2"/>
<rect x="54" y="54" width="892" height="892" fill="none" stroke="${xml(s.p)}" stroke-opacity=".28"/>
<text x="500" y="420" text-anchor="middle" font-family="Amiri,'Noto Naskh Arabic','Scheherazade New',serif" font-size="104" fill="${xml(s.p)}">${xml(a.ar)}</text>
<text x="500" y="555" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="56" fill="${teks}">${xml(a.koleksi[1])}</text>
<text x="500" y="622" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="28" letter-spacing="4" fill="${xml(s.p)}">Nº ${no3(g)} · ${xml(s.tata[1])} · ${xml(s.suasana[1])}</text>
<text x="500" y="900" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="22" letter-spacing="9" fill="${teks}" fill-opacity=".72">AXTO · SACRED INSTRUMENTS</text>
</svg>`;
}

/** the metadata of one Sacred Instrument edition (computed: the style formula is the same as the living player's) */
export function metaInstrumen(nomor, situs = 'https://axto.io') {
  const t = bacaToken('instrumen', nomor);
  if (!t) return null;
  const a = ALAT_SUCI.find((x) => x.k === t.k), s = gayaAlat(t.k, t.gaya);
  return metaEdisi({
    name: `${a.koleksi[1]} Nº ${no3(t.gaya)}`,
    description: `${a.desk[1]} Style ${t.gaya} of ${INSTRUMEN_GAYA}: the ${s.tata[1]} layout, the ${s.suasana[1]} atmosphere, ${s.warna[1]} colours and the ${s.huruf[1]} typeface.`,
    image: `${situs}/api/instrumen-suci/poster/${t.k}-${t.gaya}.svg`,
    animation_url: `${situs}/instrumen/main/?alat=${t.k}&gaya=${t.gaya}&bahasa=en`,
    external_url: `${situs}/en/instrumen-suci/${t.k}/${t.gaya}/`,
    created_by: 'AXTO',
    attributes: [
      { trait_type: 'Hall', value: 'The Sacred Instruments' }, { trait_type: 'Instrument', value: a.koleksi[1] }, { trait_type: 'Function', value: a.fungsi[1] },
      { trait_type: 'Style', display_type: 'number', value: t.gaya, max_value: INSTRUMEN_GAYA },
      { trait_type: 'Layout', value: s.tata[1] }, { trait_type: 'Atmosphere', value: s.suasana[1] }, { trait_type: 'Colours', value: s.warna[1] }, { trait_type: 'Typeface', value: s.huruf[1] },
    ],
  }, t.edisi, INSTRUMEN_EDISI);
}
