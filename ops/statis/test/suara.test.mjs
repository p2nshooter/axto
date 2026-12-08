import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rancang, sisipkan } from '../suara-karya.mjs';

const AULA = ['art-nature', 'vehicles', 'wild-earth', 'ocean-worlds', 'cosmos', 'flagship-odyssey'];

test('every masterpiece has a sound of its own: no two works share key, mode, melody and soundscape', () => {
  const sidik = new Map();
  for (const a of AULA) {
    const kunciMode = new Set();
    for (let n = 1; n <= 50; n += 1) {
      const r = rancang(a, n, a === 'vehicles' ? ['jet', 'motor', 'kereta', 'angin'][n % 4] : '');
      // within a hall, key + mode alone are already unique
      const km = `${r.kunci}/${r.mode}`;
      assert.ok(!kunciMode.has(km), `${a} #${n} repeats key/mode ${km}`);
      kunciMode.add(km);
      const s = JSON.stringify([r.keluarga, r.jenis, r.akar, r.tangga, r.tempo, r.motif, r.warna, r.latar]);
      assert.ok(!sidik.has(s), `${a} #${n} sounds like ${sidik.get(s)}`);
      sidik.set(s, `${a} #${n}`);
      for (const v of [r.akar, r.tempo, ...Object.values(r.warna).filter((x) => typeof x === 'number'), ...Object.values(r.latar)]) assert.ok(Number.isFinite(v));
      assert.ok(r.motif.length >= 8 && r.motif.some((m) => !m.diam));
    }
  }
  assert.equal(sidik.size, AULA.length * 50);
});

test('the same work always gets the same sound', () => {
  assert.deepEqual(rancang('cosmos', 7), rancang('cosmos', 7));
  assert.notDeepEqual(rancang('cosmos', 7), rancang('cosmos', 8));
});

test('vehicles keep their machine; halls keep their soundscape', () => {
  assert.equal(rancang('vehicles', 3, 'jet').jenis, 'turbin');
  assert.equal(rancang('vehicles', 3, 'kereta').jenis, 'rel');
  assert.equal(rancang('art-nature', 1).keluarga, 'taman');
  assert.equal(rancang('ocean-worlds', 1).keluarga, 'samudra');
  assert.equal(rancang('flagship-odyssey', 1).keluarga, 'odise');
});

test('build step: the old sound button goes, the work’s own voice comes in', () => {
  const asli = '<html><body><div id="ui"><button id="bp" type="button"><svg></svg></button><button id="bs" type="button" aria-label="sound on / off"><svg viewBox="0 0 24 24"><path d="M4 9h4"/></svg></button></div><script>var PRESETNAMA="jet";</script></body></html>';
  const baru = sisipkan(asli, 'vehicles', 12, 'abc');
  assert.ok(!baru.includes('id="bs"'));
  assert.ok(baru.includes('id="bp"'));
  assert.match(baru, /<script src="\/suara-karya\.js\?v=abc" data-k="vehicles" data-n="12" data-p="jet" defer><\/script><\/body>/);
  // a page without sound gets one too
  const tanpa = sisipkan('<html><body><div id="ui"></div></body></html>', 'art-nature', 1);
  assert.match(tanpa, /data-k="art-nature" data-n="1" data-p=""/);
});
