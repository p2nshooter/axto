/**
 * Kasir AXTO Coin di axto.io — beli & jual kembali langsung dengan smart contract voucher AxtoCoinVoucher (jaringan Base).
 * Pemilik, 2 Des 2026: „Tanam di portal member untuk jual beli axto coin di axto.io … bikin nya yg indah, yg elegan tampilan
 * swap nya, kaya kasir jual beli, tanam juga di menu axto coin di homepage dan portal admin“.
 * Tanpa server & tanpa beban worker: harga, stok, saldo dan pembelian dibaca langsung dari rantai (wallet pengguna atau RPC
 * publik Base); transaksi ditandatangani wallet pengguna. Semua aturan — harga $10 menurut oracle Chainlink, setiap pembelian
 * jadi lot, jual kembali sebelum DEX menerima 50 % dari yang dibayar dalam koin yang sama, tebus 1:1 setelah DEX — dijalankan
 * kontrak, bukan halaman ini.
 */
const KONTRAK = '0xA124478Aa32B055c135C59FEF8D680B92d6C81e0';
const BASE_ID = '0x2105';
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];
const ETH0 = '0x0000000000000000000000000000000000000000';
const S = {
  harga: '0xa1d92591', beli: '0xb7dc3644', jual: '0x8f8e1bd5', lotMilik: '0xedded356', lot: '0x14ac5ff2', saldo: '0x00fdd58e',
  dex: '0x289b3114', penjual: '0xdc4a832e', jumlahLot: '0xed3cc7fb', titipan: '0xe4ac6919', pendapatan: '0x804e7328',
  kirimPendapatan: '0xac32218c', tebus: '0x2bbff708', symbol: '0x95d89b41', decimals: '0x313ce567',
};
const TOPIK_BELI = '0xedfd624b69b7a020a7eed2b8d5c6399d1716a32a3dba4d608d6448d7e466eb79';
const TOPIK_JUAL = '0x33f05fe43cc94421224828fcc849ea3de0b66a28a078aa106980a089f89e2e24';
const GALAT = {
  '0x4d7ad861': ['DEX belum dibuka.', 'The DEX is not open yet.'],
  '0x1f041c8b': ['DEX sudah dibuka — presale selesai.', 'The DEX is open — the presale has ended.'],
  '0x40efecd3': ['Jumlah tidak sah.', 'Invalid amount.'],
  '0xce95cfc6': ['Koin pembayaran ini tidak diterima.', 'This payment coin is not accepted.'],
  '0xa4b004e1': ['Pembayaran kurang — harga baru saja berubah, coba lagi.', 'Payment too low — the price just moved, try again.'],
  '0x3428e49a': ['Stok koin tidak cukup.', 'Not enough coins in stock.'],
  '0x53c89032': ['Harga oracle sedang tidak tersedia — coba beberapa menit lagi.', 'The oracle price is unavailable right now — try again in a few minutes.'],
  '0x9ad3768b': ['Pembelian ini bukan milik wallet Anda.', 'This purchase does not belong to your wallet.'],
};

