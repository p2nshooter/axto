/**
 * Admin desk · Security (bundled into /surat.js, loaded on the admin page only).
 * axto.io's own admin 2FA: show the QR again to add the same 2FA to more devices (phone, tablet, laptop — every device
 * then shows the same codes), set it up when none exists, and change the admin e-mail and password. Every step that
 * reveals or changes something asks for a current 2FA code.
 */
import qrcode from 'qrcode-generator';

const ID = document.documentElement.lang === 'id';
const t = (id, en) => (ID ? id : en);
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function api(jalur, { method = 'GET', body } = {}) {
  const r = await fetch(`/api/akun/${jalur}`, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  try { return await r.json(); } catch { return { ok: false, alasan: 'galat' }; }
}
const PESAN = {
  'kode-2fa': t('Kode 2FA salah atau sudah berganti.', 'The 2FA code is wrong or has changed.'),
  'kode-terpakai': t('Kode ini sudah dipakai. Tunggu kode berikutnya.', 'This code has been used. Wait for the next one.'),
  '2fa-belum': t('2FA admin belum terpasang.', 'The admin 2FA is not set up yet.'),
  '2fa-ada': t('2FA admin sudah terpasang.', 'The admin 2FA is already set up.'),
  'sandi-pendek': t('Kata sandi admin minimal 10 karakter.', 'The admin password needs at least 10 characters.'),
  email: t('Alamat email tidak valid.', 'The e-mail address is not valid.'),
  kedaluwarsa: t('Waktu pemasangan habis. Mulai lagi.', 'The setup has expired. Please start again.'),
  'perlu-admin': t('Sesi admin berakhir. Masuk lagi.', 'The admin session has ended. Please sign in again.'),
  'terlalu-sering': t('Terlalu banyak percobaan. Tunggu sebentar.', 'Too many attempts. Please wait a moment.'),
};
const pesan = (a) => PESAN[a] || t('Terjadi kendala. Silakan coba lagi.', 'Something went wrong. Please try again.');
const KODE = `<input name="kode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required>`;

/** The QR, the key in groups of four, and a link that opens an authenticator app on this device. Hidden again after two minutes. */
function tampilQr(wadah, { rahasia, uri }) {
  const q = qrcode(0, 'M');
  q.addData(uri);
  q.make();
  wadah.innerHTML = `<div class="qr-2fa">${q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })}</div>
<p class="kecil">${t('Pindai QR ini dengan aplikasi autentikator (Google Authenticator, Microsoft Authenticator, Authy, 1Password, dll.) di setiap perangkat Anda. Semua perangkat akan menampilkan kode yang sama.', 'Scan this QR with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password, etc.) on each of your devices. Every device will show the same codes.')}</p>
<p class="kecil">${t('Atau ketik kunci ini secara manual:', 'Or type this key by hand:')}</p><p class="kunci-2fa">${esc(rahasia.match(/.{1,4}/g).join(' '))}</p>
<p><a class="tombol" href="${esc(uri)}">${t('Buka di aplikasi autentikator perangkat ini', 'Open in this device’s authenticator app')}</a> <button type="button" class="tombol tutup-qr">${t('Sembunyikan', 'Hide')}</button></p>`;
  wadah.hidden = false;
  const sembunyi = () => { wadah.innerHTML = ''; wadah.hidden = true; };
  $('.tutup-qr', wadah).onclick = sembunyi;
  setTimeout(sembunyi, 120_000);
}

export async function pasangAman() {
  const meja = document.getElementById('meja-surat');
  if (!meja) return;
  const k = await api('admin/keamanan');
  if (!k.ok) return;
  const root = document.createElement('section');
  root.className = 'portal-kartu';
  root.id = 'meja-aman';
  meja.after(root);
  const gambar = () => {
    root.innerHTML = `<h2 class="foil">${t('Keamanan · 2FA', 'Security · 2FA')}</h2>
<p>${k.ada2fa ? `✦ ${t('2FA axto.io aktif.', 'axto.io 2FA is active.')}` : t('2FA axto.io belum terpasang.', 'axto.io 2FA is not set up yet.')}${k.email ? ` ${t('Email admin', 'Admin e-mail')}: <b>${esc(k.email)}</b>` : ''}</p>
${k.ada2fa
    ? `<form id="f-qr"><label>${t('Kode 2FA sekarang', 'Current 2FA code')}${KODE}</label><button class="tombol isi" type="submit">${t('Tampilkan QR untuk perangkat lain', 'Show the QR for more devices')}</button></form>`
    : `<p><button class="tombol isi" type="button" id="b-2fa-baru">${t('Buat 2FA axto.io', 'Set up axto.io 2FA')}</button></p><form id="f-2fa-aktif" hidden><label>${t('Kode dari aplikasi setelah memindai', 'Code from the app after scanning')}${KODE}</label><button class="tombol isi" type="submit">${t('Aktifkan', 'Activate')}</button></form>`}
<div class="qr-wadah" hidden></div><p class="portal-status aman-status" role="status" aria-live="polite"></p>
${k.ada2fa ? `<h3>${t('Email & kata sandi admin', 'Admin e-mail & password')}</h3>
<form id="f-sandi-admin"><label>${t('Email admin', 'Admin e-mail')}<input name="email" type="email" autocomplete="username" value="${esc(k.email || '')}" required></label><label>${t('Kata sandi baru (min. 10 karakter)', 'New password (min. 10 characters)')}<input name="sandi" type="password" autocomplete="new-password" minlength="10" required></label><label>${t('Kode 2FA sekarang', 'Current 2FA code')}${KODE}</label><button class="tombol isi" type="submit">${t('Simpan', 'Save')}</button></form>` : ''}`;
    const st = $('.aman-status', root), wadah = $('.qr-wadah', root);
    const fq = $('#f-qr', root);
    if (fq) fq.onsubmit = async (e) => {
      e.preventDefault();
      st.textContent = t('Memeriksa…', 'Checking…');
      const j = await api('admin/2fa/tampil', { method: 'POST', body: { kode: new FormData(e.target).get('kode') } });
      e.target.reset();
      if (j.ok) { st.textContent = ''; tampilQr(wadah, j); } else st.textContent = pesan(j.alasan);
    };
    const bb = $('#b-2fa-baru', root);
    if (bb) bb.onclick = async () => {
      const j = await api('admin/2fa/baru', { method: 'POST', body: {} });
      if (!j.ok) { st.textContent = pesan(j.alasan); return; }
      tampilQr(wadah, j);
      $('#f-2fa-aktif', root).hidden = false;
      st.textContent = t('Pindai QR, lalu ketik kode yang muncul untuk mengaktifkan.', 'Scan the QR, then type the code it shows to activate.');
    };
    const fa = $('#f-2fa-aktif', root);
    if (fa) fa.onsubmit = async (e) => {
      e.preventDefault();
      const j = await api('admin/2fa/aktifkan', { method: 'POST', body: { kode: new FormData(e.target).get('kode') } });
      if (j.ok) { k.ada2fa = true; gambar(); $('.aman-status', root).textContent = t('2FA axto.io aktif.', 'axto.io 2FA is active.'); } else st.textContent = pesan(j.alasan);
    };
    const fs = $('#f-sandi-admin', root);
    if (fs) fs.onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      st.textContent = t('Menyimpan…', 'Saving…');
      const j = await api('admin/sandi', { method: 'POST', body: { email: f.get('email'), sandi: f.get('sandi'), kode: f.get('kode') } });
      if (j.ok) { k.email = String(f.get('email')).trim().toLowerCase(); gambar(); $('.aman-status', root).textContent = t('Email dan kata sandi admin tersimpan.', 'The admin e-mail and password are saved.'); } else st.textContent = pesan(j.alasan);
    };
  };
  gambar();
}
