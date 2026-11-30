import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rapikanGalat, sidik, periksaPatch, kreditHabis, mintaPerbaikan, pilihBerkas, paketUntuk, normal, MODEL, IZIN } from '../perbaikan-ai.mjs';

const LOG = `[opensea-list.yml] 2026-11-30T05:42:25.4527443Z   galat: quran#…: Server Error: Validation error: Listings at this price are not allowed. Received 0.04
[opensea-list.yml] 2026-11-30T05:42:25.4529529Z   galat: model#…: Server Error: Validation error: Listings at this price are not allowed. Received 0.04
[opensea-list.yml] (node:41077) [DEP0040] DeprecationWarning: The \`punycode\` module is deprecated.
[engine.yml gagal] Error: R2 put failed for key 0xabcdef0123456789 attempt 123456
`;

test('galat dinormalkan, derau dibuang, galat sejenis menyatu', () => {
  const g = rapikanGalat(LOG);
  assert.equal(g.length, 3);
  assert.ok(g.every((x) => !/punycode/.test(x.isi)));
  assert.equal(g.find((x) => x.sumber === 'engine.yml').gagal, true);
  assert.match(normal('Error: key 0xabcdef0123456789 attempt 123456'), /0x… attempt N/);
});

test('sidik sama untuk galat yang sama (API tidak dipanggil ulang), beda untuk galat baru', () => {
  const a = sidik(rapikanGalat(LOG));
  assert.equal(a, sidik(rapikanGalat(LOG.split('\n').reverse().join('\n'))));
  assert.notEqual(a, sidik(rapikanGalat(`${LOG}[gas-relay.yml] Error: nonce too low\n`)));
});

test('patch hanya untuk berkas izin; tes tidak boleh berkurang; rahasia & hapus berkas ditolak', () => {
  const ok = `--- a/market/opensea-list.mjs\n+++ b/market/opensea-list.mjs\n@@ -1 +1 @@\n-const x = 1;\n+const x = 2;\n`;
  assert.deepEqual(periksaPatch(ok), { ok: true, paths: ['market/opensea-list.mjs'] });
  assert.equal(periksaPatch('').ok, false);
  assert.match(periksaPatch(ok.replaceAll('market/opensea-list.mjs', 'contracts/src/AxtoEditions.sol')).alasan, /di luar izin/);
  assert.match(periksaPatch(ok.replaceAll('market/opensea-list.mjs', '../etc/passwd')).alasan, /di luar izin/);
  assert.match(periksaPatch(`--- a/market/test/opensea-list.test.mjs\n+++ b/market/test/opensea-list.test.mjs\n@@ -1 +0,0 @@\n-test('x', () => {});\n`).alasan, /mengurangi tes/);
  assert.match(periksaPatch(`${ok}+const k = 'GAS_WALLET_PRIVATE_KEY';\n`).alasan, /rahasia/);
  assert.match(periksaPatch(`--- a/market/gas-relay.mjs\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n`).alasan, /menghapus berkas/);
  assert.deepEqual(paketUntuk(['market/opensea-list.mjs', 'engine/src/opensea.js', 'market/gas-relay.mjs']), ['market', 'engine']);
});

test('kredit habis dikenali (402 billing, 429 batas belanja) — galat lain tidak', () => {
  assert.equal(kreditHabis({ status: 402, type: 'billing_error' }), true);
  assert.equal(kreditHabis({ status: 429, message: 'Monthly spend limit reached' }), true);
  assert.equal(kreditHabis({ status: 400, message: 'Your credit balance is too low' }), true);
  assert.equal(kreditHabis({ status: 429, message: 'rate_limit_error: too many requests' }), false);
  assert.equal(kreditHabis({ status: 500 }), false);
});

test('berkas dipilih dari peta sumber galat, total dibatasi', () => {
  const g = rapikanGalat(LOG);
  const f = pilihBerkas(g, new URL('../../../', import.meta.url).pathname); // akar repo, di mana pun dijalankan
  // berkas terbesar bisa dilewati bila melampaui anggaran 80 KB — yang dipilih tetap dari peta & total dibatasi
  assert.ok(f.length > 0);
  assert.ok(f.every((x) => IZIN.has(x.path)));
  assert.ok(f.some((x) => x.path === 'engine/src/core.js'));
  assert.ok(f.reduce((s, x) => s + x.isi.length, 0) <= 80_000);
});

test('permintaan ke Claude: Fable 5.2, keluaran JSON terstruktur, fallback server; hasil diurai', async () => {
  let req;
  const client = { beta: { messages: { create: async (r) => { req = r; return { model: MODEL, stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 }, content: [{ type: 'text', text: JSON.stringify({ ringkasan: 'ok', temuan: [], patch: '', uji: '-' }) }] }; } } } };
  const r = await mintaPerbaikan(client, rapikanGalat(LOG), [{ path: 'market/opensea-list.mjs', isi: 'x' }]);
  assert.equal(req.model, 'claude-fable-5-2');
  assert.equal(req.output_config.format.type, 'json_schema');
  assert.equal(req.fallbacks, 'default');
  assert.ok(!('thinking' in req) && !('temperature' in req));
  assert.equal(r.hasil.ringkasan, 'ok');
  const tolak = { beta: { messages: { create: async () => ({ model: MODEL, stop_reason: 'refusal', content: [] }) } } };
  assert.equal((await mintaPerbaikan(tolak, [], [])).ditolak, true);
});
