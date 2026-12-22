/**
 * /aktivasi/ — the owner switches on the Kas v3 from her own wallets (bundled to /aktivasi/aktivasi.js).
 * The Kas needs three things from three wallets; their addresses are read from the Kas itself, never written here:
 *   OWNER   daftarGaleri(g) for each gallery whose KAS() is this Kas
 *   MUSEUM  setApprovalForAll(Kas, true) on each of those galleries
 *   BUYBACK approve(Kas, max) for USDC and WETH
 * The visitor connects any wallet; the page recognises which of the three it is and offers only that wallet's steps.
 * Every transaction is signed in the wallet itself. No key, seed or password is ever asked for or stored.
 */
import { pilihDompet } from './dompet-klien.mjs';
import { BASE, RPC, baca, esc, pendek, tidur, rencana } from './aktivasi-inti.mjs';

const $ = (s) => document.querySelector(s);

let K = null; // { kas, kontrak: [[nama, alamat]] }
let peran = null; // { OWNER, MUSEUM, BUYBACK } lower-case
let langkah = { OWNER: [], MUSEUM: [], BUYBACK: [] };

async function muat() {
  K ||= await (await fetch('/aktivasi/kontrak.json', { cache: 'no-store' })).json();
  const r = await rencana(baca, K);
  ({ peran, langkah } = r);
  gambar(r.baris, r.izin);
}

function gambar(baris, izin) {
  const ok = (v) => (v ? '<b class="ok">✓ selesai</b>' : '<b class="belum">belum</b>');
  $('#status').innerHTML = `<table><thead><tr><th>Kontrak</th><th>Owner: terdaftar</th><th>Museum: izin</th></tr></thead><tbody>${baris.map((r) => `<tr><td>${esc(r.nama)}</td>${r.tunda ? '<td colspan="2" class="redup">menunggu perjanjian final</td>' : r.salah ? '<td colspan="2" class="belum">bukan Kas v3</td>' : `<td>${ok(r.terdaftar)}</td><td>${ok(r.disetujui)}</td>`}</tr>`).join('')}</tbody></table>
<p>BuyBack: izin USDC ${ok(izin[0])} · izin WETH ${ok(izin[1])}</p>`;
  for (const p of ['OWNER', 'MUSEUM', 'BUYBACK']) {
    const el = $(`#peran-${p}`);
    el.querySelector('.alamat').textContent = peran[p] ? pendek(peran[p]) : '…';
    el.querySelector('.sisa').textContent = langkah[p].length ? `${langkah[p].length} transaksi tersisa` : 'Selesai';
    el.classList.toggle('selesai', !langkah[p].length);
  }
  const semua = !langkah.OWNER.length && !langkah.MUSEUM.length && !langkah.BUYBACK.length;
  $('#selesai').hidden = !semua;
}

let prov = null;
let akun = null;
const pesan = (t) => { $('#pesan').textContent = t; };

async function keBase() {
  if (String(await prov.request({ method: 'eth_chainId' })).toLowerCase() === BASE) return;
  try { await prov.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE }] }); } catch (e) {
    if (e?.code !== 4902) throw e;
    await prov.request({ method: 'wallet_addEthereumChain', params: [{ chainId: BASE, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [RPC[0]], blockExplorerUrls: ['https://basescan.org'] }] });
  }
}

/** The account the wallet shows now. Wallets announce a switch with accountsChanged; some in-app browsers stay silent,
 *  so the page also asks again when it comes back into view and every few seconds while connected. */
function pakaiAkun(a) {
  const baru = a?.toLowerCase() || null;
  if (baru === akun) return;
  akun = baru;
  if (akun) tampilkanAkun();
  else $('#akun').innerHTML = '<p>Wallet terputus. Tekan Sambungkan wallet.</p>';
}
let diawasi = false;
function awasi() {
  if (diawasi) return;
  diawasi = true;
  prov.on?.('accountsChanged', (a) => pakaiAkun(a?.[0]));
  const cek = () => prov.request({ method: 'eth_accounts' }).then((a) => pakaiAkun(a?.[0])).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cek(); });
  setInterval(() => { if (!document.hidden) cek(); }, 3000);
}

