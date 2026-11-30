/**
 * Promosi Telegram dari cron Worker axto.io (tiap 5 menit, andal — jadwal GitHub Actions tertunda berjam-jam).
 * Pemilik, 1 Des 2026: „Ini buat channel TELEGRAM Husus promosi NFT dr opensea ya … maximalin aja postingan“ · „Ini buat
 * promosi coin axto … Pemegang 10 axto coin berhak ikut airdrop NFT“ · „Channel2 TELEGRAM nya di promosiin jg“.
 * - Token bot hanya dibaca di server dari R2 privat `private/telegram.json` (tidak pernah ke peramban atau log).
 * - Channel ditemukan sendiri (bot dijadikan admin → `my_chat_member`); status di `aisign/telegram/kanal.json`; tautan publik
 *   channel di `cfg/telegram-publik.json` (tombol di beranda & halaman Layanan).
 * - Channel NFT: mahakarya yang BENAR-BENAR terlisting di OpenSea, 1 posting / 10 menit (Telegram: ±20 pesan/menit per channel).
 *   Karya koleksi (gambar SVG) ditambahkan mesin GitHub `aisign/mesin/telegram.mjs` saat jadwalnya berjalan.
 * - Channel koin: promosi koin bergilir dua bahasa, 1 posting / 30 menit.
 */
import { readJSON, putJSON } from './r2.js';
import { botApi, cariChannel, teksNft, teksKoin } from '../../aisign/mesin/telegram-inti.mjs';
import { SERI, DAFTAR_SERI, mahakarya, hargaSeri, jalurSeri, halamanEn } from '../../engine/src/mahakarya.js';

export const KUNCI_STATUS = 'aisign/telegram/kanal.json';
export const JEDA_MENIT = { nft: 10, koin: 30 };
const BASE = 'https://axto.io';

/** Daftar mahakarya terlisting (belum terjual) dari catatan penerbit di R2. */
export async function mahakaryaTerlisting(B) {
  const out = [];
  for (const s of DAFTAR_SERI) {
    const cfg = await readJSON(B, `cfg/${jalurSeri(s)}-8453.json`).catch(() => null);
    if (!cfg?.address) continue;
    for (const n of Object.keys(cfg.listing ?? {}).map(Number).sort((a, b) => a - b)) if (!cfg.terjual?.[n]) out.push([s, n, cfg]);
  }
  return out;
}

/** Karya ke-i (bergiliran antarseri) dalam bentuk yang dipakai teksNft. */
export function karyaKe(daftar, i) {
  if (!daftar.length) return null;
  const [s, n, cfg] = daftar[(i * 37) % daftar.length];
  const m = mahakarya(n, s);
  const eth = cfg.listing[n]?.eth ? Number(cfg.listing[n].eth).toFixed(3) : null;
  return { topik: 'mahakarya', judul: `${m.en} — AXTO Masterpiece ${m.kode}`, sub: `${SERI[s].judul} · 1 of 1 · 100,000 living tiles`, usd: hargaSeri(s), eth, foto: `${BASE}/${jalurSeri(s)}/img/${n}.png?v=3`, os: `https://opensea.io/item/base/${cfg.address}/${n}`, museum: `${BASE}${halamanEn(n, s)}`, ajakan: 'One of one. Zoom into 100,000 living photo tiles — with sound.' };
}

export const waktunya = (s, jenis, now) => !(s?.jedaSampai > now) && (!s?.terakhir || now - s.terakhir >= JEDA_MENIT[jenis] * 60_000 - 60_000);

