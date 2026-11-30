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

const BUCKET = 'axto-nft-data';
const BASE = 'https://axto.io';
const TG = 'https://api.telegram.org';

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
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const usd = (n) => `$${Number(n).toLocaleString('en-US')}`;

/** Panggil Bot API Telegram. `fetchImpl` disuntik agar bisa diuji. */
export function botApi(token, fetchImpl = fetch) {
  return async (method, body, file) => {
    let init;
    if (file) {
      const fd = new FormData();
      for (const [k, v] of Object.entries(body)) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      fd.append(file.field, new Blob([file.bytes], { type: file.type }), file.name);
      init = { method: 'POST', body: fd };
    } else init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) };
    const r = await fetchImpl(`${TG}/bot${token}/${method}`, init);
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw Object.assign(new Error(`telegram ${method}: ${j.error_code ?? r.status} ${j.description ?? ''}`.slice(0, 200)), { kode: j.error_code, tunggu: j.parameters?.retry_after });
    return j.result;
  };
}

/** Temukan channel tempat bot menjadi admin yang boleh memposting (dari getUpdates). */
export async function cariChannel(api, simpanan = {}) {
  const out = { ...simpanan };
  let upd = [];
  try { upd = await api('getUpdates', { allowed_updates: ['my_chat_member', 'channel_post', 'message'], timeout: 0, limit: 100 }); } catch { upd = []; }
  for (const u of upd) {
    const m = u.my_chat_member;
    const chat = m?.chat ?? u.channel_post?.chat;
    if (!chat || !['channel', 'supergroup'].includes(chat.type)) continue;
    const status = m?.new_chat_member?.status;
    if (status === 'left' || status === 'kicked') { if (out.chatId === chat.id) delete out.chatId; continue; }
    if (status && status !== 'administrator') continue;
    out.chatId = chat.id;
    out.judul = chat.title ?? out.judul ?? null;
    out.username = chat.username ?? out.username ?? null;
  }
  if (upd.length) { try { await api('getUpdates', { offset: upd.at(-1).update_id + 1, timeout: 0, limit: 1 }); } catch { /* biarkan */ } }
  return out;
}

const TAG_NFT = ['#AXTO', '#NFT', '#OpenSea', '#Base', '#NFTCollector', '#DigitalArt', '#NFTArt', '#CryptoArt', '#NFTCommunity'];
const TAG_TOPIK = { time: '#DigitalClock', stamp: '#Philately', quran: '#IslamicArt', model: '#3DArt', hadith: '#IslamicArt', mahakarya: '#Masterpiece' };
const PEMBUKA = ['✦ Now on OpenSea', '💎 Collector’s pick', '🖼 From the AXTO Museum', '✨ Living art, ready to collect', '🔥 Fresh listing', '🌟 Rare by design'];

/** Teks posting NFT (HTML Telegram, ≤1024 karakter untuk caption foto). */
export function teksNft(k, urutan = 0) {
  const tag = [TAG_NFT[0], TAG_TOPIK[k.topik] ?? '#GenerativeArt', ...TAG_NFT.slice(1).filter((_, i) => (i + urutan) % 2 === 0).slice(0, 4)];
  const baris = [
    `<b>${esc(PEMBUKA[urutan % PEMBUKA.length])}</b>`,
    '',
    `<b>${esc(k.judul)}</b>`,
    esc(k.sub),
    `💰 <b>${usd(k.usd)}</b>${k.eth ? ` (≈ ${k.eth} ETH)` : ''} · fixed price · Base network`,
    '',
    k.ajakan ?? 'Tap <b>Buy on OpenSea</b> — it lands straight in your wallet.',
    '',
    tag.join(' '),
  ];
  return baris.join('\n').slice(0, 1024);
}

