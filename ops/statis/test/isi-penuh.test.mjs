// Every grid of cards must end on a full row, whatever the screen gives it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rencana, pilihKolom } from '../isi-penuh.mjs';

const penuh = (c, span) => {
  let pakai = 0;
  for (const s of span) { assert.ok(s >= 1 && s <= c); if (pakai + s > c) return false; pakai = (pakai + s) % c; }
  return pakai === 0;
};

test('every row comes out full for any count and any number of columns', () => {
  for (let C = 1; C <= 7; C += 1) {
    for (let n = 1; n <= 40; n += 1) {
      const dasar = Array.from({ length: n }, (_, i) => (i === 2 && C >= 3 ? 2 : 1));
      const p = pilihKolom(C, dasar);
      assert.ok(penuh(p.c, p.span), `C=${C} n=${n} → ${p.c} ${p.span}`);
      assert.ok(Math.abs(p.c - C) <= 1);
    }
  }
});

test('a count that fits takes the columns it fits', () => {
  assert.equal(pilihKolom(5, Array(6).fill(1)).c, 6);
  assert.equal(pilihKolom(4, Array(8).fill(1)).c, 4);
  assert.deepEqual(rencana(2, [1, 1, 1, 1, 1]).span, [1, 1, 1, 1, 2]);
});
