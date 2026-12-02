// Berkas NFT dari IPFS (pemilik, 2 Des 2026: „Semua file NFT pindahin ke ipfs, jgn di save di CF“): R2 dulu (karya baru),
// lalu IPFS menurut catatan cfg/ipfs-berkas.json lewat gateway; gateway cadangan bila yang pertama menolak; video tetap
// bisa Range; tanpa catatan → null (tidak pernah menebak alamat).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { berkasNft, ukuranNft, alamatIpfs, lupakanCatatan, GERBANG, KUNCI_CATATAN } from '../src/ipfs-berkas.js';

const CAT = {
  seri: { mahakarya2: { media: 'bafyMEDIA2', asli: 'bafyASLI2', foto: true }, mahakarya6: { media: 'bafyMEDIA6' } },
  berkas: {
    'gpu/time/7.png': ['bafyGPU/time/7.png', 1234],
    'gpu/time/7.mp4': ['bafyGPU/time/7.mp4', 5000],
    'foto/mahakarya2/09-lembar3.jpg': ['bafyLAIN2/09-lembar3.jpg', 99],
  },
};
function r2(isi = {}) {
  const m = new Map(Object.entries(isi));
  const baca = [];
  return {
    baca,
    async get(k) { baca.push(k); if (k === KUNCI_CATATAN) return m.has(k) ? { json: async () => m.get(k) } : null; return m.has(k) ? { body: m.get(k), size: 3, httpMetadata: { contentType: 'image/png' } } : null; },
    async head(k) { return m.has(k) ? { size: 3 } : null; },
  };
}
const env = (isi) => ({ STORE: r2({ [KUNCI_CATATAN]: CAT, ...isi }) });
function gerbang(jawab) {
  const panggil = [];
  const f = async (url, init) => { panggil.push({ url, init }); return jawab(url, init); };
  return { f, panggil };
}
beforeEach(() => lupakanCatatan());

test('berkas yang masih di R2 dibaca dari R2 tanpa menyentuh gateway', async () => {
  const g = gerbang(() => { throw new Error('tidak boleh'); });
  const o = await berkasNft(env({ 'gpu/time/7.png': 'R2' }), 'gpu/time/7.png', { fetch: g.f });
  assert.equal(o.body, 'R2');
  assert.equal(g.panggil.length, 0);
});

test('sudah dipindah: diambil dari IPFS sesuai catatan, cache tepi setahun, jenis dari ekstensi', async () => {
  const g = gerbang(() => new Response('PNG', { status: 200, headers: { 'content-length': '3' } }));
  const o = await berkasNft(env(), 'gpu/time/7.png', { fetch: g.f });
  assert.equal(g.panggil[0].url, `${GERBANG[0]}bafyGPU/time/7.png`);
  assert.equal(g.panggil[0].init.cf.cacheTtl, 31_536_000);
  assert.equal(o.httpMetadata.contentType, 'image/png');
  assert.equal(o.sumber, 'ipfs');
  assert.equal(new TextDecoder().decode(await o.arrayBuffer()), 'PNG');
});

test('aturan seri: foto dari folder media seri, pratinjau dari folder asli; pengecualian tercatat menang', () => {
  assert.equal(alamatIpfs(CAT, 'foto/mahakarya2/01-utama0.jpg'), 'bafyMEDIA2/foto/01-utama0.jpg');
  assert.equal(alamatIpfs(CAT, 'foto/mahakarya2/09-lembar3.jpg'), 'bafyLAIN2/09-lembar3.jpg');
  assert.equal(alamatIpfs(CAT, 'mahakarya2/karya/07.png'), 'bafyASLI2/07.png');
  // seri yang fotonya belum diverifikasi semua (foto != true) tidak dipetakan — tetap dari R2
  assert.equal(alamatIpfs(CAT, 'foto/mahakarya6/01-utama0.jpg'), null);
  assert.equal(alamatIpfs(CAT, 'mahakarya6/karya/01.png'), null);
  assert.equal(alamatIpfs(CAT, 'gpu/stamp/1.png'), null);
  assert.equal(alamatIpfs({}, 'gpu/time/7.png'), null);
});

test('gateway pertama menolak (429) → gateway berikutnya', async () => {
  const g = gerbang((url) => (url.startsWith(GERBANG[0]) ? new Response('sibuk', { status: 429 }) : new Response('OK', { status: 200 })));
  const o = await berkasNft(env(), 'gpu/time/7.png', { fetch: g.f });
  assert.ok(o);
  assert.equal(g.panggil.length, 2);
  assert.ok(g.panggil[1].url.startsWith(GERBANG[1]));
});

test('semua gateway gagal atau tanpa catatan → null (404), tidak menebak', async () => {
  const g = gerbang(() => new Response('x', { status: 504 }));
  assert.equal(await berkasNft(env(), 'gpu/time/7.png', { fetch: g.f }), null);
  assert.equal(g.panggil.length, GERBANG.length);
  assert.equal(await berkasNft(env(), 'gpu/hadith/3.png', { fetch: g.f }), null);
});

test('video dari IPFS: Range diteruskan, ukuran total dari content-range / catatan', async () => {
  const g = gerbang((url, init) => {
    assert.equal(init.headers.range, 'bytes=100-199');
    return new Response('a'.repeat(100), { status: 206, headers: { 'content-range': 'bytes 100-199/5000', 'content-length': '100' } });
  });
  const o = await berkasNft(env(), 'gpu/time/7.mp4', { fetch: g.f, range: { offset: 100, length: 100 } });
  assert.equal(o.size, 5000);
  assert.equal(o.httpMetadata.contentType, 'video/mp4');
  assert.equal(await ukuranNft(env(), 'gpu/time/7.mp4'), 5000);
  assert.equal(await ukuranNft(env({ 'gpu/time/8.mp4': 'R2' }), 'gpu/time/8.mp4'), 3);
  assert.equal(await ukuranNft(env(), 'gpu/time/9.mp4'), 0);
});

test('catatan dibaca sekali lalu dipakai ulang (bukan per permintaan)', async () => {
  const e = env();
  const g = gerbang(() => new Response('OK', { status: 200 }));
  await berkasNft(e, 'gpu/time/7.png', { fetch: g.f });
  await berkasNft(e, 'gpu/time/7.png', { fetch: g.f });
  assert.equal(e.STORE.baca.filter((k) => k === KUNCI_CATATAN).length, 1);
});
