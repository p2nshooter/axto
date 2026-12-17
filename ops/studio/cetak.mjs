/**
 * Print masters of the salon (owner, 17 Dec 2026: „kualitas NFT nya tetep tinggi, ga pecah saat d cetak“).
 *
 * For every work that comes with a canvas print (price ≥ $10M, and the NFT Partner works) — or the works named in CETAK
 * (e.g. "52,56") — the painting is enlarged ×4 on the free CPU of this runner (perbesar.py, Real-ESRGAN x4plus) into a
 * 300 dpi print JPEG and stored PRIVATELY next to the original (karya/<n>/cetak.jpg); an index (cetak/indeks.json)
 * records its size. The public pictures stay on the CDN (axto.io/media/salon/…); nothing here is published.
 * Stops before the free storage is nearly full. Keys only from the environment; nothing secret is printed.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { cariGudang } from './gudang.mjs';
import { HARGA_MANFAAT, gudangPenuh } from './mesin.mjs';

const A = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, email: process.env.CLOUDFLARE_EMAIL, key: process.env.CLOUDFLARE_API_KEY };
const H = { 'X-Auth-Email': A.email, 'X-Auth-Key': A.key };
const AWALAN = (process.env.STUDIO_PREFIX || 'studio').replace(/\/+$/, '');
const MAKS = Number(process.env.MAKS_CETAK || 20);
const PY = process.env.PYTHON || 'python3';
const BOBOT = process.env.BOBOT || '/tmp/RealESRGAN_x4plus.pth';
const TMP = process.env.RUNNER_TEMP || '/tmp';
const log = (s) => console.log(s);
let GUDANG = '';
const alamat = (key) => `https://api.cloudflare.com/client/v4/accounts/${A.acc}/r2/buckets/${GUDANG}/objects/${encodeURIComponent(`${AWALAN}/${key}`)}`;
async function baca(key) {
  for (let i = 0; i < 4; i += 1) {
    const r = await fetch(alamat(key), { headers: H, signal: AbortSignal.timeout(120_000) }).catch(() => null);
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
    if (r?.status === 404) return null;
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  return null;
}
async function simpan(key, isi, jenis) {
  for (let i = 0; i < 5; i += 1) {
    const r = await fetch(alamat(key), { method: 'PUT', headers: { ...H, 'content-type': jenis }, body: isi, signal: AbortSignal.timeout(300_000) }).catch(() => null);
    if (r?.ok) return;
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
  throw new Error(`storage put failed: ${key}`);
}
const bacaJson = async (key, awal) => { const b = await baca(key); try { return b ? JSON.parse(b.toString('utf8')) : awal; } catch { return awal; } };

export const perluCetak = (k) => k.status === 'pajang' && (k.aula === 'nft-partner' || Number(k.harga) >= HARGA_MANFAAT);

async function utama() {
  GUDANG = await cariGudang(A);
  if (!A.acc || !A.email || !A.key || !GUDANG) { log('account or storage not configured — nothing made'); return; }
  if (await gudangPenuh()) { log('::error::free storage is nearly full — no print master is made so nothing is ever billed'); process.exitCode = 1; return; }
  const katalog = await bacaJson('katalog.json', { karya: [] });
  const indeks = await bacaJson('cetak/indeks.json', {});
  const diminta = String(process.env.CETAK || '').split(/[\s,]+/).map(Number).filter((x) => Number.isInteger(x) && x > 0);
  const antre = katalog.karya.filter((k) => (diminta.length ? diminta.includes(k.n) : perluCetak(k) && !indeks[k.n])).slice(0, MAKS);
  log(`print masters to make: ${antre.length}${diminta.length ? ' (asked for)' : ' (works with a canvas print)'}`);
  let dibuat = 0;
  for (const k of antre) {
    let asli = null, ext = '';
    for (const e of ['png', 'jpg', 'webp', 'jpeg']) { asli = await baca(`karya/${k.n}/asli.${e}`); if (asli) { ext = e; break; } }
    if (!asli) { log(`  Nº ${k.n}: no original found — skipped`); continue; }
    const masuk = join(TMP, `asli-${k.n}.${ext}`), keluar = join(TMP, `cetak-${k.n}.jpg`);
    writeFileSync(masuk, asli);
    try {
      const keterangan = execFileSync(PY, [join(import.meta.dirname, 'perbesar.py'), masuk, keluar, BOBOT], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
      if (!existsSync(keluar)) throw new Error('no output');
      const isi = readFileSync(keluar);
      await simpan(`karya/${k.n}/cetak.jpg`, isi, 'image/jpeg');
      const [lebar, tinggi] = (/-> (\d+)x(\d+)/.exec(keterangan) ?? []).slice(1).map(Number);
      indeks[k.n] = { lebar, tinggi, bita: isi.length, dpi: 300, dibuat: new Date().toISOString() };
      await simpan('cetak/indeks.json', JSON.stringify(indeks), 'application/json');
      dibuat += 1;
      log(`  Nº ${k.n} "${k.judul?.[1] ?? ''}": ${keterangan} · print ${(lebar / 300 * 2.54).toFixed(0)}×${(tinggi / 300 * 2.54).toFixed(0)} cm at 300 dpi, ${(lebar / 150 * 2.54).toFixed(0)}×${(tinggi / 150 * 2.54).toFixed(0)} cm on canvas at 150 dpi`);
    } catch (e) {
      log(`  ✗ Nº ${k.n}: ${String(e.message).slice(0, 160)}`);
    }
  }
  log(`done: ${dibuat} print master(s) · ${Object.keys(indeks).length} in all`);
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
