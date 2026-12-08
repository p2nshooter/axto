/**
 * The Buyback Cashier inside the member portal (bundled into /axto.js with the portal). It reads the member's works and
 * their buyback values straight from the Kas contract on Base, registers a wallet and receives a buyback through the
 * member's own wallet, and keeps the wallet-only way (BaseScan) for a day axto.io cannot be opened — shown only here,
 * after sign-in, and never on a public page.
 */
import { SEL, BASE_ID, TRANSFER, panggil, topikAlamat, uraiAngka, uraiAlamat, uraiBool, uraiUnit, jumlah, alasan, rpc, bacaBanyak, cariLog, pindai, sahAlamat } from './kasir-rantai.mjs';

const ID = document.documentElement.lang === 'id';
const t = (id, en) => (ID ? id : en);
const LOC = ID ? 'id-ID' : 'en-US';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];
const pendek = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const INGAT = 'axto-kasir';

const PESAN = {
  'belum-terdaftar': t('Wallet ini belum terdaftar di Kasir. Daftarkan dulu — cukup sekali, dan tidak ada karya yang berpindah.', 'This wallet is not registered at the Cashier yet. Register it first — just once, and no work moves.'),
  'tidak-bisa': t('Kasir tidak dapat menerima karya ini: hak buyback-nya telah selesai, atau wallet ini bukan pemegangnya.', 'The Cashier cannot receive this work: its buyback right has ended, or this wallet is not its holder.'),
  dijeda: t('Kasir sedang beristirahat sejenak. Hak Anda tetap utuh — silakan kembali beberapa saat lagi.', 'The Cashier is resting for a moment. Your right stays whole — please come back shortly.'),
  'bukan-galeri': t('Karya ini bukan dari galeri yang dilayani Kasir.', 'This work is not from a gallery the Cashier serves.'),
  'kasir-sibuk': t('Kasir belum dapat menyelesaikan transaksi ini sekarang. Hak buyback Anda tetap aman — silakan coba lagi nanti.', 'The Cashier cannot complete this transaction right now. Your buyback right is safe — please try again later.'),
  batal: t('Dibatalkan di wallet. Tidak ada yang berubah.', 'Cancelled in the wallet. Nothing has changed.'),
  gas: t('Saldo ETH di jaringan Base belum cukup untuk biaya jaringan.', 'There is not enough ETH on Base for the network fee.'),
  'tanpa-dompet': t('Buka halaman ini di aplikasi wallet Anda (MetaMask, Trust Wallet, Coinbase Wallet atau OKX) untuk melanjutkan.', 'Open this page in your wallet app (MetaMask, Trust Wallet, Coinbase Wallet or OKX) to continue.'),
  gagal: t('Transaksi tidak berhasil di jaringan — tidak ada yang berpindah selain biaya jaringan.', 'The transaction did not succeed on-chain — nothing moved except the network fee.'),
  rpc: t('Jaringan Base sedang lambat menjawab. Coba lagi sebentar.', 'Base is slow to answer right now. Please try again in a moment.'),
  lain: t('Ada kendala kecil. Silakan coba lagi.', 'Something small went wrong. Please try again.'),
};
const pesan = (e) => (e?.alasan === 'akun-lain' ? t(`Pilih akun ${pendek(e.alamat)} di wallet Anda, lalu coba lagi.`, `Choose the account ${pendek(e.alamat)} in your wallet, then try again.`) : PESAN[e?.alasan || alasan(e)] || (e?.message === 'rpc' ? PESAN.rpc : PESAN.lain));

const ingat = () => { try { return JSON.parse(localStorage.getItem(INGAT) || '[]').filter((x) => sahAlamat(x.gal) && /^\d{1,30}$/.test(x.nomor)); } catch { return []; } };
const simpanIngat = (gal, nomor) => { const xs = ingat().filter((x) => !(x.gal === gal && x.nomor === nomor)); xs.unshift({ gal, nomor }); try { localStorage.setItem(INGAT, JSON.stringify(xs.slice(0, 60))); } catch {} };

