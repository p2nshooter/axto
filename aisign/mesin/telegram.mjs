/**
 * Promosi GRATIS lewat Telegram (pemilik, 1 Des 2026: „Ini buat channel TELEGRAM Husus promosi NFT dr opensea ya … Untuk
 * postingan maximalin aja postingan harganya mengikuti kebijakan social medianya“ · bot kedua „Ini buat promosi coin axto,
 * Bikin kata2 nya yg menarik, Misal Pemegang 10 axto coin berhak ikut airdrop NFT“ · „Channel2 TELEGRAM nya di promosiin jg“).
 *
 * Dua bot (token tersegel di R2 privat `private/telegram.json`):
 *  - nft  (@huwaalghoniy_bot): karya AXTO yang BENAR-BENAR sedang dijual di OpenSea — mahakarya & koleksi — dengan foto,
 *    harga, tombol „Buy on OpenSea“ dan „AXTO Museum“. Satu posting per putaran (workflow tiap 10 menit).
 *  - koin (@axtocoin_bot): promosi koin AXTO bergilir (dua bahasa) — beli mulai $1, pemegang ≥10 AXTO berhak ikut airdrop
 *    NFT — setiap putaran ke-3 (±30 menit).
 * Telegram API gratis; batasnya ±20 pesan/menit per channel — jauh di atas jadwal ini.
 *
 * Channel tujuan ditemukan sendiri: begitu bot dijadikan admin sebuah channel, getUpdates memberi `my_chat_member`; id &
 * username channel disimpan di R2 (`aisign/telegram/status.json`) dan tautan publiknya di `cfg/telegram-publik.json` (dipakai
 * axto.io untuk mempromosikan channel). Token tidak pernah dicetak.
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { botApi, cariChannel, teksNft, teksKoin, usd } from './telegram-inti.mjs';

export { botApi, cariChannel, teksNft, teksKoin };

const BUCKET = 'axto-nft-data';
const BASE = 'https://axto.io';

const tmp = mkdtempSync(join(tmpdir(), 'tg-'));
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

/** Pilih karya yang benar-benar terlisting: mahakarya (cfg penerbit) atau koleksi (listing terbaik OpenSea). */
async function pilihNft(urutan, { osKey }) {
  const { tokenInfo } = await import('../../engine/src/opensea.js');
  const { SERI, DAFTAR_SERI, mahakarya, hargaSeri, jalurSeri, halamanEn } = await import('../../engine/src/mahakarya.js');
  // setiap posting ke-2: mahakarya
  if (urutan % 2 === 0) {
    const daftar = [];
    for (const s of DAFTAR_SERI) {
      const cfg = r2json(`cfg/${jalurSeri(s)}-8453.json`);
      for (const n of Object.keys(cfg?.listing ?? {})) if (!cfg.terjual?.[n]) daftar.push([s, Number(n), cfg]);
    }
    if (daftar.length) {
      const [s, n, cfg] = daftar[(urutan / 2 | 0) % daftar.length];
      const m = mahakarya(n, s);
      return { topik: 'mahakarya', judul: `${m.en} — AXTO Masterpiece ${m.kode}`, sub: `${SERI[s].judul} · 1 of 1 · 100,000 living tiles`, usd: hargaSeri(s), eth: cfg.listing[n]?.eth ? Number(cfg.listing[n].eth).toFixed(3) : null, foto: `${BASE}/${jalurSeri(s)}/img/${n}.png?v=3`, os: `https://opensea.io/item/base/${cfg.address}/${n}`, museum: `${BASE}${halamanEn(n, s)}`, ajakan: 'One of one. Zoom into 100,000 living photo tiles — with sound.' };
    }
  }
  const aktif = r2json('cfg/active.json');
  const KOL = ['time', 'quran', 'stamp', 'model'];
  for (let coba = 0; coba < KOL.length; coba += 1) {
    const col = KOL[(urutan + coba) % KOL.length];
    const addr = aktif?.collections?.[col];
    if (!addr) continue;
    const r = await fetch(`https://api.opensea.io/api/v2/listings/collection/axto-${col}/best?limit=100`, { headers: { accept: 'application/json', 'x-api-key': osKey ?? '' } }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    const ls = (j?.listings ?? []).filter((l) => l?.protocol_data?.parameters?.offer?.[0]?.identifierOrCriteria);
    if (!ls.length) continue;
    const l = ls[(urutan * 7 + coba) % ls.length];
    const id = l.protocol_data.parameters.offer[0].identifierOrCriteria;
    const info = tokenInfo(col, Number(id));
    if (!info) continue;
    const v = l.price?.current;
    const eth = v?.value ? (Number(BigInt(v.value)) / 10 ** (v.decimals ?? 18)).toFixed(4) : null;
    const meta = await fetch(`${BASE}/api/token/${col}/${id}`).then((x) => x.json()).catch(() => null);
    if (!meta?.image) continue;
    return { topik: col, judul: meta.name ?? `AXTO ${col} #${id}`, sub: `${info.tier} · edition of ${info.supply} · AXTO ${col[0].toUpperCase()}${col.slice(1)}`, usd: info.priceUsd, eth, svg: meta.image, os: `https://opensea.io/item/base/${addr}/${id}`, museum: `${BASE}/en/nft/${col}/${id}` };
  }
  return null;
}

/** SVG beranimasi → PNG 1080×1080 (Chromium). */
async function render(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  try {
    await page.setContent(`<html><body style="margin:0;background:#0b0b10;display:grid;place-items:center;height:100vh"><img src="${url}" style="width:1080px;height:1080px;object-fit:contain"></body></html>`);
    await page.waitForFunction(() => document.images[0]?.complete && document.images[0].naturalWidth > 0, null, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    return await page.screenshot({ type: 'jpeg', quality: 88 });
  } finally { await page.close(); }
}

const tombol = (k) => ({ inline_keyboard: [[{ text: '🛒 Buy on OpenSea', url: k.os }], [{ text: '🏛 AXTO Museum', url: k.museum }]] });

async function main() {
  // Sejak 1 Des 2026 cron Worker axto.io (tiap 5 menit, andal) yang menemukan channel & memposting mahakarya + promosi koin
  // (`worker/src/telegram.js`, status `aisign/telegram/kanal.json`). Putaran GitHub ini hanya menambah karya koleksi
  // (gambar SVG → dirender Chromium) ke channel NFT — tanpa getUpdates agar tidak berebut dengan Worker.
  const kunci = r2json('private/telegram.json');
  const kanal = r2json('aisign/telegram/kanal.json') ?? {};
  const st = r2json('aisign/telegram/status.json') ?? { nft: {}, putaran: 0 };
  st.putaran = (st.putaran ?? 0) + 1;
  ringkas(`## Telegram (koleksi, GitHub) — putaran ${st.putaran} · ${new Date().toISOString()}\n`);
  const chatId = kanal.nft?.chatId;
  if (!kunci?.nft?.token || !chatId) { ringkas(`- channel NFT belum ditemukan Worker — jadikan @${kunci?.nft?.bot ?? 'huwaalghoniy_bot'} admin channel (izin „Post messages“)`); r2put('aisign/telegram/status.json', st); return; }
  const api = botApi(kunci.nft.token);
  const s = st.nft = st.nft ?? {};
  let browser = null;
  try {
    const k = await pilihNft(1 + 2 * (s.posting ?? 0), { osKey: process.env.OPENSEA_API_KEY });
    if (!k) ringkas('- nft: tidak ada karya koleksi terlisting yang bisa dipilih');
    else {
      const caption = teksNft(k, s.posting ?? 0);
      if (k.foto) await api('sendPhoto', { chat_id: chatId, photo: k.foto, caption, parse_mode: 'HTML', reply_markup: tombol(k) });
      else {
        const { chromium } = await import('playwright');
        browser = await chromium.launch();
        const jpg = await render(browser, k.svg);
        await api('sendPhoto', { chat_id: chatId, caption, parse_mode: 'HTML', reply_markup: tombol(k) }, { field: 'photo', bytes: jpg, type: 'image/jpeg', name: 'axto.jpg' });
      }
      s.posting = (s.posting ?? 0) + 1;
      ringkas(`- nft → ${kanal.nft.judul ?? chatId}: ${k.judul} · ${usd(k.usd)}`);
    }
  } catch (e) {
    ringkas(`- nft: galat ${String(e.message).slice(0, 180)}`);
  }
  if (browser) await browser.close();
  r2put('aisign/telegram/status.json', st);
}

if (process.argv[1] && /telegram\.mjs$/.test(process.argv[1])) await main();
