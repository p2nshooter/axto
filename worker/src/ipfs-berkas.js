/**
 * Berkas NFT dari IPFS — pemilik, 2 Des 2026: „Pindahin ke IPFS jg, jgn di save di CF / Semua file NFT pindahin ke ipfs“.
 *
 * Lukisan seri G- & eksklusif (`gpu/<koleksi>/<id>.png|mp4`), pratinjau mahakarya (`<jalur>/karya/<nn>.png`) dan foto
 * mahakarya (`foto/<jalur>/<berkas>`) disalin ke IPFS oleh `ops/nft-ke-ipfs.mjs`, dicek terbaca utuh dari gateway, baru
 * dihapus dari R2. R2 hanya tempat singgah karya baru sampai salinan harian berikutnya.
 *
 * Urutan baca: R2 (karya baru yang belum disalin) → IPFS menurut catatan `cfg/ipfs-berkas.json`:
 *   { seri: { <jalur>: { media: <CID folder media seri>, asli: <CID pratinjau asli>, foto: true } },
 *     berkas: { <kunci R2>: [<CID>/<jalur di dalamnya>, <ukuran byte>] } }
 * Isi alamat IPFS tidak pernah berubah → respons gateway di-cache di tepi Cloudflare setahun.
 */
export const GERBANG = ['https://ipfs.filebase.io/ipfs/', 'https://dweb.link/ipfs/', 'https://ipfs.io/ipfs/'];
export const KUNCI_CATATAN = 'cfg/ipfs-berkas.json';
const UMUR_CATATAN = 5 * 60_000;
const JENIS = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', json: 'application/json' };
export const jenisBerkas = (key) => JENIS[String(key).split('.').pop().toLowerCase()] ?? 'application/octet-stream';

let memo = { at: 0, isi: null, janji: null };
/** Untuk uji: lupakan catatan yang tersimpan di memori isolat. */
export function lupakanCatatan() { memo = { at: 0, isi: null, janji: null }; }

/** Catatan IPFS (dibaca sekali per 5 menit per isolat; gagal baca → catatan lama atau kosong). */
export async function catatanIpfs(env, now = Date.now()) {
  if (memo.isi && now - memo.at < UMUR_CATATAN) return memo.isi;
  if (!memo.janji) {
    memo.janji = (async () => {
      try {
        const o = await env.STORE.get(KUNCI_CATATAN);
        return o ? await o.json() : {};
      } catch {
        return memo.isi ?? {};
      }
    })().then((isi) => { memo = { at: Date.now(), isi, janji: null }; return isi; });
  }
  return memo.janji;
}

/** Alamat `<CID>/<jalur>` untuk satu kunci R2 menurut catatan, atau null. */
export function alamatIpfs(cat, key) {
  const b = cat?.berkas?.[key];
  if (Array.isArray(b) && b[0]) return b[0];
  let m = /^foto\/(mahakarya\d*)\/([\w.-]+)$/.exec(key);
  if (m && cat?.seri?.[m[1]]?.media && cat.seri[m[1]].foto) return `${cat.seri[m[1]].media}/foto/${m[2]}`;
  m = /^(mahakarya\d*)\/karya\/(\d{2})\.png$/.exec(key);
  if (m && cat?.seri?.[m[1]]?.asli) return `${cat.seri[m[1]].asli}/${m[2]}.png`;
  return null;
}

/** Ukuran berkas yang tercatat (dipakai video agar Range tetap jalan), atau 0. */
export function ukuranTercatat(cat, key) {
  const b = cat?.berkas?.[key];
  return Array.isArray(b) ? Number(b[1]) || 0 : 0;
}

async function dariGerbang(jalur, { range, f = fetch, metode = 'GET' } = {}) {
  for (const g of GERBANG) {
    const r = await f(`${g}${jalur}`, {
      method: metode,
      headers: range ? { range } : {},
      cf: { cacheEverything: true, cacheTtl: 31_536_000 },
      signal: AbortSignal.timeout(25_000),
    }).catch(() => null);
    if (r && (r.status === 200 || r.status === 206)) return r;
  }
  return null;
}

/**
 * Berkas NFT berbentuk seperti objek R2 ({ body, size, httpMetadata, arrayBuffer() }): dari R2 bila masih ada, selain itu
 * dari IPFS. `opsi.range` = { offset, length } untuk video. null bila tidak ada di keduanya.
 */
export async function berkasNft(env, key, opsi = {}) {
  const o = await env.STORE.get(key, opsi.range ? { range: opsi.range } : undefined);
  if (o) return o;
  const cat = await catatanIpfs(env);
  const jalur = alamatIpfs(cat, key);
  if (!jalur) return null;
  const rg = opsi.range ? `bytes=${opsi.range.offset}-${opsi.range.offset + opsi.range.length - 1}` : null;
  const r = await dariGerbang(jalur, { range: rg, f: opsi.fetch });
  if (!r) return null;
  const panjang = Number(r.headers.get('content-length')) || 0;
  const total = Number((/\/(\d+)$/.exec(r.headers.get('content-range') ?? '') ?? [])[1]) || ukuranTercatat(cat, key) || panjang;
  return {
    key,
    body: r.body,
    size: total,
    httpMetadata: { contentType: jenisBerkas(key) },
    sumber: 'ipfs',
    arrayBuffer: () => r.arrayBuffer(),
  };
}

/** Ukuran berkas NFT tanpa mengunduh: R2 head, selain itu catatan IPFS (video tercatat dengan ukurannya). */
export async function ukuranNft(env, key) {
  const h = await env.STORE.head(key);
  if (h) return h.size;
  return ukuranTercatat(await catatanIpfs(env), key);
}
