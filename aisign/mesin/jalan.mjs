/**
 * Mesin autopost aisign.my.id — satu putaran (workflow aisign-post.yml, tiap 30 menit).
 *
 * Perintah pemilik (29–30 Nov 2026): fokus promosi NFT axto.io & OpenSea ke 3 akun X; pekerjaan pertama hapus semua
 * posting lama sampai bersih + BIO elegan; @axtodigital berhenti mengikuti semua akun; lalu 17 posting/hari per akun,
 * kata-kata elegan sesuai karya, tagar kolektor NFT, tanpa rahasia perusahaan & tanpa kata koin; riwayat rapi per akun.
 *
 * Fase per akun (status di R2 `aisign/status/<akun>.json`): bio → (axtodigital) berhenti-ikuti → bersihkan posting →
 * posting. Batas laju X dihormati (429 → jeda sampai reset); fase yang tidak diizinkan tier API (401/403) dicatat lalu
 * dilewati agar posting tetap berjalan. Kunci diambil dari R2 privat, tidak pernah dicetak.
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { klien, klienOAuth2, GalatX, belumProject } from './x.mjs';
import { AKUN, BIO, POSTING_PER_HARI, JEDA_MENIT, tulisPosting } from './konten.mjs';

const BUCKET = 'axto-nft-data';
const KOLEKSI = ['time', 'stamp', 'quran', 'model', 'hadith']; // koleksi publik: ada di axto.io & OpenSea
const BASE = 'https://axto.io';
const HAPUS_PER_PUTARAN = 40;
/** Batas „posting lama“ yang boleh dibersihkan: sebelum perintah pemilik 30 Nov 2026 (posting sesudahnya dibiarkan). */
export const BATAS_POSTING_LAMA = Date.parse('2026-11-30T00:00:00Z');
const BERHENTI_IKUTI_PER_PUTARAN = 40;

const tmp = mkdtempSync(join(tmpdir(), 'aisign-'));
function r2get(key) {
  const f = join(tmp, 'g');
  try { execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'get', `${BUCKET}/${key}`, '--file', f, '--remote'], { stdio: 'pipe' }); return readFileSync(f, 'utf8'); } catch { return null; }
}
function r2put(key, obj) {
  const f = join(tmp, 'p');
  writeFileSync(f, JSON.stringify(obj, null, 1));
  execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', `${BUCKET}/${key}`, '--file', f, '--content-type', 'application/json', '--remote'], { stdio: 'pipe' });
}
const r2json = (key) => { const t = r2get(key); try { return t ? JSON.parse(t) : null; } catch { return null; } };

