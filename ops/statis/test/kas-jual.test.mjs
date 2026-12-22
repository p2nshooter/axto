// Buying a Kas work on axto.io: the signed price quote (/api/kas/kutipan) and the buy button's calldata.
// The expected digest, signature and calldata were checked against ethers v6 (TypedDataEncoder, Wallet.signTypedData,
// Interface.encodeFunctionData) for the same key and quote.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { intisari, tandaiKutipan, alamatKunci, kunciPenanda, kutipanKas, persenBuyback, hargaEth, RPC } from '../kas-jual.mjs';
import { dataBeli, dataApprove, alasanGalat, jumlah } from '../beli-kas-klien.mjs';

const muat = createRequire(new URL('../../../worker/package.json', import.meta.url));
const kripto = { secp256k1: muat('@noble/curves/secp256k1').secp256k1, keccak_256: muat('@noble/hashes/sha3').keccak_256 };
const baca = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const hex = (b) => Buffer.from(b).toString('hex');

const KUNCI = `0x${'11'.repeat(32)}`;
const KAS = `0x${'22'.repeat(20)}`;
const CONTOH = { pembeli: `0x${'33'.repeat(20)}`, galeri: `0x${'44'.repeat(20)}`, nomor: 42n, harga: 250000n * 10n ** 6n, eth: false, g: 6000, v: 1000, gift: false, batas: 1893456000n, nonce: 123456789n };

test('the quote is the EIP-712 Kutipan of the Kas v3, signed as the Kas recovers it', () => {
  assert.equal(`0x${hex(intisari(CONTOH, KAS, kripto))}`, '0x9e1880c1bdf723fb8f575ea4b673dcbcaf0e457562f36c9316d9f8686e36b650');
  assert.equal(tandaiKutipan(CONTOH, KAS, KUNCI, kripto), '0x3b0e8f5374c37f800b41ca8ccdb2eb2deb07241e3f9aca596701888b092350fd150127dd5dc7646fc4c3e8013366f470722f693216244a9beb2206e453e4bdee1b');
  assert.equal(alamatKunci(KUNCI, kripto), '0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a');
  // the signer key is derived from the deployer key exactly as contracts/scripts/terbit-nft.mjs does
  assert.match(baca('../../contracts/scripts/terbit-nft.mjs'), /keccak256\(ethers\.concat\(\[kunci, ethers\.toUtf8Bytes\('axto-penanda-kutipan'\)\]\)\)/);
  assert.match(kunciPenanda(KUNCI, kripto), /^0x[0-9a-f]{64}$/);
});

test('the buy button sends Kas.beli(Kutipan, bytes) and an exact USDC approve', () => {
  const tanda = tandaiKutipan(CONTOH, KAS, KUNCI, kripto);
  const d = dataBeli(CONTOH, tanda);
  assert.ok(d.startsWith('0xe238f58d'));
  assert.equal((d.length - 10) / 64, 10 + 1 + 1 + 3); // ten quote fields, the offset, the length, 65 bytes padded to 96
  assert.equal(d.slice(10 + 64 * 10, 10 + 64 * 11), (11 * 32).toString(16).padStart(64, '0'));
  assert.equal(d.slice(10 + 64 * 11, 10 + 64 * 12), (65).toString(16).padStart(64, '0'));
  assert.equal(dataApprove(KAS, 5n), `0x095ea7b3${'22'.repeat(20).padStart(64, '0')}${'5'.padStart(64, '0')}`);
  assert.equal(alasanGalat({ data: '0x3edc92ab' }), 'terjual');
  assert.equal(alasanGalat({ error: { data: { originalError: { data: '0x047577db' } } } }), 'belum-buka');
  assert.equal(jumlah(1_500_000n, false), '1.5 USDC');
  assert.equal(jumlah(10n ** 18n / 4n, true), '0.25 ETH');
});

test('the opening promotion follows the published terms', () => {
  assert.equal(persenBuyback(99_999), 5000);
  assert.equal(persenBuyback(100_000), 5500);
  assert.equal(persenBuyback(250_000), 6000);
  assert.equal(persenBuyback(500_000), 6500);
  assert.equal(persenBuyback(50_000_000), 6500);
  assert.equal(persenBuyback(1_000_000, Date.UTC(2031, 0, 1)), 5000);
});

