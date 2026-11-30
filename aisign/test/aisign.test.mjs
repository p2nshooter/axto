import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { oauthHeader, klien, GalatX } from '../mesin/x.mjs';
import { tulisPosting, BIO, AKUN, TERLARANG, POSTING_PER_HARI, JEDA_MENIT, bersihkanJudul } from '../mesin/konten.mjs';

test('tanda tangan OAuth 1.0a sama dengan contoh resmi dokumentasi X', () => {
  const cred = { consumer_key: 'xvz1evFS4wEEPTGEFPHBog', consumer_secret: 'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw', access_token: '370773112-GmHxMAgYJQgXv3eEf8PXjAWrPGRdoQ1RkvuoVBpo2Yob', access_token_secret: 'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE' };
  const h = oauthHeader('POST', 'https://api.twitter.com/1.1/statuses/update.json?include_entities=true', cred, { status: 'Hello Ladies + Gentlemen, a signed OAuth request!' }, 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg', 1318622958);
  // string dasar tanda tangan persis seperti dokumentasi X „Creating a signature“
  const dasar = 'POST&https%3A%2F%2Fapi.twitter.com%2F1.1%2Fstatuses%2Fupdate.json&include_entities%3Dtrue%26oauth_consumer_key%3Dxvz1evFS4wEEPTGEFPHBog%26oauth_nonce%3DkYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg%26oauth_signature_method%3DHMAC-SHA1%26oauth_timestamp%3D1318622958%26oauth_token%3D370773112-GmHxMAgYJQgXv3eEf8PXjAWrPGRdoQ1RkvuoVBpo2Yob%26oauth_version%3D1.0%26status%3DHello%2520Ladies%2520%252B%2520Gentlemen%252C%2520a%2520signed%2520OAuth%2520request%2521';
  const sig = createHmac('sha1', `${cred.consumer_secret}&${cred.access_token_secret}`).update(dasar).digest('base64');
  assert.ok(h.includes(`oauth_signature="${encodeURIComponent(sig)}"`), h);
});

test('17 posting per akun per hari, jeda ±84 menit; 3 akun; BIO ≤160 karakter tanpa kata koin', () => {
  assert.equal(POSTING_PER_HARI, 17);
  assert.equal(JEDA_MENIT, 84);
  assert.deepEqual(AKUN, ['axtodigital', 'KPinisi', 'Flagship_2026']);
  for (const a of AKUN) { assert.ok(BIO[a].length <= 160); assert.ok(!TERLARANG.test(BIO[a])); }
});

test('teks posting: elegan, ≤280 karakter (URL = 23), 6 tagar (#AXTO + topik + kolektor), tanpa koin & rahasia, unik per karya', () => {
  const seen = new Set();
  for (let i = 1; i <= 60; i += 1) {
    const nft = { col: ['time', 'stamp', 'quran', 'model', 'hadith'][i % 5], id: 1000 + i * 37, judul: `AC-${i} · AXTO Time — Very Long Title Of A Living Work Number ${i} With Coin Staking — $1 · AXTO`, harga: [10, 25, 100, 1000, 10000][i % 5], edisi: (i % 10) + 1, url: `https://axto.io/en/nft/time/${1000 + i * 37}` };
    const t = tulisPosting(nft, AKUN[i % 3], i);
    assert.ok(t.replace(nft.url, 'x'.repeat(23)).length <= 280, t);
    assert.equal((t.match(/#\w+/g) ?? []).length, 6);
    assert.match(t, /#AXTO\b/);
    assert.ok(!TERLARANG.test(t.replace(nft.url, '')), t);
    assert.ok(!t.includes('https://'), 'bawaan hemat kredit X: tanpa tautan (link in bio)');
    assert.match(t, /link in bio/);
    const bertautan = tulisPosting(nft, AKUN[i % 3], i, { tautan: true });
    assert.ok(bertautan.includes(nft.url) && bertautan.replace(nft.url, 'x'.repeat(23)).length <= 280);
    seen.add(t);
  }
  assert.equal(seen.size, 60);
  assert.equal(bersihkanJudul('AC-1 · AXTO Time — Black Steel — $1 · AXTO'), 'AC-1 · AXTO Time — Black Steel');
});

test('klien X: posting dengan gambar, galat 429 membawa info reset', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push([init.method, url]);
    if (url.endsWith('/2/tweets') && init.method === 'POST') return new Response(JSON.stringify({ data: { id: '99' } }), { status: 201 });
    if (url.endsWith('/2/media/upload')) return new Response(JSON.stringify({ data: { id: '7' } }), { status: 200 });
    return new Response(JSON.stringify({ title: 'Too Many Requests' }), { status: 429, headers: { 'x-rate-limit-remaining': '0', 'x-rate-limit-reset': '2000000000' } });
  };
  const x = klien({ consumer_key: 'a', consumer_secret: 'b', access_token: 'c', access_token_secret: 'd' }, fetchImpl);
  assert.equal(await x.unggahGambar(new Uint8Array([1, 2, 3])), '7');
  assert.equal((await x.tweet('halo', ['7'])).id, '99');
  await assert.rejects(x.hapus('5'), (e) => e instanceof GalatX && e.status === 429 && e.lim.reset === 2000000000);
  assert.deepEqual(calls.map((c) => c[0]), ['POST', 'POST', 'DELETE']);
});

test('OAuth 2.0: token habis → disegarkan & DISIMPAN (refresh_token berganti), 401 → segarkan sekali lalu ulang, posting Bearer', async () => {
  const { klienOAuth2 } = await import('../mesin/x.mjs');
  const panggil = [];
  const tersimpan = [];
  let ke = 0;
  const fetchImpl = async (url, init) => {
    panggil.push([init.method, url.replace('https://api.x.com', ''), init.headers.authorization?.slice(0, 7)]);
    const h = new Headers();
    if (url.endsWith('/2/oauth2/token')) {
      const b = new URLSearchParams(init.body);
      assert.equal(b.get('grant_type'), 'refresh_token');
      ke += 1;
      return new Response(JSON.stringify({ access_token: `akses${ke}`, refresh_token: `segar${ke}`, expires_in: 7200 }), { status: 200, headers: h });
    }
    if (url.endsWith('/2/tweets')) {
      if (init.headers.authorization === 'Bearer akses1') return new Response('{"title":"Unauthorized"}', { status: 401, headers: h });
      assert.equal(init.headers.authorization, 'Bearer akses2');
      return new Response(JSON.stringify({ data: { id: '777' } }), { status: 201, headers: h });
    }
    return new Response('{}', { status: 404, headers: h });
  };
  const x = klienOAuth2({ token: { access_token: 'lama', refresh_token: 'segar0', kedaluwarsa: Date.now() - 1 }, kred: { client_id: 'cid', client_secret: 'rahasia' }, simpan: async (t) => tersimpan.push(t) }, fetchImpl);
  const r = await x.tweet('halo #AXTO');
  assert.equal(r.id, '777');
  assert.deepEqual(tersimpan.map((t) => t.refresh_token), ['segar1', 'segar2'], 'setiap refresh_token baru langsung disimpan');
  assert.ok(panggil.filter((p) => p[1] === '/2/oauth2/token')[0][2].startsWith('Basic'), 'aplikasi rahasia memakai Basic auth');
  await assert.rejects(() => x.bio('x'), /403/);
});

test('pemilihan jalur: OAuth 2.0 lebih dulu bila Client ID & token ada, OAuth 1.0a hanya cadangan', async () => {
  const { klienAkun } = await import('../mesin/jalan.mjs');
  const awal = { akun: { KPinisi: { client_id: 'c', client_secret: 's', refresh_token: 'r' } } };
  const kunci = { x: { KPinisi: { consumer_key: 'a', consumer_secret: 'b', access_token: '123-x', access_token_secret: 'd' }, Flagship_2026: { consumer_key: 'a', consumer_secret: 'b', access_token: '456-y', access_token_secret: 'd' } } };
  const tulis = [];
  const a = klienAkun('KPinisi', { kunci, awal, bacaToken: () => null, tulisToken: (k, v) => tulis.push([k, v]) });
  assert.equal(a.jalur, 'OAuth 2.0');
  const b = klienAkun('Flagship_2026', { kunci, awal, bacaToken: () => null });
  assert.equal(b.jalur, 'OAuth 1.0a');
  assert.equal(b.userId, '456');
  assert.equal(klienAkun('axtodigital', { kunci, awal, bacaToken: () => null }), null);
  const c = klienAkun('KPinisi', { kunci, awal, bacaToken: () => ({ access_token: 't', refresh_token: 'r2', kedaluwarsa: Date.now() + 3_600_000, user_id: '999' }) });
  assert.equal(c.userId, '999');
});

test('Telegram: teks NFT ≤1024 (caption foto), harga & tagar #AXTO; teks koin menyebut airdrop pemegang 10 AXTO', async () => {
  const T = await import('../mesin/telegram.mjs');
  const k = { topik: 'quran', judul: 'OS-1 · AXTO Qur’an — Al-Fatihah <Gold>', sub: 'Rare · edition of 6 · AXTO Quran', usd: 3000, eth: '1.0000', os: 'https://opensea.io/item/base/0x1/1', museum: 'https://axto.io/en/nft/quran/1' };
  const t = T.teksNft(k, 3);
  assert.ok(t.length <= 1024);
  assert.match(t, /\$3,000/);
  assert.match(t, /#AXTO/);
  assert.match(t, /#IslamicArt/);
  assert.match(t, /&lt;Gold&gt;/, 'HTML di-escape');
  const semua = new Set(Array.from({ length: 6 }, (_, i) => T.teksKoin(i, 'axto_nft')));
  assert.equal(semua.size, 6);
  assert.match(T.teksKoin(0), /10 AXTO/);
  assert.match(T.teksKoin(0), /airdrop/i);
  assert.match(T.teksKoin(1, 'axto_nft'), /@axto_nft/);
  for (const x of semua) assert.ok(x.length <= 1024 && !/staking|stake/i.test(x), 'tanpa promosi staking (disembunyikan)');
});

test('Telegram: channel ditemukan dari my_chat_member (bot jadi admin), offset dikonsumsi; dikeluarkan → dilupakan', async () => {
  const T = await import('../mesin/telegram.mjs');
  const panggil = [];
  const api = async (m, b) => {
    panggil.push([m, b]);
    if (m === 'getUpdates' && b.offset === undefined) return [{ update_id: 10, my_chat_member: { chat: { id: -1001, type: 'channel', title: 'AXTO NFT', username: 'axto_nft' }, new_chat_member: { status: 'administrator' } } }];
    return [];
  };
  const s = await T.cariChannel(api, {});
  assert.deepEqual([s.chatId, s.username, s.judul], [-1001, 'axto_nft', 'AXTO NFT']);
  assert.equal(panggil.at(-1)[1].offset, 11);
  const keluar = await T.cariChannel(async (m, b) => (b.offset === undefined ? [{ update_id: 12, my_chat_member: { chat: { id: -1001, type: 'channel' }, new_chat_member: { status: 'left' } } }] : []), s);
  assert.equal(keluar.chatId, undefined);
  const kirim = [];
  const bot = T.botApi('TOKEN', async (url, init) => { kirim.push([url, init]); return new Response(JSON.stringify({ ok: true, result: { message_id: 5 } })); });
  assert.equal((await bot('sendMessage', { chat_id: 1, text: 'x' })).message_id, 5);
  assert.match(kirim[0][0], /api\.telegram\.org\/botTOKEN\/sendMessage$/);
});
