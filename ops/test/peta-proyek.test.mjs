// Peta penyimpanan proyek NFT (pemilik, 2 Des 2026: „rapikan dulu di dalam databasenya agar AI berikutnya tau kemana setiap
// project di ambil dan disimpan“): alamat & CID dibaca dari catatan R2 nyata, tanpa nilai rahasia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { susunPeta, PROYEK } from '../peta-proyek.mjs';

const R2 = {
  'cfg/contracts-8453.json': { collections: { time: '0xT', quran: '0xQ' } },
  'cfg/heroes-8453.json': { collections: { 'heroes-1': '0xH1' } },
  'cfg/ipfs-hasil.json': { seri: { mahakarya2: { cidMedia: 'bafyM', cidMeta: 'bafyX', karya: 50, layanan: 'filebase' } } },
  'cfg/mahakarya2-8453.json': { address: '0xM2' },
  'cfg/ipfs-berkas.json': { hapusAktif: true, berkas: { 'gpu/time/1.png': ['bafyG/time/1.png', 9] }, kelompok: [{ id: 'gpu-20261202T1200', cid: 'bafyG', berkas: 1, akun: 'filebase-1', at: 'x' }], seri: { mahakarya2: { asli: 'bafyA', foto: true } } },
  'cfg/koin-opensea-8453.json': { address: '0xA124' },
};
const baca = async (k) => R2[k] ?? null;

test('peta memuat setiap proyek dengan tempat simpan nyata dari R2', async () => {
  const p = await susunPeta(baca, '2026-12-02T12:00:00Z');
  assert.deepEqual(p.proyek.map((x) => x.id), PROYEK.map((x) => x.id));
  const cari = (id) => p.proyek.find((x) => x.id === id);
  assert.equal(cari('generatif').kontrak.quran, '0xQ');
  assert.equal(cari('heroes').kontrak['heroes-1'], '0xH1');
  assert.equal(cari('koin').kontrak, '0xA124');
  assert.equal(cari('seri-g').berkas_di_ipfs, 1);
  assert.equal(cari('seri-g').kelompok_ipfs[0].cid, 'bafyG');
  assert.deepEqual(cari('mahakarya').seri.mahakarya2, { karya: 50, layanan: 'filebase', ipfs_media: 'ipfs://bafyM/', ipfs_metadata: 'ipfs://bafyX/', ipfs_pratinjau_asli: 'ipfs://bafyA/', foto_di_ipfs: true, kontrak: '0xM2' });
  assert.equal(p.pemindahan_ipfs.hapus_dari_r2_aktif, true);
  assert.ok(p.baca_dulu.includes('docs/PETA-PENYIMPANAN.md'));
});

test('peta tidak memuat nilai rahasia — hanya nama tempat kunci', async () => {
  const teks = JSON.stringify(await susunPeta(baca));
  assert.match(teks, /axto-vault-data\/kunci/);
  assert.doesNotMatch(teks, /secret_access_key|application_key|"token":/);
});

test('catatan R2 yang belum ada tidak menggagalkan peta', async () => {
  const p = await susunPeta(async () => null);
  assert.equal(p.proyek.find((x) => x.id === 'seri-g').berkas_di_ipfs, 0);
  assert.deepEqual(p.proyek.find((x) => x.id === 'mahakarya').seri, {});
});
