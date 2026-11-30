// Staking koin AXTO (pemilik, 24 Nov 2026): aturan hadiah berlaku kelipatan, hadiah 1/1 diundi acak & langsung tampil,
// koin terkunci sampai kontrak selesai, hadiah dikirim tanpa gas oleh wallet toko, staking ditutup saat rilis DEX.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/stake.js';
import * as C from '../src/coin.js';
import { stakeRewards, stakeTier, REWARD_TIERS, poolIds, stakeMetadata, stakeContractMetadata, stakeDesign, STAKE_ORDER } from '../../engine/src/stake.js';

function fakeR2() {
  const m = new Map();
  let n = 0;
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { etag: o.etag, json: async () => JSON.parse(o.body), body: o.body } : null; },
    async put(k, body, opt = {}) {
      const cur = m.get(k);
      if (opt.onlyIf?.etagDoesNotMatch === '*' && cur) return null;
      if (opt.onlyIf?.etagMatches && (!cur || cur.etag !== opt.onlyIf.etagMatches)) return null;
      m.set(k, { body: typeof body === 'string' ? body : String(body), etag: `e${++n}`, meta: opt.customMetadata });
      return { etag: `e${n}` };
    },
    async delete(k) { m.delete(k); },
    async list({ prefix, cursor, limit = 1000 }) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) : 0;
      return { objects: keys.slice(start, start + limit).map((k) => ({ key: k, customMetadata: m.get(k).meta })), truncated: start + limit < keys.length, cursor: String(start + limit) };
    },
  };
}
const W = '0x' + 'ab'.repeat(20);
const PAYOUT = '0x' + 'cd'.repeat(20);
const MICRO = C.MICRO;
const envWith = async (coins, cfg = { stakeVisible: true }) => {
  const env = { STORE: fakeR2() };
  if (cfg) await env.STORE.put('cfg/coin.json', JSON.stringify({ priceCents: 1000, ...cfg }));
  if (coins) await C.adjust(env, W, BigInt(coins) * MICRO, { ev: 'test' });
  return env;
};
const T0 = Date.UTC(2026, 10, 25, 3, 0);

test('aturan pemilik: per 1 AXTO 3/8/20 Classic; bonus 12 bulan berlaku kelipatan (10 → 3 Rare … 10.000 → 4.000 Rare, 1.000 Epic, 500 Masterpiece)', () => {
  assert.deepEqual(stakeRewards(1, 3), { classic: 3, rare: 0, epic: 0, masterpiece: 0 });
  assert.deepEqual(stakeRewards(1, 6), { classic: 8, rare: 0, epic: 0, masterpiece: 0 });
  assert.deepEqual(stakeRewards(1, 12), { classic: 20, rare: 0, epic: 0, masterpiece: 0 });
  assert.deepEqual(stakeRewards(10, 12), { classic: 200, rare: 3, epic: 0, masterpiece: 0 });
  assert.deepEqual(stakeRewards(10, 6), { classic: 80, rare: 0, epic: 0, masterpiece: 0 }, 'bonus hanya untuk 1 tahun penuh');
  assert.deepEqual(stakeRewards(100, 12), { classic: 2000, rare: 40, epic: 0, masterpiece: 0 });
  assert.deepEqual(stakeRewards(1000, 12), { classic: 20000, rare: 400, epic: 100, masterpiece: 50 });
  assert.deepEqual(stakeRewards(10000, 12), { classic: 200000, rare: 4000, epic: 1000, masterpiece: 500 });
  assert.deepEqual(stakeRewards(20000, 12), { classic: 400000, rare: 8000, epic: 2000, masterpiece: 1000 }, 'kelipatan');
  assert.deepEqual(stakeRewards(1234, 12), { classic: 24680, rare: 400 + 80 + 9, epic: 100, masterpiece: 50 }, '1.000 + 2×100 + 3×10');
  assert.equal(stakeRewards(0, 12), null);
  assert.equal(stakeRewards(5, 4), null);
});

