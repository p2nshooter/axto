// Promosi Telegram dari cron Worker: channel ditemukan, mahakarya terlisting diposting tiap 10 menit, koin tiap 30 menit,
// tautan publik channel diterbitkan, token tidak pernah keluar dari server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as TG from '../src/telegram.js';

const mem = (awal = {}) => {
  const m = new Map(Object.entries(awal).map(([k, v]) => [k, JSON.stringify(v)]));
  return { m, async get(k) { return m.has(k) ? { etag: 'e', json: async () => JSON.parse(m.get(k)) } : null; }, async put(k, v) { m.set(k, String(v)); return {}; } };
};

test('tick: temukan channel, posting mahakarya & koin, jeda dihormati, tautan publik ditulis', async () => {
  const B = mem({
    'private/telegram.json': { nft: { token: 'TN', bot: 'huwaalghoniy_bot' }, koin: { token: 'TK', bot: 'axtocoin_bot' } },
    'cfg/mahakarya5-8453.json': { address: '0xD3CAbc58282679386a1324115ae986A425987706', listing: { 1: { eth: 607.7 }, 2: {} }, terjual: { 2: true } },
  });
  const kirim = [];
  const f = async (url, init) => {
    const body = JSON.parse(init.body);
    const metode = url.split('/').pop();
    kirim.push([url.includes('/botTN/') ? 'nft' : 'koin', metode, body]);
    if (metode === 'getUpdates') {
      if (body.offset) return { json: async () => ({ ok: true, result: [] }) };
      const nft = url.includes('/botTN/');
      return { json: async () => ({ ok: true, result: [{ update_id: 5, my_chat_member: { chat: { id: nft ? -100 : -200, type: 'channel', title: nft ? 'AXTO NFT' : 'AXTO Coin', username: nft ? 'axto_nft' : 'axto_coin' }, new_chat_member: { status: 'administrator' } } }] }) };
    }
    return { json: async () => ({ ok: true, result: { message_id: 1 } }) };
  };
  const t0 = Date.UTC(2026, 11, 1, 0, 0);
  const h = await TG.tick({ STORE: B }, { f, now: t0 });
  assert.match(h.nft, /AXTO Masterpiece C01/);
  assert.equal(h.koin, 'koin #1');
  const foto = kirim.filter((k) => k[1] === 'sendPhoto');
  assert.equal(foto.length, 2);
  assert.equal(foto[0][2].chat_id, -100);
  assert.match(foto[0][2].photo, /^https:\/\/axto\.io\/mahakarya5\/img\/1\.png/);
  assert.match(foto[0][2].caption, /\$1,000,000/);
  assert.equal(foto[1][2].chat_id, -200);
  assert.match(foto[1][2].caption, /10 AXTO/);
  const pub = JSON.parse(B.m.get('cfg/telegram-publik.json'));
  assert.equal(pub.nft.url, 'https://t.me/axto_nft');
  assert.equal(pub.koin.url, 'https://t.me/axto_coin');
  assert.doesNotMatch(B.m.get('cfg/telegram-publik.json'), /TN|TK/, 'token tidak pernah di berkas publik');
  // 5 menit kemudian: belum waktunya
  kirim.length = 0;
  const h2 = await TG.tick({ STORE: B }, { f, now: t0 + 5 * 60_000 });
  assert.deepEqual([h2.nft, h2.koin], ['jeda', 'jeda']);
  // 10 menit: NFT saja; 30 menit: koin juga
  assert.notEqual((await TG.tick({ STORE: B }, { f, now: t0 + 10 * 60_000 })).nft, 'jeda');
  const h4 = await TG.tick({ STORE: B }, { f, now: t0 + 30 * 60_000 });
  assert.equal(h4.koin, 'koin #2');
});

test('tick: bot belum admin → tidak memposting; 429 → jeda sesuai retry_after', async () => {
  const B = mem({ 'private/telegram.json': { nft: { token: 'TN' } }, 'cfg/mahakarya-8453.json': { address: '0xB0B955b479dc88D24532Ad32B9eA32B481D983cC', listing: { 7: {} } } });
  const kosong = async () => ({ json: async () => ({ ok: true, result: [] }) });
  assert.equal((await TG.tick({ STORE: B }, { f: kosong, now: 1e12 })).nft, 'belum-admin');
  const st = JSON.parse(B.m.get(TG.KUNCI_STATUS));
  st.nft = { chatId: -1, cekKanal: 1e12 };
  B.m.set(TG.KUNCI_STATUS, JSON.stringify(st));
  const sibuk = async (url) => ({ json: async () => (url.endsWith('sendPhoto') ? { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 120 } } : { ok: true, result: [] }) });
  const h = await TG.tick({ STORE: B }, { f: sibuk, now: 1e12 + 60_000 });
  assert.match(h.nft, /galat/);
  assert.equal(JSON.parse(B.m.get(TG.KUNCI_STATUS)).nft.jedaSampai, 1e12 + 60_000 + 120_000);
});
