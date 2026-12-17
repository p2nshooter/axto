/**
 * Masterpieces withdrawn from display (owner, 14 Dec 2026; six more after the tile audit of 16 Dec 2026).
 *
 * Every masterpiece whose picture carries a logo, an insignia, a flag, a trademark, a place of worship or a war scene, and
 * the photographs of Series VI from Nº 11 on, and the six the 16 Dec tile audit marked for withdrawal (Vehicles 2, 29, 32, 36;
 * Cosmos 44, 48). They stay on chain and come back in a new edition; until then the museum
 * neither shows, lists nor offers them (ops/statis/museum.mjs).
 */
export const DITARIK = Object.freeze({
  'art-nature': [10, 26, 46, 48],
  vehicles: [2, 3, 12, 15, 25, 27, 29, 32, 33, 34, 36, 46],
  'wild-earth': [28],
  'ocean-worlds': [33, 34],
  cosmos: [41, 44, 46, 48],
  'flagship-odyssey': [5, ...Array.from({ length: 40 }, (_, i) => i + 11)],
});

/** true when work `id` of collection `slug` is withdrawn */
export const ditarik = (slug, id) => (DITARIK[slug] || []).includes(Number(id));

/** "<contract address in lower case>:<token id>" of every withdrawn work, for the collections given ({ slug, alamat }) */
export const tokenDitarik = (koleksi) =>
  new Set(koleksi.flatMap((k) => (DITARIK[k.slug] || []).map((id) => `${String(k.alamat).toLowerCase()}:${id}`)));