test('koleksi staking: 1/1, Qur\'an & hadits lebih dulu, metadata OS-ST tanpa harga, galeri OpenSea mempromosikan koin', () => {
  assert.deepEqual(STAKE_ORDER, ['st-quran', 'st-hadith', 'st-stamp']);
  assert.deepEqual(stakeDesign(1), { key: 'st-quran', id: 1 });
  assert.deepEqual(stakeDesign(5), { key: 'st-hadith', id: 2 });
  assert.deepEqual(stakeDesign(6), { key: 'st-stamp', id: 2 });
  const m = stakeMetadata(1);
  assert.match(m.name, /^OS-ST-1 · AXTO Staking — Quran /);
  assert.ok(!m.attributes.some((a) => a.trait_type === 'Price (USD)'), 'hadiah tidak dijual');
  assert.equal(m.attributes.find((a) => a.trait_type === 'Edition Size').value, 1);
  assert.equal(m.image, 'https://axto.io/img/stake/1.svg');
  const c = stakeContractMetadata();
  assert.match(c.description, /not for sale while staking is open/);
  assert.match(c.description, /20,000,000 presale coins are sold/);
  assert.doesNotMatch(c.description, /365/);
  assert.match(c.description, /Mulai dari \$1/);
  assert.match(c.description, /dirilis ke DEX/);
});

test('kunci (1 Des 2026): hadiah KOIN 10% per bulan, dicadangkan dari kolam hadiah; koin pokok terkunci', async () => {
  const env = await envWith(300);
  const q = await S.quote(env, { coins: 100, months: 12 });
  assert.deepEqual(q.reward, { persen: 10, perBulan: 10, bulan: 12, total: 120 });
  const a = await S.lock(env, W, { coins: 100, months: 12, agree: true, agreementV: S.STAKE_AGREEMENT_V }, T0);
  assert.equal(a.ok, true);
  assert.deepEqual({ ...a.stake.hadiah }, { persen: 10, perBulan: 10, total: 120, terkumpul: 0, terkumpulKoin: 0, bulan: 12 });
  assert.equal((await C.account(env, W)).micro, String(200n * MICRO), '100 AXTO terkunci');
  assert.equal(JSON.parse(env.STORE.m.get('stake/kolam.json').body).reservedMicro, String(120n * MICRO), 'hadiah dicadangkan');
  assert.equal([...env.STORE.m.keys()].filter((k) => k.startsWith('stake/bayar/')).length, 12, 'jadwal 12 pembayaran bulanan');
  const posA = JSON.parse(env.STORE.m.get(`stake/pos/${a.stake.id}.json`).body);
  assert.equal(new Date(posA.end).toISOString().slice(0, 10), '2027-11-25');
  // kolam habis → staking baru ditolak, koin tidak hilang
  await env.STORE.put('cfg/coin.json', JSON.stringify({ priceCents: 1000, stakeVisible: true, stakeRewardPool: 150 }));
  assert.equal((await S.lock(env, W, { coins: 100, months: 6, agree: true, agreementV: S.STAKE_AGREEMENT_V }, T0 + 1)).error, 'pool'); // 120 + 60 > 150
  assert.equal((await C.account(env, W)).micro, String(200n * MICRO));
  // perjanjian lama (hadiah NFT) tidak diterima untuk staking baru
  assert.equal((await S.lock(env, W, { coins: 1, months: 3, agree: true, agreementV: '2026-11-24.1' }, T0 + 2)).error, 'agreement');
});

test('penolakan: saldo kurang, lama kunci salah, tanpa persetujuan; staking ditutup saat rilis DEX', async () => {
  const env = await envWith(5);
  const base = { months: 3, payout: PAYOUT, agree: true, agreementV: S.STAKE_AGREEMENT_V };
  assert.equal((await S.lock(env, W, { ...base, coins: 6 })).error, 'balance');
  assert.equal((await S.lock(env, W, { ...base, coins: 1, months: 4 })).error, 'months');
  assert.equal((await S.lock(env, W, { ...base, coins: 1, agree: false })).error, 'agreement');
  assert.equal((await C.account(env, W)).micro, String(5n * MICRO), 'tidak ada koin yang hilang');
  // pemilik: „Staking stop saat release dex"
  await env.STORE.put('cfg/coin.json', JSON.stringify({ priceCents: 1000, stakeVisible: true, dexReleased: true }));
  assert.equal((await S.lock(env, W, { ...base, coins: 1 })).error, 'closed');
  assert.equal((await S.quote(env, { coins: 1, months: 12 })).error, 'closed');
  assert.equal((await S.memberView(env, W)).open, false);
});

