// Kelima cuplikan AdSense harus membawa nonce CSP (strict-dynamic memblokir skrip tanpa nonce) — temuan 2 Des 2026:
// hanya cuplikan pertama yang ber-nonce sehingga empat akun lain diblokir di setiap halaman.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page } from '../src/html.js';
import { ADSENSE_ACCOUNTS } from '../src/adsense.js';

test('semua cuplikan AdSense membawa nonce halaman', () => {
  const h = page({ lang: 'id', base: 'https://axto.io', n: 'NONCE123', page: 'home', title: 'x', body: '<p>x</p>' });
  const skrip = h.match(/<script[^>]*adsbygoogle\.js[^>]*>/g) ?? [];
  assert.equal(skrip.length, ADSENSE_ACCOUNTS.length);
  for (const s of skrip) assert.match(s, /nonce="NONCE123"/);
});