/** ganti: ask the wallet for its account picker (wallet_requestPermissions), so another account can be chosen. */
async function sambung(ganti = false) {
  pesan('');
  try {
    if (!prov) prov = await pilihDompet('id');
    if (ganti) {
      try { await prov.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] }); } catch (e) {
        if (e?.code === 4001) throw e;
        pesan('Wallet ini tidak membuka pilihan akun dari halaman. Ganti akun aktif di aplikasi wallet (ketuk nama akun di bagian atas), lalu kembali ke sini. Halaman ini membaca akun baru dengan sendirinya.');
      }
    }
    const [a] = await prov.request({ method: 'eth_requestAccounts' });
    await keBase();
    awasi();
    akun = null;
    pakaiAkun(a);
  } catch (e) {
    pesan(e?.code === 4001 ? 'Dibatalkan.' : 'Wallet belum tersambung. Coba lagi.');
  }
}

const GANTI = '<p><button type="button" id="ganti" class="tombol kedua">Ganti wallet / akun</button></p><p class="redup">Belum tersambung sebagai wallet yang dimaksud? Di aplikasi wallet, ketuk nama akun di bagian atas, pilih akun Owner atau BuyBack, lalu kembali ke halaman ini. Status di sini ikut berganti dengan sendirinya. Kalau akun itu tidak ada di aplikasi wallet ini, buka halaman ini dari aplikasi wallet yang menyimpannya.</p>';

function tampilkanAkun() {
  const p = Object.keys(peran).find((k) => peran[k] === akun);
  const el = $('#akun');
  if (!p) {
    el.innerHTML = `<p>Wallet tersambung: <code>${esc(pendek(akun))}</code>. Wallet ini bukan Owner, Museum, atau BuyBack Kas. Pilih akun lain dengan tombol di bawah, atau ganti akun aktif di aplikasi wallet.</p>${GANTI}`;
    $('#ganti').addEventListener('click', () => sambung(true));
    return;
  }
  const nama = { OWNER: 'Owner', MUSEUM: 'Museum', BUYBACK: 'BuyBack' }[p];
  const n = langkah[p].length;
  el.innerHTML = `<p>Wallet tersambung: <b>${nama}</b> <code>${esc(pendek(akun))}</code></p>${n ? `<ol>${langkah[p].map((l) => `<li>${esc(l.judul)}</li>`).join('')}</ol><button type="button" id="jalan" class="tombol">Setujui ${n} transaksi di wallet</button>` : '<p class="ok">Semua langkah wallet ini sudah selesai.</p>'}${GANTI}`;
  $('#jalan')?.addEventListener('click', () => jalankan(p));
  $('#ganti').addEventListener('click', () => sambung(true));
}

async function tunggu(hash) {
  for (let i = 0; i < 90; i++) {
    const r = await prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
    if (r) { if (r.status !== '0x1') throw new Error('gagal'); return; }
    await tidur(2000);
  }
  throw new Error('lama');
}

async function jalankan(p) {
  const tombol = $('#jalan');
  tombol.disabled = true;
  try {
    const daftar = [...langkah[p]];
    for (const [i, l] of daftar.entries()) {
      pesan(`Transaksi ${i + 1} dari ${daftar.length}: ${l.judul}. Setujui di wallet Anda…`);
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: l.to, data: l.data }] });
      pesan(`Transaksi ${i + 1} dari ${daftar.length} terkirim, menunggu jaringan Base…`);
      await tunggu(hash);
    }
    pesan('Berhasil. Status di atas diperbarui.');
  } catch (e) {
    const t = String(e?.message || '');
    if (e?.code === 4001 || /user (rejected|denied)/i.test(t)) pesan('Dibatalkan di wallet. Langkah yang sudah terkirim tetap tercatat.');
    else if (/insufficient funds|exceeds balance/i.test(t)) pesan('Saldo ETH di Base belum cukup untuk biaya jaringan.');
    else if (t === 'gagal') pesan('Transaksi ditolak jaringan. Tidak ada dana yang berpindah selain biaya gas.');
    else pesan('Belum selesai. Muat ulang halaman, lalu coba lagi.');
  } finally {
    await tidur(1500);
    await muat().catch(() => {});
    tampilkanAkun();
  }
}

$('#sambung').addEventListener('click', () => sambung(akun !== null));
$('#gantiAwal')?.addEventListener('click', () => sambung(true));
muat().catch(() => { $('#status').textContent = 'Status belum terbaca dari jaringan Base. Muat ulang halaman ini sebentar lagi.'; });