const T = {
  id: {
    judul: 'Kasir AXTO Coin', beli: 'Beli', jual: 'Jual kembali', tebus: 'Tebus 1:1', bayar: 'Anda bayar', terima: 'Anda terima', anda_jual: 'Anda jual',
    saldo: 'Saldo', koinAnda: 'Koin Anda', bisaJual: 'Bisa dijual kembali', maks: 'Maks', putar: 'Tukar arah beli / jual', memuat: 'Memuat harga…',
    kurs: (e) => `1 AXTO = ${e} ETH`, usd: '$10,00', stok: (n) => `Stok ${n} AXTO`, hargaGagal: 'Harga oracle belum tersedia',
    rTotal: 'Total dikirim', rCadangan: '+1% cadangan harga, kelebihan dikembalikan otomatis', rGas: 'Gas jaringan', rGasV: 'ditanggung pembeli',
    rJual: 'Jual kembali sebelum DEX', rJualV: '50% dari yang dibayar', rDari: 'Dari pembelian', rTx: 'Transaksi', rTerima: 'Total diterima', rTebus: 'Ditukar menjadi', rTebusV: 'AXTO (ERC-20), 1:1',
    sambung: 'Sambungkan wallet', keBase: 'Ganti ke jaringan Base', isi: 'Masukkan jumlah', kurang: 'Saldo ETH tidak cukup', stokKurang: 'Stok tidak cukup',
    beliN: (n) => `Beli ${n} AXTO`, jualN: (n, k) => `Jual kembali ${n} AXTO${k > 1 ? ` · ${k} transaksi` : ''}`, tebusN: (n) => `Tebus ${n} AXTO`,
    tanpaLot: 'Belum ada pembelian yang bisa dijual kembali', melebihi: 'Melebihi koin yang bisa dijual kembali', dexBuka: 'Presale selesai — DEX sudah dibuka',
    hargaBelum: 'Harga belum tersedia', proses: 'Memproses…',
    konfirmasi: 'Konfirmasi di wallet Anda…', konfirmasiKe: (i, k) => `Konfirmasi ${i} dari ${k} di wallet Anda…`, tunggu: 'Menunggu konfirmasi jaringan Base…',
    batal: 'Dibatalkan di wallet.', gagal: 'Gagal: ', gagalRantai: 'Transaksi ditolak jaringan.', berhasil: 'Berhasil ✓ — tersimpan di blockchain Base.',
    tanpaDompet: 'Wallet tidak terdeteksi di peramban ini. Buka kasir ini di aplikasi wallet Anda:', pilihDompet: 'Pilih wallet:',
    tersambung: 'Tersambung', putus: 'Ganti wallet', belumCatat: (n) => `${n} koin dari OpenSea belum tercatat sebagai pembelian — bisa dijual kembali setelah dicatat (paling lama 6 jam).`,
    pembelian: 'Pembelian Anda', lotBaris: (id, n, x) => [`Lot #${id} · ${n} AXTO`, `jual kembali ± ${x}`],
    struk: 'Struk', kasir: 'Kasir AXTO Coin', noTx: 'No. transaksi', waktu: 'Waktu', jumlah: 'Jumlah', dibayar: 'Dibayar', diterima: 'Diterima', lot: 'Lot',
    lunas: 'LUNAS', selesai: 'SELESAI', terimaKasih: 'Terima kasih · tercatat permanen di Base',
    dexTeks: 'DEX sudah dibuka: penjualan & jual kembali berhenti; tukar koin Anda 1:1 menjadi AXTO (ERC-20).',
    catatan: 'Semua aturan dijalankan smart contract di jaringan Base: harga $10 per koin menurut oracle Chainlink, gas ditanggung yang bertransaksi, jual kembali sebelum DEX menerima 50% dari yang dibayar dalam koin yang sama, koin tidak bisa dipindah antarpengguna sebelum DEX. Bukan produk investasi; tidak ada janji keuntungan.',
    aStok: 'Stok penjual', aLot: 'Lot pembelian', aTitipan: 'Titipan terkunci', aPend: 'Bagian owner siap kirim', aDex: 'DEX', aHarga: 'Harga oracle / koin',
    aKirim: 'Kirim bagian owner ke wallet owner', aKode: 'Kode kontrak (terverifikasi)', ya: 'Dibuka', tidak: 'Belum',
  },
  en: {
    judul: 'AXTO Coin Cashier', beli: 'Buy', jual: 'Sell back', tebus: 'Redeem 1:1', bayar: 'You pay', terima: 'You receive', anda_jual: 'You sell',
    saldo: 'Balance', koinAnda: 'Your coins', bisaJual: 'Can sell back', maks: 'Max', putar: 'Switch buy / sell', memuat: 'Loading price…',
    kurs: (e) => `1 AXTO = ${e} ETH`, usd: '$10.00', stok: (n) => `${n} AXTO in stock`, hargaGagal: 'Oracle price not available yet',
    rTotal: 'Total sent', rCadangan: '+1% price buffer, any excess refunded automatically', rGas: 'Network gas', rGasV: 'paid by the buyer',
    rJual: 'Selling back before the DEX', rJualV: '50% of what you paid', rDari: 'From purchases', rTx: 'Transactions', rTerima: 'Total received', rTebus: 'Swapped into', rTebusV: 'AXTO (ERC-20), 1:1',
    sambung: 'Connect wallet', keBase: 'Switch to the Base network', isi: 'Enter an amount', kurang: 'Insufficient ETH balance', stokKurang: 'Not enough stock',
    beliN: (n) => `Buy ${n} AXTO`, jualN: (n, k) => `Sell back ${n} AXTO${k > 1 ? ` · ${k} transactions` : ''}`, tebusN: (n) => `Redeem ${n} AXTO`,
    tanpaLot: 'No purchases to sell back yet', melebihi: 'More than you can sell back', dexBuka: 'Presale ended — the DEX is open',
    hargaBelum: 'Price not available yet', proses: 'Processing…',
    konfirmasi: 'Confirm in your wallet…', konfirmasiKe: (i, k) => `Confirm ${i} of ${k} in your wallet…`, tunggu: 'Waiting for the Base network…',
    batal: 'Cancelled in your wallet.', gagal: 'Failed: ', gagalRantai: 'The network rejected the transaction.', berhasil: 'Done ✓ — recorded on the Base blockchain.',
    tanpaDompet: 'No wallet found in this browser. Open this cashier in your wallet app:', pilihDompet: 'Choose a wallet:',
    tersambung: 'Connected', putus: 'Switch wallet', belumCatat: (n) => `${n} coins from OpenSea are not recorded as a purchase yet — you can sell them back once recorded (within 6 hours).`,
    pembelian: 'Your purchases', lotBaris: (id, n, x) => [`Lot #${id} · ${n} AXTO`, `sell back ≈ ${x}`],
    struk: 'Receipt', kasir: 'AXTO Coin Cashier', noTx: 'Transaction', waktu: 'Time', jumlah: 'Amount', dibayar: 'Paid', diterima: 'Received', lot: 'Lot',
    lunas: 'PAID', selesai: 'COMPLETED', terimaKasih: 'Thank you · recorded for good on Base',
    dexTeks: 'The DEX is open: sales and sell-backs have ended; swap your coins 1:1 into AXTO (ERC-20).',
    catatan: 'Every rule runs in the smart contract on the Base network: $10 per coin by the Chainlink oracle, gas paid by whoever transacts, selling back before the DEX returns 50% of what you paid in the same coin, and coins cannot move between users before the DEX. Not an investment product; no profit is promised.',
    aStok: 'Seller stock', aLot: 'Purchase lots', aTitipan: 'Locked refund reserve', aPend: 'Owner share ready to send', aDex: 'DEX', aHarga: 'Oracle price / coin',
    aKirim: "Send the owner's share to the owner wallet", aKode: 'Contract code (verified)', ya: 'Open', tidak: 'Not yet',
  },
};

