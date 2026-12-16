import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jawab } from '../fungsi.mjs';
import { AULA, hargaWajar, melanggar } from '../../studio/mesin.mjs';

const env = { ASSETS: { fetch: async (r) => (new URL(r.url).pathname === '/api/salon/7.json' ? new Response('{"name":"Work 7"}') : new Response('nf', { status: 404 })) } };

test('Salon token metadata is served as JSON at /api/salon/<n>', async () => {
  const r = await jawab(new Request('https://axto.io/api/salon/7'), env);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await r.json(), { name: 'Work 7' });
  assert.equal((await jawab(new Request('https://axto.io/api/salon/8'), env)).status, 404);
  assert.equal(await jawab(new Request('https://axto.io/api/salon/x'), env), null);
});

test('four halls: three inside $100K–$10M, ARCHEON from $10M to below $100M', () => {
  assert.deepEqual(AULA.map((a) => a.slug), ['fine-art-klasik', 'conceptual-art', 'digital-cinematic-art', 'archeon']);
  for (const a of AULA.slice(0, 3)) assert.ok(a.harga[0] >= 100_000 && a.harga[1] <= 10_000_000);
  const arc = AULA[3];
  assert.ok(arc.harga[0] >= 10_000_000 && arc.harga[1] < 100_000_000);
});

test('prices are clamped to the hall and rounded', () => {
  assert.equal(hargaWajar(2_345_678, [250_000, 10_000_000]), 2_350_000);
  assert.equal(hargaWajar(50, [100_000, 6_000_000]), 100_000);
  assert.equal(hargaWajar(99_000_000, [150_000, 8_000_000]), 8_000_000);
  // owner, 16 Dec 2026: the engine never makes a work at $100M or more, whatever a hall allows
  assert.ok(hargaWajar(900_000_000, [10_000_000, 900_000_000]) < 100_000_000);
});

test('originality guard rejects imitation and named artists', () => {
  const bersih = { title_en: 'The Lantern Keeper', prompt: 'a lantern keeper at dusk, oil on canvas', narrative_en: 'quiet light', subject: 'lantern keeper', description_en: 'a portrait' };
  assert.equal(melanggar(bersih), false);
  assert.equal(melanggar({ ...bersih, prompt: 'in the style of Van Gogh' }), true);
  assert.equal(melanggar({ ...bersih, narrative_en: 'echoing Rembrandt' }), true);
});
