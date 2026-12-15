// Every living gallery has its contract on Base, and each work's token number follows the engine's own rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANTAI_LAIN, rantaiGaleri, tokenRantai } from '../rantai.mjs';
import { keccak256 } from '../keccak.mjs';
import { stakeDesign, STAKE_ORDER } from '../../../engine/src/stake.js';
import { tokenInfo } from '../../../engine/src/opensea.js';

const galeri = Object.keys(JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url))).valueOf()).filter((k) => !k.startsWith('_'));
const checksum = (a) => {
  const l = a.slice(2).toLowerCase(), h = Buffer.from(keccak256(new TextEncoder().encode(l))).toString('hex');
  return `0x${[...l].map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c)).join('')}`;
};

test('every gallery of the site has a contract, one address per contract', () => {
  assert.equal(galeri.length, 56);
  for (const g of galeri) assert.ok(rantaiGaleri(g).length >= 1, g);
  const lain = RANTAI_LAIN.flatMap((x) => x.isi);
  assert.equal(lain.length, 1 + 5 + 34);
  assert.equal(new Set(lain.map((r) => r.a.toLowerCase())).size, lain.length);
  for (const r of lain) assert.equal(r.a, checksum(r.a), `checksum ${r.galeri}`);
});

test('AXTO Reserve: token numbers go round the three galleries, as the engine maps them', () => {
  for (const g of STAKE_ORDER) {
    const [r] = rantaiGaleri(g);
    for (const n of [1, 2, 3, 1000, 3_333_333]) {
      const id = tokenRantai(r, n);
      assert.deepEqual(stakeDesign(id), { key: g, id: n });
    }
    assert.equal(tokenRantai(r, 100_000_000), 0, 'beyond the contract');
  }
  // the ten million tokens end inside one work: only the first gallery owns work 3,333,334
  assert.equal(tokenRantai(rantaiGaleri('st-quran')[0], 3_333_334), 10_000_000);
  assert.equal(tokenRantai(rantaiGaleri('st-hadith')[0], 3_333_334), 0);
  assert.equal(tokenRantai(rantaiGaleri('st-stamp')[0], 3_333_334), 0);
});

test('Heroes and public works: the token number is the work number', () => {
  for (const g of ['heroes-1', 'heroes-34', 'time', 'one-hadith-2']) {
    const [r] = rantaiGaleri(g);
    assert.equal(tokenRantai(r, 7), 7);
    assert.equal(tokenInfo(r.k, 7).work, 7);
  }
  const [t] = rantaiGaleri('time');
  assert.equal(tokenInfo('time', 7 + t.e).work, 7, 'edition 2 of work 7');
  assert.equal(tokenInfo('time', 7 + t.e).edition, 2);
});
