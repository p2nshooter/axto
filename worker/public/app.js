// AXTO klien: hubungkan wallet (EIP-1193), masuk SIWE, hitung mundur, profil member, penjelajah koleksi. Toko/pasar/WD: /market.js. Tanpa innerHTML dari data.
/** Kode NFT (pemilik 24 Nov 2026): OS-? koleksi OpenSea, AC-? eksklusif koin AXTO, OS-G-?/AC-G-? karya GPU (? = nomor lahir). */
const kodeNft = (c, id, g) => `${String(c).startsWith('ex-') ? 'AC' : 'OS'}-${g ? `G-${g}` : id}`;
const tanpaKode = (name) => String(name ?? '').replace(/^(OS|AC)-\d+ · /, '');
const lang = document.documentElement.lang.startsWith('id') ? 'id' : 'en';
const L = {
  id: { connected: 'Terhubung', noWallet: 'Pasang MetaMask atau wallet EVM lain.', err: 'Gagal', save: 'Tersimpan', logout: 'Keluar', ended: 'Berakhir', d: 'h' },
  en: { connected: 'Connected', noWallet: 'Install MetaMask or another EVM wallet.', err: 'Failed', save: 'Saved', logout: 'Sign out', ended: 'Ended', d: 'd' },
}[lang];
const $ = (s, r = document) => r.querySelector(s);
const post = async (u, b) => { const r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}), credentials: 'same-origin' }); return r.json(); };
const get = async (u) => (await fetch(u, { credentials: 'same-origin' })).json();
// Tanda „pernah masuk“ di peramban ini (bukan rahasia; sesi tetap di cookie HttpOnly). Hanya peramban bertanda yang
// memanggil /api/me saat halaman dibuka — pengunjung anonim & crawler tidak memakai jatah fungsi (BLUEPRINT no. 65).
const TANDA = 'axto-masuk';
const tanda = (me) => { try { if (me?.wallet) localStorage.setItem(TANDA, '1'); else localStorage.removeItem(TANDA); } catch { /* penyimpanan diblokir */ } return me; };
const pernahMasuk = () => { try { return localStorage.getItem(TANDA) === '1'; } catch { return true; } };
let cfg = null;
const config = async () => (cfg ??= await get('/api/config'));
const eth = () => window.ethereum;

async function ensureChain() {
  const c = await config();
  const want = `0x${c.chainId.toString(16)}`;
  const cur = await eth().request({ method: 'eth_chainId' });
  if (cur !== want) await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: want }] });
}

async function connect() {
  if (!eth()) { alert(L.noWallet); return null; }
  const [address] = await eth().request({ method: 'eth_requestAccounts' });
  const me = tanda(await get('/api/me'));
  if (me.wallet && me.wallet.toLowerCase() === address.toLowerCase()) return me;
  const { message } = await post('/api/auth/nonce', { address, lang });
  const signature = await eth().request({ method: 'personal_sign', params: [message, address] });
  const r = await post('/api/auth/verify', { message, signature });
  if (r.error) throw new Error(r.error);
  return tanda(await get('/api/me'));
}

const portal = (admin) => `/${lang}/${admin ? 'admin' : 'member'}`;
function showWallet(me) {
  const b = $('#connect');
  if (!b || !me?.wallet) return;
  b.textContent = `${me.admin ? 'Admin · ' : ''}${me.wallet.slice(0, 6)}…${me.wallet.slice(-4)}`;
  b.dataset.on = '1';
  b.dataset.admin = me.admin ? '1' : '';
  // wallet admin: menu "Member" menjadi "Admin" dan mengarah ke Portal admin
  if (me.admin) {
    const a = document.querySelector('.top nav a[href$="/member"]');
    if (a) { a.textContent = 'Admin'; a.href = portal(true); }
    if (/\/member\/?$/.test(location.pathname)) location.replace(portal(true));
  }
}

// ---- hitung mundur ----
function tickCountdowns() {
  const now = Date.now();
  document.querySelectorAll('time[data-countdown]').forEach((el) => {
    const ms = Number(el.dataset.countdown) - now;
    if (ms <= 0) { el.textContent = L.ended; return; }
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    el.textContent = `${d ? `${d}${L.d} ` : ''}${hh}:${mm}:${ss}`;
    el.dateTime = new Date(Number(el.dataset.countdown)).toISOString();
  });
}
setInterval(tickCountdowns, 1000);
tickCountdowns();