const ringkas = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`, { flag: 'a' }); };
const hariIni = () => new Date().toISOString().slice(0, 10);

/** Galat X → catatan singkat tanpa isi rahasia. */
const catat = (e) => {
  if (!(e instanceof GalatX)) return String(e?.message ?? e).slice(0, 200);
  const i = e.isi ?? {};
  // X mengirim title + reason (mis. client-not-enrolled, oauth1-permissions) + detail — tidak memuat kunci
  return `${e.status} ${[i.title, i.reason, i.detail ?? i.errors?.[0]?.message].filter(Boolean).join(' · ') || JSON.stringify(i)}`.slice(0, 300);
};
/** 429 → jeda sampai reset X (detik epoch), minimal 15 menit. */
function jedaDari(e) {
  const r = e?.lim?.reset24 && e?.lim?.sisa24 === 0 ? e.lim.reset24 : e?.lim?.reset;
  return Math.max(Date.now() + 15 * 60_000, r ? r * 1000 : 0);
}

/** Pilih satu karya publik yang halamannya hidup, dengan judul & harga. */
async function pilihKarya(stats, urutan) {
  const { tokenInfo } = await import('../../engine/src/opensea.js'); // harga & edisi sama persis dengan listing OpenSea
  for (let coba = 0; coba < 8; coba += 1) {
    const col = KOLEKSI[(urutan + coba) % KOLEKSI.length];
    const n = stats?.collections?.[col]?.produced ?? 0;
    if (!n) continue;
    const id = 1 + Math.floor(Math.random() * n);
    const info = tokenInfo(col, id);
    if (!info) continue;
    const url = `${BASE}/en/nft/${col}/${id}`;
    const r = await fetch(url, { headers: { 'user-agent': 'aisign-autopost/1.0' } });
    if (!r.ok) continue;
    const html = await r.text();
    const judul = /<meta property="og:title" content="([^"]*)"/.exec(html)?.[1]?.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    return { col, id, judul, harga: info.priceUsd, edisi: info.supply, url, gambar: `${BASE}/img/${col}/${id}.svg` };
  }
  throw new Error('tidak ada karya yang bisa dipilih');
}

/** SVG beranimasi → PNG 1080×1080 (bingkai setelah animasi berjalan) dengan Chromium. */
async function render(browser, svgUrl) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  try {
    await page.setContent(`<html><body style="margin:0;background:#0b0b10;display:grid;place-items:center;height:100vh"><img src="${svgUrl}" style="width:1080px;height:1080px;object-fit:contain"></body></html>`);
    await page.waitForFunction(() => document.images[0]?.complete && document.images[0].naturalWidth > 0, null, { timeout: 30_000 });
    await page.waitForTimeout(1800);
    return await page.screenshot({ type: 'png' });
  } finally { await page.close(); }
}

/** Coba v2; bila aplikasi belum di Project (403 client-not-enrolled) pakai v1.1. */
async function v2atauV1(v2, v1) {
  try { return await v2(); } catch (e) {
    if (!belumProject(e)) throw e;
    // v1.1 dicoba; bila juga ditolak, galat v2 (lebih jelas: aplikasi belum di Project) yang dilaporkan
    try { return await v1(); } catch { throw e; }
  }
}

/**
 * Klien X untuk satu akun: OAuth 2.0 (token di R2 privat `private/x-oauth/<akun>.json` hasil axto.io/x/callback, atau token
 * awal dari pemilik di `private/x-oauth2-awal.json`) lebih dulu; OAuth 1.0a hanya cadangan (log nyata 30 Nov 2026: ditolak
 * 403 client-not-enrolled). Token yang disegarkan langsung disimpan kembali ke R2 privat.
 */
export function klienAkun(nama, { kunci, awal, bacaToken = (k) => r2json(k), tulisToken = (k, v) => r2put(k, v) }) {
  const kred = awal?.akun?.[nama] ?? null;
  const key = `private/x-oauth/${nama}.json`;
  const simpan = bacaToken(key) ?? (kred?.refresh_token || kred?.access_token ? { akun: nama, access_token: kred.access_token ?? null, refresh_token: kred.refresh_token ?? null, kedaluwarsa: kred.kedaluwarsa ?? 0 } : null);
  if (simpan && kred?.client_id) {
    return { x: klienOAuth2({ token: simpan, kred, simpan: async (t) => tulisToken(key, { ...simpan, ...t, akun: nama }) }), userId: simpan.user_id ?? null, jalur: 'OAuth 2.0' };
  }
  if (kunci?.x?.[nama]) return { x: klien(kunci.x[nama]), userId: String(kunci.x[nama].access_token).split('-')[0], jalur: 'OAuth 1.0a' };
  return null;
}

async function satuAkun(nama, akun, ctx) {
  const st = r2json(`aisign/status/${nama}.json`) ?? { akun: nama, fase: 'bio', dihapus: 0, berhentiIkuti: 0, totalPosting: 0 };
  const log = [];
  // jeda „menunggu aplikasi X dipasang ke Project“ tidak berlaku lagi bila akun kini memakai OAuth 2.0
  if (akun.x.oauth2 && st.perluTindakanPemilik) { delete st.perluTindakanPemilik; delete st.jedaSampai; log.push('beralih ke OAuth 2.0'); }
  if (st.jedaSampai && st.jedaSampai > Date.now()) { ringkas(`- **@${nama}**: jeda batas laju X sampai ${new Date(st.jedaSampai).toISOString()}`); return; }
  const x = akun.x;
  st.jalur = akun.jalur;
  try {
    if (!st.userId || (x.oauth2 && !/^\d+$/.test(String(st.userId)))) st.userId = akun.userId ?? null;
    if (!st.userId || (!st.username && !st.profilDicoba)) { st.profilDicoba = true; try { const me = await x.saya(); st.username = me.username; st.userId = me.id ?? st.userId; } catch (e) { if (e?.status === 429) throw e; log.push(`profil: ${catat(e)}`); } }

    // Fase yang dulu dilewati karena v2 ditolak dicoba lagi (kini ada jalur v1.1): pembersihan & berhenti-ikuti tetap
    // pekerjaan pertama pemilik; BIO yang gagal dicoba ulang paling cepat 6 jam sekali.
    if (ctx.fitur?.bersihkan === true && st.fase === 'posting' && st.berhentiIkutiGalat && nama === 'axtodigital') { delete st.berhentiIkutiGalat; st.fase = 'berhenti-ikuti'; }
    else if (ctx.fitur?.bersihkan === true && st.fase === 'posting' && st.bersihkanGalat && !st.bersihSelesai) { delete st.bersihkanGalat; st.fase = 'bersihkan'; }
    if (st.bio && !st.bio.ok && st.fase !== 'bio' && Date.now() - Date.parse(st.bio.at ?? 0) > 6 * 3600_000) {
      try { await x.bio(BIO[nama]); st.bio = { ok: true, at: new Date().toISOString() }; log.push('BIO diperbarui'); }
      catch (e) { if (e?.status === 429) throw e; st.bio = { ok: false, galat: catat(e), at: new Date().toISOString() }; }
    }

    if (st.fase === 'bio') {
      try { await x.bio(BIO[nama]); st.bio = { ok: true, at: new Date().toISOString() }; log.push('BIO diperbarui'); }
      catch (e) { if (e?.status === 429) throw e; st.bio = { ok: false, galat: catat(e), at: new Date().toISOString() }; log.push(`BIO gagal: ${catat(e)}`); }
      st.fase = nama === 'axtodigital' ? 'berhenti-ikuti' : 'bersihkan';
    }

    // Hemat kredit X: berhenti-ikuti & pembersihan membaca daftar (berbayar per item) — hanya bila pemilik menyalakannya
    // (`aisign/cfg/fitur.json` {bersihkan:true}) dan paling sering sekali sehari; bawaan langsung ke fase posting.
    const bolehBaca = ctx.fitur?.bersihkan === true && st.terakhirBaca !== hariIni();
    if ((st.fase === 'berhenti-ikuti' || st.fase === 'bersihkan') && !bolehBaca) { st.fase = 'posting'; log.push('bersihkan/berhenti-ikuti dimatikan (hemat kredit X)'); }
    if (bolehBaca && (st.fase === 'berhenti-ikuti' || st.fase === 'bersihkan')) st.terakhirBaca = hariIni();
    if (st.fase === 'berhenti-ikuti') {
      try {
        const data = await v2atauV1(async () => (await x.mengikuti(st.userId, BERHENTI_IKUTI_PER_PUTARAN)).data, () => x.v1.mengikuti(st.userId));
        if (!data.length) { st.fase = 'bersihkan'; log.push('following sudah kosong'); }
        for (const u of data.slice(0, BERHENTI_IKUTI_PER_PUTARAN)) { await v2atauV1(() => x.berhentiIkuti(st.userId, u.id), () => x.v1.berhentiIkuti(u.id)); st.berhentiIkuti += 1; }
        if (data.length) log.push(`berhenti mengikuti ${data.length} akun (total ${st.berhentiIkuti})`);
      } catch (e) {
        if (e?.status === 429) throw e;
        st.berhentiIkutiGalat = catat(e); st.fase = 'bersihkan'; log.push(`berhenti-ikuti tidak diizinkan API: ${catat(e)}`);
      }
    }

    if (st.fase === 'bersihkan') {
      try {
        const data = await v2atauV1(async () => (await x.posting(st.userId, 100)).data, () => x.v1.posting(st.userId));
        // „posting lama“ = dibuat sebelum perintah pemilik (30 Nov 2026); posting manual sesudahnya tidak pernah dihapus
        const lama = data.filter((t) => !(st.milikMesin ?? []).includes(t.id) && (!t.created_at || Date.parse(t.created_at) < BATAS_POSTING_LAMA));
        if (!lama.length) { st.fase = 'posting'; st.bersihSelesai = new Date().toISOString(); log.push(`posting lama bersih (total dihapus ${st.dihapus})`); }
        for (const t of lama.slice(0, HAPUS_PER_PUTARAN)) { await v2atauV1(() => x.hapus(t.id), () => x.v1.hapus(t.id)); st.dihapus += 1; }
        if (lama.length) log.push(`hapus ${Math.min(lama.length, HAPUS_PER_PUTARAN)} posting lama (total ${st.dihapus})`);
      } catch (e) {
        if (e?.status === 429) throw e;
        st.bersihkanGalat = catat(e); st.fase = 'posting'; log.push(`pembersihan tidak diizinkan API: ${catat(e)} — lanjut posting`);
      }
    }

    if (st.fase === 'posting') {
      if (st.hari !== hariIni()) { st.hari = hariIni(); st.hariIni = 0; }
      const jatuhTempo = !st.berikutnya || Date.now() >= st.berikutnya;
      if (jatuhTempo && st.hariIni < POSTING_PER_HARI) {
        const nft = await pilihKarya(ctx.stats, st.totalPosting + AKUN.indexOf(nama));
        const teks = tulisPosting(nft, nama, st.totalPosting, { tautan: ctx.fitur?.tautan === true });
        let media = [];
        try { const png = await render(ctx.browser(), nft.gambar); media = [await v2atauV1(() => x.unggahGambar(png), () => x.v1.unggahGambar(png))].filter(Boolean); }
        catch (e) { if (e?.status === 429) throw e; log.push(`gambar gagal (${catat(e)}) — posting tanpa gambar`); }
        const { id } = await v2atauV1(() => x.tweet(teks, media), () => x.v1.tweet(teks, media));
        st.hariIni += 1; st.totalPosting += 1;
        st.milikMesin = [id, ...(st.milikMesin ?? [])].slice(0, 300);
        st.berikutnya = Date.now() + JEDA_MENIT * 60_000;
        const key = `aisign/riwayat/${nama}/${hariIni()}.json`;
        const hari = r2json(key) ?? { akun: nama, tanggal: hariIni(), posting: [] };
        hari.posting.push({ at: new Date().toISOString(), id, url: `https://x.com/${st.username ?? nama}/status/${id}`, teks, nft: { col: nft.col, id: nft.id, url: nft.url, harga: nft.harga }, gambar: media.length > 0 });
        r2put(key, hari);
        log.push(`posting #${st.hariIni} hari ini: ${nft.col} #${nft.id}`);
      } else log.push(st.hariIni >= POSTING_PER_HARI ? `kuota ${POSTING_PER_HARI}/hari tercapai` : `posting berikutnya ${new Date(st.berikutnya).toISOString().slice(11, 16)} UTC`);
    }
    st.galatTerakhir = null;
  } catch (e) {
    st.galatTerakhir = { at: new Date().toISOString(), galat: catat(e) };
    if (e?.status === 429) { st.jedaSampai = jedaDari(e); log.push(`batas laju X — jeda sampai ${new Date(st.jedaSampai).toISOString()}`); }
    else if (e?.status === 402) {
      // uji nyata 30 Nov 2026: „402 Payment Required · credits depleted“ — kredit API X aplikasi akun ini habis/kosong
      st.jedaSampai = Date.now() + 6 * 3600_000;
      st.perluTindakanPemilik = 'Isi kredit API X untuk aplikasi akun ini di console.x.com (Billing / Credits), lalu mesin melanjutkan sendiri.';
      log.push('kredit API X habis — menunggu pemilik mengisi kredit (coba lagi 6 jam)');
    }
    else if (belumProject(e)) {
      // 30 Nov 2026: v2 → client-not-enrolled, v1.1 → hanya media & oauth. Tidak ada yang bisa dilakukan kode sampai pemilik
      // memasang aplikasi X ke Project di console.x.com — coba lagi 3 jam sekali, tanpa membanjiri API.
      st.jedaSampai = Date.now() + 3 * 3600_000;
      st.perluTindakanPemilik = 'Pasang aplikasi X akun ini ke sebuah Project di console.x.com (Projects & Apps), lalu mesin melanjutkan sendiri.';
      log.push('menunggu aplikasi X dipasang ke Project (coba lagi 3 jam)');
    }
    else log.push(`galat: ${catat(e)}`);
  }
  st.diperbarui = new Date().toISOString();
  r2put(`aisign/status/${nama}.json`, st);
  ringkas(`- **@${st.username ?? nama}** [${st.fase}]: ${log.join(' · ') || '—'}`);
}

