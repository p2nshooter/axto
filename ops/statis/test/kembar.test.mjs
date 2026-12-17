// axto.my.id, the twin of axto.io (ops/statis/kembar.mjs): the domain swaps in text and SEO, the works keep every byte
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { diubah, kembar, penukar } from '../kembar.mjs';

test('the domain swaps both ways, in every case form, and nowhere inside a longer name', () => {
  const t = penukar('axto.my.id');
  assert.equal(t('<link rel="canonical" href="https://axto.io/en/">'), '<link rel="canonical" href="https://axto.my.id/en/">');
  assert.equal(t('© 2026 axto.io · <a href="https://axto.my.id/">axto.my.id</a>'), '© 2026 axto.my.id · <a href="https://axto.io/">axto.io</a>');
  assert.equal(t('www.axto.io → axto.io.'), 'www.axto.my.id → axto.my.id.');
  assert.equal(t('AXTO.IO · Axto.io'), 'AXTO.MY.ID · Axto.my.id');
  assert.equal(t('{"url":"https:\\/\\/axto.io\\/x"}'), '{"url":"https:\\/\\/axto.my.id\\/x"}');
  for (const tetap of ['maxto.io', 'axto.iox', 'axto-io.pages.dev', '/^https:\\/\\/axto\\.io\\//', 'salam@axto.dev', 'axto.us', 'opensea.io/collection/axto-io-time']) {
    assert.equal(t(tetap), tetap, tetap);
  }
  assert.equal(t(t('axto.io dan axto.my.id')), 'axto.io dan axto.my.id');
  assert.throws(() => penukar('axto.io'));
  assert.throws(() => penukar('bukan domain'));
});

test('only the site text follows the domain; copies of the works stay as they are', () => {
  for (const ya of ['index.html', 'en/about/index.html', 'sitemap.xml', 'robots.txt', 'katalog.json', 'api/token/time/1.json', '_worker.js', '_redirects', '_headers', 'manifest.webmanifest', 'axto.css', 'favicon.svg']) assert.equal(diubah(ya), true, ya);
  for (const tidak of ['media/ab/karya.html', 'thumb/lencana/a.svg', 'potret/m/1.webp', 'instrumen/main/x.html', 'koleksi/a.png', 'al-quran/kanvas/1.svg', 'kitab-hadits/kanvas/2.svg', 'brand/banner.jpg', 'favicon.ico']) assert.equal(diubah(tidak), false, tidak);
});

test('a build of axto.io becomes axto.my.id, canonical and all', () => {
  const d = mkdtempSync(join(tmpdir(), 'kembar-'));
  try {
    const src = join(d, 'src');
    mkdirSync(join(src, 'media'), { recursive: true });
    const beranda = '<html><head><link rel="canonical" href="https://axto.io/"></head><body><p>© 2026 axto.io · <a href="https://axto.my.id/">axto.my.id</a></p></body></html>';
    writeFileSync(join(src, 'index.html'), beranda);
    writeFileSync(join(src, 'sitemap.xml'), '<url><loc>https://axto.io/en/</loc></url>');
    writeFileSync(join(src, 'media', 'karya.html'), '<p>signed axto.io</p>');
    writeFileSync(join(src, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x61, 0x78, 0x74, 0x6f]));
    const { berkas } = kembar(src, join(d, 'out'), 'axto.my.id');
    assert.equal(berkas, 2);
    assert.match(readFileSync(join(d, 'out', 'index.html'), 'utf8'), /canonical" href="https:\/\/axto\.my\.id\/".*© 2026 axto\.my\.id · <a href="https:\/\/axto\.io\/">axto\.io<\/a>/s);
    assert.equal(readFileSync(join(d, 'out', 'sitemap.xml'), 'utf8'), '<url><loc>https://axto.my.id/en/</loc></url>');
    assert.equal(readFileSync(join(d, 'out', 'media', 'karya.html'), 'utf8'), '<p>signed axto.io</p>');
    assert.deepEqual(readFileSync(join(d, 'out', 'logo.png')), readFileSync(join(src, 'logo.png')));
    assert.equal(readFileSync(join(src, 'index.html'), 'utf8'), beranda, 'the axto.io build itself is never changed');
    // a home page whose canonical still names another domain is never published as the twin
    writeFileSync(join(src, 'index.html'), '<link rel="canonical" href="https://contoh.com/">');
    assert.throws(() => kembar(src, join(d, 'out2'), 'axto.my.id'), /canonical/);
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});
