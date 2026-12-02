// Berkas NFT ke IPFS (pemilik, 2 Des 2026: „Semua file NFT pindahin ke ipfs, jgn di save di CF“): salin tidak pernah
// menghapus; hapus hanya berkas yang terbaca utuh di IPFS dan dimulai berkas uji lewat axto.io; uji gagal → berkas uji
// dikembalikan dan tidak ada yang dihapus; seri yang belum lengkap tidak disentuh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jalankan, KUNCI_CATATAN, seriLengkap, urlPublik, alamatIpfs } from '../nft-ke-ipfs.mjs';

const buf = (s) => Buffer.from(s);
function ioTiruan({ r2 = {}, ipfs = {}, worker = null } = {}) {
  const R2 = new Map(Object.entries(r2).map(([k, v]) => [k, typeof v === 'string' ? buf(v) : v]));
  const IPFS = new Map(Object.entries(ipfs).map(([k, v]) => [k, buf(v)])); // "<cid>/<jalur>" → isi
  const dihapus = [];
  const dikembalikan = [];
  let nKel = 0;
  const io = {
    jeda: 1,
    R2, IPFS, dihapus, dikembalikan,
    sekarang: () => '2026-12-02T12:00:00.000Z',
    stempel: () => '20261202T1200',
    async json(k) { return R2.has(k) ? JSON.parse(R2.get(k).toString()) : null; },
    async taruhJson(k, v) { R2.set(k, buf(JSON.stringify(v))); },
    async daftar(p) { return [...R2.keys()].filter((k) => k.startsWith(p)).sort().map((key) => ({ key, size: R2.get(key).length })); },
    async ambil(k) { return R2.get(k) ?? null; },
    async taruh(k, b) { R2.set(k, b); dikembalikan.push(k); },
    async hapus(k) { R2.delete(k); dihapus.push(k); },
    async cekUkuran(daftar) { const ok = {}; for (const o of daftar) if (IPFS.get(o.jalur)?.length === o.size) ok[o.key] = true; return ok; },
    async cekSidik(daftar) { return daftar.filter((o) => !R2.get(o.key)?.equals(IPFS.get(o.jalur) ?? buf(''))).map((o) => o.key); },
    async kelompok(id, berkas) {
      nKel += 1;
      const cid = `bafyK${nKel}`;
      for (const b of berkas) IPFS.set(`${cid}/${b.jalur}`, R2.get(b.key));
      return { id, cid, akun: 1, byte: berkas.reduce((n, b) => n + b.size, 0), berkas };
    },
    // worker axto.io tiruan: R2 dulu, lalu IPFS menurut catatan (aturan yang sama dengan worker)
    async unduhPublik(url) {
      if (worker) return worker(url, io);
      const key = kunciDariUrl(url);
      if (R2.has(key)) return R2.get(key);
      const cat = await io.json(KUNCI_CATATAN);
      const j = alamatIpfs(cat, key);
      return j ? IPFS.get(j) ?? null : null;
    },
  };
  return io;
}
function kunciDariUrl(url) {
  let m = /\/(mahakarya\d*)\/foto\/(.+)$/.exec(url);
  if (m) return `foto/${m[1]}/${m[2]}`;
  m = /\/(mahakarya\d*)\/img\/(\d+)\.png$/.exec(url);
  if (m) return `${m[1]}/karya/${String(m[2]).padStart(2, '0')}.png`;
  m = /\/gpu\/([a-z-]+)\/(\d+)\.png$/.exec(url);
  return m ? `gpu/${m[1]}/${m[2]}.png` : null;
}
const HASIL = { seri: { mahakarya2: { cidMedia: 'bafyMEDIA2', karya: 2 }, mahakarya6: { cidMedia: 'bafyMEDIA6', karya: 1 } } };
const dasar = () => ({
  'cfg/ipfs-hasil.json': JSON.stringify(HASIL),
  'gpu/time/7.png': 'lukisan-7',
  'gpu/time/8.mp4': 'video-8!!',
  'gpu/sig/time/abc.json': '{}',
  'mahakarya2/karya/01.png': 'png-01',
  'mahakarya2/karya/01.json': '{"karya":1}',
  'mahakarya2/indeks.json': '{}',
  'foto/mahakarya2/01-utama0.jpg': 'foto-utama',
  'foto/mahakarya2/01-lembar1.jpg': 'foto-lembar1',
  'mahakarya6/karya/01.png': 'png-6',
  'foto/mahakarya6/01-utama0.jpg': 'foto-6',
});
const ipfsMedia = { 'bafyMEDIA2/foto/01-utama0.jpg': 'foto-utama' }; // lembar1 belum ada di folder media seri

test('seri lengkap saja (karya ≥ jumlah) yang boleh dipindah', () => {
  assert.deepEqual(seriLengkap(HASIL, 2), ['mahakarya2']);
  assert.deepEqual(seriLengkap({}, 50), []);
});