// ───────────────────────── wallet: EIP-6963 (banyak wallet) + window.ethereum ─────────────────────────
const daftarWallet = [];
window.addEventListener('eip6963:announceProvider', (e) => {
  const d = e.detail;
  if (d?.provider && !daftarWallet.some((w) => w.info?.uuid === d.info?.uuid)) daftarWallet.push(d);
});
window.dispatchEvent(new Event('eip6963:requestProvider'));

// ───────────────────────── ABI kecil ─────────────────────────
const h64 = (n) => BigInt(n).toString(16).padStart(64, '0');
const hAdr = (a) => String(a).toLowerCase().replace(/^0x/, '').padStart(64, '0');
const kata = (hex, i) => BigInt(`0x${hex.slice(2 + i * 64, 2 + (i + 1) * 64) || '0'}`);
const adrDari = (hex, i) => `0x${hex.slice(2 + i * 64 + 24, 2 + (i + 1) * 64)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpcPublik(method, params) {
  let akhir = null;
  for (const u of RPC) {
    try {
      const r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      const j = await r.json();
      if (j.error) {
        const e = Object.assign(new Error(j.error.message || 'rpc'), { code: j.error.code, data: j.error.data });
        if (j.error.data || /revert/i.test(j.error.message ?? '')) throw e; // galat kontrak: jangan coba RPC lain
        akhir = e;
        continue;
      }
      return j.result;
    } catch (e) {
      if (e.data || /revert/i.test(e.message ?? '')) throw e;
      akhir = e;
    }
  }
  throw akhir ?? new Error('rpc');
}

/** data revert dari galat wallet / RPC (bentuknya berbeda-beda antar wallet) */
function dataRevert(e) {
  const cari = [e?.data, e?.data?.data, e?.error?.data, e?.data?.originalError?.data, e?.info?.error?.data, e?.cause?.data];
  for (const d of cari) if (typeof d === 'string' && /^0x[0-9a-f]{8}/i.test(d)) return d.slice(0, 10).toLowerCase();
  const m = /0x[0-9a-f]{8}/i.exec(String(e?.message ?? ''));
  return m && GALAT[m[0].toLowerCase()] ? m[0].toLowerCase() : null;
}

function pasang(el) {
  const lang = el.dataset.lang === 'id' ? 'id' : 'en';
  const t = T[lang];
  const L = lang === 'id' ? 0 : 1;
  const loc = lang === 'id' ? 'id-ID' : 'en-US';
  const mode = ['member', 'admin'].includes(el.dataset.mode) ? el.dataset.mode : 'publik';
  const kontrak = /^0x[0-9a-fA-F]{40}$/.test(el.dataset.kontrak ?? '') ? el.dataset.kontrak : KONTRAK;
  const st = { prov: null, akun: null, chain: null, harga: 0n, hargaGagal: false, dex: false, penjual: null, stok: null, saldoEth: 0n, koin: 0n, lots: [], tab: 'beli', n: 0n, sibuk: false, simbol: {}, desimal: {}, admin: null, mulai: false };
  const terdengar = new WeakSet();

  const angka = (n) => Number(n).toLocaleString(loc);
  const eth = (wei, maks = 6) => {
    const x = Number(wei) / 1e18;
    return x.toLocaleString(loc, { maximumFractionDigits: x >= 100 ? 2 : x >= 1 ? 4 : maks });
  };
  const ethInput = (wei) => (Number(wei) / 1e18).toLocaleString(loc, { maximumFractionDigits: 6, useGrouping: false });
  const keWei = (s) => {
    const x = String(s ?? '').trim().replace(/\s/g, '');
    if (!x) return 0n;
    const i = Math.max(x.lastIndexOf(','), x.lastIndexOf('.'));
    const bulat = (i >= 0 ? x.slice(0, i) : x).replace(/\D/g, '');
    const pecah = (i >= 0 ? x.slice(i + 1) : '').replace(/\D/g, '').slice(0, 18).padEnd(18, '0');
    return BigInt(bulat || '0') * 10n ** 18n + BigInt(pecah || '0');
  };
  const keN = (s) => { const d = String(s ?? '').replace(/\D/g, '').slice(0, 12); return BigInt(d || '0'); };
  const koinTeks = (koin, jml) => (koin === ETH0 ? `${eth(jml)} ETH` : `${(Number(jml) / 10 ** (st.desimal[koin] ?? 18)).toLocaleString(loc, { maximumFractionDigits: 6 })} ${st.simbol[koin] ?? `${koin.slice(0, 6)}…`}`);

  const ikonEth = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#627eea"/><path fill="#fff" fill-opacity=".6" d="M16.5 4v8.9l7.5 3.3z"/><path fill="#fff" d="M16.5 4 9 16.2l7.5-3.3z"/><path fill="#fff" fill-opacity=".6" d="M16.5 22v6l7.5-10.4z"/><path fill="#fff" d="M16.5 28v-6L9 17.6z"/><path fill="#fff" fill-opacity=".2" d="m16.5 20.6 7.5-4.4-7.5-3.3z"/><path fill="#fff" fill-opacity=".6" d="m9 16.2 7.5 4.4v-7.7z"/></svg>';
  const tokEth = `${ikonEth}<span>ETH</span>`;
  const tokAxto = '<img src="/brand/axto-coin-64.png" alt="" width="26" height="26"><span>AXTO</span>';

  el.classList.add('ksr', 'ksr-siap');
  el.innerHTML = `<div class="ksr-kepala"><h3 class="ksr-judul"><img src="/brand/axto-coin-64.png" alt="" width="30" height="30">${esc(t.judul)}</h3><span class="ksr-jaringan">Base</span></div>
