import { izinAI, akunAI, hdrAI } from './jatah-ai.mjs';
/**
 * Sumber foto GRATIS untuk mahakarya Seri VI (pemilik, 1 Des 2026: „jgn make yg bayar, tp tetep indah, tetep 100k NFT
 * animasi dalam 1 kanvas, termasuk flagship foto2 sy tadi“). Tanpa Workers AI:
 *  - 'flagship:<berkas>' → foto karya pemilik sendiri (R2 privat `private/flagship.json`, base64 per berkas);
 *    foto utama = berkas karya itu, 24 foto detail = seluruh koleksi flagship pemilik (urutan bergeser per karya).
 *  - 'nasa:<kueri>' → foto asli NASA Image Library (domain publik, tanpa kunci API); foto bertanda hak cipta pihak lain
 *    (©, copyright, courtesy) dilewati. Kredit (id NASA) disimpan di rekaman karya.
 */
const NASA = 'https://images-api.nasa.gov';
const UA = { 'user-agent': 'AXTO-Masterpieces/1.0 (+https://axto.io)' };
const HAK_LAIN = /©|copyright|courtesy of (?!nasa)|getty|reuters|associated press/i;

/** Daftar foto NASA untuk satu kueri (domain publik), paling banyak `maks`. */
export async function poolNasa(kueri, { maks = 40, f = fetch } = {}) {
  const out = [];
  const seen = new Set();
  for (let page = 1; page <= 5 && out.length < maks; page += 1) {
    const r = await f(`${NASA}/search?q=${encodeURIComponent(kueri)}&media_type=image&page=${page}`, { headers: UA });
    if (!r.ok) break;
    const j = await r.json();
    for (const it of j.collection?.items ?? []) {
      const d = it.data?.[0];
      if (!d?.nasa_id || seen.has(d.nasa_id)) continue;
      if (HAK_LAIN.test(`${d.description ?? ''} ${d.photographer ?? ''} ${d.secondary_creator ?? ''} ${d.title ?? ''}`)) continue;
      seen.add(d.nasa_id);
      out.push({ id: d.nasa_id, judul: String(d.title ?? '').slice(0, 120), pusat: d.center ?? null });
      if (out.length >= maks) break;
    }
    if (!(j.collection?.links ?? []).some((l) => l.rel === 'next')) break;
  }
  return out;
}

/** Unduh satu foto NASA (versi ~large / ~medium / ~orig JPEG). */
export async function unduhNasa(id, { f = fetch } = {}) {
  const m = await (await f(`${NASA}/asset/${encodeURIComponent(id)}`, { headers: UA })).json();
  const hrefs = (m.collection?.items ?? []).map((x) => String(x.href));
  const pilih = hrefs.find((h) => /~large\.jpe?g$/i.test(h)) ?? hrefs.find((h) => /~medium\.jpe?g$/i.test(h)) ?? hrefs.find((h) => /~orig\.jpe?g$/i.test(h));
  if (!pilih) throw new Error(`aset NASA ${id} tanpa JPEG`);
  const r = await f(pilih.replace(/^http:/, 'https:'), { headers: UA });
  if (!r.ok) throw new Error(`unduh NASA ${id}: HTTP ${r.status}`);
  return { bytes: Buffer.from(await r.arrayBuffer()), type: 'image/jpeg', ext: 'jpg', model: 'NASA (public domain)', kredit: { sumber: 'NASA', id, url: pilih } };
}

/**
 * Pembuat sumber: `ambil(adegan, n, jenis, i)` → { bytes, type, ext, model, kredit? }. Pool per karya di-cache;
 * foto utama tiap karya NASA berbeda dari foto utama karya lain (tidak ada yang sama).
 */
/** Batas keras panggilan AI per hari (UTC) — jauh di bawah 10.000 neuron gratis harian (klein-4b ±46–100 neuron/gambar). */
export const BATAS_HARIAN = Number(process.env.BATAS_AI_HARIAN || 80);
const MODEL_EDIT = '@cf/black-forest-labs/flux-2-klein-4b';

/** Edit foto pemilik (baju & latar baru, wajah tetap) lewat Workers AI REST, dengan 1–2 foto acuan. */
export async function editFoto({ prompt, acuan, w, h, seed, f = fetch }) {
  if (f === fetch) await izinAI(MODEL_EDIT); // pengaman biaya: hanya jatah gratis harian (jatah-ai.mjs)
  const A = akunAI();
  const fd = new FormData();
  fd.append('prompt', prompt);
  fd.append('width', String(w));
  fd.append('height', String(h));
  if (Number.isSafeInteger(seed)) fd.append('seed', String(seed));
  acuan.slice(0, 2).forEach((b, i) => fd.append(`input_image_${i}`, new Blob([b], { type: 'image/jpeg' }), `acuan${i}.jpg`));
  const r = await f(`https://api.cloudflare.com/client/v4/accounts/${A.acc}/ai/run/${MODEL_EDIT}`, {
    method: 'POST', headers: hdrAI(A), body: fd, signal: AbortSignal.timeout(90_000),
  });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch { /* bukan JSON */ }
  if (!r.ok || !j?.result?.image) throw new Error(`${MODEL_EDIT} ${r.status}: ${t.slice(0, 200)}`);
  const bytes = Buffer.from(j.result.image, 'base64');
  if (bytes.length < 20_000) throw new Error('gambar edit kosong');
  return bytes;
}