if (process.argv[1] && /jalan\.mjs$/.test(process.argv[1])) {
  const kunci = r2json('private/social-credentials.json');
  const awal = r2json('private/x-oauth2-awal.json');
  if (!kunci?.x && !awal?.akun) { ringkas('## aisign\n\nKunci sosial media belum ada di R2 privat (private-bundle.yml belum berjalan).'); process.exit(0); }
  // kunci 2FA khusus aisign.my.id (pemilik, 1 Des 2026) — hanya dicek ADA/TIDAK, isinya tidak pernah dibaca/dicetak
  ringkas(`2FA aisign.my.id: ${r2get('private/aisign-2fa.json') ? 'kunci tersimpan di R2 ✓' : 'kunci BELUM ADA'}`);
  const jeda = r2json('aisign/cfg/jeda.json');
  const fitur = r2json('aisign/cfg/fitur.json') ?? {}; // {bersihkan, tautan} — bawaan mati (hemat kredit X)
  if (jeda?.semua) { ringkas('## aisign\n\nAutopost dijeda dari portal admin.'); process.exit(0); }
  const stats = await (await fetch(`${BASE}/api/stats`)).json().catch(() => null);
  let browser = null;
  const ctx = { stats, browser: () => browser, fitur };
  const { chromium } = await import('playwright');
  browser = await chromium.launch();
  ringkas(`## aisign — putaran ${new Date().toISOString()}\n`);
  try {
    for (const nama of AKUN) {
      const akun = klienAkun(nama, { kunci, awal });
      if (!akun) { ringkas(`- @${nama}: kunci tidak ada`); continue; }
      if (jeda?.[nama]) { ringkas(`- @${nama}: dijeda dari portal admin`); continue; }
      await satuAkun(nama, akun, ctx);
    }
  } finally { await browser.close(); }
}
