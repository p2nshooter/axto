/**
 * Semua berkas NFT ke IPFS, tidak disimpan di Cloudflare — pemilik, 2 Des 2026: „Pindahin ke IPFS jg, jgn di save di CF /
 * Semua file NFT pindahin ke ipfs“ · „Pastikan di IPFS cukup, klo ga cukup nanti sy bikin IPFS yg lagi filebase“.
 *
 * MODE=salin (bawaan) — TIDAK menghapus apa pun:
 *   - lukisan seri G- & eksklusif `gpu/<koleksi>/<id>.png|mp4` yang belum tercatat → satu kelompok CAR baru;
 *   - pratinjau mahakarya `<jalur>/karya/<nn>.png` (seri yang sudah lengkap di IPFS) → satu CAR per seri;
 *   - foto mahakarya `foto/<jalur>/<berkas>`: dicek ada di folder media seri di IPFS (ukuran sama, sebagian juga sidik
 *     SHA-256); yang belum ada → CAR per seri.
 *   Setiap berkas yang diunggah dicek terbaca dari gateway dengan SHA-256 yang sama sebelum dicatat di R2
 *   `cfg/ipfs-berkas.json` (dibaca worker: berkas yang tidak ada lagi di R2 diambil dari IPFS, worker/src/ipfs-berkas.js).
 * MODE=hapus — hapus dari R2 HANYA berkas yang tercatat dan saat itu juga terbaca di IPFS dengan ukuran sama. Dimulai
 *   berkas uji (satu per jenis): diunduh, dihapus, lalu harus tetap terbuka utuh lewat axto.io (SHA-256 sama). Bila tidak,
 *   berkas uji dikembalikan ke R2 dan tidak ada yang dihapus.
 * MODE=harian — salin, lalu hapus bila pemilik/run sebelumnya sudah mengaktifkan (catatan.hapusAktif sesudah uji lolos).
 *
 * Kuota gratis Filebase dibaca NYATA sebelum unggah (≤ 4,75 GB per akun; FILEBASE2_* dipakai bila akun pertama penuh).
 * Kunci hanya dari secret GitHub; tidak pernah dicetak.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readdirSync, statSync, rmSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { alamatIpfs } from '../worker/src/ipfs-berkas.js'; // aturan alamat SAMA dengan yang dibaca worker
import { bukaKunciVault } from './kunci-vault.mjs';

export { alamatIpfs };

export const KUNCI_CATATAN = 'cfg/ipfs-berkas.json';
export const GERBANG = ['https://ipfs.filebase.io/ipfs/', 'https://dweb.link/ipfs/', 'https://ipfs.io/ipfs/'];
export const BATAS_FILEBASE = 4.75e9;
export const RE_GPU = /^gpu\/(?!sig\/)[a-z][a-z-]*\/\d+\.(png|mp4)$/;
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));
export const sha = (b) => createHash('sha256').update(b).digest('hex');
const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;

/** Jalur publik axto.io untuk berkas uji (rute worker yang sama dengan pengunjung & OpenSea). */
export function urlPublik(key) {
  let m = /^foto\/(mahakarya\d*)\/(\d{2}-(?:utama0|lembar\d{1,2})\.(?:jpg|png|webp))$/.exec(key);
  if (m) return `https://axto.io/${m[1]}/foto/${m[2]}`;
  m = /^(mahakarya\d*)\/karya\/(\d{2})\.png$/.exec(key);
  if (m) return `https://axto.io/${m[1]}/img/${Number(m[2])}.png`;
  m = /^gpu\/([a-z-]+)\/(\d+)\.png$/.exec(key);
  if (m) return `https://axto.io/gpu/${m[1]}/${m[2]}.png`;
  return null;
}

/** Seri mahakarya yang sudah lengkap di IPFS (catatan ke-ipfs.mjs) — hanya seri ini yang berkasnya boleh pindah. */
export function seriLengkap(hasil, jumlah) {
  return Object.entries(hasil?.seri ?? {}).filter(([, s]) => s?.cidMedia && Number(s.karya) >= jumlah).map(([j]) => j).sort();
}

