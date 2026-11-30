/**
 * Inti Telegram tanpa ketergantungan Node (dipakai mesin GitHub `telegram.mjs` DAN cron Worker axto.io `worker/src/telegram.js`):
 * Bot API, penemuan channel, dan teks promosi NFT/koin. Token tidak pernah dicetak.
 */
export const TG = 'https://api.telegram.org';
export const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const usd = (n) => `$${Number(n).toLocaleString('en-US')}`;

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

export const TAG_NFT = ['#AXTO', '#NFT', '#OpenSea', '#Base', '#NFTCollector', '#DigitalArt', '#NFTArt', '#CryptoArt', '#NFTCommunity'];
export const TAG_TOPIK = { time: '#DigitalClock', stamp: '#Philately', quran: '#IslamicArt', model: '#3DArt', hadith: '#IslamicArt', mahakarya: '#Masterpiece' };
export const PEMBUKA = ['✦ Now on OpenSea', '💎 Collector’s pick', '🖼 From the AXTO Museum', '✨ Living art, ready to collect', '🔥 Fresh listing', '🌟 Rare by design'];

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

