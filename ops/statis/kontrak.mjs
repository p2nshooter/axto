// The museum's ERC-721 contracts on Base behind the living galleries (public, on-chain). Each key is the metadata
// collection: a token's metadata is https://axto.io/api/token/<key>/<token id>. Edition 1 of work N is token N.
import * as OSX from '../../engine/src/opensea.js';

export const KONTRAK = [
  ['time', '0xbd1d794c0e5A40097c523DD03dFF33A70a82d81C'],
  ['stamp', '0x8fA3194CbA3dAb589Dbc8ba6e2d1C4026C088a7c'],
  ['quran', '0xaAF8d0DE288486bAB44AFF64f7758070bbaB616d'],
  ['model', '0x45fabe9fD24597893988510410e52c7fd9eE2d01'],
  ['hadith', '0x168879cf1Ea23eD966ac2f97031Ce74Afa6c5dBd'],
  ['g-time', '0x9C46a76A080da62ef612900E1ef10a21D38f4b6b'],
  ['g-stamp', '0xeC7b91A1A6c1Fe37AE75d9712eF6B9AF06322643'],
  ['g-quran', '0x714380113E3065C7Ce78AcE386ffceF5eCf6F376'],
  ['g-model', '0xF7309e602f4A6152663493c439Db3BA9c760F2a3'],
  ['g-hadith', '0x54770b169A194B86d44e9d0CfC8027e048e207d8'],
  ['one-quran', '0xE5fb9fb0e838832eCA1ecE48e0591a45a0cefdd2'],
  ['one-quran-2', '0x2f8485297b4E32860F915cb0F1540b486D4670D5'],
  ['one-quran-3', '0x83676DF4AD2096013C6e83cFA695D79155d97FA6'],
  ['one-hadith', '0xE8fddD57BD70C7Fa6c5BF8DF35F75c1Ba0644A31'],
  ['one-hadith-2', '0xE5cB01cf38b2FEc6eFB87279D9e8A62a5417b04A'],
  ['one-hadith-3', '0x2e93dCd987C9b5405DF36766F7Ed76129C7A402C'],
  ['one-stamp', '0x610F901694a4ac23FD797371872Af526205b6Cc5'],
  ['one-stamp-2', '0xfCD83c282d6664A535DD4CccF4f04034fFa43155'],
  ['one-stamp-3', '0x06A46F2037B40bC29387554E92F4Fb762d86466f'],
].map(([key, alamat]) => {
  const c = OSX.osCol(key);
  // galeri = the gallery on this site that shows the same works (the G- series is the GPU-painted twin of a public one)
  return { key, alamat, nama: c.name, simbol: c.symbol, karya: c.works, galeri: c.base, g: c.g };
});

/** The contracts whose works one gallery shows: its own, then its G- twin. */
export const kontrakGaleri = (galeri) => KONTRAK.filter((k) => k.galeri === galeri);
