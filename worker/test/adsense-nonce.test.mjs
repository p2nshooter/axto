// AdSense axto.io dibersihkan (pemilik, 7 Des 2026, berkas „Baca ini untuk adsense“): axto.io tidak tercantum, jadi tidak
// boleh ada cuplikan, tag meta, maupun ads.txt sampai pemilik memberi kode baru.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page } from '../src/html.js';
import { ADSENSE_ACCOUNTS, ADS_TXT } from '../src/adsense.js';

test('axto.io tanpa AdSense: tanpa cuplikan, tag meta, maupun ads.txt', () => {
  const h = page({ lang: 'id', base: 'https://axto.io', n: 'NONCE123', page: 'home', title: 'x', body: '<p>x</p>' });
  assert.equal(ADSENSE_ACCOUNTS.length, 0);
  assert.equal(ADS_TXT, '');
  assert.doesNotMatch(h, /adsbygoogle|google-adsense-account|ca-pub-\d{16}/);
});
