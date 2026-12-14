import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DITARIK, ditarik, tokenDitarik } from '../ditarik.mjs';

const SLUG = ['art-nature', 'vehicles', 'wild-earth', 'ocean-worlds', 'cosmos', 'flagship-odyssey'];

test('withdrawn works name only the six halls, each number once, within 1–50', () => {
  for (const [slug, ids] of Object.entries(DITARIK)) {
    assert.ok(SLUG.includes(slug), slug);
    assert.equal(new Set(ids).size, ids.length, `${slug}: duplicate`);
    for (const id of ids) assert.ok(Number.isInteger(id) && id >= 1 && id <= 50, `${slug} #${id}`);
  }
});

test('Series VI from Nº 11 on is withdrawn; the founder portraits before it stay', () => {
  for (let id = 11; id <= 50; id++) assert.ok(ditarik('flagship-odyssey', id), `#${id}`);
  for (const id of [1, 2, 4, 6]) assert.equal(ditarik('flagship-odyssey', id), false, `#${id}`);
  assert.ok(ditarik('cosmos', '46'));
  assert.equal(ditarik('cosmos', 45), false);
  assert.equal(ditarik('no-such-hall', 1), false);
});

test('withdrawn tokens are keyed by lower-case contract and token id', () => {
  const s = tokenDitarik([{ slug: 'cosmos', alamat: '0xABCdef' }, { slug: 'wild-earth', alamat: '0x01' }]);
  assert.ok(s.has('0xabcdef:41') && s.has('0xabcdef:46') && s.has('0x01:28'));
  assert.equal(s.size, DITARIK.cosmos.length + DITARIK['wild-earth'].length);
});