function lingkungan(extra = {}) {
  const daftar = { kas: KAS, karya: { 'salon/aurora/7': [`0x${'44'.repeat(20)}`, 7, 250000], 'salon/aurora/8': [`0x${'44'.repeat(20)}`, 8, 20000] } };
  const voucher = { 'voucher/HEMAT10.json': { kode: 'HEMAT10', persen: 10, aktif: true }, 'voucher/SETENGAH.json': { kode: 'SETENGAH', persen: 50, aktif: true }, 'voucher/LAMA.json': { kode: 'LAMA', persen: 10, aktif: true, sampai: Date.UTC(2020, 0, 1) } };
  return {
    KAS_PENANDA: KUNCI,
    ASSETS: { fetch: async (r) => (new URL(r.url).pathname === '/kas-jual.json' ? new Response(JSON.stringify(daftar)) : new Response('', { status: 404 })) },
    ANGGOTA: { get: async (k) => (voucher[k] ? { json: async () => voucher[k] } : null) },
    ...extra,
  };
}
const minta = (b, ip = '1.1.1.1') => new Request('https://axto.io/api/kas/kutipan', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(b) });
const SEKARANG = Date.UTC(2026, 11, 22, 12);
const alat = { kripto, sekarang: SEKARANG, hargaEth: async () => [3000n * 10n ** 8n, SEKARANG / 1000 - 60] };
const PEMBELI = `0x${'55'.repeat(20)}`;

test('a quote in USDC: first price × 1e6, promotion tier, a signature the Kas accepts', async () => {
  const r = await kutipanKas(minta({ karya: 'salon/aurora/7', pembeli: PEMBELI, mata: 'usdc' }, '2.2.2.1'), lingkungan(), alat);
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.kas, KAS);
  assert.equal(j.kutipan.harga, String(250000n * 10n ** 6n));
  assert.equal(j.kutipan.g, 6000);
  assert.equal(j.kutipan.v, 0);
  assert.equal(j.kutipan.eth, false);
  assert.equal(j.kutipan.nomor, '7');
  assert.equal(Number(j.kutipan.batas), SEKARANG / 1000 + 1200);
  assert.equal(j.dibayar, j.kutipan.harga);
  const k = { ...j.kutipan, nomor: BigInt(j.kutipan.nomor), harga: BigInt(j.kutipan.harga), batas: BigInt(j.kutipan.batas), nonce: BigInt(j.kutipan.nonce) };
  const sig = j.tanda.slice(2);
  const pub = kripto.secp256k1.Signature.fromCompact(sig.slice(0, 128)).addRecoveryBit(parseInt(sig.slice(128), 16) - 27).recoverPublicKey(intisari(k, KAS, kripto)).toRawBytes(false);
  assert.equal(`0x${hex(kripto.keccak_256(pub.slice(1))).slice(-40)}`, alamatKunci(KUNCI, kripto));
});

test('a quote in ETH follows the ETH/USD price, rounded up; vouchers are capped so the payment covers the reserve', async () => {
  const r = await kutipanKas(minta({ karya: 'salon/aurora/8', pembeli: PEMBELI, mata: 'eth', voucher: 'hemat10' }, '2.2.2.2'), lingkungan(), alat);
  const j = await r.json();
  assert.equal(j.kutipan.eth, true);
  const wei = (20000n * 10n ** 26n + 3000n * 10n ** 8n - 1n) / (3000n * 10n ** 8n);
  assert.equal(j.kutipan.harga, String(wei));
  assert.equal(j.kutipan.g, 5000);
  assert.equal(j.kutipan.v, 1000);
  assert.equal(j.dibayar, String((wei * 9000n) / 10000n));
  const s = await (await kutipanKas(minta({ karya: 'salon/aurora/7', pembeli: PEMBELI, mata: 'usdc', voucher: 'SETENGAH' }, '2.2.2.3'), lingkungan(), alat)).json();
  assert.equal(s.kutipan.v, 10000 - 6000 + 350); // 50 % asked, capped at 1 − (g − fee)
});

test('refusals: closed Kas, bad buyer, unknown work, expired voucher, stale ETH price, too many requests', async () => {
  const alasan = async (b, env, ip, a = alat) => { const r = await kutipanKas(minta(b, ip), env, a); return [r.status, (await r.json()).alasan]; };
  const b = { karya: 'salon/aurora/7', pembeli: PEMBELI, mata: 'usdc' };
  assert.deepEqual(await alasan(b, lingkungan({ KAS_PENANDA: '' }), '3.3.3.1'), [503, 'kas-tutup']);
  assert.deepEqual(await alasan({ ...b, pembeli: '0x123' }, lingkungan(), '3.3.3.2'), [400, 'pembeli']);
  assert.deepEqual(await alasan({ ...b, karya: 'salon/aurora/99' }, lingkungan(), '3.3.3.3'), [404, 'karya']);
  assert.deepEqual(await alasan({ ...b, karya: '../kas' }, lingkungan(), '3.3.3.4'), [400, 'karya']);
  assert.deepEqual(await alasan({ ...b, voucher: 'LAMA' }, lingkungan(), '3.3.3.5'), [400, 'voucher']);
  assert.deepEqual(await alasan({ ...b, mata: 'eth' }, lingkungan(), '3.3.3.6', { ...alat, hargaEth: async () => [3000n * 10n ** 8n, SEKARANG / 1000 - 5 * 3600] }), [503, 'harga-eth']);
  let terakhir;
  for (let i = 0; i < 13; i += 1) terakhir = await alasan(b, lingkungan(), '3.3.3.9');
  assert.deepEqual(terakhir, [429, 'terlalu-sering']);
});