test('hadiah 10%/bulan terkumpul tiap bulan (sekali saja); masa selesai sebelum DEX → menunggu DEX; cair pokok + hadiah setelah DEX', async () => {
  const env = await envWith(10);
  const r = await S.lock(env, W, { coins: 10, months: 3, agree: true, agreementV: S.STAKE_AGREEMENT_V }, T0);
  assert.equal(r.ok, true);
  assert.equal((await C.account(env, W)).micro, '0');
  await S.processDue(env, T0 + 20 * 86_400_000);
  assert.equal((await S.memberView(env, W)).stakes[0].hadiah.terkumpul, 0, 'belum genap sebulan');
  const bulan1 = Date.UTC(2026, 11, 25, 3, 0);
  await S.processDue(env, bulan1);
  await S.processDue(env, bulan1 + 5000);
  let v = await S.memberView(env, W);
  assert.equal(v.stakes[0].hadiah.terkumpul, 1, 'bulan 1 tercatat sekali');
  assert.equal(v.stakes[0].hadiah.terkumpulKoin, 1, '10% × 10 = 1 AXTO terkumpul');
  assert.equal((await C.account(env, W)).micro, '0', 'hadiah belum bisa dipakai sebelum DEX');
  const selesai = Date.UTC(2027, 1, 25, 3, 0);
  assert.equal(await S.processDue(env, selesai), 0, 'masa selesai tapi belum DEX → tidak cair');
  v = await S.memberView(env, W);
  assert.equal(v.stakes[0].status, 'menunggu_dex');
  assert.equal(v.stakes[0].hadiah.terkumpul, 3);
  assert.equal((await C.account(env, W)).micro, '0');
  // koin masuk DEX → cair: pokok 10 + hadiah 3 = 13 AXTO, sekali saja
  await env.STORE.put('cfg/coin.json', JSON.stringify({ priceCents: 1000, stakeVisible: true, dexReleased: true }));
  assert.equal(await S.processDue(env, selesai + 60_000), 1);
  assert.equal((await C.account(env, W)).micro, String(13n * MICRO));
  assert.equal(await S.processDue(env, selesai + 120_000), 0, 'tidak cair dua kali');
  assert.equal((await C.account(env, W)).micro, String(13n * MICRO));
  v = await S.memberView(env, W);
  assert.equal(v.stakes[0].status, 'done');
  assert.equal(v.dex, true);
  const adm = await S.adminView(env);
  assert.equal(adm.kolam.dicairkan, 3);
  assert.equal(adm.kolam.terkumpul, 3);
  assert.equal((await S.pendingSends(env)).length, 0, 'tidak ada NFT hadiah');
});

test('koin: pembelian minimal $1 (batas jaringan per mata uang dihormati), perjanjian tanpa nama mitra pembayaran, peringatan jual kembali', () => {
  assert.equal(C.LIMITS.minBuyUsd, 1);
  for (const l of ['id', 'en']) {
    const all = [...C.AGREEMENT[l], C.AGREEMENT_WARN[l].title, ...C.AGREEMENT_WARN[l].items].join(' ');
    assert.doesNotMatch(all, /nowpayments/i, 'rahasia perusahaan');
    assert.match(C.AGREEMENT[l][0], /investasi|investment/);
  }
  assert.match(C.AGREEMENT_WARN.id.title, /berharap/);
  assert.match(C.AGREEMENT_WARN.id.items[1], /50%/);
});

