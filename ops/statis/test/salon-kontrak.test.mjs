// Every Salon work that is exhibited carries its contract and token number from that day: the hall contract in kas.json
// and the work's own number. Without the contract the page says so instead of showing a made-up address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { siapkanSalon } from '../salon.mjs';
import { alamatAula, rantaiSalon } from '../rantai.mjs';
import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const KAS = JSON.parse(readFileSync(new URL('../kas.json', import.meta.url), 'utf8'));
const SALON = '0x1111111111111111111111111111111111111111'; // stand-in, only for this test
const adaSalon = [{ alamat: SALON, nama: ['AXTO Salon', 'AXTO Salon'], kunci: 'salon' }];
const karyaSalon = (n, aula) => ({
  n, aula, pelukis: n % 2 ? 2 : 3, status: 'pajang', dibuat: '2026-12-10T01:00:00.000Z', harga: 250_000, lebar: 1312, tinggi: 1920, listing: { axto: '2026-12-10' },
  judul: [`Karya ${n}`, `Work ${n}`], desk: ['Deskripsi karya.', 'About the work.'], narasi: ['Narasi karya.', 'The work, told.'], sifat: [['Palette', 'Gold']],
});

function siapkanKatalog() {
  const dir = mkdtempSync(join(tmpdir(), 'axto-salon-'));
  const karya = [karyaSalon(3, 'fine-art-klasik'), karyaSalon(7, 'conceptual-art'), karyaSalon(12, 'digital-cinematic-art'), { ...karyaSalon(13, 'conceptual-art'), status: 'rancangan' }];
  const tulis = (rel, isi) => { const f = join(dir, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, isi); };
  tulis('katalog.json', JSON.stringify({ karya }));
  for (const k of karya.filter((x) => x.status === 'pajang')) for (const u of ['besar', 'sedang', 'kecil']) tulis(`karya/${k.n}/${u}.webp`, Buffer.from('RIFF....WEBP'));
  return dir;
}

test('the shipped config carries the Salon contract deployed on Base, so every Salon work shows it', () => {
  assert.equal(alamatAula('salon'), '0x7fD47f67DD799765dCB64B2d5145968d90B98ebe');
  assert.deepEqual(rantaiSalon(7), { kontrak: '0x7fD47f67DD799765dCB64B2d5145968d90B98ebe', id: 7 });
  assert.equal(alamatAula('salon', []), null);
});

test('with the Salon contract set, every exhibited work gets it and its own number as the token', async () => {
  const lokal = siapkanKatalog(); const keluar = mkdtempSync(join(tmpdir(), 'axto-salon-out-')); const simpan = mkdtempSync(join(tmpdir(), 'axto-salon-cache-'));
  process.env.SALON_LOKAL = lokal;
  try {
    const salon = await siapkanSalon({ KELUAR: keluar, SIMPAN: simpan, tulisBerkas: () => {}, galeriKas: adaSalon });
    const karya = salon.aula.flatMap((a) => a.karya);
    assert.deepEqual(karya.map((k) => k.n).sort((a, b) => a - b), [3, 7, 12], 'the draft is not exhibited');
    for (const k of karya) assert.deepEqual(k.rantai, { kontrak: SALON, id: k.n });
    const tanpa = await siapkanSalon({ KELUAR: keluar, SIMPAN: simpan, tulisBerkas: () => {}, galeriKas: [] });
    for (const k of tanpa.aula.flatMap((a) => a.karya)) assert.equal(k.rantai, null);
  } finally {
    delete process.env.SALON_LOKAL;
    for (const d of [lokal, keluar, simpan]) rmSync(d, { recursive: true, force: true });
  }
});

test('a Salon work page shows the hall contract, the token number and when it is minted', async () => {
  const lokal = siapkanKatalog(); const KELUAR = mkdtempSync(join(tmpdir(), 'axto-salon-site-')); const simpan = mkdtempSync(join(tmpdir(), 'axto-salon-cache-'));
  process.env.SALON_LOKAL = lokal;
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const salonAda = await siapkanSalon({ KELUAR, SIMPAN: simpan, tulisBerkas, galeriKas: adaSalon });
    const salonBelum = await siapkanSalon({ KELUAR, SIMPAN: simpan, tulisBerkas, galeriKas: [] });
    const katalog = { koleksi: [{ slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [{ id: 1, nama: 'Work 1', desk: 'On view.', atribut: [], tersedia: true, gambar: '/media/cosmos/img/1.webp', kecil: '/thumb/cosmos/1.webp' }] }] };
    const ctx = { katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf: null, kitabHadits: null, atelier: { galeri: [] }, kontrak: {} };
    await bangun({ ...ctx, salon: salonAda });
    const en = readFileSync(join(KELUAR, 'en/salon/conceptual-art/7/index.html'), 'utf8');
    assert.match(en, new RegExp(`basescan\\.org/address/${SALON}`));
    assert.match(en, new RegExp(`basescan\\.org/token/${SALON}\\?a=7"[^>]*>7<`), 'token number = the work number');
    assert.match(en, new RegExp(`data-status-rantai[^>]*data-galeri="${SALON}" data-nomor="7"`), 'status is read from the chain');
    assert.doesNotMatch(en, /Announced when its contract is deployed/);
    const id = readFileSync(join(KELUAR, 'salon/fine-art-klasik/3/index.html'), 'utf8');
    assert.match(id, new RegExp(`token/${SALON}\\?a=3"`));
    assert.match(id, new RegExp(`data-status-rantai[^>]*data-galeri="${SALON}" data-nomor="3"`));

    rmSync(join(KELUAR, 'en/salon'), { recursive: true, force: true });
    await bangun({ ...ctx, salon: salonBelum });
    const kosong = readFileSync(join(KELUAR, 'en/salon/conceptual-art/7/index.html'), 'utf8');
    assert.match(kosong, /Announced when its contract is deployed/);
    assert.doesNotMatch(kosong, /basescan\.org\/address/);
  } finally {
    delete process.env.SALON_LOKAL;
    for (const d of [lokal, KELUAR, simpan]) rmSync(d, { recursive: true, force: true });
  }
});
