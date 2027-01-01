// Copies a gallery of one-of-one works into the Salon's storage, as halls the studio does not paint (salon.mjs).
// SUMBER: site of the gallery. HARGA: "id:price,..." of the works to show.
import { createRequire } from 'node:module';
import { cariGudang } from '../studio/gudang.mjs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
const sharp = createRequire(process.env.SHARP_DIR + '/x.js')('sharp');
const situs = process.env.SUMBER.replace(/\/+$/, ''), cdn = situs.replace('//', '//cdn.');
const HALL = { abstraktion: ['abstraction', 'Abstraksi', 'Abstraction'], 'alte-meister': ['old-masters', 'Maestro Lama', 'Old Masters'], heiterkeit: ['cheerfulness', 'Keceriaan', 'Cheerfulness'], impressionen: ['impressions', 'Impresi', 'Impressions'], landschaften: ['landscapes', 'Lanskap', 'Landscapes'], legenden: ['legends', 'Legenda', 'Legends'], moderne: ['modern', 'Modern', 'Modern'], portraets: ['portraits', 'Potret', 'Portraits'], stillleben: ['still-life', 'Alam Benda', 'Still Life'], traumwelten: ['dreamworlds', 'Dunia Mimpi', 'Dreamworlds'] };
const gudang = await cariGudang(A);
if (!gudang) throw new Error('storage not found');
const tunggu = (ms) => new Promise((s) => setTimeout(s, ms));
async function ambil(u) {
  for (let i = 0; i < 4; i += 1) { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60_000) }).catch(() => null); if (r?.ok) return r; await tunggu(1500 * (i + 1)); }
  throw new Error('source not reachable');
}
async function taruh(key, body, type) {
  for (let i = 0; i < 4; i += 1) { const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/r2/buckets/${gudang}/objects/${encodeURIComponent(`studio/${key}`)}`, { method: 'PUT', headers: { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key, 'Content-Type': type }, body, signal: AbortSignal.timeout(60_000) }).catch(() => null); if (r?.ok) return; await tunggu(2000 * (i + 1)); }
  throw new Error('storage write failed');
}
const ubah = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const meta = (t, p) => ubah(t.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`))?.[1] ?? '').trim();
const daftar = process.env.HARGA.split(',').filter(Boolean).map((x, i) => { const [id, h] = x.split(':'); return { id, harga: Number(h), n: 1_000_001 + i, g: id.replace(/-\d+$/, '') }; });
const karya = [], lewat = [];
for (let i = 0; i < daftar.length; i += 6) {
  await Promise.all(daftar.slice(i, i + 6).map(async (w) => {
    try {
      const t = await (await ambil(`${situs}/en/werk/${w.id}`)).text();
      const judul = meta(t, 'og:title').split(' – ')[0], d = meta(t, 'og:description'), desk = /[.!?]$/.test(d) ? d : `${d}…`;
      if (!judul || !HALL[w.g] || !(w.harga > 0)) throw new Error('incomplete');
      const asli = Buffer.from(await (await ambil(`${cdn}/w/${w.id}.webp?wm=2`)).arrayBuffer());
      let ukuran;
      for (const [u, px] of [['besar', 1600], ['sedang', 900], ['kecil', 420]]) {
        const o = await sharp(asli).resize(px, px, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        if (u === 'besar') ukuran = o.info;
        await taruh(`karya/${w.n}/${u}.webp`, o.data, 'image/webp');
      }
      karya.push({ n: w.n, aula: HALL[w.g][0], status: 'pajang', harga: w.harga, judul: [judul, judul], desk: [desk, desk], narasi: [desk, desk], sifat: [], sayap: 'utama', dibuat: new Date().toISOString(), lebar: ukuran.width, tinggi: ukuran.height });
    } catch (e) { lewat.push(`${w.id}: ${e.message}`); }
  }));
}
karya.sort((a, b) => a.n - b.n);
const aula = Object.values(HALL).map(([slug, id, en]) => { const h = karya.filter((k) => k.aula === slug).map((k) => k.harga); return h.length && { slug, nama: [id, en], tema: [`Karya satu-satunya: ${id}.`, `One-of-one works: ${en}.`], desk: [`Karya satu-satunya: ${id}.`, `One-of-one works: ${en}.`], harga: [Math.min(...h), Math.max(...h)] }; }).filter(Boolean);
if (karya.length < daftar.length * 0.95) throw new Error(`only ${karya.length} of ${daftar.length}: ${lewat.slice(0, 5).join(' | ')}`);
await taruh('aula-lain.json', Buffer.from(JSON.stringify({ aula, karya })), 'application/json');
console.log(`${karya.length} work(s) in ${aula.length} hall(s); skipped ${lewat.length}`);
