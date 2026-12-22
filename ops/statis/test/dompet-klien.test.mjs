import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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
