// Afiliasi koin AXTO 3 level: sponsor sekali, tanpa rujuk diri/lingkaran, komisi 10/5/5 % idempoten ke saldo upline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as AFF from '../src/aff.js';

const mem = () => {
  const m = new Map();
  const et = new Map();
  let n = 0;
  return {
    m,
    async get(k) { return m.has(k) ? { etag: et.get(k), text: async () => m.get(k), json: async () => JSON.parse(m.get(k)) } : null; },
    async put(k, v, o = {}) {
      const c = o.onlyIf;
      if (c?.etagDoesNotMatch === '*' && m.has(k)) return null;
      if (c?.etagMatches && et.get(k) !== c.etagMatches) return null;
      m.set(k, typeof v === 'string' ? v : JSON.stringify(v));
      et.set(k, `e${++n}`);
      return { etag: et.get(k), customMetadata: o.customMetadata };
    },
    async head(k) { return m.has(k) ? { etag: et.get(k) } : null; },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: {} })), truncated: false }; },
  };
};
const W = (i) => `0x${String(i).padStart(40, '0')}`;

test('3 level: sponsor sekali, komisi 10/5/5 % sekali per pembelian, tanpa lingkaran', async () => {
  const env = { STORE: mem() };
  const [a, b, c, d] = [W(1), W(2), W(3), W(4)];
  const ca = (await AFF.ensureMember(env, a)).code;
  assert.ok(AFF.validCode(ca));
  assert.deepEqual(await AFF.join(env, a, ca), { ok: false, error: 'kode' }, 'tidak bisa merujuk diri sendiri');
  await AFF.join(env, b, ca);
  await AFF.join(env, c, (await AFF.ensureMember(env, b)).code);
  await AFF.join(env, d, (await AFF.ensureMember(env, c)).code);
  assert.deepEqual(await AFF.uplines(env, d), [c, b, a]);
  // lingkaran: a tidak bisa disponsori d (d ada di bawah a)
  const da = await AFF.join(env, a, (await AFF.ensureMember(env, d)).code);
  assert.equal((await AFF.uplines(env, a)).length, 0, JSON.stringify(da));
  // sponsor tidak bisa diganti
  await AFF.join(env, d, ca);
  assert.deepEqual(await AFF.uplines(env, d), [c, b, a]);
  const bal = {};
  const adjust = async (_env, w, amt, ev, ref) => { bal[`${w}:${ref}`] = (bal[`${w}:${ref}`] ?? 0n) + BigInt(amt); };
  const paid = await AFF.payCommissions(env, d, 1_000_000_000n, 'order-1', adjust);
  assert.deepEqual(paid.map((p) => [p.level, p.up, p.micro]), [[1, c, '100000000'], [2, b, '50000000'], [3, a, '50000000']]);
  assert.equal((await AFF.payCommissions(env, d, 1_000_000_000n, 'order-1', adjust)).length, 0, 'idempoten');
  const v = await AFF.memberView(env, a);
  assert.deepEqual(v.network, [1, 1, 1]);
  assert.deepEqual(v.earnedMicro, ['0', '0', '50000000']);
  assert.match(v.link, /\?ref=[a-z2-9]{7}$/);
  assert.equal(AFF.simulate({ n1: 10, n2: 5, n3: 5, avgUsd: 100 }).total, 10 * 100 * 0.1 + 50 * 100 * 0.05 + 250 * 100 * 0.05);
});
