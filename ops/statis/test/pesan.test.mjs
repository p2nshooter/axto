// "Order now": a work that is not sold through the marketplace carries an order button (its page used to say "opens soon"), and
// the server takes the key of every kind of work (the Salon button was refused: only "atelier/..." passed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { akun } from '../akun.mjs';
import { bangun } from '../situs.mjs';
import { daftar, meta, harga } from '../penampil.mjs';

const GALERI = JSON.parse(readFileSync(new URL('../galeri.json', import.meta.url), 'utf8'));
const karya = (slug, id) => ({ id, nama: `Work ${id}`, desk: 'A work on view.', atribut: [], tersedia: true, gambar: `/media/${slug}/img/${id}.webp`, kecil: `/thumb/${slug}/${id}.webp` });
const juz = (k) => ({ id: k + 1, nama: [`Juz ${k + 1}`, `Juz ${k + 1}`], desk: ['Satu juz.', 'One juz.'], gambar: `/media/quran/${k + 1}.webp`, kecil: `/thumb/quran/${k + 1}.webp`,
  juz: k < 30 ? k + 1 : 0, rentang: '1–2', ayat: 100, hal: 20, halAwal: 1, halAkhir: 20, halaman: 1 });

function semuaHtml(akar) {
  const out = [];
  const jalan = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) jalan(p); else if (e.name.endsWith('.html')) out.push(p); } };
  jalan(akar);
  return out;
}

test('pages of works that are not on the marketplace carry the order button, none promises ordering "soon"', async () => {
  const KELUAR = mkdtempSync(join(tmpdir(), 'axto-pesan-'));
  try {
    const tulisBerkas = (rel, buf) => { const f = join(KELUAR, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };
    const katalog = { koleksi: [
      { slug: 'cosmos', judul: 'V — Cosmos', harga: 1000000, alamat: '0xD3CAbc58282679386a1324115ae986A425987706', nama: 'Cosmos', simbol: 'AXC', total: 50, karya: [1, 45].map((i) => karya('cosmos', i)) },
    ] };
    const mushaf = { alamat: '0x62e6e2c44a4b3e7c68d44626c7b80b6e243e1549', karya: Array.from({ length: 31 }, (_, k) => juz(k)) };
    await bangun({ katalog, gen: daftar(), GALERI, KELUAR, SITUS: 'https://axto.io', tulisBerkas, meta, harga, CSS: '', pasar: { koleksi: [], item: [] }, mushaf, kitabHadits: null, atelier: { galeri: [] }, salon: { aula: [] }, kontrak: {} });
    const baca = (p) => readFileSync(join(KELUAR, p), 'utf8');

    // masterpiece
    assert.match(baca('works/cosmos/45/index.html'), /data-pesan="collections\/cosmos\/45"/);
    assert.match(baca('works/cosmos/45/index.html'), /Pesan sekarang/);
    assert.match(baca('en/works/cosmos/45/index.html'), /Order now/);
    // Al-Qur'an canvas (the 30-juz mushaf is al-quran/31)
    assert.match(baca('al-quran/31/index.html'), /data-pesan="al-quran\/31"/);
    assert.match(baca('en/al-quran/31/index.html'), /Order now/);

    const html = semuaHtml(KELUAR);
    const isi = (f) => readFileSync(f, 'utf8');
    // generative gallery: the token is read in the browser, so the button is there and klien.mjs fills in its key
    const token = html.find((f) => /[\\/]token[\\/]index\.html$/.test(f));
    assert.ok(token, 'a gallery token page exists');
    assert.match(isi(token), /id="pesan-token"/);
    // Sacred Instruments
    assert.ok(html.some((f) => /data-pesan="instrumen-suci\/jam\/\d+"/.test(isi(f))), 'an instrument work has the button');
    // nothing says ordering opens "soon" any more
    const janji = html.filter((f) => /segera dibuka|opens soon/.test(isi(f))).map((f) => f.slice(KELUAR.length));
    assert.deepEqual(janji, [], 'pages still promising ordering "soon"');
  } finally {
    rmSync(KELUAR, { recursive: true, force: true });
  }
});

// in-memory stand-in for an R2 bucket (same as admin.test.mjs)
function r2() {
  const m = new Map();
  let n = 0;
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { json: async () => JSON.parse(o.v), text: async () => o.v, etag: o.etag, customMetadata: o.meta } : null; },
    async put(k, v, opt = {}) {
      const ada = m.get(k);
      if (opt.onlyIf?.etagDoesNotMatch === '*' && ada) return null;
      if (opt.onlyIf?.etagMatches && (!ada || ada.etag !== opt.onlyIf.etagMatches)) return null;
      m.set(k, { v: typeof v === 'string' ? v : new TextDecoder().decode(v), meta: opt.customMetadata || {}, etag: `e${++n}` });
      return {};
    },
    async list({ prefix = '' } = {}) { return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
    async delete(k) { m.delete(k); },
  };
}

test('the server takes the order key of every kind of work and refuses the rest', async () => {
  const B = r2();
  const panggil = (jalur, body, kuki, ip = '10.1.0.1') => akun(new Request(`https://axto.io/api/akun/${jalur}`, { method: 'POST', headers: { origin: 'https://axto.io', 'content-type': 'application/json', 'cf-connecting-ip': ip, ...(kuki ? { cookie: kuki } : {}) }, body: JSON.stringify(body) }), { ANGGOTA: B });
  const daftarR = await panggil('daftar', { email: 'pembeli@contoh.test', sandi: 'sandi-rahasia-1', nama: 'Pembeli' });
  assert.equal((await daftarR.clone().json()).ok, true);
  const kuki = daftarR.headers.get('set-cookie').split(';')[0];

  const sah = ['atelier/galeri-satu/12', 'salon/aula-1/3', 'collections/cosmos/45', 'galleries/g-time/123456', 'instrumen-suci/jam/7', 'al-quran/31', 'kitab-hadits/sahih-bukhari-2'];
  for (const karyaKunci of sah) {
    const j = await (await panggil('pesan', { karya: karyaKunci, judul: 'Karya' }, kuki)).json();
    assert.equal(j.ok, true, `${karyaKunci} should be accepted`);
  }
  const salah = ['salon/../x/1', 'lain/x/1', 'collections/cosmos/abc', 'collections/Cosmos/1', 'collections/cosmos/123456789', 'al-quran/31/1', 'salon/aula-1', ''];
  for (const karyaKunci of salah) {
    const j = await (await panggil('pesan', { karya: karyaKunci, judul: 'Karya' }, kuki)).json();
    assert.equal(j.ok, false, `${JSON.stringify(karyaKunci)} should be refused`);
    assert.equal(j.alasan, 'karya');
  }
  // the member's portal lists what was ordered
  const daftarPesan = await (await akun(new Request('https://axto.io/api/akun/pesan', { headers: { cookie: kuki, origin: 'https://axto.io' } }), { ANGGOTA: B })).json();
  assert.equal((daftarPesan.pesanan ?? daftarPesan.daftar ?? []).length, sah.length);
});
