/**
 * The Kas catalogue, written by the build (ops/statis/museum.mjs): kas-jual.json lists every work the site can quote
 * (/api/kas/kutipan) — the Salon, the Atelier, the Hadith Masterpieces and the Sacred Instruments — and the token metadata
 * of the Atelier and Hadith halls is written next to it (/api/atelier/<token>, /api/kitab-hadits/<token>; served by fungsi.mjs).
 * An entry is [hall contract, token, first price in USD] for a one-of-one work, or [hall contract, token before the first
 * edition, price per edition, editions] for an edition work. Token numbers: ops/statis/kas-nomor.mjs.
 */
import { alamatAula } from './rantai.mjs';
import { ALAT_SUCI, INSTRUMEN, no3 } from './instrumen-suci.mjs';
import { HADITS_EDISI, INSTRUMEN_EDISI, INSTRUMEN_GAYA, dasarHadits, dasarInstrumen, nomorAtelier } from './kas-nomor.mjs';
import { HARGA_DUNIA, metadataKarya } from './dunia.mjs';

const kontrakAula = (judul, deskripsi, jalur, situs) => ({
  name: judul, description: deskripsi, image: `${situs}/logo-512.png`, external_link: `${situs}/en/${jalur}/`, seller_fee_basis_points: 250,
});

/** { jual, berkas: [[path, object]], hitung } — `salonJual` is the Salon's own part (ops/statis/salon.mjs) */
export function katalogKas({ salonJual = {}, atelier = { galeri: [] }, kitabHadits = { karya: [] }, dunia = [], kas, situs = 'https://axto.io', galeri } = {}) {
  const alamat = (k) => alamatAula(k, galeri);
  const karya = { ...salonJual }, berkas = [], hitung = { salon: Object.keys(salonJual).length, atelier: 0, paviliun: 0, hadits: 0, instrumen: 0, tanpaNomor: [] };

  // the founder's Atelier: one-of-one works, a token each
  const aAtelier = alamat('atelier');
  for (const g of atelier.galeri || []) {
    for (const k of g.karya || []) {
      const nomor = nomorAtelier(g.slug, k.n);
      if (!nomor || Number(g.supply ?? 1) !== 1) { if (!hitung.tanpaNomor.includes(g.slug)) hitung.tanpaNomor.push(g.slug); continue; }
      berkas.push([`api/atelier/${nomor}.json`, {
        name: k.judul[1], description: k.narasi?.[1] || g.desk?.[1] || '', image: `${situs}${k.besar}`,
        ...(k.video ? { animation_url: `${situs}${k.video}` } : {}),
        external_url: `${situs}/en/atelier/${g.slug}/${k.n}/`, created_by: 'AXTO',
        attributes: [{ trait_type: 'Hall', value: 'Atelier' }, { trait_type: 'Gallery', value: g.nama[1] }, { trait_type: 'Work', display_type: 'number', value: k.n }, { trait_type: 'Edition', value: '1/1' }],
      }]);
      const harga = Number(k.harga ?? g.harga); // a work may carry its own price (video works)
      if (aAtelier && harga > 0) { karya[`atelier/${g.slug}/${k.n}`] = [aAtelier, nomor, harga]; hitung.atelier += 1; }
    }
  }
  // the Pavilion of Nine Worlds (owner, 24 Dec 2026): sold through the Kas on the Atelier contract at $50,000 each
  for (const s of dunia || []) {
    for (const k of s.karya || []) {
      if (!(k.token > 0)) continue;
      berkas.push([`api/atelier/${k.token}.json`, metadataKarya(s, k, situs)]);
      if (aAtelier) { karya[`paviliun/${s.slug}/${k.n}`] = [aAtelier, k.token, HARGA_DUNIA]; hitung.paviliun += 1; }
    }
  }
  berkas.push(['api/atelier/contract.json', kontrakAula('AXTO Atelier', "The founder's own works at the AXTO museum — the crayon album, the portrait series and the photographs — each existing once, with a 2.5% creator fee on every resale.", 'atelier', situs)]);

  // the Hadith Masterpieces: one living canvas per volume, 10,000 editions of each
  const aHadits = alamat('hadits');
  for (const j of kitabHadits.karya || []) {
    const dasar = dasarHadits(j.id);
    if (dasar < 0) continue;
    berkas.push([`api/kitab-hadits/jilid/${j.id}.json`, {
      name: j.nama[1], description: j.desk?.[1] || '', image: `${situs}/al-quran/kanvas/latar/${j.suasana.k + 1}.webp`,
      animation_url: `${situs}/kitab-hadits/kanvas/?j=${j.id}&ui=en`, external_url: `${situs}/en/kitab-hadits/${j.slug}/`, created_by: 'AXTO',
      attributes: [
        { trait_type: 'Hall', value: 'The Hadith Masterpieces' }, { trait_type: 'Collection', value: j.kitab[1] }, { trait_type: 'Compiler', value: j.penyusun },
        { trait_type: 'Volume', value: j.dari > 1 ? `${j.romawi} / ${j.dari}` : 'Single volume' }, { trait_type: 'Hadith', display_type: 'number', value: j.jumlah },
      ],
    }]);
    if (aHadits && Number(kitabHadits.harga) > 0) { karya[`kitab-hadits/${j.slug}`] = [aHadits, dasar, Number(kitabHadits.harga), HADITS_EDISI]; hitung.hadits += 1; }
  }
  berkas.push(['api/kitab-hadits/contract.json', kontrakAula('AXTO Hadith Books', `One living canvas for every volume of the great hadith collections, ${HADITS_EDISI.toLocaleString('en-US')} editions each, read aloud on the page — with a 2.5% creator fee on every resale.`, 'kitab-hadits', situs)]);

  // the Sacred Instruments: six living instruments × 100 styles, 10 editions of each (metadata computed by fungsi.mjs)
  const aInstrumen = alamat('instrumen');
  for (const a of ALAT_SUCI) {
    for (let g = 1; g <= INSTRUMEN_GAYA; g += 1) {
      const dasar = dasarInstrumen(a.k, g);
      if (dasar < 0) { if (!hitung.tanpaNomor.includes(a.k)) hitung.tanpaNomor.push(a.k); break; }
      if (aInstrumen && INSTRUMEN.harga > 0) { karya[`instrumen-suci/${a.k}/${g}`] = [aInstrumen, dasar, INSTRUMEN.harga, INSTRUMEN_EDISI]; hitung.instrumen += 1; }
    }
  }
  berkas.push(['api/instrumen-suci/contract.json', kontrakAula('AXTO Sacred Instruments', `Six living instruments — prayer clock, adhan, Ramadan, qibla, Qur'an radio and tasbih — in ${INSTRUMEN_GAYA} styles each, ${INSTRUMEN_EDISI} editions of every style (Nº ${no3(1)} … Nº ${no3(INSTRUMEN_GAYA)}), with a 2.5% creator fee on every resale.`, 'instrumen-suci', situs)]);

  return { jual: { kas, karya }, berkas, hitung };
}