test('pemilik: „Pastikan tidak ada karya yg sama" — desain staking tidak pernah sama dengan karya publik atau staking lain', async () => {
  const { dna, radicesOf } = await import('../../engine/src/dna.js');
  const { permute, unpermute, product, collection } = await import('../../engine/src/core.js');
  const { stakeDna } = await import('../../engine/src/stake.js');
  const comboOf = (digits, radices) => digits.reduce((acc, x, i) => acc * radices[i] + x, 0);
  // Qur'an & hadits: untuk ayat/hadits yang sama, gaya staking ≠ semua gaya publik (permutasi publik yang sama, nomor sesudahnya)
  for (const [key, pubKey, saltOf] of [['st-quran', 'quran', (u) => `axto/quran/v1:style:ayah:${u}`], ['st-hadith', 'hadith', (u) => `axto/hadith/v1:style:${u}`]]) {
    const R = radicesOf(key);
    assert.deepEqual(R, radicesOf(pubKey), `${key}: ruang sifat sama dengan publik (tanpa Finish)`);
    for (const id of [1, 2, 6236, 6237, 38_145, 999_999, 3_333_334]) {
      const d = dna(key, id);
      const combo = comboOf(d.digits, R);
      const v = unpermute(combo, product(R), saltOf(d.series.unit));
      assert.equal(v, d.series.variant);
      assert.ok(v >= d.series.variants, `${key} #${id}: gaya ${v} termasuk jatah publik (0..${d.series.variants - 1})`);
      assert.notEqual(permute(0, product(R), saltOf(d.series.unit)), combo);
    }
  }
  // prangko: nomor kombinasi di permutasi publik selalu ≥ 10 jt (jatah publik 0..10 jt − 1)
  const R = radicesOf('stamp');
  for (const id of [1, 2, 500_000, 3_333_334]) {
    const d = dna('st-stamp', id);
    assert.ok(unpermute(comboOf(d.digits, R), product(R), 'axto/stamp/v1:combo') >= collection('stamp').max, `st-stamp #${id}`);
  }
  // tidak ada dua token staking yang sama
  const seen = new Set();
  for (let t = 1; t <= 30_000; t += 1) {
    const d = stakeDna(t);
    const k = `${d.kind}:${d.series?.unit ?? ''}:${d.digits.join('.')}`;
    assert.ok(!seen.has(k), `token staking ${t} kembar`);
    seen.add(k);
  }
});

test('100 juta karya 1/1 baru: tidak pernah sama dengan karya publik, hadiah staking, atau sesamanya', async () => {
  const { dna, radicesOf } = await import('../../engine/src/dna.js');
  const { unpermute, product, collection, STAKE_RESERVED } = await import('../../engine/src/core.js');
  const { STAKE_MAX, STAKE_ORDER, stakeDna } = await import('../../engine/src/stake.js');
  const { tokenInfo } = await import('../../engine/src/opensea.js');
  assert.ok(Math.ceil(STAKE_MAX / STAKE_ORDER.length) <= STAKE_RESERVED, 'cadangan staking cukup untuk seluruh kontrak staking');
  const comboOf = (digits, radices) => digits.reduce((acc, x, i) => acc * radices[i] + x, 0);
  // Qur'an & hadits: nomor gaya di permutasi publik ayat/hadits itu sesudah publik DAN sesudah cadangan staking
  for (const [key, saltOf, units] of [['one-quran', (u) => `axto/quran/v1:style:ayah:${u}`, 6236], ['one-quran-2', (u) => `axto/quran/v1:style:ayah:${u}`, 6236], ['one-quran-3', (u) => `axto/quran/v1:style:ayah:${u}`, 6236], ['one-hadith', (u) => `axto/hadith/v1:style:${u}`, 38_144], ['one-hadith-2', (u) => `axto/hadith/v1:style:${u}`, 38_144], ['one-hadith-3', (u) => `axto/hadith/v1:style:${u}`, 38_144]]) {
    const R = radicesOf(key);
    for (const id of [1, 2, 6236, 1_000_000, collection(key).max]) {
      const d = dna(key, id);
      const v = unpermute(comboOf(d.digits, R), product(R), saltOf(d.series.unit));
      assert.equal(v, d.series.variant);
      assert.ok(v - d.series.variants >= Math.floor(STAKE_RESERVED / units), `${key} #${id} masuk wilayah publik/staking`);
    }
  }
  const R = radicesOf('stamp');
  for (const key of ['one-stamp', 'one-stamp-2', 'one-stamp-3']) for (const id of [1, collection(key).max]) assert.ok(unpermute(comboOf(dna(key, id).digits, R), product(R), 'axto/stamp/v1:combo') >= collection('stamp').max + STAKE_RESERVED);
  // bagian II melanjutkan nomor desain bagian I (satu urutan): karya 1 bagian II = nomor sesudah karya terakhir bagian I
  assert.equal(unpermute(comboOf(dna('one-stamp-2', 1).digits, R), product(R), 'axto/stamp/v1:combo'), unpermute(comboOf(dna('one-stamp', collection('one-stamp').max).digits, R), product(R), 'axto/stamp/v1:combo') + 1);
  for (const k of ['quran', 'hadith', 'stamp']) {
    assert.equal(collection(`one-${k}-2`).skip, collection(`one-${k}`).skip + collection(`one-${k}`).max);
    assert.equal(collection(`one-${k}-3`).skip, collection(`one-${k}-2`).skip + collection(`one-${k}-2`).max);
  }
  assert.equal(['one-quran', 'one-quran-2', 'one-hadith', 'one-hadith-2', 'one-stamp', 'one-stamp-2'].reduce((a, k) => a + collection(k).max, 0), 100_000_000);
  assert.equal(['one-quran-3', 'one-hadith-3', 'one-stamp-3'].reduce((a, k) => a + collection(k).max, 0), 50_000_000, 'tambahan 50 jt');
  // sampel silang: 1/1 vs staking vs sesama 1/1
  const seen = new Set();
  const add = (d, label) => { const k = `${d.kind}:${d.series?.unit ?? ''}:${d.digits.join('.')}`; assert.ok(!seen.has(k), `${label} kembar`); seen.add(k); };
  for (let t = 1; t <= 15_000; t += 1) add(stakeDna(t), `staking ${t}`);
  for (const key of ['one-quran', 'one-quran-2', 'one-quran-3', 'one-hadith', 'one-hadith-2', 'one-hadith-3', 'one-stamp', 'one-stamp-2', 'one-stamp-3']) {
    for (let id = 1; id <= 3_000; id += 1) add(dna(key, id), `${key} ${id}`);
    const max = collection(key).max;
    for (let id = max - 2_000 + 1; id <= max; id += 1) add(dna(key, id), `${key} ${id}`);
  }
  // satu edisi, harga tier $10–$10.000
  const i = tokenInfo('one-quran', 42);
  assert.equal(i.supply, 1);
  assert.ok(i.priceUsd >= 10 && i.priceUsd <= 10_000);
  assert.equal(tokenInfo('one-quran', 16_666_668), null);
  assert.equal(tokenInfo('one-quran-2', 16_666_667).supply, 1);
  assert.equal(tokenInfo('one-stamp-2', 16_666_667), null);
});