test('salin: mencatat lukisan G-, pratinjau asli, foto (yang belum ada diunggah) — tanpa menghapus apa pun', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  const { cat } = await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  assert.equal(io.dihapus.length, 0);
  assert.deepEqual(Object.keys(cat.berkas).filter((k) => k.startsWith('gpu/')).sort(), ['gpu/time/7.png', 'gpu/time/8.mp4']);
  assert.ok(!cat.berkas['gpu/sig/time/abc.json']);
  assert.equal(cat.seri.mahakarya2.media, 'bafyMEDIA2');
  assert.ok(cat.seri.mahakarya2.asli);
  assert.equal(cat.seri.mahakarya2.foto, true);
  assert.equal(cat.seri.mahakarya2.fotoLain, 1);
  assert.ok(cat.berkas['foto/mahakarya2/01-lembar1.jpg']);
  assert.equal(alamatIpfs(cat, 'foto/mahakarya2/01-utama0.jpg'), 'bafyMEDIA2/foto/01-utama0.jpg');
  assert.ok(!cat.seri.mahakarya6, 'seri VI belum lengkap — tidak disentuh');
  // catatan tersimpan di R2
  assert.ok(io.R2.has(KUNCI_CATATAN));
  // run kedua tidak mengunggah ulang
  const { ringkas } = await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  assert.equal(ringkas.salin.length, 0);
});

test('salin: lukisan yang dilukis ulang (ukuran beda) disalin lagi', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  io.R2.set('gpu/time/7.png', buf('lukisan-7-baru-lebih-panjang'));
  const { cat } = await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  assert.equal(cat.berkas['gpu/time/7.png'][1], 'lukisan-7-baru-lebih-panjang'.length);
});

test('hapus: berkas uji lewat axto.io lolos → semua yang terbaca utuh di IPFS dihapus; JSON & seri belum lengkap tetap', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  const { cat, ringkas } = await jalankan(io, { mode: 'hapus', jumlahSeri: 2, log: () => {} });
  assert.equal(ringkas.hapus.dihapus, 5);
  assert.deepEqual(io.dihapus.sort(), ['foto/mahakarya2/01-lembar1.jpg', 'foto/mahakarya2/01-utama0.jpg', 'gpu/time/7.png', 'gpu/time/8.mp4', 'mahakarya2/karya/01.png']);
  for (const k of ['mahakarya2/karya/01.json', 'mahakarya2/indeks.json', 'gpu/sig/time/abc.json', 'mahakarya6/karya/01.png', 'foto/mahakarya6/01-utama0.jpg', 'cfg/ipfs-hasil.json']) assert.ok(io.R2.has(k), `${k} tetap di R2`);
  assert.equal(cat.hapusAktif, true);
  assert.equal(ringkas.hapus.uji.length, 3);
});

test('hapus: berkas uji tidak terbuka utuh lewat axto.io → dikembalikan, tidak ada yang lain dihapus', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  // worker lama (tanpa IPFS): hanya R2
  const ioLama = ioTiruan({ r2: Object.fromEntries(io.R2), ipfs: Object.fromEntries([...io.IPFS].map(([k, v]) => [k, v.toString()])), worker: async (url, x) => x.R2.get(kunciDariUrl(url)) ?? null });
  const { ringkas } = await jalankan(ioLama, { mode: 'hapus', jumlahSeri: 2, log: () => {} });
  assert.equal(ringkas.hapus.dihapus, 0);
  assert.equal(ringkas.hapus.batal, 'uji gagal');
  assert.deepEqual(ioLama.dikembalikan.sort(), ioLama.dihapus.sort(), 'hanya berkas uji yang sempat dihapus, semuanya dikembalikan');
  for (const k of Object.keys(dasar())) assert.ok(ioLama.R2.has(k), `${k} masih ada`);
});

test('hapus: berkas yang isinya di IPFS tidak utuh (ukuran beda) tidak dihapus', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  await jalankan(io, { mode: 'salin', jumlahSeri: 2, log: () => {} });
  const cat = JSON.parse(io.R2.get(KUNCI_CATATAN).toString());
  io.IPFS.set(cat.berkas['gpu/time/8.mp4'][0], buf('rusak'));
  await jalankan(io, { mode: 'hapus', jumlahSeri: 2, log: () => {} });
  assert.ok(io.R2.has('gpu/time/8.mp4'));
});

test('harian: hapus hanya bila sudah diaktifkan oleh hapus pertama yang lolos uji', async () => {
  const io = ioTiruan({ r2: dasar(), ipfs: ipfsMedia });
  await jalankan(io, { mode: 'harian', jumlahSeri: 2, log: () => {} });
  assert.equal(io.dihapus.length, 0);
  await jalankan(io, { mode: 'hapus', jumlahSeri: 2, log: () => {} });
  io.R2.set('gpu/time/9.png', buf('lukisan-baru-9'));
  await jalankan(io, { mode: 'harian', jumlahSeri: 2, log: () => {} });
  assert.ok(!io.R2.has('gpu/time/9.png'), 'lukisan baru disalin lalu dihapus dari R2 di run harian');
});

test('alamat publik berkas uji sama dengan rute worker', () => {
  assert.equal(urlPublik('foto/mahakarya2/01-utama0.jpg'), 'https://axto.io/mahakarya2/foto/01-utama0.jpg');
  assert.equal(urlPublik('mahakarya2/karya/07.png'), 'https://axto.io/mahakarya2/img/7.png');
  assert.equal(urlPublik('gpu/ex-time/12.png'), 'https://axto.io/gpu/ex-time/12.png');
  assert.equal(urlPublik('gpu/time/12.mp4'), null);
});
