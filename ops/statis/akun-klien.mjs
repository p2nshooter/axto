/**
 * Member portal, admin desk and the hidden admin door (five taps on the logo) — bundled into /axto.js.
 * Talks only to /api/akun/* on the same site; wallets sign a plain message (no transaction, no fee). Works owned by a
 * member are read straight from the chain in the member's own browser.
 */
import { pasangKasir } from './kasir-klien.mjs';
import { APLIKASI, ponsel } from './dompet-klien.mjs';

const ID = document.documentElement.lang === 'id';
const t = (id, en) => (ID ? id : en);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LOC = ID ? 'id-ID' : 'en-US';
const usd = (n, d = 0) => '$' + Number(n).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const awal = ID ? '' : '/en';
const persenBuyback = (p) => (p >= 500000 ? 65 : p >= 250000 ? 60 : p >= 100000 ? 55 : 50);
const bersih = (p) => (p * (persenBuyback(p) - 3.5)) / 100;
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];

const PESAN = {
  'belum-siap': t('Portal sedang disiapkan. Silakan coba beberapa saat lagi.', 'The portal is being prepared. Please try again shortly.'),
  email: t('Alamat email tidak valid atau tidak dikenali.', 'The e-mail address is not valid or not recognised.'),
  'sandi-pendek': t('Kata sandi minimal 8 karakter.', 'The password needs at least 8 characters.'),
  'email-terdaftar': t('Email ini sudah terdaftar — silakan masuk.', 'This e-mail is already registered — please sign in.'),
  kredensial: t('Email atau kata sandi salah.', 'Wrong e-mail or password.'),
  sandi: t('Kata sandi salah.', 'Wrong password.'),
  'terlalu-sering': t('Terlalu banyak percobaan. Tunggu sebentar.', 'Too many attempts. Please wait a moment.'),
  'kode-2fa': t('Kode 2FA salah atau sudah berganti.', 'The 2FA code is wrong or has changed.'),
  'wajib-2fa': t('Akun admin wajib memakai 2FA.', 'The admin account must use 2FA.'),
  layanan: t('Layanan sedang tidak menjawab. Coba lagi.', 'The service is not answering. Please try again.'),
  'kode-terpakai': t('Kode ini sudah dipakai. Tunggu kode berikutnya di aplikasi autentikator.', 'This code has been used. Wait for the next code in the authenticator app.'),
  '2fa-belum': t('2FA admin belum terpasang. Masuk dengan dompet pemilik untuk memasangnya.', 'The admin 2FA is not set up yet. Sign in with the owner wallet to set it up.'),
  'bukan-admin': t('Dompet ini bukan dompet pemilik koleksi. Pilih akun pemilik di aplikasi wallet, lalu coba lagi.', 'This wallet is not the collection owner’s wallet. Switch to the owner account in your wallet app and try again.'),
  'dompet-terpakai': t('Dompet ini sudah tertaut ke akun lain.', 'This wallet is already linked to another account.'),
  kedaluwarsa: t('Permintaan tanda tangan kedaluwarsa. Ulangi.', 'The signature request expired. Please try again.'),
  tanda: t('Tanda tangan tidak cocok.', 'The signature does not match.'),
  voucher: t('Kode voucher tidak berlaku.', 'This voucher code is not valid.'),
  'tanpa-dompet': t('Tidak ada wallet di peramban ini. Pilih aplikasi wallet di bawah untuk membuka halaman ini di dalamnya.', 'No wallet in this browser. Pick a wallet app below to open this page inside it.'),
  batal: t('Dibatalkan di dompet.', 'Cancelled in the wallet.'),
  tertunda: t('Ada permintaan yang masih menunggu di aplikasi wallet. Buka wallet, selesaikan dulu, lalu coba lagi.', 'A request is still waiting in your wallet. Open the wallet, finish it, then try again.'),
};
Object.assign(PESAN, {
  'alamat-kirim': t('Lengkapi alamat pengiriman: nama, jalan, kode pos, kota, negara, telepon dan email.', 'Complete the shipping address: name, street, postcode, city, country, phone and e-mail.'),
  'bukan-pemilik': t('NFT ini tidak ada di dompet yang tertaut ke akun Anda.', 'This NFT is not in a wallet linked to your account.'),
  'di-bawah-minimum': t('Klaim kanvas berlaku untuk NFT seharga $100.000 ke atas.', 'Canvas claims are for NFTs priced at $100,000 or more.'),
  'kanvas-ada': t('Kanvas untuk karya ini sudah diklaim.', 'The canvas for this work has already been claimed.'),
  'perlu-dompet': t('Tautkan dulu dompet tempat NFT Anda berada.', 'First link the wallet that holds your NFT.'),
  rantai: t('Jaringan Base sedang sibuk. Coba lagi sebentar lagi.', 'The Base network is busy. Please try again shortly.'),
  tautan: t('Tautan pelacakan harus diawali https://', 'The tracking link must start with https://'),
});
PESAN.karya ??= t('Karya ini tidak termasuk klaim kanvas.', 'This work is not part of the canvas claims.');
const pesan = (a) => PESAN[a] || t('Terjadi kendala. Silakan coba lagi.', 'Something went wrong. Please try again.');

