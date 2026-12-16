// Where every living work sits on Base: the contract behind each gallery and the token id of work N in it.
// All addresses are public contracts (on chain). token = N × x − y · minted when the contract was deployed: token ≤ t ·
// the contract can mint up to token u · e: the gap between two editions of one work (0 when a work is one token).
import { readFileSync } from 'node:fs';
import { KONTRAK } from './kontrak.mjs';
import { HERO_COLS } from '../../engine/src/heroes.js';
import { STAKE_ORDER, STAKE_WORKS } from '../../engine/src/stake.js';
import { contractMetadata } from '../../engine/src/metadata.js';

/** AXTO Reserve: one contract behind three galleries, their works taking the token numbers in turn. */
const CADANGAN = '0x18163c8663F43C513313592c719796197b68995C';
/** The Exclusive galleries: ten editions per work, each minted when it is bought. */
const EKSKLUSIF = {
  'ex-time': '0xdBC94E3bd0eec93566952A2E7F5c6802c77AA0Ca',
  'ex-stamp': '0x02b137b3236A4535Eeb2a6d749418cEf4DBd0aD3',
  'ex-quran': '0x5bb8FA016204DEf5a97a995de648273D79d63A5d',
  'ex-model': '0xA683d495bE64B946d801363dBE20d044b467ef7e',
  'ex-hadith': '0x5E8aEDAbA0B3d446cce2A8b5d5FFB191f26f7aa3',
};
/** AXTO Heroes I … XXXIV, in order: token number = work number. */
const PAHLAWAN = [
  '0x532EaBD4b8EAA163726BEFcf6e3626dA5cc16E06', '0xb348D584E235e9a1DE47b60B698C227eD9964E69', '0xed1f95A38f912B55D546802f29561DdB0ea0B4F6',
  '0xeD02E86B9808Be80e8554e3Aa37A302102957230', '0xd74EA557c973C9FF429B3EA205Aa372A9530aC17', '0x78B5BCBe82B1051D3f4ec5919C63F552b219E148',
  '0xd995A8a9a70107528A7c00e811bB6f3C3f3Ea029', '0xCB9D29Da049211BE0EBA45805D2fc3914031bc30', '0x143397DE535122fA5BF04698eB2CCAA36880820E',
  '0x12803998CA5634e65E9A97E39287af8FC86F5942', '0x8bFF814d241264b27f4359a857F520f216390e26', '0x0d014150b1F4354dC35EE6c71Ae062A8FBE51c2e',
  '0x2aC75eC3B39cAD49fe2DbdaCf9fe84E1Ba98CA1F', '0xfa19a9ce4F89C0Fb493b9DabeeE35E7e2aC0Fc97', '0xc4a3eF3e336d68bc9F0E513d49e87ee0ef6F9a92',
  '0x8319aADD8D436930167FdfAdA0fb7781969A476b', '0x530C8d72C42014c02c82175BA244f08c17100aEd', '0x981484ED4557458daF9D42E4778937525563ceba',
  '0xA89B583D5D679c8BDA0C3f46bd5b5109af741Da6', '0x223816E297B6A1EdDD6D515d1A3e1a1Fc1bEa1DC', '0xF932f5a289CD83bD09E262Db7139DfEfe9DCC8f5',
  '0x630f3198A83576C4AC97057851fDfC3Cad13f04F', '0x41f236F35ddF0f834c5F9D1C87540b8F2347D1D9', '0xB8dDf8be0d5b5f1cE7073e7e4292f43E8e110b45',
  '0xAde780D9Fa1b3830E531497474493Ccd6eBDb451', '0xAB7B141B38a6c022Dd5990A95648384BF036f73d', '0xa1a85603E458Caa57a6821A709B2bAECb22e6Afb',
  '0xaB68B11dBae26d9Da070dcD80f0E052A2a8252d7', '0x10E7ECE9D345d8ff6c8e3d84A3FeCDfCD5eF1eA0', '0xa4D10085BDE5a73566A2a42C97528cACa10B6EC8',
  '0x751f62064D3025853DE8e76832B22bD96EE54eaB', '0x8F2974C8Da80D9a47cD2087B4b9f67684149690d', '0x404CD83d0f8B9677E1eE149B0CDc59A55152d97d',
  '0xb44E964C10A6160b3ef97d0Db88f481BF9e9A79e',
];

const SEMUA = [
  // the public galleries (with their G- twin) and the 1/1 collections
  ...KONTRAK.map((k) => ({ galeri: k.galeri, k: k.key, a: k.alamat, n: k.nama, simbol: k.simbol, s: 'ERC-721', x: 1, y: 0, t: k.karya, u: k.karya, e: k.key.startsWith('one-') ? 0 : k.karya })),
  ...STAKE_ORDER.map((galeri, i) => ({ galeri, k: 'stake', a: CADANGAN, n: 'AXTO Reserve', simbol: 'AXSTAKE', s: 'ERC-721', x: STAKE_ORDER.length, y: STAKE_ORDER.length - 1 - i, t: STAKE_WORKS, u: STAKE_WORKS, e: 0 })),
  ...Object.entries(EKSKLUSIF).map(([galeri, a]) => {
    const c = contractMetadata(galeri, 'https://axto.io');
    return { galeri, k: galeri, a, n: c.name, simbol: `AXX${galeri.slice(3).toUpperCase()}`, s: 'ERC-1155', x: 1, y: 0, t: 0, u: 10_000, e: 0 };
  }),
  ...HERO_COLS.map((c, i) => ({ galeri: c.key, k: c.key, a: PAHLAWAN[i], n: c.name, simbol: c.symbol, s: 'ERC-721', x: 1, y: 0, t: c.works, u: c.works, e: 0 })),
];

/** The contracts of one gallery: the main one first, then its G- twin if it has one. */
export const rantaiGaleri = (galeri) => SEMUA.filter((r) => r.galeri === galeri);

/** Every contract once, for the contracts page: the Reserve contract serves three galleries and appears once. */
export const RANTAI_LAIN = [
  { judul: ['AXTO Reserve', 'AXTO Reserve'], isi: [{ ...rantaiGaleri(STAKE_ORDER[0])[0], karya: STAKE_WORKS }] },
  { judul: ['Edisi Exclusive', 'Exclusive editions'], isi: Object.keys(EKSKLUSIF).map((g) => ({ ...rantaiGaleri(g)[0], karya: 10_000 })) },
  { judul: ['AXTO Heroes', 'AXTO Heroes'], isi: HERO_COLS.map((c) => ({ ...rantaiGaleri(c.key)[0], karya: c.works })) },
];

/** Token id of work `n` (edition 1) under contract entry `r`, or 0 when this contract cannot hold it. */
export const tokenRantai = (r, n) => { const id = n * r.x - r.y; return id >= 1 && id <= r.u ? id : 0; };

// ── halls that mint when a work is bought (one AxtoMuseum721 per hall, published once through the Kas) ──
const KAS = JSON.parse(readFileSync(new URL('./kas.json', import.meta.url), 'utf8'));
/** The contract of the hall marked `kunci` in kas.json; null until that hall's contract is published. */
export const alamatAula = (kunci, galeri = KAS.galeri) => (galeri || []).find((g) => g.kunci === kunci)?.alamat ?? null;
/** A Salon work's contract and token number: the Salon hall contract, token = the work's number (null before the contract exists). */
export const rantaiSalon = (n, galeri = KAS.galeri) => { const a = alamatAula('salon', galeri); return a ? { kontrak: a, id: n } : null; };