/** Satu tick cron. `f` = fetch (disuntik untuk uji). Mengembalikan ringkasan untuk log. */
export async function tick(env, { f = fetch, now = Date.now() } = {}) {
  const B = env.STORE;
  const kunci = await readJSON(B, 'private/telegram.json');
  if (!kunci?.nft?.token && !kunci?.koin?.token) return { lewati: 'token' };
  const st = (await readJSON(B, KUNCI_STATUS)) ?? {};
  // pindahan dari mesin GitHub (status lama) — sekali
  if (!st.pindah) {
    const lama = await readJSON(B, 'aisign/telegram/status.json').catch(() => null);
    for (const j of ['nft', 'koin']) if (lama?.[j]?.chatId && !st[j]?.chatId) st[j] = { chatId: lama[j].chatId, judul: lama[j].judul ?? null, username: lama[j].username ?? null, posting: lama[j].posting ?? 0 };
    st.pindah = true;
  }
  const hasil = {};
  const pubLama = JSON.stringify([st.nft?.username, st.koin?.username, st.nft?.chatId, st.koin?.chatId]);
  for (const jenis of ['nft', 'koin']) {
    const tok = kunci[jenis]?.token;
    if (!tok) continue;
    const api = botApi(tok, f);
    const s = st[jenis] = { ...(st[jenis] ?? {}) };
    // cari channel bila belum ada, dan sesekali (tiap 30 menit) untuk menangkap perubahan nama/username atau bot dikeluarkan
    if (!s.chatId || !s.cekKanal || now - s.cekKanal > 30 * 60_000) { Object.assign(s, await cariChannel(api, s)); s.cekKanal = now; }
    if (!s.chatId) { hasil[jenis] = 'belum-admin'; continue; }
    if (!waktunya(s, jenis, now)) { hasil[jenis] = 'jeda'; continue; }
    try {
      if (jenis === 'nft') {
        const k = karyaKe(await mahakaryaTerlisting(B), s.posting ?? 0);
        if (!k) { hasil[jenis] = 'tanpa-karya'; continue; }
        const caption = teksNft(k, s.posting ?? 0) + (st.koin?.username && (s.posting ?? 0) % 6 === 5 ? `\n\n🪙 AXTO Coin news: @${st.koin.username}` : '');
        await api('sendPhoto', { chat_id: s.chatId, photo: k.foto, caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🛒 Buy on OpenSea', url: k.os }], [{ text: '🏛 AXTO Museum', url: k.museum }]] } });
        hasil[jenis] = k.judul;
      } else {
        await api('sendPhoto', { chat_id: s.chatId, photo: `${BASE}/brand/axto-coin-512.png`, caption: teksKoin(s.posting ?? 0, st.nft?.username ?? null), parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🪙 Buy AXTO from $1', url: `${BASE}/en/coin` }], [{ text: '🏛 AXTO Museum', url: `${BASE}/en` }]] } });
        hasil[jenis] = `koin #${(s.posting ?? 0) + 1}`;
      }
      s.posting = (s.posting ?? 0) + 1; s.terakhir = now; s.galat = null;
    } catch (e) {
      s.galat = String(e.message).slice(0, 200);
      if (e.kode === 429) s.jedaSampai = now + (Number(e.tunggu) || 60) * 1000;
      else if (e.kode === 403 || e.kode === 400) { s.chatId = null; s.cekKanal = 0; } // bot dikeluarkan / channel hilang
      hasil[jenis] = `galat ${s.galat}`;
    }
  }
  st.at = new Date(now).toISOString();
  await putJSON(B, KUNCI_STATUS, st);
  if (JSON.stringify([st.nft?.username, st.koin?.username, st.nft?.chatId, st.koin?.chatId]) !== pubLama || !(await readJSON(B, 'cfg/telegram-publik.json'))) {
    const pub = { bot: { nft: kunci.nft?.bot ?? null, koin: kunci.koin?.bot ?? null }, at: st.at };
    for (const j of ['nft', 'koin']) if (st[j]?.chatId && st[j]?.username) pub[j] = { judul: st[j].judul ?? null, username: st[j].username, url: `https://t.me/${st[j].username}` };
    await putJSON(B, 'cfg/telegram-publik.json', pub);
  }
  return hasil;
}
