// Cadangan harian BERTAHAP: hanya dokumen yang berubah sejak cadangan terakhir yang disalin (hemat operasi kelas A R2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyBackup } from '../src/r2.js';

const mem = () => {
  const m = new Map();
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { body: o.v, etag: 'e', json: async () => JSON.parse(o.v) } : null; },
    async put(k, v) { m.set(k, { v: typeof v === 'string' ? v : String(v), up: Date.now() }); return {}; },
    async delete(k) { m.delete(k); },
    async list({ prefix, delimiter }) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      if (delimiter) return { objects: [], delimitedPrefixes: [...new Set(keys.map((k) => k.slice(0, k.indexOf(delimiter, prefix.length) + 1)).filter(Boolean))] };
      return { objects: keys.map((key) => ({ key, uploaded: new Date(m.get(key).up) })), truncated: false };
    },
  };
};

test('cadangan pertama hanya memasang penanda; berikutnya hanya yang berubah; > 35 hari dihapus', async () => {
  const B = mem();
  B.m.set('cfg/a.json', { v: '{"a":1}', up: Date.UTC(2026, 10, 1) });
  B.m.set('u/w/x.json', { v: '{"u":1}', up: Date.UTC(2026, 10, 1) });
  B.m.set('backup/2026-10-01/cfg/a.json', { v: '{}', up: Date.UTC(2026, 9, 1) });
  const t1 = Date.UTC(2026, 11, 1, 2);
  assert.equal(await dailyBackup(B, t1), 0, 'tanpa penanda: tidak menyalin ulang semuanya');
  assert.ok(B.m.has('backup/terakhir.json'));
  assert.ok(!B.m.has('backup/2026-10-01/cfg/a.json'), 'cadangan > 35 hari dihapus');
  B.m.set('cfg/a.json', { v: '{"a":2}', up: t1 + 3_600_000 });
  const n = await dailyBackup(B, t1 + 86_400_000);
  assert.equal(n, 1, 'hanya dokumen yang berubah');
  assert.ok(B.m.has('backup/2026-12-02/cfg/a.json'));
  assert.ok(!B.m.has('backup/2026-12-02/u/w/x.json'));
});