/** Jalankan dengan IO nyata atau tiruan (uji). */
export async function jalankan(io, { mode = 'salin', jumlahSeri = 50, log = console.log } = {}) {
  const cat = (await io.json(KUNCI_CATATAN)) ?? {};
  cat.v = 1;
  cat.seri ??= {};
  cat.berkas ??= {};
  cat.kelompok ??= [];
  const hasil = (await io.json('cfg/ipfs-hasil.json')) ?? { seri: {} };
  const lengkap = seriLengkap(hasil, jumlahSeri);
  const ringkas = { salin: [], hapus: null };
  const simpan = async () => { cat.diperbarui = io.sekarang(); await io.taruhJson(KUNCI_CATATAN, cat); };

  if (mode === 'salin' || mode === 'harian') {
    // 1) lukisan seri G- & eksklusif yang belum tercatat
    const gpu = (await io.daftar('gpu/')).filter((o) => RE_GPU.test(o.key));
    const baru = gpu.filter((o) => !cat.berkas[o.key] || Number(cat.berkas[o.key][1]) !== o.size); // baru / dilukis ulang
    log(`G-/eksklusif: ${gpu.length} berkas di R2 (${mb(gpu.reduce((n, o) => n + o.size, 0))}), ${baru.length} belum di IPFS`);
    if (baru.length) {
      const k = await io.kelompok(`gpu-${io.stempel()}`, baru.map((o) => ({ key: o.key, jalur: o.key.slice(4), size: o.size })));
      if (k) {
        for (const b of k.berkas) cat.berkas[b.key] = [`${k.cid}/${b.jalur}`, b.size];
        cat.kelompok.push({ id: k.id, cid: k.cid, akun: k.akun, berkas: k.berkas.length, byte: k.byte, at: io.sekarang() });
        ringkas.salin.push(`G-/eksklusif ${k.berkas.length} berkas → ipfs://${k.cid}`);
        await simpan();
      }
    }
    // 2) mahakarya: pratinjau asli + foto, per seri lengkap
    for (const J of lengkap) {
      const s = (cat.seri[J] ??= {});
      if (s.media && s.media !== hasil.seri[J].cidMedia) { s.foto = false; s.fotoTerverifikasi = 0; } // seri dibangun ulang
      s.media = hasil.seri[J].cidMedia;
      if (!s.asli) {
        const png = (await io.daftar(`${J}/karya/`)).filter((o) => /\/karya\/\d{2}\.png$/.test(o.key));
        if (png.length) {
          const k = await io.kelompok(`${J}-asli-${io.stempel()}`, png.map((o) => ({ key: o.key, jalur: o.key.split('/').pop(), size: o.size })));
          if (k && k.berkas.length === png.length) {
            s.asli = k.cid;
            s.asliBerkas = png.length;
            cat.kelompok.push({ id: k.id, cid: k.cid, akun: k.akun, berkas: png.length, byte: k.byte, at: io.sekarang() });
            ringkas.salin.push(`${J} pratinjau asli ${png.length} → ipfs://${k.cid}`);
            await simpan();
          }
        }
      }
      if (!s.foto) {
        const foto = (await io.daftar(`foto/${J}/`)).filter((o) => /^foto\/mahakarya\d*\/[\w.-]+$/.test(o.key));
        const cek = await io.cekUkuran(foto.map((o) => ({ key: o.key, jalur: `${s.media}/foto/${o.key.split('/').pop()}`, size: o.size })), 1);
        const ada = foto.filter((o) => cek[o.key]);
        const tidak = foto.filter((o) => !cek[o.key] && !cat.berkas[o.key]);
        // sidik SHA-256 contoh (±3 %, minimal 3): ukuran sama harus berarti isi sama
        const contoh = ada.filter((_, i) => i % 33 === 0).slice(0, 60);
        const beda = await io.cekSidik(contoh.map((o) => ({ key: o.key, jalur: `${s.media}/foto/${o.key.split('/').pop()}` })));
        if (beda.length) { log(`${J}: ${beda.length} foto contoh berbeda isi dengan IPFS (${beda.slice(0, 3).join(', ')}) — foto seri ini TIDAK dipindah`); continue; }
        if (tidak.length) {
          const k = await io.kelompok(`${J}-foto-${io.stempel()}`, tidak.map((o) => ({ key: o.key, jalur: o.key.split('/').pop(), size: o.size })));
          if (!k || k.berkas.length !== tidak.length) { log(`${J}: ${tidak.length} foto belum di IPFS gagal diunggah — dicoba lagi run berikutnya`); continue; }
          for (const b of k.berkas) cat.berkas[b.key] = [`${k.cid}/${b.jalur}`, b.size];
          cat.kelompok.push({ id: k.id, cid: k.cid, akun: k.akun, berkas: k.berkas.length, byte: k.byte, at: io.sekarang() });
        }
        s.foto = true;
        s.fotoTerverifikasi = ada.length;
        s.fotoLain = tidak.length;
        ringkas.salin.push(`${J} foto: ${ada.length} sudah di folder media IPFS (contoh SHA-256 ${contoh.length} cocok)${tidak.length ? `, ${tidak.length} diunggah` : ''}`);
        await simpan();
      }
    }
    log(`Salin: ${ringkas.salin.length ? ringkas.salin.join(' · ') : 'tidak ada berkas baru'}`);
  }

  const bolehHapus = mode === 'hapus' || (mode === 'harian' && cat.hapusAktif);
  if (bolehHapus) {
    // calon: berkas di R2 yang punya alamat IPFS menurut catatan
    const calon = [];
    for (const p of ['gpu/', ...lengkap.flatMap((J) => [`${J}/karya/`, `foto/${J}/`])]) {
      for (const o of await io.daftar(p)) {
        const jalur = alamatIpfs(cat, o.key);
        if (jalur && (RE_GPU.test(o.key) || /\/karya\/\d{2}\.png$/.test(o.key) || o.key.startsWith('foto/'))) calon.push({ ...o, jalur });
      }
    }
    const cek = await io.cekUkuran(calon, 2);
    const siap = calon.filter((o) => cek[o.key]);
    log(`Hapus: ${calon.length} berkas R2 punya salinan IPFS tercatat; ${siap.length} terbaca utuh di IPFS sekarang`);
    // berkas uji: satu per jenis yang terbuka lewat axto.io SEBELUM dihapus
    const uji = [];
    for (const jenis of [/^foto\//, /\/karya\/\d{2}\.png$/, /^gpu\/.*\.png$/]) {
      for (const o of siap.filter((x) => jenis.test(x.key))) {
        const url = urlPublik(o.key);
        const awal = url ? await io.unduhPublik(url) : null;
        if (!awal) continue;
        const asli = await io.ambil(o.key);
        if (!asli || sha(asli) !== sha(awal)) continue;
        uji.push({ ...o, url, asli });
        break;
      }
    }
    if (!uji.length) { log('Hapus dibatalkan: tidak ada berkas uji yang bisa dibuka lewat axto.io.'); ringkas.hapus = { dihapus: 0, batal: 'tanpa uji' }; return { cat, ringkas }; }
    for (const u of uji) await io.hapus(u.key);
    const gagal = [];
    for (const u of uji) {
      let ok = false;
      // catatan IPFS disimpan worker 5 menit per isolat → beri waktu sampai ±6 menit sebelum menyatakan gagal
      for (let i = 0; i < 8 && !ok; i += 1) {
        const b = await io.unduhPublik(`${u.url}`);
        ok = Boolean(b && sha(b) === sha(u.asli));
        if (!ok) await tidur(io.jeda ?? 45_000);
      }
      if (!ok) gagal.push(u);
    }
    if (gagal.length) {
      for (const u of uji) await io.taruh(u.key, u.asli);
      log(`Hapus DIBATALKAN: ${gagal.map((u) => u.url).join(', ')} tidak terbuka utuh lewat axto.io setelah dihapus dari R2 — berkas uji dikembalikan.`);
      ringkas.hapus = { dihapus: 0, batal: 'uji gagal' };
      return { cat, ringkas };
    }
    let n = uji.length;
    let byte = uji.reduce((s, u) => s + u.size, 0);
    for (const o of siap) {
      if (uji.some((u) => u.key === o.key)) continue;
      await io.hapus(o.key);
      n += 1;
      byte += o.size;
    }
    cat.hapusAktif = true;
    cat.terakhirHapus = { at: io.sekarang(), berkas: n, byte };
    await simpan();
    ringkas.hapus = { dihapus: n, byte, uji: uji.map((u) => u.url) };
    log(`Hapus: ${n} berkas (${mb(byte)}) dihapus dari R2 setelah ${uji.length} uji lewat axto.io lolos (${uji.map((u) => u.url).join(', ')})`);
  }
  return { cat, ringkas };
}

// ─────────────────────────────── IO nyata (GitHub Actions) ───────────────────────────────

async function ioNyata() {
  const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY, bucket: 'axto-nft-data' };
  if (!C.acc || !C.email || !C.key) throw new Error('kredensial akun Cloudflare lama (CF_LAMA_*) tidak ada');
  const API = `https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}`;
  const H = { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key };
  // antrean API Cloudflare: ±2,6 permintaan/detik (batas global API 1.200/5 menit dibagi dengan workflow lain)
  let antre = Promise.resolve();
  const giliran = () => { const p = antre.then(() => tidur(380)); antre = p; return p; };
  async function cf(path, init = {}) {
    for (let i = 0; i < 10; i += 1) {
      await giliran();
      const r = await fetch(`${API}${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(180_000) }).catch(() => null);
      if (r && (r.ok || r.status === 404 || (r.status >= 400 && r.status < 500 && r.status !== 429))) return r;
      await tidur(Math.min(60_000, (Number(r?.headers.get('retry-after')) || 0) * 1000 || 1500 * 2 ** i));
    }
    throw new Error(`Cloudflare API gagal: ${path.slice(0, 80)}`);
  }
  const obj = (key) => `/objects/${encodeURIComponent(key)}`;
  const akun = [
    { n: 'filebase-1', token: process.env.FILEBASE_API_TOKEN, secret: process.env.FILEBASE_API_SECRET, label: 'secret FILEBASE' },
    { n: 'filebase-2', token: process.env.FILEBASE2_API_TOKEN, secret: process.env.FILEBASE2_API_SECRET, label: 'secret FILEBASE2' },
  ].filter((a) => a.token && a.secret);
  /** Uji pasangan kunci gaya S3 di satu endpoint (baca saja: daftar bucket). Hasil = kode galat AWS, tanpa nilai kunci. */
  const cobaS3 = (a, endpoint) => {
    try {
      execFileSync('aws', ['s3api', 'list-buckets', '--endpoint-url', endpoint, '--region', 'us-east-1'], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, AWS_ACCESS_KEY_ID: a.token, AWS_SECRET_ACCESS_KEY: a.secret }, stdio: ['ignore', 'pipe', 'pipe'] });
      return 'diterima';
    } catch (e) {
      return (String(e.stderr ?? '').match(/\(([A-Za-z]+)\)/) ?? [])[1] ?? 'gagal';
    }
  };
  const BUCKET = process.env.FILEBASE_BUCKET || 'axto-mahakarya-ipfs';
  const aws = (a, ...args) => execFileSync('aws', [...args, '--endpoint-url', 'https://s3.filebase.com', '--region', 'us-east-1'], { encoding: 'utf8', maxBuffer: 256 << 20, env: { ...process.env, AWS_ACCESS_KEY_ID: a.token, AWS_SECRET_ACCESS_KEY: a.secret }, stdio: ['ignore', 'pipe', 'pipe'] });
  // akun IPFS tambahan dari kunci pemilik yang TERKUNCI di vault R2 (pemilik, 2 Des 2026: „save key nya di R2, dan lock …
  // ambil dan sambung ke situ IPFS dari situ“). Dipakai hanya bila Filebase menerimanya; nilainya tidak pernah dicetak.
  const catatanAkun = [];
  const kv = await bukaKunciVault('kunci-penyimpanan.json').catch(() => null);
  const sk = kv?.storacha;
  if (sk?.access_key && sk?.secret_access_key && !akun.some((a) => a.token === sk.access_key)) {
    // pemilik, 2 Des 2026: „Gunakan IPFS yg di file td untuk menyimpan project NFT“ → akun ini DIDAHULUKAN bila diterima
    const cal = { n: 'vault-storacha', token: sk.access_key, secret: sk.secret_access_key, label: 'kunci vault R2 („Storacha“)' };
    const fb = cobaS3(cal, 'https://s3.filebase.com');
    if (fb === 'diterima') { akun.unshift(cal); catatanAkun.push('IPFS dari berkas pemilik (kunci vault R2 „Storacha“) tersambung lewat Filebase — dipakai PERTAMA'); }
    else {
      const lain = [['4EVERLAND', 'https://endpoint.4everland.co'], ['Storj', 'https://gateway.storjshare.io']].map(([nama, e]) => `${nama} ${cobaS3(cal, e)}`).join(' · ');
      catatanAkun.push(`kunci „Storacha“ dari vault R2: Filebase ${fb} · ${lain} — belum bisa dipakai untuk IPFS`);
    }
  } else if (!kv) catatanAkun.push('kunci vault R2 (kunci-penyimpanan.json) belum ada — tersedia setelah saluran privat berjalan');
  if (!akun.length) throw new Error('akun Filebase tidak ada (secret maupun vault R2)');
  const pakai = new Map();
  function terpakai(a) {
    if (pakai.has(a.n)) return pakai.get(a.n);
    let n = 0;
    for (const b of JSON.parse(aws(a, 's3api', 'list-buckets')).Buckets ?? []) for (const o of JSON.parse(aws(a, 's3api', 'list-objects-v2', '--bucket', b.Name) || '{}').Contents ?? []) n += Number(o.Size ?? 0);
    pakai.set(a.n, n);
    return n;
  }
  const KERJA = process.env.KERJA || 'ipfs-kerja';
  const semua = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? semua(join(d, e.name)) : [join(d, e.name)]));
  async function ambil(key) {
    const r = await cf(obj(key));
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  }
  async function unduhGerbang(jalur, coba = 6) {
    for (let i = 0; i < coba; i += 1) {
      for (const g of GERBANG) {
        const r = await fetch(`${g}${jalur}`, { signal: AbortSignal.timeout(120_000) }).catch(() => null);
        if (r?.status === 200) return Buffer.from(await r.arrayBuffer());
      }
      await tidur(10_000 * (i + 1)); // impor CAR di Filebase bisa butuh beberapa saat
    }
    return null;
  }
  async function ukuranGerbang(jalur, coba = 2) {
    for (let i = 0; i < coba; i += 1) {
      for (const g of GERBANG) {
        const r = await fetch(`${g}${jalur}`, { method: 'HEAD', signal: AbortSignal.timeout(45_000) }).catch(() => null);
        if (r?.status === 200 && r.headers.get('content-length')) return Number(r.headers.get('content-length'));
        if (r?.status === 404) break; // gateway pertama yakin tidak ada → coba lagi nanti, bukan gateway lain
      }
      if (i + 1 < coba) await tidur(3000 * (i + 1));
    }
    return -1;
  }
  async function kolam(n, daftar, fn) {
    const antrean = [...daftar];
    await Promise.all(Array.from({ length: n }, async () => { for (let x = antrean.shift(); x; x = antrean.shift()) await fn(x); }));
  }
  return {
    sekarang: () => new Date().toISOString(),
    stempel: () => new Date().toISOString().replace(/[-:]/g, '').slice(0, 13),
    async json(key) { const r = await cf(obj(key)); return r.ok ? JSON.parse(await r.text()) : null; },
    async taruhJson(key, isi) { const r = await cf(obj(key), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(isi) }); if (!r.ok) throw new Error(`simpan ${key} gagal (${r.status})`); },
    async daftar(prefix) {
      const out = [];
      let cursor = '';
      do {
        const q = new URLSearchParams({ per_page: '1000', prefix, ...(cursor ? { cursor } : {}) });
        const j = await (await cf(`/objects?${q}`)).json();
        for (const o of j.result ?? []) out.push({ key: o.key, size: Number(o.size ?? 0) });
        cursor = j.result_info?.is_truncated ? j.result_info.cursor : '';
      } while (cursor);
      return out;
    },
    ambil,
    async taruh(key, body) { await cf(obj(key), { method: 'PUT', headers: { 'content-type': key.endsWith('.png') ? 'image/png' : key.endsWith('.mp4') ? 'video/mp4' : key.endsWith('.webp') ? 'image/webp' : 'image/jpeg' }, body }); },
    async hapus(key) { const r = await cf(obj(key), { method: 'DELETE' }); if (!r.ok && r.status !== 404) throw new Error(`hapus ${key} gagal (${r.status})`); },
    async unduhPublik(url) {
      const r = await fetch(url, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
      return r?.status === 200 ? Buffer.from(await r.arrayBuffer()) : null;
    },
    /** { key: true } untuk berkas yang terbaca di gateway dengan ukuran sama. */
    async cekUkuran(daftar, coba = 2) {
      const ok = {};
      await kolam(6, daftar, async (o) => { if ((await ukuranGerbang(o.jalur, coba)) === o.size) ok[o.key] = true; });
      return ok;
    },
    /** Kunci yang isi R2-nya BERBEDA dengan IPFS (SHA-256). */
    async cekSidik(daftar) {
      const beda = [];
      await kolam(3, daftar, async (o) => { const a = await ambil(o.key); const b = await unduhGerbang(o.jalur, 2); if (!a || !b || sha(a) !== sha(b)) beda.push(o.key); });
      return beda;
    },
    /** Unduh berkas dari R2 → folder → CAR → Filebase (akun yang masih muat) → cek SHA-256 tiap berkas dari gateway. */
    async kelompok(id, berkas) {
      const dir = join(KERJA, id);
      rmSync(dir, { recursive: true, force: true });
      const sidik = {};
      const ada = [];
      await kolam(3, berkas, async (b) => {
        const isi = await ambil(b.key);
        if (!isi || isi.length !== b.size) return;
        const f = join(dir, b.jalur);
        mkdirSync(dirname(f), { recursive: true });
        writeFileSync(f, isi);
        sidik[b.key] = sha(isi);
        ada.push(b);
      });
      if (!ada.length) return null;
      const byte = semua(dir).reduce((n, f) => n + statSync(f).size, 0);
      const a = akun.find((x) => terpakai(x) + byte * 1.02 <= BATAS_FILEBASE);
      if (!a) {
        console.log(`::warning::${id}: ${mb(byte)} TIDAK diunggah — kuota gratis penuh di ${akun.length} akun IPFS (terpakai ${akun.map((x) => `${x.n} ${mb(terpakai(x))}`).join(' / ')}). Tambahkan akun Filebase kedua (secret FILEBASE2_API_TOKEN / FILEBASE2_API_SECRET).`);
        return null;
      }
      const car = `${dir}.car`;
      const p = spawnSync('npx', ['--yes', 'ipfs-car@1.2.0', 'pack', dir, '--output', car], { encoding: 'utf8' });
      if (p.status !== 0) throw new Error(`ipfs-car pack: ${(p.stderr || p.stdout || '').slice(0, 200)}`);
      let cid = (`${p.stdout}\n${p.stderr}`.match(/baf[a-z0-9]{50,}/) ?? [])[0];
      if (!cid) { const r = spawnSync('npx', ['--yes', 'ipfs-car@1.2.0', 'roots', car], { encoding: 'utf8' }); cid = (`${r.stdout}\n${r.stderr}`.match(/baf[a-z0-9]{50,}/) ?? [])[0]; }
      if (!cid) throw new Error('CID CAR tidak terbaca');
      try { aws(a, 's3api', 'head-bucket', '--bucket', BUCKET); } catch { aws(a, 's3api', 'create-bucket', '--bucket', BUCKET); }
      aws(a, 's3api', 'put-object', '--bucket', BUCKET, '--key', `nft-${id}-${cid}.car`, '--body', car, '--metadata', 'import=car');
      pakai.set(a.n, terpakai(a) + statSync(car).size);
      // cek isi tiap berkas dari gateway (SHA-256 sama dengan R2)
      const lolos = [];
      await kolam(4, ada, async (b) => { const g = await unduhGerbang(`${cid}/${b.jalur}`); if (g && sha(g) === sidik[b.key]) lolos.push(b); });
      if (lolos.length !== ada.length) {
        console.log(`::warning::${id}: ${ada.length - lolos.length} dari ${ada.length} berkas belum terbaca utuh di IPFS — kelompok ini tidak dicatat, diulang run berikutnya`);
        return null;
      }
      rmSync(dir, { recursive: true, force: true });
      rmSync(car, { force: true });
      return { id, cid, akun: a.n, byte, berkas: lolos };
    },
    laporKuota() { return akun.map((x) => `${x.n} (${x.label}): ${mb(terpakai(x))} / 5 GB`).join(' · '); },
    catatanAkun,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const out = [];
  const log = (s) => { console.log(s); out.push(s); };
  const io = await ioNyata();
  const { JUMLAH } = await import('../engine/src/mahakarya.js');
  const mode = process.env.MODE || 'salin';
  log(`# Berkas NFT → IPFS (${mode}, ${new Date().toISOString().slice(0, 16)} UTC)`);
  for (const c of io.catatanAkun) log(`- ${c}`);
  log(`- kuota sebelum: ${io.laporKuota()}`);
  try {
    const { ringkas } = await jalankan(io, { mode, jumlahSeri: JUMLAH ?? 50, log: (s) => log(`- ${s}`) });
    log(`- kuota sesudah: ${io.laporKuota()}`);
    if (ringkas.hapus?.batal === 'uji gagal') process.exitCode = 1;
  } catch (e) {
    log(`- GAGAL: ${String(e?.message ?? e).slice(0, 300)}`);
    process.exitCode = 1;
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
}
