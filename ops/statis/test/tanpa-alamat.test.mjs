// The contract-level metadata that axto.io serves names no wallet address: the royalty receiver is read from each contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contractMetadata } from '../../../engine/src/metadata.js';
import { oneContractMetadata, gContractMetadata } from '../../../engine/src/opensea.js';
import { heroContractMetadata, HERO_COLS } from '../../../engine/src/heroes.js';
import { stakeContractMetadata } from '../../../engine/src/stake.js';

test('public contract metadata carries the fee percentage but no wallet address', () => {
  const semua = [
    ...['time', 'stamp', 'quran', 'model', 'hadith', 'ex-time', 'ex-stamp', 'ex-quran', 'ex-model', 'ex-hadith'].map((k) => contractMetadata(k)),
    gContractMetadata(contractMetadata('time'), 'g-time'),
    oneContractMetadata('one-quran'), oneContractMetadata('one-hadith-2'), oneContractMetadata('one-stamp-3'),
    stakeContractMetadata(),
    ...HERO_COLS.map((c) => heroContractMetadata(c.key)),
  ];
  assert.equal(semua.length, 10 + 1 + 3 + 1 + 34);
  for (const m of semua) {
    assert.ok(!('fee_recipient' in m), m.name);
    assert.doesNotMatch(JSON.stringify(m), /0x[0-9a-fA-F]{40}/, m.name);
    assert.equal(m.seller_fee_basis_points, 250, m.name);
  }
});