/** wadah: the portal's #kasir element; dompet: the member's linked wallets; penyedia: () => the wallet's EIP-1193 provider */
export async function pasangKasir(wadah, { dompet = [], penyedia }) {
  if (!wadah) return;
  let k = {};
  try { k = (await (await fetch('/katalog.json')).json()).kasir || {}; } catch {}
  const kas = sahAlamat(k.kas) ? k.kas.toLowerCase() : null;
  const galeri = (k.galeri || []).filter((g) => sahAlamat(g.alamat)).map((g) => ({ ...g, alamat: g.alamat.toLowerCase() }));
  if (!kas || !galeri.length) {
    wadah.innerHTML = `<div class="kasir-segera"><p class="ornamen">${t('Kasir Buyback', 'Buyback Cashier')}</p><h3 class="serif">${t('Pintunya Segera Dibuka', 'Its Doors Open Soon')}</h3><p>${t('Kasir akan membuka pintunya bersama penjualan perdana galeri baru axto.io. Begitu dibuka, karya Anda dan nilai buyback-nya tampil di sini — lengkap dengan jalan cadangan langsung dari wallet, bila suatu hari situs ini tidak dapat dibuka.', 'The Cashier opens its doors with the first sale of axto.io’s new galleries. From then on your works and their buyback values appear here — with a wallet-only way home, should this site ever be out of reach.')}</p></div>`;
    return;
  }
  const milik = [...new Set(dompet.map((a) => String(a).toLowerCase()).filter(sahAlamat))];
  const namaGaleri = (a) => { const g = galeri.find((x) => x.alamat === a); return g ? (Array.isArray(g.nama) ? g.nama[ID ? 0 : 1] || g.nama[0] : g.nama) : pendek(a); };
  const keadaan = { jeda: false, terdaftar: new Map(), karya: [], sebagian: false };

  wadah.innerHTML = `<div class="kasir-pintu">
<p class="kasir-buka"><span class="titik"></span><b class="ks-status">${t('Membuka Kasir…', 'Opening the Cashier…')}</b></p>
<div class="kasir-dua"><section class="portal-kartu"><h3>${t('Wallet Anda di Kasir', 'Your wallets at the Cashier')}</h3><ul class="daftar ks-dompet"></ul><p class="kecil">${t('Pendaftaran cukup sekali per wallet: satu transaksi kecil di jaringan Base, tanpa memindahkan karya apa pun.', 'Registration is once per wallet: one small transaction on Base, and no work moves.')}</p></section>
<section class="portal-kartu"><h3>${t('Cari karya dengan nomornya', 'Find a work by its number')}</h3><form class="ks-cari"><label>${t('Galeri', 'Gallery')}<select name="gal">${galeri.map((g) => `<option value="${g.alamat}">${esc(namaGaleri(g.alamat))}</option>`).join('')}</select></label><label>${t('Nomor karya', 'Work number')}<input name="nomor" inputmode="numeric" pattern="[0-9]*" maxlength="30" required></label><button class="tombol" type="submit">${t('Periksa', 'Check')}</button></form></section></div>
<p class="portal-status ks-pesan" role="status" aria-live="polite"></p>
<div class="ks-karya"><p class="kecil">${t('Membaca karya Anda di jaringan Base…', 'Reading your works on Base…')}</p></div>
${cadanganHtml(kas, galeri, namaGaleri)}</div>`;
  const st = (s, ok = false) => { const p = wadah.querySelector('.ks-pesan'); p.innerHTML = s; p.classList.toggle('ok', ok); };

  async function bacaStatus() {
    const r = await bacaBanyak(RPC, [[kas, panggil(SEL.jedaBuyback)], ...milik.map((a) => [kas, panggil(SEL.terdaftar, a)])]);
    keadaan.jeda = uraiBool(r[0]);
    milik.forEach((a, i) => keadaan.terdaftar.set(a, uraiBool(r[i + 1])));
    wadah.querySelector('.ks-status').textContent = keadaan.jeda ? t('Kasir sedang beristirahat sejenak — hak Anda tetap utuh', 'The Cashier is resting for a moment — your right stays whole') : t('Kasir buka · siang dan malam, langsung dari wallet Anda', 'The Cashier is open · day and night, straight from your wallet');
    wadah.querySelector('.kasir-buka').classList.toggle('rehat', keadaan.jeda);
    const ul = wadah.querySelector('.ks-dompet');
    ul.innerHTML = milik.length ? milik.map((a) => `<li><code>${esc(pendek(a))}</code> ${keadaan.terdaftar.get(a) ? `<span class="lencana">${t('Terdaftar di Kasir', 'Registered at the Cashier')}</span>` : `<button type="button" class="tombol" data-daftar="${a}">${t('Daftarkan di Kasir', 'Register at the Cashier')}</button>`}</li>`).join('') : `<li class="kosong">${t('Tautkan wallet Anda di atas; Kasir lalu menampilkan karya di dalamnya.', 'Link your wallet above; the Cashier then shows the works in it.')}</li>`;
    ul.querySelectorAll('[data-daftar]').forEach((b) => (b.onclick = () => jalankan(b, b.dataset.daftar, kas, panggil(SEL.daftar), t('Wallet Anda kini terdaftar di Kasir. Selamat datang.', 'Your wallet is now registered at the Cashier. Welcome.'))));
  }

  async function periksa(xs) {
    const r = await bacaBanyak(RPC, xs.flatMap((x) => [[x.gal, panggil(SEL.ownerOf, BigInt(x.nomor))], [kas, panggil(SEL.unit, x.gal, BigInt(x.nomor))]]));
    return xs.map((x, i) => ({ ...x, pemilik: uraiAlamat(r[2 * i]), unit: uraiUnit(r[2 * i + 1]) }));
  }
  const milikku = (x) => milik.includes(x.pemilik) || (x.pemilik === kas && x.unit && milik.includes(x.unit.pemegang));

  async function temukan() {
    const calon = new Map(ingat().map((x) => [`${x.gal}:${x.nomor}`, x]));
    const pasangan = galeri.flatMap((g) => milik.map((a) => [g.alamat, a]));
    const saldo = await bacaBanyak(RPC, pasangan.map(([g, a]) => [g, panggil(SEL.balanceOf, a)]));
    const ada = pasangan.filter((_, i) => uraiAngka(saldo[i]) > 0n);
    if (ada.length) {
      let akhir = 0;
      try { akhir = Number(await rpc(RPC, 'eth_blockNumber', [])); } catch { keadaan.sebagian = true; }
      for (const [g, a] of ada) {
        if (!akhir) break;
        try {
          const logs = await cariLog(RPC, { address: g, topics: [TRANSFER, null, topikAlamat(a)] }, Number(k.blok || 0), akhir);
          for (const l of logs || []) { const nomor = BigInt(l.topics[3]).toString(); calon.set(`${g}:${nomor}`, { gal: g, nomor }); }
        } catch { keadaan.sebagian = true; }
      }
    }
    keadaan.karya = (await periksa([...calon.values()])).filter(milikku);
  }

  function gambarKarya() {
    const w = wadah.querySelector('.ks-karya');
    const xs = keadaan.karya;
    const catatan = keadaan.sebagian ? `<p class="kecil">${t('Sebagian karya belum terbaca otomatis — gunakan pencarian nomor di atas.', 'Some works could not be read automatically — use the number search above.')}</p>` : '';
    if (!xs.length) { w.innerHTML = `<p class="kosong">${milik.length ? t('Belum ada karya dari galeri Kasir di wallet Anda. Karya yang Anda miliki dari galeri axto.io akan tampil di sini, lengkap dengan nilai buyback-nya.', 'No work from the Cashier’s galleries is in your wallets yet. The works you hold from axto.io’s galleries appear here, each with its buyback value.') : ''}</p>${catatan}`; return; }
    w.innerHTML = `<div class="kasir-grid">${xs.map(kartu).join('')}</div>${catatan}`;
    w.querySelectorAll('[data-tebus]').forEach((b) => (b.onclick = () => {
      const x = xs[Number(b.dataset.tebus)], kotak = b.closest('.kasir-kartu').querySelector('.ks-konfirmasi');
      kotak.hidden = false;
      kotak.innerHTML = `<p>${t(`Karya ini akan kembali ke museum, dan <b>${esc(jumlah(x.unit.cadangan, x.unit.eth, LOC))}</b> masuk ke wallet ${esc(pendek(x.pemilik))} dalam transaksi yang sama. Setelah itu, hak buyback karya ini selesai dengan baik.`, `This work returns to the museum, and <b>${esc(jumlah(x.unit.cadangan, x.unit.eth, LOC))}</b> arrives in wallet ${esc(pendek(x.pemilik))} in the same transaction. With that, the work’s buyback right is fulfilled.`)}</p><p><button type="button" class="tombol isi" data-ya>${t('Ya, lanjutkan di wallet', 'Yes, continue in the wallet')}</button> <button type="button" class="tombol" data-nanti>${t('Nanti saja', 'Not now')}</button></p>`;
      kotak.querySelector('[data-nanti]').onclick = () => { kotak.hidden = true; };
      kotak.querySelector('[data-ya]').onclick = (e) => jalankan(e.target, x.pemilik, x.gal, panggil(SEL.safeTransferFrom, x.pemilik, kas, BigInt(x.nomor)), t(`Selesai. Karya telah kembali ke museum dan ${esc(jumlah(x.unit.cadangan, x.unit.eth, LOC))} sudah masuk ke wallet Anda. Terima kasih telah menjadi bagian dari AXTO.`, `Done. The work is back at the museum and ${esc(jumlah(x.unit.cadangan, x.unit.eth, LOC))} is in your wallet. Thank you for being part of AXTO.`));
    }));
    w.querySelectorAll('[data-ambil]').forEach((b) => { const x = xs[Number(b.dataset.ambil)]; b.onclick = () => jalankan(b, x.unit.pemegang, kas, panggil(SEL.ambilKembali, x.gal, BigInt(x.nomor)), t('Karya telah kembali ke wallet Anda.', 'The work is back in your wallet.')); });
    w.querySelectorAll('[data-daftar]').forEach((b) => (b.onclick = () => jalankan(b, b.dataset.daftar, kas, panggil(SEL.daftar), t('Wallet Anda kini terdaftar di Kasir. Selamat datang.', 'Your wallet is now registered at the Cashier. Welcome.'))));
  }

  function kartu(x, i) {
    const u = x.unit || {};
    const aktif = u.status === 'aktif' && u.ke >= 1 && u.ke <= 3;
    const daftar = keadaan.terdaftar.get(x.pemilik);
    let aksi;
    if (x.pemilik === kas) aksi = `<p class="kecil">${t('Karya ini tiba di Kasir tanpa permintaan buyback. Anda dapat mengambilnya kembali kapan saja.', 'This work reached the Cashier without a buyback request. You can take it back at any time.')}</p><button type="button" class="tombol" data-ambil="${i}">${t('Ambil kembali', 'Take it back')}</button>`;
    else if (aktif && keadaan.jeda) aksi = `<p class="kecil">${t('Kasir sedang beristirahat sejenak; hak Anda tetap utuh.', 'The Cashier is resting for a moment; your right stays whole.')}</p>`;
    else if (aktif && daftar) aksi = `<button type="button" class="tombol isi" data-tebus="${i}">${t('Terima buyback', 'Receive the buyback')}</button>`;
    else if (aktif) aksi = `<p class="kecil">${t(`Daftarkan wallet ${esc(pendek(x.pemilik))} di Kasir untuk menerima buyback.`, `Register wallet ${esc(pendek(x.pemilik))} at the Cashier to receive the buyback.`)}</p><button type="button" class="tombol" data-daftar="${x.pemilik}">${t('Daftarkan di Kasir', 'Register at the Cashier')}</button>`;
    else if (u.status === 'gugur' || u.status === 'gugurUtang') aksi = `<p class="kecil">${t('Hak buyback karya ini telah selesai di pemilik ke-4.', 'This work’s buyback right ended with its fourth owner.')}</p>`;
    else aksi = `<p class="kecil">${t('Karya ini tidak memiliki hak buyback.', 'This work carries no buyback right.')}</p>`;
    return `<article class="kasir-kartu"><p class="ornamen">${esc(namaGaleri(x.gal))}</p><h4 class="serif">${t('Karya', 'Work')} No. ${esc(x.nomor)}</h4><dl><dt>${t('Urutan pemilik', 'Owner in the relay')}</dt><dd>${u.ke ? t(`ke-${u.ke} dari 3`, `${u.ke} of 3`) : '—'}</dd><dt>${t('Dibeli dengan', 'Bought with')}</dt><dd>${u.eth ? 'ETH' : 'USDC'} · Base</dd><dt>${t('Buyback bersih', 'Net buyback')}</dt><dd class="besar">${aktif ? esc(jumlah(u.cadangan, u.eth, LOC)) : '—'}</dd></dl>${aksi}<div class="ks-konfirmasi" hidden></div></article>`;
  }

  // one transaction from the member's wallet: right account, Base, a dry run with the Cashier first, then the wallet
  async function jalankan(tombol, dari, ke, data, berhasil) {
    tombol.disabled = true;
    try {
      const prov = penyedia?.();
      if (!prov) throw Object.assign(new Error(), { alasan: 'tanpa-dompet' });
      st(t('Membuka wallet…', 'Opening the wallet…'));
      let akun = ((await prov.request({ method: 'eth_requestAccounts' })) || []).map((a) => String(a).toLowerCase());
      if (akun[0] !== dari) {
        try { await prov.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] }); akun = ((await prov.request({ method: 'eth_accounts' })) || []).map((a) => String(a).toLowerCase()); } catch {}
        if (akun[0] !== dari) throw Object.assign(new Error(), { alasan: 'akun-lain', alamat: dari });
      }
      if (String(await prov.request({ method: 'eth_chainId' })).toLowerCase() !== BASE_ID) {
        try { await prov.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_ID }] }); } catch (e) {
          if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
          await prov.request({ method: 'wallet_addEthereumChain', params: [{ chainId: BASE_ID, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }] });
        }
      }
      st(t('Memeriksa bersama Kasir…', 'Checking with the Cashier…'));
      await rpc(RPC, 'eth_call', [{ from: dari, to: ke, data }, 'latest']);
      st(t('Setujui di wallet Anda — hanya biaya jaringan yang kecil.', 'Approve in your wallet — only a small network fee.'));
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: dari, to: ke, data, value: '0x0' }] });
      const lihat = `<a href="${pindai.tx(esc(hash))}" target="_blank" rel="noopener">${t('Lihat transaksi', 'View the transaction')} ↗</a>`;
      st(`${t('Transaksi terkirim, menunggu konfirmasi jaringan Base…', 'Sent — waiting for Base to confirm…')} ${lihat}`);
      for (let i = 0; i < 90; i += 1) {
        await tidur(2000);
        const rc = await rpc(RPC, 'eth_getTransactionReceipt', [hash]).catch(() => null);
        if (rc?.status === '0x1') { st(`${berhasil} ${lihat}`, true); await muat(); return; }
        if (rc?.status === '0x0') { st(`${PESAN.gagal} ${lihat}`); return; }
      }
    } catch (e) {
      st(esc(pesan(e)));
    } finally {
      tombol.disabled = false;
    }
  }

  wadah.querySelector('.ks-cari').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), gal = String(f.get('gal')).toLowerCase(), nomor = String(f.get('nomor')).trim().replace(/^0+(?=\d)/, '');
    if (!/^\d{1,30}$/.test(nomor) || !galeri.some((g) => g.alamat === gal)) { st(t('Isi nomor karya dengan angka.', 'Enter the work number as digits.')); return; }
    st(t('Memeriksa di jaringan Base…', 'Checking on Base…'));
    const [x] = await periksa([{ gal, nomor }]);
    if (!x.pemilik) { st(t('Karya dengan nomor ini belum ada di galeri tersebut.', 'There is no work with this number in that gallery yet.')); return; }
    if (!milikku(x)) { st(t(`Karya No. ${esc(nomor)} dipegang wallet lain (${esc(pendek(x.pemilik))}). Kasir melayani karya di wallet yang tertaut di portal Anda.`, `Work No. ${esc(nomor)} is held by another wallet (${esc(pendek(x.pemilik))}). The Cashier serves the works in the wallets linked to your portal.`)); return; }
    simpanIngat(gal, nomor);
    if (!keadaan.karya.some((y) => y.gal === gal && y.nomor === nomor)) keadaan.karya.unshift(x);
    st('');
    gambarKarya();
  };
  pasangCadangan(wadah, kas, galeri, namaGaleri, () => keadaan.karya);

  async function muat() {
    try { await bacaStatus(); await temukan(); } catch { keadaan.sebagian = true; }
    gambarKarya();
  }
  await muat();
}

