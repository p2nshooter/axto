// Autopost gratis Pinterest · Threads · LinkedIn: isi, laju, pembaruan token, dan alur API (fetch tiruan, tanpa jaringan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../mesin/sosial.mjs';
import * as M from '../../engine/src/mahakarya.js';

const cfg = { address: '0xD3CAbc58282679386a1324115ae986A425987706', listing: { 2: {}, 1: {}, 3: {} }, terjual: { 3: true } };
const k = S.bahan(S.daftarMahakarya([[5, cfg]])[0], M);
const res = (status, body, headers = {}) => ({ ok: status < 300, status, text: async () => JSON.stringify(body), json: async () => body, headers: { get: (h) => headers[h.toLowerCase()] ?? null }, arrayBuffer: async () => new ArrayBuffer(4) });

test('hanya mahakarya terlisting & belum terjual, urut stabil', () => {
  assert.deepEqual(S.daftarMahakarya([[5, cfg], [2, null]]).map((x) => x.n), [1, 2]);
  assert.equal(k.usd, 1_000_000);
  assert.match(k.foto, /^https:\/\/axto\.io\/mahakarya5\/img\/1\.png/);
  assert.match(k.museum, /^https:\/\/axto\.io\/en\/masterpieces\/cosmos\/1$/);
});

test('teks: English, batas panjang platform, tanpa kata koin, Threads satu tagar', () => {
  const p = S.teks(k, 'pinterest', 3);
  assert.ok(p.title.length <= 100 && p.description.length <= 500);
  const t = S.teks(k, 'threads', 1);
  assert.ok(t.length <= 500);
  assert.equal((t.match(/#\w+/g) ?? []).length, 1);
  const l = S.teks(k, 'linkedin', 2);
  for (const x of [p.description, t, l]) assert.doesNotMatch(x, /\bcoin\b|koin/i);
  assert.match(l, /\$1,000,000/);
  assert.equal(S.teksLinkedIn('Hi (x) #AXTO @me'), 'Hi \\(x\\) {hashtag|\\#|AXTO} \\@me');
});

test('laju: jeda per platform & jeda setelah galat', () => {
  const now = Date.UTC(2026, 11, 1);
  assert.equal(S.waktunya({}, 'pinterest', now), true);
  assert.equal(S.waktunya({ pinterest: { terakhir: now - 10 * 60_000 } }, 'pinterest', now), false);
  assert.equal(S.waktunya({ threads: { terakhir: now - 61 * 60_000 } }, 'threads', now), true);
  assert.equal(S.waktunya({ linkedin: { terakhir: 0, jedaSampai: now + 1000 } }, 'linkedin', now), false);
});

test('Pinterest: token diperbarui bila <3 hari, papan AXTO dibuat sekali, pin menuju halaman museum', async () => {
  const now = Date.UTC(2026, 11, 1);
  const calls = [];
  let disimpan = null;
  const f = async (url, o = {}) => {
    calls.push([o.method ?? 'GET', url, o.body ? String(o.body) : '']);
    if (url.endsWith('/oauth/token')) return res(200, { access_token: 'B', refresh_token: 'R2', expires_in: 2_592_000 });
    if (url.includes('/boards?')) return res(200, { items: [{ id: 'x', name: 'Other' }] });
    if (url.endsWith('/boards')) return res(201, { id: 'papan1' });
    if (url.endsWith('/pins')) return res(201, { id: 'pin9' });
    return res(404, {});
  };
  const tok = await S.pinterestToken({ access_token: 'A', refresh_token: 'R', expires_at: now + 86_400_000 }, { app_id: '1', app_secret: 's' }, (b) => { disimpan = b; }, f, now);
  assert.equal(tok.access_token, 'B');
  assert.equal(disimpan.refresh_token, 'R2');
  const st = {};
  assert.equal(await S.pinterestPin(tok, k, 0, st, f), 'pin9');
  assert.equal(st.board, 'papan1');
  const pin = JSON.parse(calls.find((c) => c[1].endsWith('/pins'))[2]);
  assert.equal(pin.board_id, 'papan1');
  assert.equal(pin.link, k.museum);
  assert.equal(pin.media_source.url, k.foto);
  // token masih lama berlaku → tidak diperbarui
  const t2 = await S.pinterestToken({ access_token: 'A', refresh_token: 'R', expires_at: now + 20 * 86_400_000 }, {}, () => assert.fail('tidak boleh simpan'), f, now);
  assert.equal(t2.access_token, 'A');
});

test('Threads: token pendek ditukar ke 60 hari, lalu wadah gambar → terbit', async () => {
  const now = Date.UTC(2026, 11, 1);
  const calls = [];
  const f = async (url, o = {}) => {
    calls.push([o.method ?? 'GET', url]);
    if (url.includes('th_exchange_token')) return res(200, { access_token: 'PANJANG', expires_in: 5_184_000 });
    if (url.includes('/me/threads?')) return res(200, { id: 'wadah1' });
    if (url.includes('/me/threads_publish?')) return res(200, { id: 'post1' });
    return res(400, { error: { message: 'x' } });
  };
  let simpan = null;
  const tok = await S.threadsToken({ access_token: 'PENDEK', at: new Date(now).toISOString() }, { app_secret: 'rahasia' }, (b) => { simpan = b; }, f, now);
  assert.equal(tok.access_token, 'PANJANG');
  assert.equal(simpan.panjang, true);
  assert.equal(await S.threadsPost(tok, k, 0, f, async () => {}), 'post1');
  const u = new URL(calls.find((c) => c[1].includes('/me/threads?'))[1]);
  assert.equal(u.searchParams.get('media_type'), 'IMAGE');
  assert.equal(u.searchParams.get('image_url'), k.foto);
  assert.ok(calls.findIndex((c) => c[1].includes('threads_publish')) > calls.findIndex((c) => c[1].includes('/me/threads?')));
});

test('LinkedIn: urn dari userinfo, gambar diunggah, posting publik; galat API dilempar', async () => {
  const calls = [];
  const f = async (url, o = {}) => {
    calls.push([o.method ?? 'GET', url, o.body && typeof o.body === 'string' ? o.body : '']);
    if (url.endsWith('/v2/userinfo')) return res(200, { sub: 'abc' });
    if (url.includes('initializeUpload')) return res(200, { value: { uploadUrl: 'https://upload.example/u', image: 'urn:li:image:1' } });
    if (url === 'https://upload.example/u') return res(201, {});
    if (url.endsWith('/rest/posts')) return res(201, {}, { 'x-restli-id': 'urn:li:share:9' });
    return res(200, {});
  };
  const st = {};
  assert.equal(await S.linkedinPost({ access_token: 'T' }, k, 0, st, f, Date.UTC(2026, 11, 1)), 'urn:li:share:9');
  assert.equal(st.urn, 'urn:li:person:abc');
  const post = JSON.parse(calls.find((c) => c[1].endsWith('/rest/posts'))[2]);
  assert.equal(post.visibility, 'PUBLIC');
  assert.equal(post.content.media.id, 'urn:li:image:1');
  assert.match(post.commentary, /\{hashtag\|\\#\|AXTO\}/);
  assert.equal(S.versiLinkedIn(Date.UTC(2026, 11, 1)), '202610');
  const gagal = async (url) => (url.endsWith('/rest/posts') ? res(401, { message: 'expired' }) : f(url));
  await assert.rejects(S.linkedinPost({ access_token: 'T' }, k, 0, { urn: 'urn:li:person:abc' }, gagal), /401/);
});