test('wiring: works listed at build, the route, the button on Salon pages, the secret kept out of logs', () => {
  const s = baca('salon.mjs');
  assert.match(s, /tulisBerkas\('kas-jual\.json'/);
  assert.match(s, /!k\.mitra && k\.rantai\?\.kontrak/);
  assert.match(baca('fungsi.mjs'), /url\.pathname === '\/api\/kas\/kutipan'\) \{ try \{ return await kutipanKas\(request, env\)/);
  const situs = baca('situs.mjs');
  assert.match(situs, /KASIR_BUKA && !k\.mitra && k\.rantai\?\.kontrak \? `<div class="beli-kas" data-karya="salon\//);
  assert.match(baca('klien.mjs'), /pasangSemuaKas\(\);/);
  const p = baca('pages.mjs');
  assert.match(p, /KAS_PENANDA: \{ type: 'secret_text', value: penanda \}/);
  assert.match(p, /cocok \? kunci : null/);
  // the signer's logs print fixed words only: never the key, the deployer key or a value derived from them
  const fn = p.slice(p.indexOf('async function penandaKas'), p.indexOf('function konfig('));
  const log = fn.match(/console\.log\([^;]*\);/g) ?? [];
  assert.ok(log.length >= 2);
  for (const l of log) assert.doesNotMatch(l, /\$\{[^}]*\b(kunci|mentah|penanda|kripto)\b|,\s*(kunci|mentah|penanda)\b/);
  const w = baca('../../.github/workflows/axto-statis.yml');
  assert.equal((w.match(/GAS_WALLET_PRIVATE_KEY: \$\{\{ secrets\.GAS_WALLET_PRIVATE_KEY \}\}/g) || []).length, 2);
  assert.equal(JSON.parse(baca('kas.json')).aktif, true);
});

test('ETH price: every node asked at once, the first sound answer wins, kept for a minute per list; a hanging node is cut off', async () => {
  const kata = (n) => BigInt(n).toString(16).padStart(64, '0');
  const jawaban = (harga, waktu) => ({ json: async () => ({ result: `0x${kata(1)}${kata(harga)}${kata(0)}${kata(waktu)}${kata(1)}` }) });
  const harga = 3100n * 10n ** 8n;
  const daftar = ['https://a.test', 'https://b.test', 'https://c.test'];
  let n = 0;
  const ambil = async (u, init) => {
    n += 1;
    assert.ok(init.signal, 'every call has a time limit');
    if (u === 'https://a.test') throw new Error('ditolak');
    if (u === 'https://b.test') return { json: async () => ({ error: { message: 'batas' } }) };
    return jawaban(harga, 1_800_000_000);
  };
  assert.deepEqual(await hargaEth(daftar, ambil, { sekarang: 1_000 }), [harga, 1_800_000_000]);
  assert.equal(n, 3, 'all nodes asked together');
  assert.deepEqual(await hargaEth(daftar, ambil, { sekarang: 31_000 }), [harga, 1_800_000_000]);
  assert.equal(n, 3, 'kept for a minute');
  await hargaEth(daftar, ambil, { sekarang: 62_000 });
  assert.equal(n, 6, 'asked again after a minute');
  assert.equal(await hargaEth(['https://a.test', 'https://b.test'], ambil), null, 'no sound answer: null');
  const macet = (u, init) => new Promise((_, gagal) => init.signal.addEventListener('abort', () => gagal(new Error('habis'))));
  const mulai = Date.now();
  const jaga = setInterval(() => {}, 20); // AbortSignal.timeout does not keep Node's event loop alive on its own
  try { assert.equal(await hargaEth(['https://x.test'], macet, { batasMs: 50 }), null); } finally { clearInterval(jaga); }
  assert.ok(Date.now() - mulai < 2_000);
  assert.ok(RPC.length >= 4 && RPC.every((u) => u.startsWith('https://')), 'several free public nodes');
});