// ── the wallet-only way: BaseScan, for a day axto.io cannot be opened ────────────────────────────────────────────────
function langkahCadangan(kas, galeri, namaGaleri, tautan) {
  const a = (href, isi) => (tautan ? `<a href="${href}" target="_blank" rel="noopener">${isi} ↗</a>` : `${isi} (${href})`);
  return `<ol class="ks-langkah">
<li><b>${t('Daftarkan wallet — cukup sekali.', 'Register the wallet — just once.')}</b> ${t('Buka', 'Open')} ${a(pindai.tulis(kas), t('Kasir di BaseScan · Write Contract', 'the Cashier on BaseScan · Write Contract'))}, ${t('tekan <i>Connect to Web3</i> dan sambungkan wallet pemegang karya di jaringan Base, pilih fungsi <code>daftar</code>, lalu <i>Write</i>.', 'press <i>Connect to Web3</i> and connect the wallet that holds the work on Base, choose <code>daftar</code>, then <i>Write</i>.')}</li>
<li><b>${t('Lihat nilai buyback.', 'See the buyback value.')}</b> ${t('Buka', 'Open')} ${a(pindai.baca(kas), t('Kasir · Read Contract', 'the Cashier · Read Contract'))}, ${t('fungsi <code>nilaiBuyback</code>: isi alamat galeri dan nomor karya. Angkanya dalam satuan terkecil mata uang pembelian Anda — USDC 6 desimal (465000000 = 465 USDC), ETH 18 desimal. Angka 0 berarti hak buyback tidak berlaku.', 'function <code>nilaiBuyback</code>: enter the gallery address and the work number. The figure is in the smallest unit of your purchase currency — USDC has 6 decimals (465000000 = 465 USDC), ETH 18. A 0 means no buyback right applies.')}</li>
<li><b>${t('Terima buyback.', 'Receive the buyback.')}</b> ${t('Buka halaman galeri karya Anda di bawah · Write Contract, pilih <code>safeTransferFrom</code> yang berisi tiga kolom: <i>from</i> = alamat wallet Anda, <i>to</i> = alamat Kasir, <i>tokenId</i> = nomor karya. Setujui di wallet; pembayaran masuk dalam transaksi yang sama, dengan mata uang saat Anda membeli — USDC kembali sebagai USDC, ETH kembali sebagai ETH.', 'Open your work’s gallery below · Write Contract, choose the <code>safeTransferFrom</code> with three fields: <i>from</i> = your wallet address, <i>to</i> = the Cashier’s address, <i>tokenId</i> = the work number. Approve in your wallet; the payment arrives in the same transaction, in the currency you bought with — USDC returns as USDC, ETH as ETH.')}</li></ol>
<dl class="ks-alamat"><dt>${t('Kasir', 'Cashier')}</dt><dd><code>${kas}</code> ${tautan ? `<button type="button" class="salin" data-salin="${kas}">${t('Salin', 'Copy')}</button> ` : ''}${a(pindai.alamat(kas), 'BaseScan')}</dd>${galeri.map((g) => `<dt>${esc(namaGaleri(g.alamat))}</dt><dd><code>${g.alamat}</code> ${tautan ? `<button type="button" class="salin" data-salin="${g.alamat}">${t('Salin', 'Copy')}</button> ` : ''}${a(pindai.tulis(g.alamat), 'Write Contract')}</dd>`).join('')}</dl>
<p class="kecil">${t('Gunakan <code>safeTransferFrom</code>, bukan <code>transferFrom</code> — hanya yang pertama memanggil Kasir. Bila terlanjur, karya dapat diambil kembali lewat fungsi <code>ambilKembali</code> di Kasir. Pastikan setiap alamat sama persis dengan kartu ini, dan ingat: axto.io tidak pernah meminta frasa pemulihan Anda.', 'Use <code>safeTransferFrom</code>, not <code>transferFrom</code> — only the first one calls the Cashier. If it happens, the work can be taken back with the Cashier’s <code>ambilKembali</code>. Make sure every address matches this card exactly, and remember: axto.io never asks for your recovery phrase.')}</p>`;
}
function cadanganHtml(kas, galeri, namaGaleri) {
  return `<section class="kasir-cadangan"><p class="ornamen">${t('Jalan Cadangan', 'The Way Home')}</p><h3 class="serif">${t('Bila Suatu Hari axto.io Tidak Dapat Dibuka', 'Should axto.io Ever Be Out of Reach')}</h3>
<p>${t('Kasir tidak tinggal di situs ini — ia hidup di smart contract di jaringan Base, terjaga siang dan malam. Jadi, kalaupun axto.io sedang tidak dapat dibuka, Anda tetap dapat menerima buyback langsung dari wallet melalui BaseScan. Simpan kartunya sekarang, agar jalan pulang karya Anda selalu ada di genggaman.', 'The Cashier does not live on this site — it lives in a smart contract on Base, awake day and night. So even if axto.io cannot be opened, you can still receive your buyback straight from your wallet through BaseScan. Keep the card now, so your work’s way home is always in your hands.')}</p>
${langkahCadangan(kas, galeri, namaGaleri, true)}<p class="ks-simpan"><button type="button" class="tombol isi" data-unduh>${t('Simpan kartu Kasir', 'Save the Cashier card')}</button> <button type="button" class="tombol" data-salin-semua>${t('Salin semua tautan', 'Copy every link')}</button></p></section>`;
}
function pasangCadangan(wadah, kas, galeri, namaGaleri, karya) {
  const salin = async (teks, b) => { try { await navigator.clipboard.writeText(teks); const lama = b.textContent; b.textContent = t('Tersalin', 'Copied'); setTimeout(() => { b.textContent = lama; }, 1600); } catch {} };
  wadah.querySelectorAll('[data-salin]').forEach((b) => (b.onclick = () => salin(b.dataset.salin, b)));
  const b2 = wadah.querySelector('[data-salin-semua]');
  if (b2) b2.onclick = () => salin([`${t('Kasir', 'Cashier')}: ${kas}`, `${t('Daftar', 'Register')} (daftar): ${pindai.tulis(kas)}`, `${t('Nilai', 'Value')} (nilaiBuyback): ${pindai.baca(kas)}`, ...galeri.map((g) => `${namaGaleri(g.alamat)} (safeTransferFrom → ${kas}): ${pindai.tulis(g.alamat)}`)].join('\n'), b2);
  const b1 = wadah.querySelector('[data-unduh]');
  if (b1) b1.onclick = () => {
    const xs = karya();
    const daftarKarya = xs.length ? `<h2>${t('Karya Anda', 'Your works')}</h2><ul>${xs.map((x) => `<li>${esc(namaGaleri(x.gal))} · No. ${esc(x.nomor)} · ${x.unit?.eth ? 'ETH' : 'USDC'} · ${t('wallet', 'wallet')} ${esc(x.pemilik)}</li>`).join('')}</ul>` : '';
    const html = `<!doctype html><html lang="${ID ? 'id' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Kartu Kasir AXTO', 'AXTO Cashier Card')}</title><style>body{font:16px/1.6 Georgia,serif;max-width:760px;margin:40px auto;padding:0 20px;color:#2a2418;background:#fbf7ef}h1{font-weight:400;letter-spacing:.04em}code{font-size:.85em;word-break:break-all;background:#f1e8d6;padding:1px 4px}dt{font-weight:700;margin-top:10px}a{color:#8a6a1f}small{color:#7a6e58}</style>
<h1>${t('Kartu Kasir Buyback AXTO', 'AXTO Buyback Cashier Card')}</h1><p>${t('Jalan pulang karya Anda, langsung dari wallet — untuk hari ketika axto.io tidak dapat dibuka.', 'Your work’s way home, straight from your wallet — for a day axto.io cannot be opened.')}</p>${langkahCadangan(kas, galeri, namaGaleri, true)}${daftarKarya}<p><small>${t('Disimpan', 'Saved')} ${new Date().toLocaleString(LOC)} · axto.io</small></p></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = 'kartu-kasir-axto.html';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
}
