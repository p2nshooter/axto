/** Model portraits: only a consenting model's uploaded portrait is served, and the Portrait NFT image carries the face. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { jawab } from '../fungsi.mjs';

const PUBLIK = fileURLToPath(new URL('../../../worker/public', import.meta.url));
// a minimal valid-looking WebP (RIFF … WEBP) stands in for the portrait
const webp = new Uint8Array([82, 73, 70, 70, 36, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 32, ...new Array(32).fill(0)]);
const simpan = new Map([['potret/luaja-1/p1.webp', webp], ['potret/luaja-1/p2.webp', webp], ['potret/luaja-1/p3.webp', webp], ['potret/luaja-1/p4.webp', webp], ['potret/luaja-1/p5.webp', webp]]);
const env = {
  ASSETS: { async fetch(req) { try { return new Response(await readFile(PUBLIK + new URL(req.url).pathname)); } catch { return new Response('x', { status: 404 }); } } },
  ANGGOTA: { async get(k) { const b = simpan.get(k); return b ? { arrayBuffer: async () => b.buffer.slice(0) } : null; } },
};
const minta = (p) => jawab(new Request(`https://axto.io${p}`), env);

test('potret: hanya model yang dikenal dan berkas pose yang sah', async () => {
  const r = await minta('/potret/luaja-1/p1.webp');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/webp');
  assert.equal((await minta('/potret/orang-lain/p1.webp')).status, 404);
  assert.equal((await minta('/potret/luaja-1/p9.webp')).status, 404);
});

test('gambar NFT Potret memuat wajah bila potretnya ada', async () => {
  let ada = 0;
  for (let id = 1; id <= 40 && !ada; id++) {
    const r = await minta(`/img/model/${id}.svg`);
    assert.equal(r.status, 200);
    if ((await r.text()).includes('data:image/webp;base64,')) ada += 1;
  }
  assert.ok(ada, 'at least one model work of luaja-1 shows the face');
});

test('potret: salinan statis dipakai bila bucket kosong (jatah fungsi habis atau belum diunggah ulang)', async () => {
  const statis = {
    ASSETS: { async fetch(req) { return new URL(req.url).pathname === '/potret/model-2/p1.webp' ? new Response(webp, { headers: { 'content-type': 'image/webp' } }) : new Response('x', { status: 404, headers: { 'content-type': 'text/html' } }); } },
    ANGGOTA: { async get() { return null; } },
  };
  const r = await jawab(new Request('https://axto.io/potret/model-2/p1.webp'), statis);
  assert.equal(r.status, 200);
  assert.equal((await jawab(new Request('https://axto.io/potret/model-2/p2.webp'), statis)).status, 404);
});
