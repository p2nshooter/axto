/**
 * Klien API X (Twitter) untuk hub autopost aisign.my.id — OAuth 1.0a konteks pengguna (kunci 3 akun dari R2 privat
 * `private/social-credentials.json`, pemilik 29–30 Nov 2026). Hanya fungsi yang dipakai mesin: profil sendiri, daftar &
 * hapus posting, daftar & berhenti mengikuti, BIO, unggah gambar, posting. Setiap jawaban membawa info batas laju.
 */
import { createHmac, randomBytes } from 'node:crypto';

export const API = 'https://api.x.com';

/** RFC 3986 percent-encoding (OAuth 1.0a). */
export const enc = (s) => encodeURIComponent(String(s)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Header Authorization OAuth 1.0a HMAC-SHA1. `params` = parameter body form-urlencoded (bukan JSON/multipart). */
export function oauthHeader(method, url, cred, params = {}, nonce = randomBytes(16).toString('hex'), ts = Math.floor(Date.now() / 1000)) {
  const u = new URL(url);
  const o = {
    oauth_consumer_key: cred.consumer_key,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(ts),
    oauth_token: cred.access_token,
    oauth_version: '1.0',
  };
  const semua = [...Object.entries(o), ...Object.entries(params), ...u.searchParams.entries()]
    .map(([k, v]) => [enc(k), enc(v)])
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1));
  const dasar = [method.toUpperCase(), enc(`${u.origin}${u.pathname}`), enc(semua.map(([k, v]) => `${k}=${v}`).join('&'))].join('&');
  const kunci = `${enc(cred.consumer_secret)}&${enc(cred.access_token_secret)}`;
  o.oauth_signature = createHmac('sha1', kunci).update(dasar).digest('base64');
  return `OAuth ${Object.entries(o).map(([k, v]) => `${enc(k)}="${enc(v)}"`).join(', ')}`;
}

/** Info batas laju dari header jawaban X. */
export function batas(h) {
  const n = (k) => (h.get(k) == null ? null : Number(h.get(k)));
  return { sisa: n('x-rate-limit-remaining'), reset: n('x-rate-limit-reset'), sisa24: n('x-user-limit-24hour-remaining'), reset24: n('x-user-limit-24hour-reset') };
}

/** v2 ditolak karena aplikasi belum terpasang di Project → coba jalur v1.1. */
export const belumProject = (e) => e?.status === 403 && /client-not-enrolled/.test(JSON.stringify(e?.isi ?? ''));

export class GalatX extends Error {
  constructor(status, isi, lim) {
    super(`X ${status}: ${typeof isi === 'string' ? isi : JSON.stringify(isi).slice(0, 300)}`);
    this.status = status; this.isi = isi; this.lim = lim;
  }
}