// ---- tombol connect ----
$('#connect')?.addEventListener('click', async () => {
  const b = $('#connect');
  // sudah masuk → tombol wallet membuka portal (admin untuk wallet admin)
  if (b?.dataset.on) { location.href = portal(b.dataset.admin === '1'); return; }
  try { showWallet(await connect()); } catch (e) { alert(`${L.err}: ${e.message ?? e}`); }
});
if (pernahMasuk()) get('/api/me').then(tanda).then(showWallet).catch(() => {});

// ---- portal member ----
const mem = $('#member');
if (mem) {
  get('/api/me').then(tanda).then((me) => {
    if (!me.wallet) return;
    mem.replaceChildren();
    const h = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
    mem.append(h('p', `${L.connected}: ${me.wallet}`));
    const f = document.createElement('form');
    for (const [name, type, label, val] of [['username', 'text', lang === 'id' ? 'Nama pengguna' : 'Username', me.username ?? ''], ['email', 'email', 'Email', me.email ?? ''], ['password', 'password', lang === 'id' ? 'Kata sandi (min. 10)' : 'Password (min. 10)', '']]) {
      const lab = h('label', label);
      const i = document.createElement('input');
      Object.assign(i, { name, type, value: val, autocomplete: type === 'password' ? 'new-password' : name });
      lab.append(i);
      f.append(lab);
    }
    const sv = h('button', lang === 'id' ? 'Simpan' : 'Save');
    sv.className = 'btn gold';
    const out = h('p');
    out.setAttribute('role', 'status');
    f.append(sv, out);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = Object.fromEntries(new FormData(f));
      if (!fd.password) delete fd.password;
      const r = await post('/api/me/profile', fd);
      out.textContent = r.error ? `${L.err}: ${r.error}` : L.save;
    });
    mem.append(f);
    tickCountdowns();
    const lo = h('button', L.logout);
    lo.className = 'btn ghost';
    lo.addEventListener('click', async () => { await post('/api/auth/logout'); tanda(null); location.reload(); });
    mem.append(lo);
  });
}

// ---- tambahkan AXTO (dengan logonya) ke MetaMask (wallet_watchAsset) ----
// Pemilik, 29 Nov 2026: „logo axto di metamask blm ada“. Token yang diimpor manual (alamat kontrak) tidak membawa logo;
// lewat tombol ini MetaMask menerima logo AXTO Coin. Jaringan dipindah ke Base dulu; tanpa MetaMask di peramban ini
// (mis. Chrome di HP) axto.io dibuka di aplikasi MetaMask dan prompt muncul sendiri (?watch=axto).
const BASE_HEX = '0x2105';
async function watchAxto(b) {
  const c = await config();
  if (!c.axto) { if (b) b.textContent = lang === 'id' ? 'Kontrak koin belum aktif' : 'Coin contract not live yet'; return; }
  if (!eth()) {
    const u = new URL(location.href); u.searchParams.set('watch', 'axto');
    location.href = `https://metamask.app.link/dapp/${u.host}${u.pathname}${u.search}`;
    return;
  }
  try { await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_HEX }] }); } catch { /* jaringan Base belum ada di wallet: prompt tambah token tetap berjalan */ }
  const ok = await eth().request({ method: 'wallet_watchAsset', params: { type: 'ERC20', options: { address: c.axto, symbol: 'AXTO', decimals: 18, image: `${location.origin}/brand/axto-coin-256.png` } } });
  if (b) b.textContent = ok ? (lang === 'id' ? 'AXTO + logo ditambahkan ✓' : 'AXTO + logo added ✓') : (lang === 'id' ? 'Dibatalkan' : 'Cancelled');
}
document.querySelectorAll('[data-watch-axto]').forEach((b) => b.addEventListener('click', () => watchAxto(b).catch((e) => { b.textContent = `${L.err}: ${e.message ?? e}`; })));
if (new URLSearchParams(location.search).get('watch') === 'axto' && eth()) setTimeout(() => watchAxto(document.querySelector('[data-watch-axto]')).catch(() => {}), 800);

