/**
 * Produksi mahakarya (workflow mahakarya.yml): untuk setiap nomor 1–50 yang belum lahir — Claude menulis seninya
 * (mesin.mjs), pemeriksa mutu di Chromium menguji (mutu.mjs), pratinjau PNG dipotret dari pemutar asli, lalu karya
 * disimpan TULIS-SEKALI ke R2 privat `axto-nft-data/mahakarya/karya/<nn>.json` + `<nn>.png`. Indeks & status ringkas untuk
 * worker/Portal admin di `mahakarya/indeks.json` dan `mahakarya/status.json`. Kredit API habis → berhenti aman.
 *
 * ENV: ANTHROPIC_API_KEY, CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID, [MAHAKARYA_MAKS] (karya per putaran),
 *      [MAHAKARYA_PARALEL] (panggilan bersamaan, bawaan 3), [MAHAKARYA_MENIT] (anggaran waktu, bawaan 150)
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JUMLAH, mahakarya, nomor, jalurSeri } from '../engine/src/mahakarya.js';
import { tulisKarya, kreditHabis, MODEL } from './mesin.mjs';
import { periksaMutu, pratinjau } from './mutu.mjs';
import { karyaMandiri } from './mandiri.mjs';
import { karyaSeri2 } from './seri2.mjs';

const SERI = Number(process.env.MAHAKARYA_SERI || 1);
const J = jalurSeri(SERI); // awalan R2 & URL: mahakarya (seri 1) / mahakarya2 (seri 2)
const buat = (n, coba) => (SERI === 2 ? karyaSeri2(n, coba) : karyaMandiri(n, coba));

const B = 'axto-nft-data';
const tmp = mkdtempSync(join(tmpdir(), 'axto-mk-'));
let seq = 0;
function r2get(key) {
  const f = join(tmp, `g${seq += 1}`);
  try { execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'get', `${B}/${key}`, '--file', f, '--remote'], { stdio: 'pipe' }); return readFileSync(f); } catch { return null; }
}
function r2put(key, data, type) {
  const f = join(tmp, `p${seq += 1}`);
  writeFileSync(f, data);
  execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', `${B}/${key}`, '--file', f, '--content-type', type, '--remote'], { stdio: 'pipe' });
}
const json = (key) => { const b = r2get(key); try { return b ? JSON.parse(b.toString('utf8')) : null; } catch { return null; } };
const ringkas = (s) => process.env.GITHUB_STEP_SUMMARY && writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`, { flag: 'a' });

export async function jalankan({ client, browser, maks = Number(process.env.MAHAKARYA_MAKS || JUMLAH), paralel = Number(process.env.MAHAKARYA_PARALEL || 3), menit = Number(process.env.MAHAKARYA_MENIT || 150), log = console.log } = {}) {
  const t0 = Date.now();
  const indeks = json(`${J}/indeks.json`) ?? { karya: {} };
  indeks.karya ??= {};
  const usage = { masuk: 0, keluar: 0, cacheBaca: 0 };
  const gagal = [];
  let berhenti = null;
  const simpanStatus = (step) => r2put(`${J}/status.json`, JSON.stringify({ at: new Date().toISOString(), step, model: MODEL, dibuat: Object.keys(indeks.karya).length, total: JUMLAH, gagal, usage, berhenti }), 'application/json');
  // karya yang sudah ada di R2 tapi belum di indeks (putaran terputus) — pulihkan dari berkasnya
  // (karya yang sudah lahir TIDAK PERNAH ditulis ulang — bisa jadi sudah dicetak & dijual)
  const antre = [];
  for (let n = 1; n <= JUMLAH; n += 1) {
    if (indeks.karya[n]) continue;
    const ada = json(`${J}/karya/${nomor(n)}.json`);
    if (ada?.makro) { indeks.karya[n] = { en: ada.en, teknik: ada.teknik, palet: ada.palet, dhash: ada.dhash, dibuat: ada.dibuat }; continue; }
    antre.push(n);
  }
  if (!antre.length) { simpanStatus('selesai'); log('Semua 50 mahakarya sudah lahir.'); return { dibuat: 0, gagal }; }
  const target = antre.slice(0, maks);
  log(`Mahakarya belum lahir: ${antre.length}; putaran ini: ${target.join(', ')}`);
  simpanStatus('berjalan');

  // satu halaman Chromium per pemeriksa; pemeriksaan berurutan (kunci) agar pengukuran waktu adil
  const page = await browser.newPage();
  let kunci = Promise.resolve();
  const antrian = (fn) => { const p = kunci.then(fn, fn); kunci = p.catch(() => {}); return p; };
  const lain = () => Object.entries(indeks.karya).map(([n, o]) => ({ n: Number(n), ...o }));

  async function lahirkan(n, k, cek, model, coba) {
    const m = mahakarya(n, SERI);
    const png = await antrian(() => pratinjau(page, k));
    const rekaman = { versi: 1, ...k, dhash: cek.dhash, stat: cek.stat, model, dibuat: new Date().toISOString() };
    r2put(`${J}/karya/${nomor(n)}.png`, png, 'image/png');
    r2put(`${J}/karya/${nomor(n)}.json`, JSON.stringify(rekaman), 'application/json');
    indeks.karya[n] = { en: m.en, teknik: k.teknik, palet: k.palet, dhash: cek.dhash, dibuat: rekaman.dibuat, model };
    r2put(`${J}/indeks.json`, JSON.stringify(indeks), 'application/json');
    log(`✓ #${n} "${m.en}" lahir (${model}, percobaan ${coba}; ${k.teknik})`);
    ringkas(`- ✅ #${n} **${m.en}** — ${k.teknik} (${model})`);
  }

  // Mesin mandiri (Claude Code): dipakai bila kredit Anthropic habis / tanpa kunci / Claude gagal 3 kali. Pemeriksa sama.
  async function mandiri(n) {
    const m = mahakarya(n, SERI);
    let alasan = '';
    for (let coba = 0; coba < 4; coba += 1) {
      const k = { n, seri: SERI, en: m.en, id: m.id, tema: m.tema.key, ...buat(n, coba) };
      const cek = await antrian(() => periksaMutu(page, k, lain()));
      if (cek.ok) { await lahirkan(n, k, cek, 'axto-mandiri (Claude Code)', coba + 1); return true; }
      alasan = cek.alasan;
    }
    gagal.push({ n, alasan: `mandiri: ${alasan.slice(0, 280)}` });
    ringkas(`- ❌ #${n} ${m.en} (mandiri): ${alasan.slice(0, 200)}`);
    return false;
  }

  async function satu(n) {
    const m = mahakarya(n, SERI);
    if (!client || SERI === 2) { await mandiri(n); return; }
    let ulang = null;
    for (let coba = 1; coba <= 3; coba += 1) {
      if (berhenti || Date.now() - t0 > menit * 60_000) return;
      let r;
      try { r = await tulisKarya(client, n, { lain: lain(), ulang }); } catch (e) {
        if (kreditHabis(e)) { berhenti = `kredit API Anthropic habis/batas belanja (${e.status})`; return; }
        ulang = null;
        log(`#${n} percobaan ${coba}: galat API ${e.status ?? ''} ${String(e.message).slice(0, 200)}`);
        continue;
      }
      if (r.usage) { usage.masuk += r.usage.input_tokens ?? 0; usage.keluar += r.usage.output_tokens ?? 0; usage.cacheBaca += r.usage.cache_read_input_tokens ?? 0; }
      if (r.ditolak || r.terpotong) { log(`#${n} percobaan ${coba}: ${r.ditolak ? 'ditolak model' : 'terpotong max_tokens'}`); ulang = null; continue; }
      const k = { n, seri: SERI, en: m.en, id: m.id, tema: m.tema.key, ...r.hasil, palet: (r.hasil.palet ?? []).filter((x) => /^#[0-9a-fA-F]{6}$/.test(x)).slice(0, 8) };
      const cek = await antrian(() => periksaMutu(page, k, lain()));
      if (!cek.ok) {
        log(`#${n} percobaan ${coba} ditolak pemeriksa: ${cek.alasan}`);
        ulang = { alasan: cek.alasan, makro: k.makro, mikro: k.mikro };
        continue;
      }
      // cek lagi terhadap karya yang lahir selama karya ini diperiksa (paralel)
      const cek2 = lain().filter((o) => o.n !== n).length ? await antrian(() => periksaMutu(page, k, lain())) : cek;
      if (!cek2.ok) { ulang = { alasan: cek2.alasan, makro: k.makro, mikro: k.mikro }; continue; }
      await lahirkan(n, k, cek, r.model, coba);
      return;
    }
    if (berhenti) return; // sisa dikerjakan mesin mandiri di bawah
    log(`#${n}: Claude gagal 3 kali (${ulang?.alasan?.slice(0, 160) ?? 'galat API'}) — dikerjakan mesin mandiri`);
    await mandiri(n);
  }

  const sisa = [...target];
  await Promise.all(Array.from({ length: Math.max(1, paralel) }, async () => {
    while (sisa.length && !berhenti) await satu(sisa.shift());
  }));
  // kredit habis → kembali ke mesin mandiri (pemilik: „jika anthropic habis maka kembali ke anda“)
  const belum = target.filter((n) => !indeks.karya[n] && !gagal.some((x) => x.n === n));
  if (belum.length && (berhenti || !client || SERI === 2)) {
    log(`Mesin mandiri melanjutkan ${belum.length} mahakarya${berhenti ? ` (${berhenti})` : ''}.`);
    for (const n of belum) { if (Date.now() - t0 > menit * 60_000) break; await mandiri(n); }
  }
  await page.close();
  simpanStatus(berhenti ? 'berhenti' : Object.keys(indeks.karya).length >= JUMLAH ? 'selesai' : 'sebagian');
  ringkas(`\n**${Object.keys(indeks.karya).length}/${JUMLAH}** mahakarya lahir · token masuk ${usage.masuk}, keluar ${usage.keluar}, cache ${usage.cacheBaca}${berhenti ? ` · ⚠️ ${berhenti}` : ''}`);
  return { dibuat: target.length - gagal.length, gagal, berhenti, usage };
}

if (process.argv[1] && /produksi\.mjs$/.test(process.argv[1])) {
  const { chromium } = await import('playwright');
  let client = null;
  if (process.env.ANTHROPIC_API_KEY && process.env.MAHAKARYA_MESIN !== 'mandiri') { const { default: Anthropic } = await import('@anthropic-ai/sdk'); client = new Anthropic({ maxRetries: 3 }); }
  else console.log('Tanpa API Anthropic — mesin mandiri yang bekerja.');
  const browser = await chromium.launch();
  try {
    const r = await jalankan({ client, browser });
    if (r.berhenti) console.log(`Berhenti aman: ${r.berhenti}`);
  } finally { await browser.close(); }
}
