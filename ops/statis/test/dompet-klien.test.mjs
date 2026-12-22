import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// The shared wallet chooser: each wallet app opens the page in its own browser, and every buy button uses the chooser.
globalThis.location = { href: 'https://axto.io/collections/x/1/', origin: 'https://axto.io' };
const { APLIKASI } = await import('../dompet-klien.mjs');
const baca = (f) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), 'utf8');

test('wallet apps: MetaMask, Coinbase/Base, Trust, OKX, Bitget and Phantom open this page', () => {
  const u = 'https://axto.io/collections/x/1/';
  const t = Object.fromEntries(APLIKASI.map((a) => [a.k, a.buka(u)]));
  assert.equal(t.metamask, 'https://link.metamask.io/dapp/axto.io/collections/x/1/');
  assert.equal(t.coinbase, `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(u)}`);
  assert.equal(t.trust, `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(u)}`);
  assert.equal(t.okx, `https://web3.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(u)}`)}`);
  assert.equal(t.bitget, `https://bkcode.vip?action=dapp&url=${encodeURIComponent(u)}`);
  assert.equal(t.phantom, `https://phantom.com/ul/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent('https://axto.io')}`);
  for (const a of APLIKASI) assert.match(a.pasang, /^https:\/\//);
});

test('buy buttons and the member portal use the shared chooser; the build serves /qr.js', () => {
  assert.match(baca('beli-klien.mjs'), /pilihDompet\(/);
  assert.doesNotMatch(baca('beli-klien.mjs'), /metamask\.app\.link/);
  assert.match(baca('akun-klien.mjs'), /APLIKASI\.map/);
  assert.match(baca('museum.mjs'), /qr-klien\.mjs[^\n]+qr\.js/);
});

test('the /aktivasi/ page is built with the shared chooser and the Kas contract list', async () => {
  assert.match(baca('museum.mjs'), /aktivasi-klien\.mjs[^\n]+aktivasi\.js/);
  assert.match(baca('aktivasi/index.html'), /noindex/);
  assert.match(baca('aktivasi-klien.mjs'), /pilihDompet\(/);
  const { ethers } = createRequire(new URL('../../../worker/package.json', import.meta.url))('ethers');
  const { rencana } = await import('../aktivasi-inti.mjs');
  // a fake chain: nothing done yet, partner 1 not linked to the Kas
  const kas = '0x28EF28D982acA563a1939d02ed66e3226B8a548C';
  const peran = { '0x117803e3': '0x' + '1'.repeat(40), '0x422fdbea': '0x' + '2'.repeat(40), '0xcf1cdecd': '0x' + '3'.repeat(40) };
  const g = '0xCc9B884C1988684D708f60f86e1462FD74df9a12';
  const m = '0xe0136CaAFBA101abAE1f0734f3cDe9d013e2777A';
  const word = (a) => '0x' + a.replace(/^0x/, '').padStart(64, '0');
  const baca2 = async (xs) => xs.map(([to, data]) => {
    if (peran[data]) return word(peran[data]);
    if (data.startsWith('0x5d37d15a')) return word(to.toLowerCase() === g.toLowerCase() ? kas : '0x0');
    return word('0x0');
  });
  const r = await rencana(baca2, { kas, kontrak: [['AXATELIER', g], ['NFT Partner 1', m]] });
  const i = new ethers.Interface(['function daftarGaleri(address)', 'function setApprovalForAll(address,bool)', 'function approve(address,uint256)']);
  assert.deepEqual(r.langkah.OWNER.map((l) => [l.to, l.data]), [[kas, i.encodeFunctionData('daftarGaleri', [g])]]);
  assert.deepEqual(r.langkah.MUSEUM.map((l) => [l.to, l.data]), [[g, i.encodeFunctionData('setApprovalForAll', [kas, true])]]);
  assert.deepEqual(r.langkah.BUYBACK.map((l) => l.data), [i.encodeFunctionData('approve', [kas, ethers.MaxUint256]), i.encodeFunctionData('approve', [kas, ethers.MaxUint256])]);
  assert.equal(r.peran.OWNER, '0x' + '1'.repeat(40));
  assert.ok(r.baris[1].tunda);
});

test('the temporary one-wallet links /aktivasi/owner/ and /aktivasi/buyback/ are built from satu.html and leave once done', () => {
  const m = baca('museum.mjs');
  assert.match(m, /aktivasi', 'satu\.html'/);
  assert.match(m, /\['OWNER', 'owner'/);
  assert.match(m, /\['BUYBACK', 'buyback'/);
  assert.match(m, /link sementara tidak dibuat/);
  const h = baca('aktivasi/satu.html');
  assert.match(h, /noindex/);
  assert.match(h, /data-peran="__PERAN__"/);
  assert.match(h, /aktivasi\.js\?v=__HASH__/);
  assert.doesNotMatch(h, /0x[0-9a-fA-F]{40}/);
  const k = baca('aktivasi-klien.mjs');
  assert.match(k, /document\.body\.dataset\.peran/);
  assert.match(k, /APLIKASI\.map/);
  assert.match(baca('aktivasi/index.html'), /href="\/aktivasi\/owner\/"[^]*href="\/aktivasi\/buyback\/"/);
});