<div class="ksr-tab" role="tablist"><button type="button" role="tab" data-k="tBeli" aria-selected="true">${esc(t.beli)}</button><button type="button" role="tab" data-k="tJual" aria-selected="false">${esc(t.jual)}</button></div>
<div class="ksr-slot"><div class="ksr-ket"><span data-k="lAtas">${esc(t.bayar)}</span><span data-k="iAtas"></span></div><div class="ksr-baris"><input data-k="atas" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0" aria-label="${esc(t.bayar)}"><span class="ksr-token" data-k="kAtas">${tokEth}</span></div><div class="ksr-usd" data-k="uAtas"></div></div>
<button class="ksr-putar" type="button" data-k="putar" aria-label="${esc(t.putar)}" title="${esc(t.putar)}">⇅</button>
<div class="ksr-slot"><div class="ksr-ket"><span data-k="lBawah">${esc(t.terima)}</span><span data-k="iBawah"></span></div><div class="ksr-baris"><input data-k="bawah" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0" aria-label="${esc(t.terima)}"><span class="ksr-token" data-k="kBawah">${tokAxto}</span></div><div class="ksr-usd" data-k="uBawah"></div></div>
<div class="ksr-cepat" data-k="cepat"></div>
<div class="ksr-kurs"><span class="ksr-live" data-k="kurs">${esc(t.memuat)}</span><span data-k="stok"></span></div>
<dl class="ksr-rinci" data-k="rinci"></dl>
<button class="ksr-aksi" type="button" data-k="aksi">${esc(t.sambung)}</button>
<div class="ksr-dompet" data-k="dompet" hidden></div>
<p class="ksr-status" data-k="status" role="status" aria-live="polite"></p>
<div class="ksr-akun" data-k="akun" hidden></div>
<div data-k="struk"></div>
<div class="ksr-lot" data-k="lot" hidden></div>
<div data-k="admin"></div>
<p class="ksr-catatan">${esc(t.catatan)}</p>`;
  const $ = (k) => el.querySelector(`[data-k="${k}"]`);
  const status = (teks, kelas = '') => { const s = $('status'); s.textContent = teks; s.className = `ksr-status${kelas ? ` ${kelas}` : ''}`; };

  // ───────────────────────── baca rantai ─────────────────────────
  const diBase = () => st.prov && st.chain === BASE_ID;
  async function panggil(data, ke = kontrak) {
    if (diBase()) {
      try { return await st.prov.request({ method: 'eth_call', params: [{ to: ke, data }, 'latest'] }); } catch (e) { if (dataRevert(e)) throw e; }
    }
    return rpcPublik('eth_call', [{ to: ke, data }, 'latest']);
  }
  async function bacaUmum() {
    const [h, d] = await Promise.allSettled([panggil(S.harga + hAdr(ETH0)), panggil(S.dex)]);
    st.harga = h.status === 'fulfilled' ? kata(h.value, 0) : 0n;
    st.hargaGagal = h.status === 'rejected';
    if (d.status === 'fulfilled') st.dex = kata(d.value, 0) === 1n;
    if (!st.penjual) st.penjual = adrDari(await panggil(S.penjual), 0);
    st.stok = kata(await panggil(S.saldo + hAdr(st.penjual) + h64(1)), 0);
    if (mode === 'admin') {
      const [jl, ti, pe] = await Promise.all([panggil(S.jumlahLot), panggil(S.titipan + hAdr(ETH0)), panggil(S.pendapatan + hAdr(ETH0))]);
      st.admin = { lot: kata(jl, 0), titipan: kata(ti, 0), pendapatan: kata(pe, 0) };
    }
  }
  async function infoToken(koin) {
    if (koin === ETH0 || st.simbol[koin]) return;
    try {
      const [s, d] = await Promise.all([panggil(S.symbol, koin), panggil(S.decimals, koin)]);
      const pj = Number(kata(s, 1));
      const hex = s.slice(2 + 128, 2 + 128 + pj * 2);
      st.simbol[koin] = decodeURIComponent(hex.replace(/(..)/g, '%$1')).replace(/[^\w.-]/g, '').slice(0, 12) || `${koin.slice(0, 6)}…`;
      st.desimal[koin] = Number(kata(d, 0));
    } catch { st.simbol[koin] = `${koin.slice(0, 6)}…`; st.desimal[koin] = 18; }
  }
  async function bacaAkun() {
    if (!st.akun) { st.koin = 0n; st.lots = []; st.saldoEth = 0n; return; }
    const [b, k, lm] = await Promise.all([
      diBase() ? st.prov.request({ method: 'eth_getBalance', params: [st.akun, 'latest'] }) : rpcPublik('eth_getBalance', [st.akun, 'latest']),
      panggil(S.saldo + hAdr(st.akun) + h64(1)),
      panggil(S.lotMilik + hAdr(st.akun)),
    ]);
    st.saldoEth = BigInt(b);
    st.koin = kata(k, 0);
    const n = Number(kata(lm, 1));
    const ids = [];
    for (let i = Math.max(0, n - 60); i < n; i += 1) ids.push(kata(lm, 2 + i));
    const lots = await Promise.all(ids.map(async (id) => { const l = await panggil(S.lot + h64(id)); return { id, koin: adrDari(l, 1), sisa: kata(l, 2), titipan: kata(l, 3) }; }));
    st.lots = lots.filter((l) => l.sisa > 0n);
    await Promise.all([...new Set(st.lots.map((l) => l.koin))].map(infoToken));
  }
  const bisaDijual = () => st.lots.reduce((a, l) => a + l.sisa, 0n);
  function rencanaJual(n) {
    // lot dengan pengembalian per koin tertinggi lebih dulu (paling menguntungkan bagi penjual kembali)
    const urut = [...st.lots].sort((a, b) => { const x = a.titipan * b.sisa; const y = b.titipan * a.sisa; return x > y ? -1 : x < y ? 1 : 0; });
    const langkah = [];
    let sisa = n;
    for (const l of urut) {
      if (sisa <= 0n) break;
      const ambil = sisa < l.sisa ? sisa : l.sisa;
      langkah.push({ id: l.id, koin: l.koin, ambil, terima: ambil === l.sisa ? l.titipan : (l.titipan * ambil) / l.sisa });
      sisa -= ambil;
    }
    const perKoin = {};
    for (const s of langkah) perKoin[s.koin] = (perKoin[s.koin] ?? 0n) + s.terima;
    return { langkah, perKoin, kurang: sisa };
  }

  // ───────────────────────── tampilan ─────────────────────────
  const tabSekarang = () => (st.dex ? 'tebus' : st.tab);
  function aturTab() {
    const tab = tabSekarang();
    $('tBeli').textContent = st.dex ? t.tebus : t.beli;
    $('tJual').hidden = st.dex;
    $('tBeli').setAttribute('aria-selected', String(tab !== 'jual'));
    $('tJual').setAttribute('aria-selected', String(tab === 'jual'));
    el.querySelector('.ksr-tab').style.gridTemplateColumns = st.dex ? '1fr' : '';
    const atas = $('atas');
    const bawah = $('bawah');
    if (tab === 'beli') {
      $('lAtas').textContent = t.bayar; $('lBawah').textContent = t.terima;
      $('kAtas').innerHTML = tokEth; $('kBawah').innerHTML = tokAxto;
      atas.inputMode = 'decimal'; bawah.inputMode = 'numeric'; bawah.readOnly = false; atas.readOnly = false;
    } else {
      $('lAtas').textContent = t.anda_jual; $('lBawah').textContent = t.terima;
      $('kAtas').innerHTML = tokAxto;
      $('kBawah').innerHTML = tab === 'tebus' ? '<img src="/brand/axto-coin-64.png" alt="" width="26" height="26"><span>AXTO·20</span>' : tokEth;
      atas.inputMode = 'numeric'; bawah.readOnly = true; atas.readOnly = false;
    }
    atas.setAttribute('aria-label', $('lAtas').textContent);
    bawah.setAttribute('aria-label', $('lBawah').textContent);
    const cepat = tab === 'beli' ? [['1', 1n], ['10', 10n], ['100', 100n], [angka(1000), 1000n]] : [['25%', 25n], ['50%', 50n], [t.maks, 100n]];
    $('cepat').innerHTML = cepat.map(([lbl, v]) => `<button type="button" data-v="${v}">${esc(lbl)}</button>`).join('');
    $('cepat').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const v = BigInt(b.dataset.v);
        if (tabSekarang() === 'beli') st.n = v;
        else { const maks = tabSekarang() === 'tebus' ? st.koin : bisaDijual(); st.n = v === 100n ? maks : (maks * v) / 100n; }
        isiDariN();
      };
    });
  }
  function isiDariN() {
    const tab = tabSekarang();
    if (tab === 'beli') {
      $('bawah').value = st.n > 0n ? String(st.n) : '';
      $('atas').value = st.n > 0n && st.harga > 0n ? ethInput(st.harga * st.n) : '';
    } else {
      $('atas').value = st.n > 0n ? String(st.n) : '';
    }
    perbarui();
  }
  function perbarui() {
    const tab = tabSekarang();
    // kurs & stok
    $('kurs').textContent = st.harga > 0n ? `${t.kurs(eth(st.harga))} · ${t.usd}` : st.hargaGagal ? t.hargaGagal : t.memuat;
    $('stok').textContent = st.stok !== null ? t.stok(angka(st.stok)) : '';
    // info saldo di sudut slot
    if (tab === 'beli') {
      $('iAtas').innerHTML = st.akun ? `${esc(t.saldo)}: ${esc(eth(st.saldoEth, 5))}` : '';
      $('iBawah').textContent = st.akun ? `${t.koinAnda}: ${angka(st.koin)}` : '';
    } else {
      const maks = tab === 'tebus' ? st.koin : bisaDijual();
      $('iAtas').innerHTML = st.akun ? `${esc(tab === 'tebus' ? t.koinAnda : t.bisaJual)}: ${esc(angka(maks))} <button type="button" data-k="maks">${esc(t.maks)}</button>` : '';
      const m = $('maks');
      if (m) m.onclick = () => { st.n = maks; isiDariN(); };
      $('iBawah').textContent = '';
    }
    // slot bawah (jual/tebus) & rincian
    const rinci = [];
    let aksi = { teks: t.sambung, aktif: true, kerja: sambung };
    const usd = (n) => `≈ $${(Number(n) * 10).toLocaleString(loc, { maximumFractionDigits: 2 })}`;
    if (tab === 'beli') {
      const total = (st.harga * st.n * 101n + 99n) / 100n;
      $('uAtas').textContent = st.n > 0n ? usd(st.n) : '';
      $('uBawah').textContent = '';
      if (st.n > 0n && st.harga > 0n) rinci.push([t.rTotal, `${eth(total)} ETH`], ['', t.rCadangan], [t.rJual, t.rJualV], [t.rGas, t.rGasV]);
      if (st.akun && diBase()) {
        if (st.hargaGagal || st.harga === 0n) aksi = { teks: t.hargaBelum, aktif: false };
        else if (st.n === 0n) aksi = { teks: t.isi, aktif: false };
        else if (st.stok !== null && st.n > st.stok) aksi = { teks: t.stokKurang, aktif: false };
        else if (total > st.saldoEth) aksi = { teks: t.kurang, aktif: false };
        else aksi = { teks: t.beliN(angka(st.n)), aktif: true, kerja: () => beli(st.n, total) };
      }
    } else if (tab === 'jual') {
      const r = rencanaJual(st.n);
      const teksTerima = Object.entries(r.perKoin).map(([k, v]) => koinTeks(k, v)).join(' + ');
      const hanyaEth = Object.keys(r.perKoin).every((k) => k === ETH0);
      $('bawah').value = st.n > 0n && r.kurang === 0n ? (hanyaEth ? ethInput(r.perKoin[ETH0] ?? 0n) : teksTerima) : '';
      $('uAtas').textContent = '';
      $('uBawah').textContent = st.n > 0n && r.kurang === 0n ? t.rJualV : '';
      if (st.n > 0n && r.kurang === 0n) {
        rinci.push([t.rDari, r.langkah.map((s) => `#${s.id}`).join(', ')], [t.rTx, String(r.langkah.length)], [t.rTerima, teksTerima], [t.rGas, t.rGasV]);
      }
      if (st.akun && diBase()) {
        if (!st.lots.length) aksi = { teks: t.tanpaLot, aktif: false };
        else if (st.n === 0n) aksi = { teks: t.isi, aktif: false };
        else if (r.kurang > 0n) aksi = { teks: t.melebihi, aktif: false };
        else aksi = { teks: t.jualN(angka(st.n), r.langkah.length), aktif: true, kerja: () => jual(r) };
      }
    } else {
      $('bawah').value = st.n > 0n ? String(st.n) : '';
      $('uAtas').textContent = '';
      $('uBawah').textContent = '';
      if (st.n > 0n) rinci.push([t.rTebus, t.rTebusV], [t.rGas, t.rGasV]);
      if (st.akun && diBase()) {
        if (st.n === 0n) aksi = { teks: t.isi, aktif: false };
        else if (st.n > st.koin) aksi = { teks: t.melebihi, aktif: false };
        else aksi = { teks: t.tebusN(angka(st.n)), aktif: true, kerja: () => tebus(st.n) };
      }
    }
    if (st.akun && !diBase()) aksi = { teks: t.keBase, aktif: true, kerja: () => keBase().then(segarkan) };
    if (st.sibuk) aksi = { teks: t.proses, aktif: false };
    $('rinci').innerHTML = rinci.map(([a, b]) => (a ? `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>` : `<div><dt></dt><dd style="font-weight:400;color:var(--k-muted)">${esc(b)}</dd></div>`)).join('');
    $('rinci').hidden = !rinci.length;
    const tombol = $('aksi');
    tombol.textContent = aksi.teks;
    tombol.disabled = !aksi.aktif;
    tombol.onclick = aksi.kerja ? () => aksi.kerja().catch((e) => galat(e)) : null;
    // akun
    if (st.akun) {
      $('akun').hidden = false;
      $('akun').innerHTML = `<span>${esc(t.tersambung)}: <code>${esc(`${st.akun.slice(0, 6)}…${st.akun.slice(-4)}`)}</code></span>${daftarWallet.length > 1 ? `<button type="button" data-k="ganti">${esc(t.putus)}</button>` : ''}`;
      const g = $('ganti');
      if (g) g.onclick = () => pilihWallet();
    } else $('akun').hidden = true;
    // pembelian (lot)
    const belum = st.koin - bisaDijual();
    if (st.akun && (st.lots.length || belum > 0n) && !st.dex) {
      $('lot').hidden = false;
      $('lot').innerHTML = `<h3>${esc(t.pembelian)}</h3><ul>${st.lots.slice().reverse().map((l) => { const [a, b] = t.lotBaris(String(l.id), angka(l.sisa), koinTeks(l.koin, l.titipan)); return `<li><span>${esc(a)}</span><span>${esc(b)}</span></li>`; }).join('')}</ul>${belum > 0n ? `<p class="ksr-catatan">${esc(t.belumCatat(angka(belum)))}</p>` : ''}`;
    } else $('lot').hidden = true;
    if (st.dex && !$('status').textContent) status(t.dexTeks);
    if (mode === 'admin') panelAdmin();
  }
  function panelAdmin() {
    const a = st.admin;
    $('admin').innerHTML = `<div class="ksr-admin">${[[t.aStok, st.stok !== null ? `${angka(st.stok)} AXTO` : '…'], [t.aLot, a ? angka(a.lot) : '…'], [t.aTitipan, a ? `${eth(a.titipan)} ETH` : '…'], [t.aPend, a ? `${eth(a.pendapatan)} ETH` : '…'], [t.aDex, st.dex ? t.ya : t.tidak], [t.aHarga, st.harga > 0n ? `${eth(st.harga)} ETH` : '…']].map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>
<div class="ksr-admin-aksi"><button class="btn gold" type="button" data-k="kirimPend"${a && a.pendapatan > 0n && st.akun && diBase() && !st.sibuk ? '' : ' disabled'}>${esc(t.aKirim)}</button><a class="btn ghost" href="https://basescan.org/address/${kontrak}#code" target="_blank" rel="noopener">${esc(t.aKode)}</a></div>`;
    const b = $('kirimPend');
    if (b) b.onclick = () => kirimPendapatan().catch((e) => galat(e));
  }

  // ───────────────────────── wallet ─────────────────────────
  function semuaWallet() {
    if (daftarWallet.length) return daftarWallet;
    return window.ethereum ? [{ info: { name: 'Wallet', uuid: 'injected' }, provider: window.ethereum }] : [];
  }
  function tautanAplikasi() {
    const hal = location.href.split('#')[0];
    const tanpa = hal.replace(/^https?:\/\//, '');
    const box = $('dompet');
    box.hidden = false;
    box.innerHTML = `<p class="ksr-catatan" style="grid-column:1/-1;margin:0">${esc(t.tanpaDompet)}</p>
<a href="https://metamask.app.link/dapp/${esc(tanpa)}" rel="noopener">MetaMask</a><a href="https://link.trustwallet.com/open_url?coin_id=8453&amp;url=${encodeURIComponent(hal)}" rel="noopener">Trust Wallet</a><a href="https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(hal)}" rel="noopener">Coinbase Wallet</a>`;
  }
  function pilihWallet() {
    const ws = semuaWallet();
    const box = $('dompet');
    box.hidden = false;
    box.innerHTML = `<p class="ksr-catatan" style="grid-column:1/-1;margin:0">${esc(t.pilihDompet)}</p>${ws.map((w, i) => `<button type="button" data-w="${i}">${w.info?.icon && /^data:image\//.test(w.info.icon) ? `<img src="${esc(w.info.icon)}" alt="" width="20" height="20" style="margin-right:8px">` : ''}${esc(w.info?.name ?? 'Wallet')}</button>`).join('')}`;
    box.querySelectorAll('[data-w]').forEach((b) => {
      b.onclick = () => { box.hidden = true; pakai(ws[Number(b.dataset.w)].provider, true).catch((e) => galat(e)); };
    });
  }
  async function sambung() {
    const ws = semuaWallet();
    if (!ws.length) { tautanAplikasi(); return; }
    if (ws.length > 1) { pilihWallet(); return; }
    await pakai(ws[0].provider, true);
  }
  async function pakai(prov, minta) {
    st.prov = prov;
    const akun = await prov.request({ method: minta ? 'eth_requestAccounts' : 'eth_accounts' });
    st.akun = akun?.[0] ? String(akun[0]).toLowerCase() : null;
    st.chain = String(await prov.request({ method: 'eth_chainId' })).toLowerCase();
    if (!terdengar.has(prov) && typeof prov.on === 'function') {
      terdengar.add(prov);
      prov.on('accountsChanged', (a) => { if (st.prov !== prov) return; st.akun = a?.[0] ? String(a[0]).toLowerCase() : null; segarkan(); });
      prov.on('chainChanged', (c) => { if (st.prov !== prov) return; st.chain = String(c).toLowerCase(); segarkan(); });
    }
    if (st.akun && st.chain !== BASE_ID && minta) await keBase().catch(() => {});
    $('dompet').hidden = true;
    await segarkan();
  }
  async function keBase() {
    try {
      await st.prov.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_ID }] });
    } catch (e) {
      if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
      await st.prov.request({ method: 'wallet_addEthereumChain', params: [{ chainId: BASE_ID, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }] });
    }
    st.chain = String(await st.prov.request({ method: 'eth_chainId' })).toLowerCase();
  }

  // ───────────────────────── transaksi ─────────────────────────
  function galat(e) {
    st.sibuk = false;
    if (e?.code === 4001 || e?.code === 'ACTION_REJECTED' || /user (rejected|denied)/i.test(e?.message ?? '')) status(t.batal, 'bad');
    else {
      const sel = dataRevert(e);
      status(t.gagal + (sel && GALAT[sel] ? GALAT[sel][L] : String(e?.message ?? e).replace(/\s+/g, ' ').slice(0, 160)), 'bad');
    }
    perbarui();
    // sebagian transaksi (mis. jual kembali beberapa lot) mungkin sudah masuk: baca ulang rantai
    if (st.akun) segarkan();
  }
  async function kirimTx(data, nilai = 0n, ke = 1, dari = 1) {
    const tx = { from: st.akun, to: kontrak, data, value: `0x${nilai.toString(16)}` };
    // simulasi dulu: galat kontrak tampil jelas sebelum wallet terbuka
    try { await panggilTx(tx); } catch (e) { if (dataRevert(e)) throw e; }
    status(dari > 1 ? t.konfirmasiKe(ke, dari) : t.konfirmasi);
    const hash = await st.prov.request({ method: 'eth_sendTransaction', params: [tx] });
    status(t.tunggu);
    for (let i = 0; i < 240; i += 1) {
      await tidur(i < 10 ? 1000 : 2000);
      let rc = null;
      try { rc = await st.prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }); } catch { rc = await rpcPublik('eth_getTransactionReceipt', [hash]).catch(() => null); }
      if (rc) {
        if (rc.status !== '0x1') throw new Error(t.gagalRantai);
        return { hash, rc };
      }
    }
    return { hash, rc: null };
  }
  async function panggilTx(tx) {
    if (diBase()) return st.prov.request({ method: 'eth_call', params: [tx, 'latest'] });
    return rpcPublik('eth_call', [tx, 'latest']);
  }
  const logDari = (rc, topik) => (rc?.logs ?? []).filter((l) => l.address?.toLowerCase() === kontrak.toLowerCase() && l.topics?.[0] === topik);
  function cetakStruk(jenis, hash, baris) {
    $('struk').innerHTML = `<div class="ksr-struk" role="region" aria-label="${esc(t.struk)}"><h4>AXTO COIN</h4><div class="sub">${esc(t.kasir)} · axto.io</div><div class="gr"></div>
${baris.map(([a, b, total]) => `<div class="bar${total ? ' total' : ''}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')}<div class="gr"></div>
<div class="bar"><span>${esc(t.noTx)}</span><span><a href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(`${hash.slice(0, 10)}…${hash.slice(-6)}`)}</a></span></div>
<div class="bar"><span>${esc(t.waktu)}</span><span>${esc(new Date().toLocaleString(loc))}</span></div>
<div class="tengah"><span class="cap">${esc(jenis === 'beli' ? t.lunas : t.selesai)}</span></div><div class="tengah sub" style="margin:8px 0 0">${esc(t.terimaKasih)}</div></div>`;
  }
  async function beli(n, total) {
    st.sibuk = true; perbarui(); $('struk').innerHTML = '';
    const { hash, rc } = await kirimTx(S.beli + h64(n), total);
    const ev = logDari(rc, TOPIK_BELI)[0];
    const lotId = ev ? BigInt(ev.topics[1]) : null;
    const dibayar = ev ? kata(ev.data, 1) : st.harga * n;
    cetakStruk('beli', hash, [[t.jumlah, `${angka(n)} AXTO`], [t.dibayar, `${eth(dibayar)} ETH`, true], ...(lotId !== null ? [[t.lot, `#${lotId}`]] : [])]);
    st.sibuk = false; st.n = 0n;
    status(t.berhasil, 'ok');
    isiDariN();
    await segarkan(); isiDariN();
  }
  async function jual(r) {
    st.sibuk = true; perbarui(); $('struk').innerHTML = '';
    const perKoin = {};
    let jumlah = 0n;
    let hashAkhir = '';
    for (let i = 0; i < r.langkah.length; i += 1) {
      const s = r.langkah[i];
      const { hash, rc } = await kirimTx(S.jual + h64(s.id) + h64(s.ambil), 0n, i + 1, r.langkah.length);
      const ev = logDari(rc, TOPIK_JUAL)[0];
      perKoin[s.koin] = (perKoin[s.koin] ?? 0n) + (ev ? kata(ev.data, 1) : s.terima);
      jumlah += s.ambil;
      hashAkhir = hash;
    }
    cetakStruk('jual', hashAkhir, [[t.jumlah, `${angka(jumlah)} AXTO`], [t.diterima, Object.entries(perKoin).map(([k, v]) => koinTeks(k, v)).join(' + '), true], [t.rDari, r.langkah.map((s) => `#${s.id}`).join(', ')]]);
    st.sibuk = false; st.n = 0n;
    status(t.berhasil, 'ok');
    isiDariN();
    await segarkan(); isiDariN();
  }
  async function tebus(n) {
    st.sibuk = true; perbarui(); $('struk').innerHTML = '';
    const { hash } = await kirimTx(S.tebus + h64(n));
    cetakStruk('tebus', hash, [[t.jumlah, `${angka(n)} AXTO`], [t.rTebus, t.rTebusV, true]]);
    st.sibuk = false; st.n = 0n;
    status(t.berhasil, 'ok');
    isiDariN();
    await segarkan(); isiDariN();
  }
  async function kirimPendapatan() {
    st.sibuk = true; perbarui();
    const { hash } = await kirimTx(S.kirimPendapatan + hAdr(ETH0));
    st.sibuk = false;
    status(`${t.berhasil} ${hash.slice(0, 10)}…`, 'ok');
    await segarkan();
  }

  // ───────────────────────── masukan & siklus ─────────────────────────
  $('atas').addEventListener('input', () => {
    const tab = tabSekarang();
    if (tab === 'beli') {
      const wei = keWei($('atas').value);
      st.n = st.harga > 0n ? wei / st.harga : 0n;
      $('bawah').value = st.n > 0n ? String(st.n) : '';
    } else {
      st.n = keN($('atas').value);
      if ($('atas').value && String(st.n) !== $('atas').value) $('atas').value = st.n > 0n ? String(st.n) : '';
    }
    perbarui();
  });
  $('bawah').addEventListener('input', () => {
    if (tabSekarang() !== 'beli') return;
    st.n = keN($('bawah').value);
    $('bawah').value = st.n > 0n ? String(st.n) : '';
    $('atas').value = st.n > 0n && st.harga > 0n ? ethInput(st.harga * st.n) : '';
    perbarui();
  });
  const keTab = (tab) => { if (st.dex || st.sibuk) return; st.tab = tab; st.n = 0n; $('atas').value = ''; $('bawah').value = ''; $('struk').innerHTML = ''; status(''); aturTab(); perbarui(); };
  $('tBeli').onclick = () => keTab('beli');
  $('tJual').onclick = () => keTab('jual');
  $('putar').onclick = () => keTab(st.tab === 'beli' ? 'jual' : 'beli');

  async function segarkan() {
    try { await bacaUmum(); } catch { /* RPC sibuk: coba lagi di putaran berikutnya */ }
    try { await bacaAkun(); } catch { /* idem */ }
    aturTab();
    perbarui();
  }
  async function mulai() {
    if (st.mulai) return;
    st.mulai = true;
    await segarkan();
    // wallet yang sudah pernah tersambung → tampil langsung tanpa membuka jendela wallet
    const ws = semuaWallet();
    if (ws.length === 1) pakai(ws[0].provider, false).catch(() => {});
    setInterval(() => { if (!document.hidden && !st.sibuk) segarkan(); }, 30_000);
  }
  aturTab();
  perbarui();
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); mulai(); } }, { rootMargin: '300px' });
    io.observe(el);
  } else mulai();
  el.addEventListener('pointerdown', mulai, { once: true });
  el.addEventListener('focusin', mulai, { once: true });
}

document.querySelectorAll('[data-kasir]').forEach((el) => { try { pasang(el); } catch (e) { el.textContent = String(e?.message ?? e); } });