export function buatSumberBebas({ r2, f = fetch, log = () => {}, edit = editFoto, now = () => Date.now() }) {
  let flagship = null;
  const pool = new Map();
  const utamaDipakai = new Set();
  const hasilEdit = new Map();
  let antreKuota = Promise.resolve();
  /** Ambil satu jatah AI hari ini (berurutan, dicatat di R2); lewat batas → galat „daily free allocation“ (mesin berhenti rapi). */
  function jatah() {
    const p = antreKuota.then(async () => {
      const key = `mahakarya6/kuota/${new Date(now()).toISOString().slice(0, 10)}.json`;
      const cur = JSON.parse((await r2.get(key))?.toString('utf8') || '{"panggilan":0}');
      if (cur.panggilan >= BATAS_HARIAN) throw new Error(`daily free allocation: batas ${BATAS_HARIAN} gambar AI/hari tercapai — lanjut besok (gratis)`);
      cur.panggilan += 1;
      await r2.put(key, JSON.stringify(cur), 'application/json');
    });
    antreKuota = p.catch(() => {});
    return p;
  }
  async function koleksiPemilik() {
    if (flagship) return flagship;
    const raw = await r2.get('private/flagship.json');
    if (!raw) throw new Error('foto flagship pemilik belum ada di R2 privat (private/flagship.json)');
    const j = JSON.parse(raw.toString('utf8'));
    flagship = Object.entries(j.berkas ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([nama, b64]) => ({ nama, bytes: Buffer.from(b64, 'base64') }));
    if (!flagship.length) throw new Error('koleksi flagship kosong');
    return flagship;
  }
  return async function ambil(adegan, n, jenis, i) {
    const [jenisSumber, isi] = String(adegan).split(/:(.*)/s);
    if (jenisSumber === 'flagship') {
      // baju & latar baru per tema (pemilik: „Ubah bajunya setiap flagship, ubah backgrounya, kasih tema“): 12 adegan AI
      // (wajah dari foto pemilik sebagai acuan); 24 petak detail memakai 11 adegan detail secara bergiliran
      const semua = await koleksiPemilik();
      const asli = semua.find((x) => x.nama.startsWith(isi)) ?? semua[(n - 1) % semua.length];
      const wajah = semua.find((x) => x.nama.startsWith('04-')) ?? asli;
      const idx = jenis === 'utama' ? 0 : 1 + (i % 11);
      const kunci = `${n}:${idx}`;
      if (!hasilEdit.has(kunci)) {
        hasilEdit.set(kunci, (async () => {
          const { promptFlagship } = await import('./narasi6.mjs');
          // hasil yang ditandai filter keamanan AI („output has been flagged“) dicoba lagi dengan benih lain (maks. 2×)
          for (let coba = 0; ; coba += 1) {
            await jatah();
            try {
              return await edit({ prompt: promptFlagship(n, idx), acuan: [asli.bytes, wajah.bytes], w: idx === 0 ? 1344 : 832, h: 832, seed: 600_000 + n * 100 + idx + coba * 7_919, f });
            } catch (e) {
              if (coba >= 2 || !/flagged/i.test(String(e?.message ?? e))) throw e;
              log(`  flagship #${n} adegan ${idx}: ditandai filter AI — coba benih lain`);
            }
          }
        })());
      }
      const bytes = await hasilEdit.get(kunci);
      const png = bytes[0] === 0x89 && bytes[1] === 0x50;
      return { bytes, type: png ? 'image/png' : 'image/jpeg', ext: png ? 'png' : 'jpg', model: 'FLUX.2 klein (free daily quota) · owner face reference', kredit: { sumber: 'AXTO owner', acuan: asli.nama } };
    }
    if (jenisSumber === 'nasa') {
      if (!pool.has(n)) {
        // kueri terlalu sempit (< 10 foto domain publik) → dilebarkan kata demi kata dari belakang
        let p = await poolNasa(isi, { f });
        for (let kata = isi.split(/\s+/); p.length < 10 && kata.length > 1;) { kata = kata.slice(0, -1); p = await poolNasa(kata.join(' '), { f }); }
        if (p.length < 10) throw new Error(`NASA "${isi}": hanya ${p.length} foto domain publik`);
        // foto utama: yang belum dipakai karya lain
        const u = p.findIndex((x) => !utamaDipakai.has(x.id));
        if (u > 0) p.unshift(...p.splice(u, 1));
        utamaDipakai.add(p[0].id);
        pool.set(n, p);
        log(`  NASA "${isi}": ${p.length} foto`);
      }
      const p = pool.get(n);
      const pilih = jenis === 'utama' ? p[0] : p[1 + (i % (p.length - 1))];
      return unduhNasa(pilih.id, { f });
    }
    throw new Error(`sumber tidak dikenal: ${adegan}`);
  };
}