// ---- penjelajah koleksi cepat (perintah pemilik #37) ----
const ex = $('#explorer');
if (ex) {
  const c = ex.dataset.c;
  const produced = Number(ex.dataset.produced);
  const I = JSON.parse($('#x-i18n')?.textContent || '{}');
  const grid = $('.xgrid', ex);
  const more = $('[data-more]', ex);
  const range = $('.jump input', ex);
  const out = $('.jump output', ex);
  const ftier = $('.ftier', ex);
  const fseries = $('.fseries', ex);
  const fprice = $('.fprice', ex);
  let next = ex.dataset.next ? Number(ex.dataset.next) : null;
  let busy = false;
  const st = { from: Number(ex.dataset.from), tier: ftier?.value ?? '', series: fseries?.value ?? '', price: fprice?.value ?? '', view: [...ex.querySelectorAll('[data-view]')].find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.view ?? 'mosaic' };
  const fmtN = (n) => Number(n).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
  const sync = () => {
    const q = new URLSearchParams({ from: String(st.from), view: st.view });
    if (ex.dataset.maker) q.set('maker', ex.dataset.maker); // mode seri G- tetap setelah dimuat ulang
    if (st.tier !== '') q.set('tier', st.tier);
    if (st.series) q.set('series', st.series);
    if (st.price) { const [a, b] = st.price.split('-'); q.set('pmin', a); q.set('pmax', b); }
    history.replaceState(null, '', `${location.pathname}?${q}`);
  };
  const tile = (it) => {
    const li = document.createElement('li');
    li.dataset.id = String(it.id);
    li.dataset.tier = String(it.tier);
    const a = document.createElement('a');
    a.href = `/${lang}/nft/${c}/${it.id}${it.gpu ? '?v=g' : ''}`;
    const im = document.createElement('img');
    Object.assign(im, { src: it.gpu ? `/gpu/${c}/${it.id}.png?v=${it.v ?? 2}` : `/img/${c}/${it.id}.svg?v=11`, alt: it.gpu ? `${kodeNft(c, it.id, it.g)} · ${tanpaKode(it.name)}` : it.name, loading: 'lazy', width: 300, height: 300 });
    const id = document.createElement('span'); id.className = 'id'; id.textContent = kodeNft(c, it.id, it.gpu ? it.g : 0);
    if (it.gpu) { li.classList.add('g'); li.dataset.g = String(it.g); }
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = tanpaKode(it.name);
    const tr = document.createElement('span'); tr.className = `tr t${it.tier}`; tr.textContent = I.tiers?.[it.tier] ?? '';
    a.append(im, id, nm, tr);
    if (it.usd) { const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = `$${fmtN(it.usd)}`; a.append(pr); }
    // eksklusif: sisa edisi dari 10; publik: jumlah edisi karya
    if (I.ex) { const ed = document.createElement('span'); ed.className = `ed${it.left === 0 ? ' out' : ''}`; ed.textContent = `${it.left ?? I.cap}/${I.cap}`; a.append(ed); }
    else if (it.ed) { const ed = document.createElement('span'); ed.className = 'ed'; ed.textContent = `${it.ed}×`; a.append(ed); }
    li.append(a);
    // tombol bagikan di setiap foto (pemilik, 28 Nov 2026)
    const sh = document.createElement('button');
    Object.assign(sh, { type: 'button', className: 'tshare', textContent: '↗' });
    sh.dataset.shareUrl = a.getAttribute('href');
    sh.dataset.shareTitle = it.name;
    sh.setAttribute('aria-label', lang === 'id' ? 'Bagikan' : 'Share');
    li.append(sh);
    return li;
  };
  async function load(reset) {
    if (busy || (!reset && next === null)) return;
    busy = true;
    if (more) more.textContent = I.loading;
    if (reset) { grid.replaceChildren(); next = st.from; }
    const q = new URLSearchParams({ from: String(next), n: '60' });
    if (st.tier !== '') q.set('tier', st.tier);
    if (st.series) q.set('series', st.series);
    if (st.price) { const [a, b] = st.price.split('-'); q.set('pmin', a); q.set('pmax', b); }
    if (ex.dataset.surah) q.set('surah', ex.dataset.surah);
    if (ex.dataset.maker) q.set('maker', ex.dataset.maker);
    try {
      const r = await get(`/api/browse/${c}?${q}`);
      for (const it of r.items) grid.append(tile(it));
      next = r.next;
      if (reset && !r.items.length) { const p = document.createElement('li'); p.className = 'empty'; p.textContent = I.none; grid.append(p); }
    } finally {
      busy = false;
      if (more) { more.hidden = next === null; more.textContent = more.dataset.label || more.textContent; }
      sync();
    }
  }
  if (more) { more.dataset.label = more.textContent; more.addEventListener('click', (e) => { e.preventDefault(); load(false); }); }
  // gulir tanpa henti
  const sentinel = more?.parentElement;
  if (sentinel && 'IntersectionObserver' in window) new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) load(false); }, { rootMargin: '1200px 0px' }).observe(sentinel);
  // lompat
  let jt;
  range?.addEventListener('input', () => { out.textContent = fmtN(range.value); clearTimeout(jt); jt = setTimeout(() => { st.from = Number(range.value); load(true); }, 220); });
  ftier?.addEventListener('change', () => { st.tier = ftier.value; load(true); });
  fseries?.addEventListener('change', () => { st.series = fseries.value; load(true); });
  fprice?.addEventListener('change', () => { st.price = fprice.value; load(true); });
  // tampilan
  ex.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    st.view = b.dataset.view;
    ex.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    grid.className = `xgrid v-${st.view}`;
    sync();
  }));
  // pratinjau cepat: ketuk karya → player besar; geser/tekan panah untuk karya berikutnya
  const pk = $('.peek', ex);
  const fr = $('iframe', pk);
  const gim = $('.peek-g', pk);
  const nameEl = $('.peek-name', pk);
  const det = $('[data-peek="detail"]', pk);
  let cur = null;
  const items = () => [...grid.querySelectorAll('li[data-id]')];
  const show = (li) => {
    if (!li) return;
    cur = li;
    const id = li.dataset.id;
    // seri G-: pratinjau = lukisan GPU yang sama dengan kartunya (bukan animasi prosedural yang bentuknya lain)
    const g = li.classList.contains('g');
    // seri G-: player hidup dari lukisan GPU yang sama dengan kartunya (jarum jam bergerak, cap pos, teks Arab asli)
    gim.hidden = true; gim.removeAttribute('src'); fr.hidden = false; fr.src = g ? `/gplay/${c}/${id}` : `/play/${c}/${id}`;
    const nm = li.querySelector('.nm')?.textContent ?? '';
    nameEl.textContent = `${kodeNft(c, id, g ? li.dataset.g : 0)} · ${nm}`;
    det.href = `/${lang}/nft/${c}/${id}${g ? '?v=g' : ''}`;
    pk.hidden = false;
    document.documentElement.classList.add('peeking');
    const all = items();
    if (all.indexOf(li) > all.length - 6) load(false);
  };
  const step = (d) => { const all = items(); const i = all.indexOf(cur); show(all[Math.max(0, Math.min(all.length - 1, i + d))]); };
  const close = () => { pk.hidden = true; fr.src = 'about:blank'; gim.hidden = true; gim.removeAttribute('src'); document.documentElement.classList.remove('peeking'); cur?.querySelector('a')?.focus(); };
  grid.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    show(a.parentElement);
  });
  pk.addEventListener('click', (e) => {
    const b = e.target.closest('[data-peek]');
    if (e.target === pk) close();
    if (!b) return;
    if (b.dataset.peek === 'prev') step(-1);
    if (b.dataset.peek === 'next') step(1);
    if (b.dataset.peek === 'close') close();
  });
  addEventListener('keydown', (e) => {
    if (pk.hidden) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape') close();
  });
  let tx = null;
  pk.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  pk.addEventListener('touchend', (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); tx = null; }, { passive: true });
}