/** Pesan promosi koin bergilir (dua bahasa). `kanalNft` = @username channel NFT bila ada. */
export function teksKoin(i, kanalNft = null) {
  const P = [
    ['🪙 <b>Hold 10 AXTO — join the NFT airdrop!</b>', 'Every wallet holding at least <b>10 AXTO</b> coin is eligible to join AXTO NFT airdrops — living artworks from the AXTO Museum on OpenSea.', '🇮🇩 Pemegang minimal <b>10 koin AXTO</b> berhak ikut airdrop NFT AXTO.'],
    ['🏛 <b>AXTO Coin — the key to the AXTO Museum</b>', 'The community coin of a living NFT museum on Base: Qur’an & hadith calligraphy, living clocks, stamps and photoreal 1/1 masterpieces.', '🇮🇩 Koin komunitas museum NFT AXTO di jaringan Base.'],
    ['💵 <b>Start with just $1</b>', 'Buy AXTO from $1 — pay with crypto or PayPal. Coins go straight to your balance and your own wallet.', '🇮🇩 Beli koin AXTO mulai $1 — bayar kripto atau PayPal.'],
    ['🎁 <b>Airdrop season is coming</b>', 'Hold <b>10 AXTO</b> or more to be eligible for upcoming NFT airdrops. The more the community grows, the more art we share.', '🇮🇩 Simpan minimal 10 AXTO agar berhak ikut airdrop NFT berikutnya.'],
    ['⚡ <b>Built on Base</b>', 'Near-zero network fees, fast transfers, and a museum of on-chain art behind every coin.', '🇮🇩 Jaringan Base: biaya hampir nol, transfer cepat.'],
    ['🤝 <b>Grow with the community</b>', 'Share your referral link and earn AXTO coin commissions when friends join.', '🇮🇩 Bagikan tautan rujukan Anda dan dapatkan komisi koin AXTO.'],
  ];
  const [h, isi, id] = P[i % P.length];
  const lain = kanalNft ? `\n\n🖼 Daily NFT picks: @${kanalNft}` : '';
  return `${h}\n\n${isi}\n${id}${lain}\n\n👉 axto.io/en/coin\n\n#AXTO #AXTOCoin #Crypto #Base #NFTAirdrop #Web3`;
}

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
  const kunci = r2json('private/telegram.json');
  if (!kunci?.nft?.token && !kunci?.koin?.token) { ringkas('## Telegram\n\nToken bot belum ada di R2 privat (private-bundle belum berjalan).'); return; }
  const st = r2json('aisign/telegram/status.json') ?? { nft: {}, koin: {}, putaran: 0 };
  st.putaran = (st.putaran ?? 0) + 1;
  ringkas(`## Telegram — putaran ${st.putaran} · ${new Date().toISOString()}\n`);
  let browser = null;
  for (const jenis of ['nft', 'koin']) {
    const tok = kunci[jenis]?.token;
    if (!tok) continue;
    const api = botApi(tok);
    try { const me = await api('getMe', {}); st[jenis] = { ...(st[jenis] ?? {}), botOk: true, bot: me.username }; } catch (e) { ringkas(`- ${jenis}: token bot DITOLAK Telegram (${String(e.message).slice(0, 80)}) — buat token baru di @BotFather`); continue; }
    const s = st[jenis] = await cariChannel(api, st[jenis] ?? {});
    if (!s.chatId) { ringkas(`- @${s.bot ?? kunci[jenis].bot}: token sah ✓ · belum menjadi admin channel mana pun — jadikan bot admin channel (izin „Post messages“), mesin langsung memposting.`); continue; }
    if (s.jedaSampai && s.jedaSampai > Date.now()) { ringkas(`- ${jenis}: jeda batas laju Telegram`); continue; }
    try {
      if (jenis === 'nft') {
        const k = await pilihNft(s.posting ?? 0, { osKey: process.env.OPENSEA_API_KEY });
        if (!k) { ringkas('- nft: tidak ada karya terlisting yang bisa dipilih'); continue; }
        const caption = teksNft(k, s.posting ?? 0) + (st.koin?.username && (s.posting ?? 0) % 6 === 5 ? `\n\n🪙 AXTO Coin news: @${st.koin.username}` : '');
        if (k.foto) await api('sendPhoto', { chat_id: s.chatId, photo: k.foto, caption, parse_mode: 'HTML', reply_markup: tombol(k) });
        else {
          if (!browser) { const { chromium } = await import('playwright'); browser = await chromium.launch(); }
          const jpg = await render(browser, k.svg);
          await api('sendPhoto', { chat_id: s.chatId, caption, parse_mode: 'HTML', reply_markup: tombol(k) }, { field: 'photo', bytes: jpg, type: 'image/jpeg', name: 'axto.jpg' });
        }
        s.posting = (s.posting ?? 0) + 1;
        ringkas(`- nft → ${s.judul ?? s.chatId}: ${k.judul} · ${usd(k.usd)}`);
      } else if (st.putaran % 3 === 1) {
        const teks = teksKoin(s.posting ?? 0, st.nft?.username ?? null);
        await api('sendPhoto', { chat_id: s.chatId, photo: `${BASE}/brand/axto-coin-512.png`, caption: teks, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🪙 Buy AXTO from $1', url: `${BASE}/en/coin` }], [{ text: '🏛 AXTO Museum', url: BASE }]] } });
        s.posting = (s.posting ?? 0) + 1;
        ringkas(`- koin → ${s.judul ?? s.chatId}: promosi #${s.posting}`);
      }
    } catch (e) {
      if (e.kode === 429) s.jedaSampai = Date.now() + (Number(e.tunggu) || 60) * 1000;
      ringkas(`- ${jenis}: galat ${String(e.message).slice(0, 180)}`);
    }
  }
  if (browser) await browser.close();
  r2put('aisign/telegram/status.json', st);
  // tautan publik channel untuk axto.io (tanpa token)
  const pub = {};
  for (const j of ['nft', 'koin']) if (st[j]?.username) pub[j] = { judul: st[j].judul ?? null, username: st[j].username, url: `https://t.me/${st[j].username}` };
  pub.bot = { nft: kunci.nft?.bot ?? null, koin: kunci.koin?.bot ?? null };
  r2put('cfg/telegram-publik.json', { ...pub, at: new Date().toISOString() });
}

if (process.argv[1] && /telegram\.mjs$/.test(process.argv[1])) await main();
