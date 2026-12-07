/**
 * axto.io mail desk: the admin reads incoming mail, replies, writes new mail and sends prepared drafts, all from the
 * admin desk (/api/akun/admin/surat/*). Mail goes out through the Resend API; incoming mail and delivery events arrive
 * at /resend/webhook. The API key and the webhook signing secret are Worker secrets (SURAT_KUNCI, SURAT_WEBHOOK) or are
 * entered once by the admin and kept encrypted in the site's private bucket — never returned to the browser.
 * Drafts (surat/draf/<name>.json) are placed in the private bucket from the owner's private repository; nothing about
 * them is in this repository.
 */
const RESEND = 'https://api.resend.com';
const enc = new TextEncoder();
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h) => Uint8Array.from(String(h).match(/../g) ?? [], (x) => parseInt(x, 16));
const sha = async (s) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;
const JSONH = { httpMetadata: { contentType: 'application/json' } };
const jawab = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
const tolak = (alasan, status = 400) => jawab({ ok: false, alasan }, status);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tidur = (ms) => new Promise((ok) => setTimeout(ok, ms));
const potong = (s, n) => String(s ?? '').slice(0, n);

// ── secrets kept encrypted in the bucket (AES-GCM, key created once inside the bucket) ────────────────────────────────
async function kunciBrankas(B) {
  let o = await B.get('sistem/kunci-surat.json');
  if (!o) { await B.put('sistem/kunci-surat.json', JSON.stringify({ k: hex(crypto.getRandomValues(new Uint8Array(32))) }), { ...JSONH, onlyIf: { etagDoesNotMatch: '*' } }); o = await B.get('sistem/kunci-surat.json'); }
  return crypto.subtle.importKey('raw', unhex((await o.json()).k), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function segel(B, teks) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: hex(iv), d: hex(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunciBrankas(B), enc.encode(teks)))) };
}
async function buka(B, s) {
  if (!s?.iv || !s?.d) return '';
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(s.iv) }, await kunciBrankas(B), unhex(s.d))); } catch { return ''; }
}
async function rahasia(B, env) {
  let kunci = env.SURAT_KUNCI || '', webhook = env.SURAT_WEBHOOK || '';
  if (!kunci || !webhook) {
    const o = await B.get('sistem/surat-rahasia.json');
    const r = o ? await o.json() : {};
    kunci ||= await buka(B, r.kunci);
    webhook ||= await buka(B, r.webhook);
  }
  return { kunci, webhook };
}