// ---- salin alamat kontrak (halaman Koin: hanya kontrak token & kontrak beli — #43) ----
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-copy]');
  if (!b) return;
  navigator.clipboard?.writeText(b.dataset.copy).then(() => { const t = b.textContent; b.textContent = '✓'; setTimeout(() => { b.textContent = t; }, 1500); });
});

// Koin AXTO (beli, saldo, staking & jual kembali, pantauan admin) — dimuat hanya di halaman yang memakainya
if (document.querySelector('[data-np]')) {
  const x = document.createElement('script');
  x.type = 'module';
  x.src = '/coin.js?v=2';
  document.head.append(x);
}

// Pintu admin tersembunyi (pemilik, 28 Nov 2026: „ketuk logo 5x di axto.io, username dan password nya samain dengan
// ulyah.com, pake 2Fa di awal“). Ketukan biasa tetap membuka beranda (sedikit ditunda); 5 ketukan cepat membuka jendela
// masuk admin: langkah 1 kode 2FA, langkah 2 email & sandi admin ulyah.com. Diverifikasi di server lewat ulyah.com.
{
  const brand = document.querySelector('a.brand');
  if (brand) {
    let taps = 0;
    let timer = 0;
    brand.addEventListener('click', (e) => {
      e.preventDefault();
      taps += 1;
      clearTimeout(timer);
      if (taps >= 5) { taps = 0; openAdminGate(); return; }
      timer = setTimeout(() => { if (taps < 5) location.href = brand.href; taps = 0; }, 650);
    });
  }
  function openAdminGate() {
    const id = (document.documentElement.lang || 'id').startsWith('id');
    const T = id
      ? { title: 'Masuk admin', code: 'Kode 2FA', user: 'Username', pass: 'Kata sandi', show: 'Tampilkan', hide: 'Sembunyikan', go: 'Masuk', close: 'Tutup', err: { kode_2fa: 'Kode 2FA salah atau sudah berganti — ketik kode yang sedang tampil di aplikasi autentikator, lalu langsung Masuk.', sesi: 'Sesi login habis — tekan Masuk sekali lagi.', email: 'Username tidak dikenali.', sandi: 'Kata sandi salah.', kredensial: 'Username atau kata sandi salah.', wajib_2fa: 'Akun ini belum memakai 2FA.', rate_limited: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.', input: 'Lengkapi semua isian.', server: 'Server login sedang bermasalah. Coba lagi sebentar.' } }
      : { title: 'Admin sign-in', code: '2FA code', user: 'Username', pass: 'Password', show: 'Show', hide: 'Hide', go: 'Sign in', close: 'Close', err: { kode_2fa: 'Wrong or expired 2FA code — type the code your authenticator shows now and sign in right away.', sesi: 'The sign-in session expired — press Sign in again.', email: 'Unknown username.', sandi: 'Wrong password.', kredensial: 'Wrong username or password.', wajib_2fa: 'This account has no 2FA yet.', rate_limited: 'Too many attempts. Try again in 10 minutes.', input: 'Fill in every field.', server: 'The sign-in server has a problem. Try again shortly.' } };
    const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
    const d = h('dialog', { className: 'admin-gate' });
    const msg = h('p', { className: 'err', role: 'alert' });
    const code = h('input', { name: 'code', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, required: true, placeholder: '123456' });
    const user = h('input', { name: 'username', type: 'text', autocomplete: 'username', autocapitalize: 'off', required: true });
    const pass = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true });
    const eye = h('button', { type: 'button', className: 'eye', textContent: T.show });
    eye.addEventListener('click', () => { const v = pass.type === 'password'; pass.type = v ? 'text' : 'password'; eye.textContent = v ? T.hide : T.show; });
    const go = h('button', { type: 'submit', className: 'btn gold', textContent: T.go });
    const close = h('button', { type: 'button', className: 'btn', textContent: T.close });
    const field = (label, ...el) => h('label', { className: 'f' }, h('span', {}, label), ...el);
    // urutan umum: username, sandi, lalu kode 2FA terakhir (kode berganti tiap 30 detik — diisi tepat sebelum Masuk)
    const form = h('form', {}, h('h2', {}, T.title), field(T.user, user), field(T.pass, h('span', { className: 'pw' }, pass, eye)), field(T.code, code), msg, h('p', { className: 'row' }, go, close));
    close.addEventListener('click', () => { d.close(); d.remove(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!/^\d{6}$/.test(code.value.trim())) { msg.textContent = T.err.kode_2fa; code.focus(); return; }
      go.disabled = true;
      msg.textContent = '';
      try {
        const r = await fetch('/api/auth/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ code: code.value.trim(), email: user.value.trim(), password: pass.value }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.admin) { pass.value = ''; location.href = `/${id ? 'id' : 'en'}/admin`; return; }
        msg.textContent = T.err[j.error] ?? (String(j.error ?? '').startsWith('server') ? `${T.err.server} (${j.error})` : T.err.kredensial);
        if (j.error === 'kode_2fa') { code.value = ''; code.focus(); }
      } finally { go.disabled = false; }
    });
    d.append(form);
    document.body.append(d);
    d.showModal();
    user.focus();
  }
}

// Bagikan (pemilik, 28 Nov 2026: „share Linked x, instagram dll … di setiap galeri, di setiap foto“): bilah bagikan
// halaman/galeri/karya + tombol ↗ di setiap foto. Tanpa skrip pihak ketiga.
{
  const id = (document.documentElement.lang || 'id').startsWith('id');
  const abs = (u) => new URL(u || location.pathname, location.origin).href;
  const ogImage = () => document.querySelector('meta[property="og:image"]')?.content ?? `${location.origin}/logo-512.png`;
  const links = (url, title, img) => {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(title);
    return {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
      x: `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
      telegram: `https://t.me/share/url?url=${u}&text=${t}`,
      pinterest: `https://pinterest.com/pin/create/button/?url=${u}&media=${encodeURIComponent(img)}&description=${t}`,
    };
  };
  const toast = (m) => { const e = document.createElement('div'); e.className = 'share-toast'; e.textContent = m; document.body.append(e); setTimeout(() => e.remove(), 2200); };
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); toast(id ? 'Tautan disalin' : 'Link copied'); } catch { prompt(id ? 'Salin tautan:' : 'Copy the link:', url); } };
  const fill = (bar) => {
    const url = abs(bar.dataset.url);
    const title = bar.dataset.title || document.title;
    const L = links(url, title, bar.dataset.img || ogImage());
    for (const a of bar.querySelectorAll('a[data-net]')) {
      if (L[a.dataset.net]) a.href = L[a.dataset.net];
      if (a.dataset.net === 'instagram') {
        a.href = 'https://www.instagram.com/';
        a.addEventListener('click', async (e) => {
          // Instagram: lembar bagikan perangkat (ponsel) — atau salin tautan lalu buka Instagram
          if (navigator.share) { e.preventDefault(); try { await navigator.share({ title, url }); } catch { /* batal */ } } else await copy(url);
        });
      }
    }
    bar.querySelector('[data-net="copy"]')?.addEventListener('click', () => copy(url));
  };
  document.querySelectorAll('[data-share]').forEach(fill);
  // tombol ↗ di setiap foto galeri (juga ubin yang dimuat belakangan)
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('.tshare');
    if (!b) return;
    e.preventDefault();
    const url = abs(b.dataset.shareUrl);
    const title = b.dataset.shareTitle || document.title;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* batal */ } return; }
    document.querySelector('.share-pop')?.remove();
    const pop = document.createElement('div');
    pop.className = 'share share-pop';
    pop.dataset.url = url;
    pop.dataset.title = title;
    const img = b.closest('li')?.querySelector('img')?.src;
    if (img) pop.dataset.img = img;
    for (const [n, label] of [['whatsapp', 'WhatsApp'], ['x', 'X'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['telegram', 'Telegram'], ['pinterest', 'Pinterest'], ['instagram', 'Instagram']]) {
      const a = Object.assign(document.createElement('a'), { className: `sh sh-${n}`, textContent: label, target: '_blank', rel: 'noopener nofollow', href: '#' });
      a.dataset.net = n;
      pop.append(a);
    }
    const c = Object.assign(document.createElement('button'), { type: 'button', className: 'sh sh-copy', textContent: id ? 'Salin tautan' : 'Copy link' });
    c.dataset.net = 'copy';
    pop.append(c);
    const r = b.getBoundingClientRect();
    Object.assign(pop.style, { top: `${window.scrollY + r.bottom + 6}px`, left: `${Math.max(8, Math.min(window.scrollX + r.left - 120, window.scrollX + document.documentElement.clientWidth - 300))}px` });
    document.body.append(pop);
    fill(pop);
    setTimeout(() => document.addEventListener('click', function off(ev) { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('click', off); } }), 0);
  });
}

// ── Aplikasi AXTO (pemilik, 2 Des 2026: „Buatkan app agar axto bisa di install di semua device“) ──
// Android & komputer: prompt pasang bawaan peramban; iPhone/iPad: petunjuk Bagikan → Tambahkan ke Layar Utama.
(() => {
  const tombol = document.getElementById('pasang-app');
  const ios = document.getElementById('pasang-ios');
  const sudah = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  if (sudah || !tombol) return;
  let tunda = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); tunda = e; tombol.hidden = false; });
  window.addEventListener('appinstalled', () => { tombol.hidden = true; if (ios) ios.hidden = true; });
  const apel = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apel) tombol.hidden = false;
  tombol.querySelector('[data-pasang]')?.addEventListener('click', async () => {
    if (tunda) { tunda.prompt(); await tunda.userChoice.catch(() => null); tunda = null; tombol.hidden = true; return; }
    if (ios) ios.hidden = !ios.hidden;
  });
})();