test('staking TERSEMBUNYI bawaan; admin menampilkan & mengubah persen — kontrak lama tetap persennya sendiri', async () => {
  const env = await envWith(200, null);
  assert.equal((await S.quote(env, { coins: 10, months: 3 })).error, 'hidden');
  assert.equal((await S.lock(env, W, { coins: 10, months: 3, agree: true, agreementV: S.STAKE_AGREEMENT_V })).error, 'hidden');
  assert.equal((await S.memberView(env, W)).visible, false);
  assert.equal((await C.account(env, W)).micro, String(200n * MICRO), 'tidak ada koin yang terpotong');
  await C.setCfg(env, '0xadmin', { priceCents: 1000, dexReleased: false, stakeVisible: true, stakePercent: 5 });
  const q = await S.quote(env, { coins: 100, months: 12 });
  assert.deepEqual(q.reward, { persen: 5, perBulan: 5, bulan: 12, total: 60 });
  const a = await S.lock(env, W, { coins: 100, months: 12, agree: true, agreementV: S.STAKE_AGREEMENT_V }, T0);
  assert.equal(a.stake.hadiah.persen, 5);
  assert.equal(a.stake.hadiah.total, 60);
  await C.setCfg(env, '0xadmin', { priceCents: 1000, dexReleased: false, stakeVisible: true, stakePercent: 12.5 });
  const b = await S.lock(env, W, { coins: 10, months: 3, agree: true, agreementV: S.STAKE_AGREEMENT_V }, T0 + 1);
  assert.equal(b.stake.hadiah.perBulan, 1.25);
  const v = await S.memberView(env, W);
  assert.equal(v.stakes.find((x) => x.id === a.stake.id).hadiah.persen, 5, 'persen kontrak lama tidak berubah');
  assert.equal(v.persen, 12.5);
  // admin menyembunyikan lagi: pintu staking baru tertutup, kontrak berjalan tetap tampil di Portal member
  await C.setCfg(env, '0xadmin', { priceCents: 1000, dexReleased: false, stakeVisible: false });
  assert.equal((await S.lock(env, W, { coins: 1, months: 3, agree: true, agreementV: S.STAKE_AGREEMENT_V })).error, 'hidden');
  assert.equal((await S.memberView(env, W)).stakes.length, 2);
  assert.equal((await C.coinCfg(env)).stakePercent, 12.5, 'persen tersimpan walau disembunyikan');
});