async function api(jalur, { method = 'GET', body } = {}) {
  const r = await fetch(`/api/akun/${jalur}`, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch { j = { ok: false, alasan: r.status === 404 ? 'belum-siap' : 'galat' }; }
  return j;
}

// ── wallets (EIP-6963, else window.ethereum) ───────────────────────────────────────────────────────────────────────
const dompet = [];
addEventListener('eip6963:announceProvider', (e) => { const d = e.detail; if (d?.provider && !dompet.some((w) => w.info?.uuid === d.info?.uuid)) dompet.push(d); });
dispatchEvent(new Event('eip6963:requestProvider'));
let pilihan = null; // the wallet the visitor picked (EIP-1193 provider)
const penyedia = () => pilihan || dompet[0]?.provider || window.ethereum || null;
// popular wallets: used directly when present in this browser, otherwise opened in their own app (phones) or installed.
// Links come from the shared chooser (dompet-klien.mjs), so every buy and sign button offers the same wallets.
const ADA = { metamask: (p) => p.isMetaMask && !p.isTrust && !p.isCoinbaseWallet && !p.isBitKeep && !p.isPhantom, trust: (p) => p.isTrust || p.isTrustWallet, coinbase: (p) => p.isCoinbaseWallet, okx: (p) => p.isOkxWallet || p.isOKExWallet, bitget: (p) => p.isBitKeep || p.isBitgetWallet, phantom: (p) => p.isPhantom };
const DOMPET = APLIKASI.map((a) => ({ ...a, ada: ADA[a.k] || (() => false) }));
const IKON = Object.fromEntries(APLIKASI.map((a) => [a.k, `<i style="background:${a.w};color:#fff;font-style:normal;font-weight:700;display:inline-flex;width:100%;height:100%;align-items:center;justify-content:center;border-radius:6px">${a.n[0]}</i>`]));
function cariDompet(d) {
  const lewat6963 = dompet.find((x) => x.info?.rdns === d.rdns);
  if (lewat6963) return lewat6963.provider;
  const w = window.ethereum;
  if (!w) return null;
  const xs = Array.isArray(w.providers) ? w.providers : [w];
  return xs.find((p) => { try { return d.ada(p); } catch { return false; } }) || null;
}
/** Draws the wallet chooser; calls masuk(provider) when the visitor picks one that is present. A wallet that is not in
 *  this browser opens `tujuan` (else this page) inside its own app. */
function pasangPilihDompet(wadah, masuk, tujuan) {
  if (!wadah) return;
  const gambar = () => {
    const dikenal = new Set(DOMPET.map((d) => d.rdns));
    const lain = dompet.filter((x) => !dikenal.has(x.info?.rdns));
    wadah.innerHTML = DOMPET.map((d) => `<button type="button" class="dompet-btn" data-d="${d.k}"><span class="ikon">${dompet.find((x) => x.info?.rdns === d.rdns)?.info?.icon ? `<img alt="" src="${esc(dompet.find((x) => x.info?.rdns === d.rdns).info.icon)}">` : IKON[d.k]}</span><b>${d.n}</b><small>${cariDompet(d) ? t('Terpasang', 'Detected') : ponsel() ? t('Buka di aplikasi', 'Open in the app') : t('Pasang', 'Install')}</small></button>`).join('')
      + lain.map((x, i) => `<button type="button" class="dompet-btn" data-lain="${i}"><span class="ikon">${x.info?.icon ? `<img alt="" src="${esc(x.info.icon)}">` : '◈'}</span><b>${esc(x.info?.name || 'Wallet')}</b><small>${t('Terpasang', 'Detected')}</small></button>`).join('')
      + (!lain.length && window.ethereum && !DOMPET.some(cariDompet) ? `<button type="button" class="dompet-btn" data-umum="1"><span class="ikon">◈</span><b>${t('Wallet di peramban ini', 'This browser’s wallet')}</b><small>${t('Terpasang', 'Detected')}</small></button>` : '');
    $$('[data-d]', wadah).forEach((b) => (b.onclick = () => {
      const d = DOMPET.find((x) => x.k === b.dataset.d);
      const prov = cariDompet(d);
      if (prov) { pilihan = prov; masuk(prov); return; }
      location.href = ponsel() ? d.buka(tujuan || location.href) : d.pasang;
    }));
    $$('[data-lain]', wadah).forEach((b) => (b.onclick = () => { pilihan = lain[Number(b.dataset.lain)].provider; masuk(pilihan); }));
    $$('[data-umum]', wadah).forEach((b) => (b.onclick = () => { pilihan = window.ethereum; masuk(pilihan); }));
  };
  gambar();
  addEventListener('eip6963:announceProvider', () => setTimeout(gambar, 0));
  setTimeout(gambar, 600); // some wallets inject a moment after the page loads
}
const gagal = (alasan, lain = {}) => Object.assign(new Error(alasan), { alasan, ...lain });
const alasanDompet = (e) => (e?.code === 4001 ? 'batal' : e?.code === -32002 ? 'tertunda' : 'galat');
// personal_sign takes the message as hex bytes: every wallet then reads it the same way, and still shows it as text
const keHex = (s) => `0x${Array.from(new TextEncoder().encode(s), (x) => x.toString(16).padStart(2, '0')).join('')}`;
async function tandaTangan(jalur, tambahan = {}) {
  const prov = penyedia();
  if (!prov) throw gagal('tanpa-dompet');
  let alamat;
  try { [alamat] = await prov.request({ method: 'eth_requestAccounts' }); } catch (e) { throw gagal(alasanDompet(e)); }
  if (!alamat) throw gagal('batal');
  const c = await api(`tantangan?alamat=${alamat}`);
  if (!c.ok) throw gagal(c.alasan);
  let tanda;
  try { tanda = await prov.request({ method: 'personal_sign', params: [keHex(c.pesan), alamat] }); } catch (e) { throw gagal(alasanDompet(e)); }
  const j = await api(jalur, { method: 'POST', body: { pesan: c.pesan, tanda, ...tambahan } });
  if (!j.ok) throw gagal(j.alasan, { alamat });
  return j;
}

// ── works owned by the member's wallets, read from the chain ─────────────────────────────────────────────────────────
async function karyaMilik(alamatList) {
  if (!alamatList.length) return [];
  const k = await (await fetch('/katalog.json')).json();
  const semua = k.koleksi.flatMap((c) => c.karya.filter((w) => !w.tersedia).map((w) => ({ c, w })));
  const milik = new Set(alamatList.map((a) => a.toLowerCase()));
  const hasil = [];
  for (let i = 0; i < semua.length; i += 40) {
    const potong = semua.slice(i, i + 40);
    const body = potong.map((x, n) => ({ jsonrpc: '2.0', id: n, method: 'eth_call', params: [{ to: x.c.alamat, data: '0x6352211e' + BigInt(x.w.id).toString(16).padStart(64, '0') }, 'latest'] }));
    for (const url of RPC) {
      try {
        const j = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
        for (const r of j) if (r?.result && milik.has(`0x${r.result.slice(-40)}`.toLowerCase())) hasil.push(potong[r.id]);
        break;
      } catch {}
    }
  }
  return hasil;
}

// ── canvas claims (owner, 22 Dec 2026): a still work of $100k or more in one of the member's wallets gives one unframed
// painting canvas, printed and sent from Indonesia; the address entered is where it goes, the tracking shows here ─────────
const STATUS_KANVAS = ['diminta', 'dicetak', 'dikirim', 'diterima', 'batal'];
const NAMA_STATUS_KANVAS = { diminta: t('Diminta', 'Requested'), dicetak: t('Sedang dicetak', 'Being printed'), dikirim: t('Dikirim', 'Shipped'), diterima: t('Diterima', 'Delivered'), batal: t('Dibatalkan', 'Cancelled') };
const judulKarya = (w) => esc(Array.isArray(w.judul) ? (ID ? w.judul[0] : w.judul[1]) || w.judul[1] || w.judul[0] : w.judul || w.karya);
const tautanLacak = (c) => c.tautan || (c.resi ? `https://t.17track.net/en#nums=${encodeURIComponent(c.resi)}` : '');
const kepalaKanvas = (w, lain = '') => `<div class="kanvas-kepala"><img loading="lazy" src="${esc(w.kecil)}" alt=""><div><a href="${awal}/${esc(w.karya)}/"><b>${judulKarya(w)}</b></a><p class="kecil">${usd(w.harga)} · NFT #${esc(w.id)}${lain}</p></div></div>`;
async function bacaKanvas() { try { return await (await fetch('/kanvas.json')).json(); } catch { return { karya: [] }; } }
function kartuKanvas(w, c) {
  if (c) {
    const lacak = tautanLacak(c);
    return `<article class="kanvas-kartu">${kepalaKanvas(w)}<p><span class="lencana">${esc(NAMA_STATUS_KANVAS[c.status] || c.status)}</span> <span class="kecil">${new Date(Number(c.waktu)).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p>${c.resi ? `<p class="kecil">${t('Pelacakan', 'Tracking')}: ${esc(c.kurir)} <code>${esc(c.resi)}</code>${lacak ? ` <a href="${esc(lacak)}" target="_blank" rel="noopener">${t('Lacak kiriman', 'Track the parcel')} ↗</a>` : ''}</p>` : ''}</article>`;
  }
  const isian = (n, label, opsi) => `<label>${label}<input name="${n}" ${opsi}></label>`;
  return `<article class="kanvas-kartu">${kepalaKanvas(w)}<details><summary class="tombol">${t('Klaim kanvas gratis', 'Claim the free canvas')}</summary><form data-kanvas="${esc(w.karya)}" class="form-kanvas">
${isian('nama', t('Nama penerima', 'Recipient name'), 'required maxlength="80" autocomplete="name"')}${isian('jalan', t('Alamat (jalan, nomor)', 'Street and number'), 'required maxlength="120" autocomplete="address-line1"')}${isian('tambahan', t('Keterangan alamat (opsional)', 'Address line 2 (optional)'), 'maxlength="120" autocomplete="address-line2"')}${isian('kodepos', t('Kode pos', 'Postcode'), 'required maxlength="16" autocomplete="postal-code"')}${isian('kota', t('Kota', 'City'), 'required maxlength="60" autocomplete="address-level2"')}${isian('wilayah', t('Provinsi / negara bagian (opsional)', 'Region / state (optional)'), 'maxlength="60" autocomplete="address-level1"')}${isian('negara', t('Negara', 'Country'), 'required maxlength="60" autocomplete="country-name"')}${isian('telepon', t('Telepon (untuk kurir)', 'Phone (for the courier)'), 'required type="tel" maxlength="30" autocomplete="tel"')}${isian('email', 'Email', 'required type="email" maxlength="120" autocomplete="email"')}
<p class="kecil">${t('Satu kanvas per karya, tanpa bingkai, dicetak dan dikirim dari Indonesia. Ongkos kirim gratis ke seluruh dunia, dengan nomor pelacakan; PPN dan bea masuk di negara Anda ditanggung pembeli.', 'One canvas per work, unframed, printed and sent from Indonesia. Shipping is free worldwide, with tracking; VAT and import duties of your country are paid by the buyer.')}</p><button class="tombol" type="submit">${t('Kirim klaim', 'Send the claim')}</button><p class="kecil kanvas-status" role="status"></p></form></details></article>`;
}
async function kanvasMember(wadah, alamatList) {
  const daftar = await bacaKanvas();
  const milik = new Set(alamatList.map((a) => a.toLowerCase()));
  const klaim = new Map(((await api('kanvas').catch(() => ({}))).kanvas || []).map((k) => [k.karya, k]));
  const punya = [];
  const semua = Array.isArray(daftar.karya) ? daftar.karya : [];
  if (milik.size) {
    for (let i = 0; i < semua.length; i += 40) {
      const potong = semua.slice(i, i + 40);
      const body = potong.map((w, n) => ({ jsonrpc: '2.0', id: n, method: 'eth_call', params: [{ to: w.kontrak, data: '0x6352211e' + BigInt(w.id).toString(16).padStart(64, '0') }, 'latest'] }));
      for (const url of RPC) {
        try {
          const j = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
          for (const r of j) if (r?.result && milik.has(`0x${r.result.slice(-40)}`.toLowerCase())) punya.push(potong[r.id]);
          break;
        } catch {}
      }
    }
  }
  // a claim already made stays in view, even once the work has left the wallet
  for (const k of klaim.keys()) { const w = semua.find((x) => x.karya === k); if (w && !punya.includes(w)) punya.push(w); }
  if (!punya.length) {
    wadah.innerHTML = `<p class="kecil kosong">${milik.size ? t('Belum ada NFT yang memenuhi syarat di dompet Anda.', 'No qualifying NFT in your wallets yet.') : t('Tautkan dompet Anda untuk melihat NFT yang bisa diklaim kanvasnya.', 'Link your wallet to see the NFTs whose canvas you can claim.')}</p>`;
    return;
  }
  wadah.innerHTML = punya.map((w) => kartuKanvas(w, klaim.get(w.karya))).join('');
  $$('form[data-kanvas]', wadah).forEach((f) => (f.onsubmit = async (e) => {
    e.preventDefault();
    const tombol = $('button[type=submit]', f), st = $('.kanvas-status', f);
    tombol.disabled = true; st.textContent = t('Memproses…', 'Working…');
    const j = await api('kanvas', { method: 'POST', body: { karya: f.dataset.kanvas, ...Object.fromEntries(new FormData(f)) } });
    if (!j.ok) { st.textContent = pesan(j.alasan); tombol.disabled = false; return; }
    st.textContent = t('Klaim terkirim. Nomor resi akan tampil di sini setelah kanvas dikirim.', 'Claim sent. The tracking number will show here once the canvas is shipped.');
    setTimeout(() => kanvasMember(wadah, alamatList).catch(() => {}), 1500);
  }));
}

// ── the member portal page (/akun/) ───────────────────────────────────────────────────────────────────────────────
function pasangPortal(root) {
  const status = $('.portal-status', root);
  const tampil = (s, ok = false) => { status.textContent = s || ''; status.classList.toggle('ok', ok); };
  $$('[data-tab]', root).forEach((b) => (b.onclick = () => {
    $$('[data-tab]', root).forEach((x) => x.classList.toggle('aktif', x === b));
    $$('form[data-panel]', root).forEach((f) => (f.hidden = f.dataset.panel !== b.dataset.tab));
    tampil('');
  }));
  const kirim = (f, jalur, isi) => (f.onsubmit = async (e) => {
    e.preventDefault();
    const tombol = $('button[type=submit]', f); tombol.disabled = true; tampil(t('Memproses…', 'Working…'));
    try { const j = await api(jalur, { method: 'POST', body: isi(new FormData(f)) }); if (!j.ok) throw Object.assign(new Error(), { alasan: j.alasan }); tampil(''); dasbor(root); } catch (e2) { tampil(pesan(e2.alasan)); } finally { tombol.disabled = false; }
  });
  kirim($('#f-masuk', root), 'masuk', (d) => ({ email: d.get('email'), sandi: d.get('sandi') }));
  const fd = $('#f-daftar', root);
  kirim(fd, 'daftar', (d) => { if (d.get('sandi') !== d.get('sandi2')) throw Object.assign(new Error(), { alasan: 'sandi-beda' }); return { nama: d.get('nama'), email: d.get('email'), sandi: d.get('sandi') }; });
  PESAN['sandi-beda'] = t('Kedua kata sandi tidak sama.', 'The two passwords do not match.');
  pasangPilihDompet($('#dompet-pilih', root), async () => { tampil(t('Membuka wallet — setujui tanda tangan (tanpa biaya)…', 'Opening the wallet — approve the signature (no fee)…')); try { await tandaTangan('dompet'); tampil(t('Berhasil masuk dengan wallet.', 'Signed in with your wallet.'), true); dasbor(root); } catch (e) { tampil(pesan(e.alasan)); } });
  dasbor(root);
}

async function dasbor(root) {
  const s = await api('sesi');
  const masuk = $('.portal-masuk', root), d = $('.portal-dasbor', root);
  if (!s.ok && s.alasan) { $('.portal-status', root).textContent = pesan(s.alasan); return; }
  if (s.peran === 'admin') { location.href = `${awal}/akun/admin/`; return; }
  if (!s.masuk) { masuk.hidden = false; d.hidden = true; return; }
  // came from a work page (e.g. a reservation): go back once signed in
  const kembali = new URLSearchParams(location.search).get('kembali');
  if (kembali && /^\/[a-z0-9/_-]*$/i.test(kembali) && !kembali.startsWith('//')) { location.href = kembali; return; }
  masuk.hidden = true; d.hidden = false;
  const p = s.profil;
  $('.d-nama', d).textContent = p.nama || p.email || `${p.dompet[0]?.slice(0, 6)}…${p.dompet[0]?.slice(-4)}`;
  $('.d-sejak', d).textContent = new Date(p.sejak).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
  $('.d-email', d).textContent = p.email || t('— (masuk dengan dompet)', '— (signed in with a wallet)');
  $('.d-dompet', d).innerHTML = p.dompet.length ? p.dompet.map((a) => `<li><code>${esc(a.slice(0, 8))}…${esc(a.slice(-6))}</code> <span class="lencana">${t('Terdaftar untuk buyback', 'Registered for buyback')}</span></li>`).join('') : `<li class="kosong">${t('Belum ada dompet. Tautkan dompet Anda agar hak buyback tercatat.', 'No wallet yet. Link your wallet so your buyback right is on record.')}</li>`;
  const tautkan = async () => { const st = $('.tautan-status', d); st.textContent = t('Membuka dompet…', 'Opening the wallet…'); try { await tandaTangan('dompet'); st.textContent = ''; dasbor(root); } catch (e) { st.textContent = pesan(e.alasan); } };
  let pilihanTautan = false;
  $('#b-tautkan', d).onclick = () => {
    if (penyedia()) return tautkan();
    // a phone browser without a wallet: open the account page inside the wallet app (sign in there, then link)
    $('.tautan-status', d).textContent = t('Tidak ada wallet di peramban ini. Buka halaman Akun di aplikasi wallet (pilih di bawah), masuk dengan email Anda, lalu tautkan.', 'No wallet in this browser. Open the Account page in your wallet app (pick below), sign in with your e-mail, then link it.');
    const wadah = $('.tautan-pilih', d);
    wadah.hidden = false;
    if (!pilihanTautan) { pilihanTautan = true; pasangPilihDompet(wadah, tautkan, `${location.origin}${awal}/akun/`); }
  };
  $('#b-keluar', d).onclick = async () => { await api('keluar', { method: 'POST' }); location.reload(); };
  // the Buyback Cashier reads the chain on its own; the rest of the dashboard does not wait for it
  const kasir = $('.kasir-wadah', d);
  if (kasir && kasir.dataset.dompet !== p.dompet.join()) { kasir.dataset.dompet = p.dompet.join(); pasangKasir(kasir, { dompet: p.dompet, penyedia }).catch(() => {}); }
  $('#f-profil', d).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const j = await api('profil', { method: 'POST', body: { nama: f.get('nama'), sandi: f.get('sandi') || undefined } });
    $('.profil-status', d).textContent = j.ok ? t('Tersimpan.', 'Saved.') : pesan(j.alasan);
  };
  $('#f-profil [name=nama]', d).value = p.nama || '';
  $('#f-voucher', d).onsubmit = async (e) => {
    e.preventDefault();
    const kode = new FormData(e.target).get('kode');
    const j = await api(`voucher?kode=${encodeURIComponent(kode)}`);
    $('.voucher-status', d).textContent = j.ok ? `${t('Voucher berlaku', 'Voucher valid')}: ${j.persen ? `${j.persen}%` : usd(j.potongan)} ${j.catatan ? `· ${j.catatan}` : ''}` : pesan('voucher');
  };
  const STATUS = { menunggu: t('Menunggu kurator', 'Awaiting a curator'), dihubungi: t('Sedang dihubungi', 'Being contacted'), lunas: t('Selesai', 'Completed'), batal: t('Dibatalkan', 'Cancelled') };
  const kp = $('.d-pesan', d);
  if (kp) {
    const jp = await api('pesan').catch(() => ({}));
    const xs = (jp.pesanan || []).sort((a, b) => Number(b.waktu) - Number(a.waktu));
    kp.innerHTML = xs.length ? `<div class="tabel-gulir"><table class="tabel"><thead><tr><th>${t('Karya', 'Work')}</th><th>${t('Waktu', 'Time')}</th><th>Status</th><th></th></tr></thead><tbody>${xs.map((x) => `<tr><td><a href="${awal}/${esc(x.karya)}/">${esc(x.judul || x.karya)}</a></td><td>${new Date(Number(x.waktu)).toLocaleDateString(LOC)}</td><td><span class="lencana">${esc(STATUS[x.status] || x.status)}</span></td><td>${x.status === 'menunggu' ? `<button type="button" class="tombol kecil-t" data-batal="${esc(x.karya)}">${t('Batalkan', 'Cancel')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="kecil">${t('Belum ada reservasi.', 'No reservations yet.')} <a href="${awal}/atelier/">${t('Jelajahi Atelier →', 'Explore the Atelier →')}</a></p>`;
    $$('[data-batal]', kp).forEach((b) => (b.onclick = async () => { if (confirm(t('Batalkan reservasi ini?', 'Cancel this reservation?'))) { await api('pesan', { method: 'DELETE', body: { karya: b.dataset.batal } }); dasbor(root); } }));
  }
  const kv = $('.d-kanvas', d);
  if (kv && kv.dataset.dompet !== p.dompet.join()) { kv.dataset.dompet = p.dompet.join(); kanvasMember(kv, p.dompet).catch(() => {}); }
  const wadah = $('.d-karya', d);
  wadah.innerHTML = `<p class="kecil">${t('Membaca kepemilikan di jaringan Base…', 'Reading ownership on Base…')}</p>`;
  const milik = await karyaMilik(p.dompet).catch(() => []);
  let total = 0, totalBb = 0;
  wadah.innerHTML = milik.length ? `<div class="grid">${milik.map(({ c, w }) => { total += c.harga; totalBb += bersih(c.harga); return `<a class="kartu" href="${awal}/works/${c.slug}/${w.id}/"><div class="bingkai"><img loading="lazy" src="${esc(w.kecil || w.gambar)}" alt="${esc(w.nama)}"></div><div class="i"><h3>${esc(w.nama)}</h3><div class="baris"><span class="harga">${usd(c.harga)}</span><span class="lencana">Buyback ${usd(bersih(c.harga), 2)}</span></div></div></a>`; }).join('')}</div>` : `<p class="kosong">${p.dompet.length ? t('Belum ada mahakarya AXTO di dompet tertaut.', 'No AXTO masterpiece in your linked wallets yet.') : t('Tautkan dompet untuk melihat karya Anda.', 'Link a wallet to see your works.')} <a href="${awal}/collections/">${t('Jelajahi mahakarya', 'Explore the masterpieces')}</a></p>`;
  $('.d-jumlah', d).textContent = String(milik.length);
  $('.d-nilai', d).textContent = usd(total);
  $('.d-bb', d).textContent = usd(totalBb, 2);
}

// ── the admin desk (/akun/admin/) ──────────────────────────────────────────────────────────────────────────────────
async function pasangMeja(root) {
  const s = await api('sesi');
  if (!s.ok || s.peran !== 'admin') {
    root.innerHTML = `<div class="portal-kartu"><p>${t('Meja admin hanya untuk admin. Ketuk logo AXTO lima kali untuk masuk.', 'The admin desk is for the admin only. Tap the AXTO logo five times to sign in.')}</p><button class="tombol isi" id="buka-admin">${t('Masuk admin', 'Admin sign-in')}</button></div>`;
    $('#buka-admin', root).onclick = pintuAdmin;
    // arrived from the admin door's wallet chooser, now inside the wallet app: open the door right away
    if (new URLSearchParams(location.search).get('masuk') === 'dompet') pintuAdmin();
    return;
  }
  $('.meja-siapa', root).textContent = s.admin;
  $('#b-keluar-admin', root).onclick = async () => { await api('keluar', { method: 'POST' }); location.href = `${awal}/`; };
  const isiAnggota = async (lanjut, tambah = false) => {
    const j = await api(`admin/anggota${lanjut ? `?lanjut=${encodeURIComponent(lanjut)}` : ''}`);
    const tb = $('#t-anggota tbody', root);
    const baris = (j.anggota || []).map((a) => `<tr><td>${esc(a.nama || '—')}</td><td>${esc(a.email || '—')}</td><td>${esc((a.dompet || '').split(',').filter(Boolean).map((x) => `${x.slice(0, 6)}…${x.slice(-4)}`).join(', ') || '—')}</td><td>${a.sejak ? new Date(Number(a.sejak)).toLocaleDateString(LOC) : ''}</td></tr>`).join('');
    tb.innerHTML = (tambah ? tb.innerHTML : '') + baris;
    $('.jml-anggota', root).textContent = String(tb.children.length) + (j.lanjut ? '+' : '');
    const m = $('#lebih-anggota', root); m.hidden = !j.lanjut; m.onclick = () => isiAnggota(j.lanjut, true);
  };
  const isiVoucher = async () => {
    const j = await api('admin/voucher');
    $('#t-voucher tbody', root).innerHTML = (j.voucher || []).map((v) => `<tr><td><b>${esc(v.kode)}</b></td><td>${Number(v.persen) ? `${esc(v.persen)}%` : usd(v.potongan || 0)}</td><td>${esc(v.sampai || '—')}</td><td>${v.aktif === '1' ? t('Aktif', 'Active') : t('Nonaktif', 'Inactive')}</td><td>${esc(v.catatan || '')}</td><td><button class="tombol kecil-t" data-hapus="${esc(v.kode)}">${t('Hapus', 'Delete')}</button></td></tr>`).join('') || `<tr><td colspan="6" class="kosong">${t('Belum ada voucher.', 'No vouchers yet.')}</td></tr>`;
    $$('[data-hapus]', root).forEach((b) => (b.onclick = async () => { if (confirm(t(`Hapus voucher ${b.dataset.hapus}?`, `Delete voucher ${b.dataset.hapus}?`))) { await api(`admin/voucher?kode=${encodeURIComponent(b.dataset.hapus)}`, { method: 'DELETE' }); isiVoucher(); } }));
  };
  $('#f-voucher-baru', root).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const j = await api('admin/voucher', { method: 'POST', body: { kode: f.get('kode'), persen: f.get('persen'), potongan: f.get('potongan'), sampai: f.get('sampai'), catatan: f.get('catatan'), aktif: f.get('aktif') === 'on' } });
    $('.voucher-baru-status', root).textContent = j.ok ? t('Voucher disimpan.', 'Voucher saved.') : pesan(j.alasan);
    if (j.ok) { e.target.reset(); isiVoucher(); }
  };
  const STATUS_P = [['menunggu', t('Menunggu', 'Waiting')], ['dihubungi', t('Dihubungi', 'Contacted')], ['lunas', t('Lunas · selesai', 'Paid · done')], ['batal', t('Batal', 'Cancelled')]];
  const isiPesan = async (lanjut, tambah = false) => {
    const tb = $('#t-pesan tbody', root);
    if (!tb) return;
    const j = await api(`admin/pesanan${lanjut ? `?lanjut=${encodeURIComponent(lanjut)}` : ''}`);
    const baris = (j.pesanan || []).map((x) => `<tr><td><a href="${awal}/${esc(x.karya)}/" target="_blank">${esc(x.judul || x.karya)}</a></td><td><code>${esc(x.anggota)}</code></td><td>${new Date(Number(x.waktu)).toLocaleString(LOC)}</td><td><select data-anggota="${esc(x.anggota)}" data-karya="${esc(x.karya)}">${STATUS_P.map(([v, n]) => `<option value="${v}"${v === x.status ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></td></tr>`).join('');
    tb.innerHTML = (tambah ? tb.innerHTML : '') + baris;
    $('.jml-pesan', root).textContent = String(tb.children.length) + (j.lanjut ? '+' : '');
    $$('select[data-karya]', tb).forEach((sel) => (sel.onchange = async () => { sel.disabled = true; const r = await api('admin/pesanan', { method: 'POST', body: { anggota: sel.dataset.anggota, karya: sel.dataset.karya, status: sel.value } }); sel.disabled = false; if (!r.ok) alert(pesan(r.alasan)); }));
    const m = $('#lebih-pesan', root); m.hidden = !j.lanjut; m.onclick = () => isiPesan(j.lanjut, true);
  };
  // canvas claims: address, contact, the print file (enlarged and sharp while it downloads) and the courier + tracking number
  const isiKanvas = async () => {
    const wadah = $('.d-kanvas-admin', root);
    if (!wadah) return;
    const j = await api('admin/kanvas');
    const xs = j.kanvas || [];
    $('.jml-kanvas', root).textContent = String(xs.length);
    wadah.innerHTML = xs.length ? xs.map((c) => {
      const a = c.alamat || {};
      const unduh = `/api/akun/admin/kanvas/unduh?karya=${encodeURIComponent(c.karya)}`;
      return `<article class="kanvas-kartu">${kepalaKanvas(c, ` · ${new Date(Number(c.waktu)).toLocaleString(LOC)}`)}
<div class="kanvas-rinci"><p><b>${t('Alamat pengiriman', 'Shipping address')}</b><br>${[a.nama, a.jalan, a.tambahan, [a.kodepos, a.kota].filter(Boolean).join(' '), a.wilayah, a.negara].filter(Boolean).map(esc).join('<br>')}</p><p><b>${t('Kontak', 'Contact')}</b><br>${esc(a.telepon)}<br>${esc(a.email)}</p><p><b>${t('Dompet pemilik', 'Owner wallet')}</b><br><code>${esc(c.dompet)}</code></p></div>
<p><a class="tombol" href="${unduh}">${t('Unduh file cetak (besar & tajam)', 'Download the print file (large & sharp)')}</a> <a class="kecil" href="${unduh}&ringan=1">${t('file asli (kecil)', 'stored file (small)')}</a></p>
<form class="form-baris" data-kanvas-admin="${esc(c.karya)}"><label>Status<select name="status">${STATUS_KANVAS.map((x) => `<option value="${x}"${x === c.status ? ' selected' : ''}>${esc(NAMA_STATUS_KANVAS[x])}</option>`).join('')}</select></label><label>${t('Jasa kirim', 'Courier')}<input name="kurir" value="${esc(c.kurir || '')}" maxlength="60" placeholder="DHL Express / Pos Indonesia EMS"></label><label>${t('Nomor resi', 'Tracking number')}<input name="resi" value="${esc(c.resi || '')}" maxlength="80"></label><label>${t('Tautan pelacakan (opsional)', 'Tracking link (optional)')}<input name="tautan" type="url" value="${esc(c.tautan || '')}" placeholder="https://"></label><button class="tombol" type="submit">${t('Simpan', 'Save')}</button><span class="kecil kanvas-status" role="status"></span></form></article>`;
    }).join('') : `<p class="kecil kosong">${t('Belum ada klaim.', 'No claims yet.')}</p>`;
    $$('form[data-kanvas-admin]', wadah).forEach((f) => (f.onsubmit = async (e) => {
      e.preventDefault();
      const st = $('.kanvas-status', f);
      const r = await api('admin/kanvas', { method: 'POST', body: { karya: f.dataset.kanvasAdmin, ...Object.fromEntries(new FormData(f)) } });
      st.textContent = r.ok ? t('Tersimpan — pembeli melihatnya di portal member.', 'Saved — the buyer sees it in the member portal.') : pesan(r.alasan);
    }));
  };
  root.hidden = false;
  $('.meja-isi', root).hidden = false;
  isiAnggota(); isiVoucher(); isiPesan(); isiKanvas();
}

// ── the hidden admin door: five taps on the logo ──────────────────────────────────────────────────────────────────
function pintuAdmin() {
  if ($('#pintu-admin')) { $('#pintu-admin').classList.add('buka'); return; }
  const w = document.createElement('div');
  w.id = 'pintu-admin'; w.className = 'pintu buka'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="pintu-kartu"><button class="pintu-tutup" aria-label="${t('Tutup', 'Close')}">✕</button><p class="ornamen">AXTO</p><h2 class="foil">${t('Meja Admin', 'Admin Desk')}</h2>
<form id="f-admin"><label>${t('Email admin', 'Admin e-mail')}<input name="email" type="email" autocomplete="username" required></label><label>${t('Kata sandi', 'Password')}<input name="sandi" type="password" autocomplete="current-password" required></label><label>${t('Kode 2FA', '2FA code')}<input name="kode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button class="tombol isi" type="submit">${t('Masuk', 'Sign in')}</button></form>
<p class="atau"><span>${t('atau', 'or')}</span></p><button class="tombol" id="admin-dompet">◈ ${t('Masuk dengan dompet pemilik', 'Sign in with the owner wallet')}</button><p class="portal-status" role="status" aria-live="polite"></p><div class="dompet-pilih" hidden></div>
<p class="kecil">${t('Kode 2FA: 6 angka dari aplikasi autentikator AXTO di perangkat Anda.', '2FA code: the 6 digits from the AXTO authenticator app on your device.')}</p></div>`;
  document.body.append(w);
  const st = $('.portal-status', w);
  const tutup = () => w.classList.remove('buka');
  $('.pintu-tutup', w).onclick = tutup;
  w.onclick = (e) => { if (e.target === w) tutup(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
  const lanjut = () => { location.href = `${awal}/akun/admin/`; };
  $('#f-admin', w).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    st.textContent = t('Memeriksa…', 'Checking…');
    const j = await api('admin/masuk', { method: 'POST', body: { email: f.get('email'), sandi: f.get('sandi'), kode: f.get('kode') } });
    if (j.ok) { lanjut(); return; }
    st.textContent = j.alasan === 'kredensial' ? `${pesan(j.alasan)} ${t('Lupa sandi? Masuk dengan dompet pemilik, lalu buat sandi baru di bagian Keamanan.', 'Forgot it? Sign in with the owner wallet, then set a new password under Security.')}` : pesan(j.alasan);
  };
  const masukDompet = async () => {
    st.textContent = t('Membuka dompet — setujui tanda tangan (tanpa biaya)…', 'Opening the wallet — approve the signature (no fee)…');
    try { await tandaTangan('admin/masuk'); lanjut(); } catch (e) { st.textContent = e.alamat ? `${pesan(e.alasan)} (${e.alamat.slice(0, 6)}…${e.alamat.slice(-4)})` : pesan(e.alasan); }
  };
  let pilihanAdmin = false;
  $('#admin-dompet', w).onclick = () => {
    if (penyedia()) return masukDompet();
    // a phone browser without a wallet: the chooser reopens the admin desk inside the wallet's own app
    st.textContent = pesan('tanpa-dompet');
    const wadah = $('.dompet-pilih', w);
    wadah.hidden = false;
    if (!pilihanAdmin) { pilihanAdmin = true; pasangPilihDompet(wadah, masukDompet, `${location.origin}${awal}/akun/admin/?masuk=dompet`); }
    st.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  setTimeout(() => $('input[name=email]', w)?.focus(), 50);
}
function pasangLogo() {
  const logo = $('header .logo');
  if (!logo) return;
  let ketuk = 0, waktu;
  logo.addEventListener('click', (e) => {
    e.preventDefault();
    ketuk += 1;
    clearTimeout(waktu);
    if (ketuk >= 5) { ketuk = 0; pintuAdmin(); return; }
    waktu = setTimeout(() => { const n = ketuk; ketuk = 0; if (n < 5) location.href = logo.href; }, 450);
  });
}

export function pasangAkun() {
  pasangLogo();
  const portal = $('#portal');
  if (portal) pasangPortal(portal);
  const meja = $('#meja-admin');
  if (meja) pasangMeja(meja);
}