async function resend(kunci, jalur, body, method = 'POST') {
  const r = await fetch(RESEND + jalur, { method, headers: { authorization: `Bearer ${kunci}`, 'content-type': 'application/json', 'user-agent': 'axto-surat/1' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

const pengirim = (d) => `${(d?.nama || 'AXTO Museum').replace(/[<>"]/g, '')} <${EMAIL.test(d?.email || '') ? d.email : 'salam@axto.dev'}>`;
const sapa = (s, kantor) => String(s).replaceAll('{{kantor}}', kantor || '');

async function daftar(B, prefix, batas = 100) {
  const l = await B.list({ prefix, limit: batas, include: ['customMetadata'] });
  return l.objects.map((o) => ({ id: o.key.slice(prefix.length, -5), ...o.customMetadata })).sort((a, b) => Number(b.waktu || 0) - Number(a.waktu || 0));
}
async function bacaDraf(B, nama) {
  if (!/^[a-z0-9-]{1,40}$/.test(nama)) return null;
  const o = await B.get(`surat/draf/${nama}.json`);
  return o ? o.json() : null;
}
async function catat(B, isi) {
  const waktu = Date.now(), id = `${waktu}-${hex(crypto.getRandomValues(new Uint8Array(4)))}`;
  await B.put(`surat/terkirim/${id}.json`, JSON.stringify({ ...isi, waktu }), { ...JSONH, customMetadata: { waktu: String(waktu), ke: potong(isi.ke, 200), subjek: potong(isi.subjek, 160), status: isi.status, paket: isi.paket || '' } });
  return id;
}

/** /api/akun/admin/surat… — called by the account router once the session is an admin session. */
export async function suratAdmin({ jalur, request, b, B, env, admin }) {
  const sub = jalur.slice('admin/surat'.length).replace(/^\//, '');
  const GET = request.method === 'GET';
  const { kunci, webhook } = await rahasia(B, env);

  if (sub === '' && GET) {
    const l = await B.list({ prefix: 'surat/draf/', limit: 50 });
    const draf = [];
    for (const o of l.objects) {
      const d = await bacaDraf(B, o.key.slice(11, -5));
      if (!d) continue;
      const status = new Set((await B.list({ prefix: `surat/status/${o.key.slice(11, -5)}/`, limit: 1000 })).objects.map((x) => x.key.split('/').slice(3).join('/').replace(/\.json$/, '')));
      draf.push({ nama: o.key.slice(11, -5), dari: d.dari, penerima: d.penerima, paket: d.paket.map((p) => ({ kode: p.kode, judul: p.judul, subjek: p.subjek, jumlah: p.jumlah, total: p.total, karya: p.karya.map((k) => ({ nama: k.nama, aula: k.aula, harga: k.harga, url: k.url, gambar: k.gambar })) })), status: [...status] });
    }
    return jawab({ ok: true, layanan: { kunci: Boolean(kunci), webhook: Boolean(webhook) }, draf, terkirim: await daftar(B, 'surat/terkirim/'), masuk: await daftar(B, 'surat/masuk/') });
  }
  if (sub === 'pratinjau' && GET) {
    const u = new URL(request.url);
    const d = await bacaDraf(B, u.searchParams.get('draf') || '');
    const p = d?.paket.find((x) => x.kode === u.searchParams.get('paket'));
    if (!p) return tolak('tidak-ada', 404);
    const kantor = u.searchParams.get('kantor') || 'New York & London';
    return jawab({ ok: true, subjek: sapa(p.subjek, kantor), html: sapa(p.html, esc(kantor)), teks: sapa(p.teks, kantor) });
  }
  if (sub.startsWith('masuk/') && GET) {
    const id = sub.slice(6);
    if (!/^[0-9a-zA-Z_-]{6,80}$/.test(id)) return tolak('masukan');
    const o = await B.get(`surat/masuk/${id}.json`);
    if (!o) return tolak('tidak-ada', 404);
    const m = await o.json();
    // the webhook carries the envelope; the body is read once from Resend and kept with it
    if (!m.isi && kunci && m.data?.email_id) {
      const r = await resend(kunci, `/emails/receiving/${encodeURIComponent(m.data.email_id)}`, null, 'GET');
      if (r.ok) { m.isi = { html: potong(r.j.html, 400000), teks: potong(r.j.text, 200000) }; await B.put(`surat/masuk/${id}.json`, JSON.stringify(m), { ...JSONH, customMetadata: o.customMetadata }); }
    }
    if (o.customMetadata?.dibaca !== '1') await B.put(`surat/masuk/${id}.json`, JSON.stringify(m), { ...JSONH, customMetadata: { ...o.customMetadata, dibaca: '1' } });
    return jawab({ ok: true, surat: { id, dari: m.data?.from, ke: m.data?.to, subjek: m.data?.subject, waktu: m.waktu, html: m.isi?.html || '', teks: m.isi?.teks || '' } });
  }
  // a prepared draft (the same JSON the private drafts folder holds) imported by the admin from a file
  if (sub === 'draf' && request.method === 'POST') {
    const nama = String(b.nama || '').toLowerCase();
    const d = b.isi;
    const teks = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n;
    const sahDraf = /^[a-z0-9-]{1,40}$/.test(nama) && d && typeof d === 'object'
      && d.dari && EMAIL.test(String(d.dari.email || '')) && /@axto\.dev$/i.test(String(d.dari.email))
      && Array.isArray(d.penerima) && d.penerima.length > 0 && d.penerima.length <= 200 && d.penerima.every((x) => x && EMAIL.test(String(x.email || '')))
      && Array.isArray(d.paket) && d.paket.length > 0 && d.paket.length <= 30
      && d.paket.every((x) => x && /^[A-Za-z0-9-]{1,12}$/.test(String(x.kode || '')) && teks(x.subjek, 300) && teks(x.html, 200000) && teks(x.teks, 100000) && Array.isArray(x.karya) && x.karya.length <= 50);
    if (!sahDraf) return tolak('draf');
    await B.put(`surat/draf/${nama}.json`, JSON.stringify(d), JSONH);
    return jawab({ ok: true, nama, paket: d.paket.length, penerima: d.penerima.length });
  }
  if (sub === 'rahasia' && request.method === 'POST') {
    const o = await B.get('sistem/surat-rahasia.json');
    const r = o ? await o.json() : {};
    if (typeof b.kunci === 'string' && b.kunci.trim()) { if (!/^re_[A-Za-z0-9_]{10,200}$/.test(b.kunci.trim())) return tolak('kunci'); r.kunci = await segel(B, b.kunci.trim()); }
    if (typeof b.webhook === 'string' && b.webhook.trim()) { if (!/^whsec_[A-Za-z0-9+/=]{10,200}$/.test(b.webhook.trim())) return tolak('webhook'); r.webhook = await segel(B, b.webhook.trim()); }
    await B.put('sistem/surat-rahasia.json', JSON.stringify(r), JSONH);
    return jawab({ ok: true });
  }
  if (sub === 'kirim' && request.method === 'POST') {
    // a prepared draft, sent one recipient at a time (each recipient sees only their own address)
    if (!kunci) return tolak('layanan-surat', 503);
    const d = await bacaDraf(B, String(b.draf || ''));
    const p = d?.paket.find((x) => x.kode === b.paket);
    if (!p) return tolak('tidak-ada', 404);
    const kenal = new Map(d.penerima.map((x) => [x.email.toLowerCase(), x]));
    const ke = [...new Set((Array.isArray(b.penerima) ? b.penerima : []).map((x) => String(x).toLowerCase()))].filter((x) => kenal.has(x)).slice(0, 25);
    if (!ke.length) return tolak('penerima');
    const hasil = [];
    for (const email of ke) {
      const tanda = `surat/status/${b.draf}/${p.kode}/${await sha(email)}.json`;
      if (!b.ulang && (await B.head(tanda))) { hasil.push({ email, status: 'sudah' }); continue; }
      const r = kenal.get(email);
      const s = await resend(kunci, '/emails', { from: pengirim(d.dari), to: [email], reply_to: d.dari?.email, subject: sapa(p.subjek, r.kantor), html: sapa(p.html, esc(r.kantor)), text: sapa(p.teks, r.kantor), tags: [{ name: 'paket', value: p.kode }] });
      const status = s.ok ? 'terkirim' : `gagal-${s.status}`;
      await catat(B, { ke: email, subjek: sapa(p.subjek, r.kantor), status, paket: `${b.draf}/${p.kode}`, idResend: s.j?.id || '', galat: s.ok ? '' : potong(s.j?.message, 200), oleh: admin });
      if (s.ok) await B.put(tanda, JSON.stringify({ waktu: Date.now(), id: s.j?.id || '' }), JSONH);
      hasil.push({ email, status, alasan: s.ok ? '' : potong(s.j?.message, 140) });
      await tidur(550); // the free plan takes two requests a second
    }
    return jawab({ ok: true, hasil });
  }
  if (sub === 'tulis' && request.method === 'POST') {
    // a new message or a reply, written in the desk
    if (!kunci) return tolak('layanan-surat', 503);
    const ke = String(b.ke || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    if (!ke.length || ke.length > 10 || !ke.every((x) => EMAIL.test(x))) return tolak('penerima');
    const subjek = potong(b.subjek, 200).trim(), teks = potong(b.teks, 50000);
    if (!subjek || !teks.trim()) return tolak('masukan');
    const dari = EMAIL.test(b.dari || '') && /@axto\.dev$/i.test(b.dari) ? { nama: 'AXTO Museum', email: b.dari } : { nama: 'AXTO Museum', email: 'salam@axto.dev' };
    const html = `<div style="font:15px/1.7 Georgia,serif;color:#2a241a;max-width:640px">${esc(teks).replace(/\n/g, '<br>')}</div>`;
    const headers = /^<[^<>\s]{3,300}>$/.test(b.balasId || '') ? { 'In-Reply-To': b.balasId, References: b.balasId } : undefined;
    const s = await resend(kunci, '/emails', { from: pengirim(dari), to: ke, reply_to: dari.email, subject: subjek, text: teks, html, headers });
    await catat(B, { ke: ke.join(', '), subjek, status: s.ok ? 'terkirim' : `gagal-${s.status}`, idResend: s.j?.id || '', galat: s.ok ? '' : potong(s.j?.message, 200), oleh: admin, teks: potong(teks, 20000) });
    return s.ok ? jawab({ ok: true }) : tolak(`kirim-gagal`, 502);
  }
  return tolak('tidak-ada', 404);
}

/** Verifies a Svix-signed webhook (Resend): v1 = base64(HMAC-SHA256(secret, `${id}.${timestamp}.${body}`)). */
async function sah(rahasiaWebhook, h, body) {
  const id = h.get('svix-id'), ts = h.get('svix-timestamp'), tanda = h.get('svix-signature') || '';
  if (!id || !ts || !tanda) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const raw = Uint8Array.from(atob(rahasiaWebhook.replace(/^whsec_/, '')), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`${id}.${ts}.${body}`)))));
  const sama = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i += 1) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
  return tanda.split(' ').some((x) => { const [v, s] = x.split(','); return v === 'v1' && Boolean(s) && sama(s, sig); });
}

/** POST /resend/webhook — incoming mail and delivery events. Unsigned or wrongly signed requests are refused. */
export async function suratMasuk(request, env) {
  const B = env.ANGGOTA;
  if (!B) return tolak('belum-siap', 503);
  const body = await request.text();
  if (body.length > 1_000_000) return tolak('terlalu-besar', 413);
  const { webhook } = await rahasia(B, env);
  if (!webhook) return tolak('belum-siap', 503);
  if (!(await sah(webhook, request.headers, body))) return tolak('tanda', 401);
  let e;
  try { e = JSON.parse(body); } catch { return tolak('masukan'); }
  const waktu = Date.now();
  const id = `${waktu}-${String(request.headers.get('svix-id')).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)}`;
  if (e.type === 'email.received') {
    const d = e.data || {};
    await B.put(`surat/masuk/${id}.json`, JSON.stringify({ ...e, waktu }), { ...JSONH, customMetadata: { waktu: String(waktu), dari: potong(d.from, 200), subjek: potong(d.subject, 200), dibaca: '0' } });
  } else {
    // delivery events (sent, delivered, bounced, complained …), kept briefly for the desk
    await B.put(`surat/peristiwa/${id}.json`, JSON.stringify({ jenis: e.type, data: { email_id: e.data?.email_id, to: e.data?.to, subject: e.data?.subject }, waktu }), { ...JSONH, customMetadata: { waktu: String(waktu), jenis: potong(e.type, 40) } });
  }
  return jawab({ ok: true });
}