/** Klien satu akun. `fetchImpl` disuntikkan agar bisa diuji tanpa jaringan. */
export function klien(cred, fetchImpl = fetch) {
  async function minta(method, url, { json, form, multipart } = {}) {
    const headers = { authorization: oauthHeader(method, url, cred, form ?? {}) };
    let body;
    if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
    else if (form) { headers['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(form).toString(); }
    else if (multipart) body = multipart;
    const r = await fetchImpl(url, { method, headers, body });
    const lim = batas(r.headers);
    const teks = await r.text();
    let isi = teks;
    try { isi = JSON.parse(teks); } catch { /* teks biasa */ }
    if (!r.ok) throw new GalatX(r.status, isi, lim);
    return { isi, lim };
  }
  return {
    saya: async () => (await minta('GET', `${API}/2/users/me?user.fields=description,public_metrics`)).isi.data,
    posting: async (id, n = 100) => {
      const { isi, lim } = await minta('GET', `${API}/2/users/${id}/tweets?max_results=${Math.max(5, Math.min(100, n))}&tweet.fields=created_at`);
      return { data: isi.data ?? [], lim };
    },
    hapus: async (tweetId) => (await minta('DELETE', `${API}/2/tweets/${tweetId}`)),
    mengikuti: async (id, n = 1000) => {
      const { isi, lim } = await minta('GET', `${API}/2/users/${id}/following?max_results=${Math.max(1, Math.min(1000, n))}`);
      return { data: isi.data ?? [], lim };
    },
    berhentiIkuti: async (id, target) => (await minta('DELETE', `${API}/2/users/${id}/following/${target}`)),
    bio: async (teks) => (await minta('POST', `${API}/1.1/account/update_profile.json?description=${enc(teks)}`)),
    unggahGambar: async (png) => {
      const fd = new FormData();
      fd.append('media', new Blob([png], { type: 'image/png' }), 'karya.png');
      fd.append('media_category', 'tweet_image');
      const { isi } = await minta('POST', `${API}/2/media/upload`, { multipart: fd });
      return isi?.data?.id ?? isi?.media_id_string ?? String(isi?.media_id ?? '');
    },
    tweet: async (text, mediaIds = []) => {
      const { isi, lim } = await minta('POST', `${API}/2/tweets`, { json: mediaIds.length ? { text, media: { media_ids: mediaIds } } : { text } });
      return { id: isi?.data?.id, lim };
    },
    // Jalur v1.1 — dipakai bila aplikasi belum terpasang di Project (v2 → 403 client-not-enrolled). 30 Nov 2026: BIO lewat
    // v1.1 berhasil di @axtodigital & @KPinisi sementara v2 ditolak.
    v1: {
      posting: async (id, n = 200) => (await minta('GET', `${API}/1.1/statuses/user_timeline.json?user_id=${id}&count=${Math.min(200, n)}&trim_user=true&include_rts=true`)).isi.map((t) => ({ id: t.id_str, created_at: t.created_at ? new Date(t.created_at).toISOString() : undefined })),
      hapus: async (tweetId) => minta('POST', `${API}/1.1/statuses/destroy/${tweetId}.json`, { form: {} }),
      mengikuti: async (id) => ((await minta('GET', `${API}/1.1/friends/ids.json?user_id=${id}&stringify_ids=true&count=5000`)).isi.ids ?? []).map((x) => ({ id: x })),
      berhentiIkuti: async (target) => minta('POST', `${API}/1.1/friendships/destroy.json`, { form: { user_id: target } }),
      unggahGambar: async (png) => {
        const fd = new FormData();
        fd.append('media', new Blob([png], { type: 'image/png' }), 'karya.png');
        const { isi } = await minta('POST', 'https://upload.twitter.com/1.1/media/upload.json', { multipart: fd });
        return isi?.media_id_string ?? '';
      },
      tweet: async (text, mediaIds = []) => {
        const form = mediaIds.length ? { status: text, media_ids: mediaIds.join(',') } : { status: text };
        const { isi, lim } = await minta('POST', `${API}/1.1/statuses/update.json`, { form });
        return { id: isi?.id_str, lim };
      },
    },
  };
}

/**
 * Klien OAuth 2.0 konteks pengguna (pemilik, 30 Nov 2026: Client ID/Secret + token tiap akun lewat axto.io/x/callback).
 * Log nyata 30 Nov 2026: kunci OAuth 1.0a ditolak X (403 client-not-enrolled) — aplikasi OAuth 2.0 milik Project yang dipakai.
 * Token akses berumur ±2 jam: disegarkan dengan refresh_token sebelum habis / saat 401; refresh_token X berganti setiap
 * penyegaran, jadi token baru LANGSUNG disimpan lewat `simpan` (R2 privat) sebelum dipakai. Token tidak pernah dicetak.
 */
export function klienOAuth2({ token, kred, simpan = async () => {} }, fetchImpl = fetch) {
  let tok = { ...token };
  async function segarkan() {
    if (!tok.refresh_token || !kred?.client_id) throw new GalatX(401, { title: 'oauth2', detail: 'refresh_token atau client_id tidak ada — sambungkan ulang akun lewat axto.io/x/mulai' }, {});
    const headers = { 'content-type': 'application/x-www-form-urlencoded' };
    if (kred.client_secret && kred.jenis_aplikasi !== 'native') headers.authorization = `Basic ${Buffer.from(`${kred.client_id}:${kred.client_secret}`).toString('base64')}`;
    const r = await fetchImpl(`${API}/2/oauth2/token`, { method: 'POST', headers, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tok.refresh_token, client_id: kred.client_id }).toString() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new GalatX(r.status, { title: 'oauth2-refresh', detail: j.error_description ?? j.error ?? 'ditolak' }, batas(r.headers));
    tok = { ...tok, access_token: j.access_token, refresh_token: j.refresh_token ?? tok.refresh_token, scope: j.scope ?? tok.scope, kedaluwarsa: Date.now() + Number(j.expires_in ?? 7200) * 1000, disegarkan: new Date().toISOString() };
    await simpan(tok);
  }
  async function minta(method, url, { json, multipart } = {}, ulang = true) {
    if (!tok.access_token || (tok.kedaluwarsa && tok.kedaluwarsa < Date.now() + 120_000)) await segarkan();
    const headers = { authorization: `Bearer ${tok.access_token}` };
    let body;
    if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
    else if (multipart) body = multipart;
    const r = await fetchImpl(url, { method, headers, body });
    const lim = batas(r.headers);
    const teks = await r.text();
    let isi = teks;
    try { isi = JSON.parse(teks); } catch { /* teks biasa */ }
    if (r.status === 401 && ulang) { await segarkan(); return minta(method, url, { json, multipart }, false); }
    if (!r.ok) throw new GalatX(r.status, isi, lim);
    return { isi, lim };
  }
  const api = {
    oauth2: true,
    saya: async () => (await minta('GET', `${API}/2/users/me?user.fields=description,public_metrics`)).isi.data,
    posting: async (id, n = 100) => {
      const { isi, lim } = await minta('GET', `${API}/2/users/${id}/tweets?max_results=${Math.max(5, Math.min(100, n))}&tweet.fields=created_at`);
      return { data: isi.data ?? [], lim };
    },
    hapus: async (tweetId) => minta('DELETE', `${API}/2/tweets/${tweetId}`),
    mengikuti: async (id, n = 1000) => {
      const { isi, lim } = await minta('GET', `${API}/2/users/${id}/following?max_results=${Math.max(1, Math.min(1000, n))}`);
      return { data: isi.data ?? [], lim };
    },
    berhentiIkuti: async (id, target) => minta('DELETE', `${API}/2/users/${id}/following/${target}`),
    // X tidak punya endpoint BIO untuk OAuth 2.0 (hanya v1.1 dengan OAuth 1.0a)
    bio: async () => { throw new GalatX(403, { title: 'oauth2', detail: 'BIO hanya bisa lewat OAuth 1.0a (aplikasi di Project) atau diubah manual di x.com' }, {}); },
    unggahGambar: async (png) => {
      const fd = new FormData();
      fd.append('media', new Blob([png], { type: 'image/png' }), 'karya.png');
      fd.append('media_category', 'tweet_image');
      const { isi } = await minta('POST', `${API}/2/media/upload`, { multipart: fd });
      return isi?.data?.id ?? isi?.media_id_string ?? '';
    },
    tweet: async (text, mediaIds = []) => {
      const { isi, lim } = await minta('POST', `${API}/2/tweets`, { json: mediaIds.length ? { text, media: { media_ids: mediaIds } } : { text } });
      return { id: isi?.data?.id, lim };
    },
  };
  api.v1 = api; // jalur cadangan v1.1 tidak berlaku untuk OAuth 2.0
  return api;
}
