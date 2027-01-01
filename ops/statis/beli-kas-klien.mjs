/**
 * "Buy on axto.io" for Kas works (bundled into /axto.js; owner, 22 Dec 2026: „Pastiin semua bisa di beli dari platform
 * axto.io dan axto.my.id, tombol belinya langsung muncul“). The site signs a price quote (/api/kas/kutipan); the buyer pays
 * the Kas contract from their own wallet on Base, in ETH or USDC, and the Kas mints the work straight to the buyer's wallet.
 * No account, no custody: the money goes from the buyer to the two final wallets in the same transaction.
 * Markup: <div class="beli-kas" data-karya="salon/<hall>/<n>" data-kas="0x…" data-galeri="0x…" data-nomor="N" data-lang="id"></div>;
 * an edition work (Hadith volume, Instrument style) adds data-edisi="<editions>" and names its last edition in data-nomor:
 * the site quotes the lowest edition still free, and the work is sold out once its last edition exists.
 */
import { pilihDompet } from './dompet-klien.mjs';

const BASE_ID = '0x2105';
// free public Base nodes that answer a browser (CORS); tried in turn
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://base-mainnet.public.blastapi.io'];
export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const SEL = { beli: 'e238f58d', ada: 'cf23e1d4', galeri: 'a0535b6c', MUSEUM: '422fdbea', ownerOf: '6352211e', allowance: 'dd62ed3e', approve: '095ea7b3' };
/** the Kas's errors (and the token's) as plain reasons */
export const GALAT = {
  '7010dc4c': 'kutipan', '32486e6c': 'kedaluwarsa', '5669b2c4': 'kutipan', '3edc92ab': 'terjual', '2e8603e5': 'kutipan',
  '047577db': 'belum-buka', '35ffd830': 'jeda', '4b69d97b': 'kutipan', '2ad07165': 'kutipan', fb8f41b2: 'izin-usdc', e450d38c: 'saldo-usdc',
};
const T = {
  id: {
    cek: 'Memeriksa ketersediaan di jaringan Base…', eth: 'Beli dengan ETH', usdc: 'Beli dengan USDC', voucher: 'Punya kode voucher?', kode: 'Kode voucher',
    terjual: 'Terjual — karya ini sudah dimiliki kolektor.', 'belum-buka': 'Pembelian karya ini dibuka sebentar lagi.', jeda: 'Kas sedang beristirahat sejenak. Coba lagi nanti.',
    hubungkan: 'Menghubungkan wallet…', siapkan: 'Menyiapkan kutipan harga…', izin: 'Izinkan Kas memakai USDC sebesar harga ini, di wallet Anda…',
    izinKirim: 'Izin USDC terkirim, menunggu jaringan Base…', bayar: 'Konfirmasi pembayaran di wallet Anda…', kirim: 'Transaksi terkirim, menunggu konfirmasi jaringan Base…',
    berhasil: 'Berhasil! Karya ini sudah masuk wallet Anda.', portal: 'Lihat di Portal Member', lihat: 'Lihat transaksi', batal: 'Dibatalkan di wallet.',
    saldo: 'Saldo ETH di jaringan Base tidak cukup untuk harga + biaya jaringan.', 'saldo-usdc': 'Saldo USDC di jaringan Base tidak cukup.', 'izin-usdc': 'Izin USDC belum cukup. Coba lagi.',
    gagal: 'Transaksi gagal di jaringan — tidak ada yang dibayar selain biaya jaringan.', kutipan: 'Kutipan harga tidak berlaku lagi. Tekan tombol beli sekali lagi.',
    kedaluwarsa: 'Kutipan harga sudah lewat 20 menit. Tekan tombol beli sekali lagi.', voucherSalah: 'Kode voucher tidak berlaku.',
    'kas-tutup': 'Pembelian karya ini dibuka sebentar lagi.', 'harga-eth': 'Harga ETH belum terbaca. Coba lagi sebentar, atau bayar dengan USDC.',
    terlalu: 'Terlalu sering — tunggu sebentar.', lain: 'Belum bisa menyiapkan pembelian. Coba lagi sebentar lagi.', harga: 'Harga',
    catatan: 'Dibayar langsung ke kontrak Kas di jaringan Base. Buyback kembali dalam mata uang yang sama.',
    habis: 'Habis — semua edisi karya ini sudah dimiliki kolektor.', edisiLaku: 'Edisi itu baru saja terjual. Tekan tombol beli sekali lagi untuk edisi berikutnya.',
    edisi: 'Edisi', rantai: 'Jaringan Base belum terbaca. Coba lagi sebentar lagi.',
  },
  en: {
    cek: 'Checking availability on Base…', eth: 'Buy with ETH', usdc: 'Buy with USDC', voucher: 'Have a voucher code?', kode: 'Voucher code',
    terjual: 'Sold — this work belongs to a collector.', 'belum-buka': 'Purchases of this work open shortly.', jeda: 'The Kas is resting for a moment. Please try again later.',
    hubungkan: 'Connecting wallet…', siapkan: 'Preparing the price quote…', izin: 'Allow the Kas to use USDC for this price, in your wallet…',
    izinKirim: 'USDC allowance sent, waiting for Base…', bayar: 'Confirm the payment in your wallet…', kirim: 'Transaction sent, waiting for Base confirmation…',
    berhasil: 'Done! The work is in your wallet.', portal: 'See it in the Member Portal', lihat: 'View transaction', batal: 'Cancelled in the wallet.',
    saldo: 'Not enough ETH on Base for the price + network fee.', 'saldo-usdc': 'Not enough USDC on Base.', 'izin-usdc': 'The USDC allowance is not enough yet. Please try again.',
    gagal: 'The transaction failed on-chain — nothing was paid except the network fee.', kutipan: 'The price quote is no longer valid. Press the buy button once more.',
    kedaluwarsa: 'The price quote is older than 20 minutes. Press the buy button once more.', voucherSalah: 'This voucher code is not valid.',
    'kas-tutup': 'Purchases of this work open shortly.', 'harga-eth': 'The ETH price could not be read. Try again shortly, or pay with USDC.',
    terlalu: 'Too many requests — please wait a moment.', lain: 'Could not prepare the purchase. Please try again shortly.', harga: 'Price',
    catatan: 'Paid straight to the Kas contract on Base. Your buyback returns in the same currency.',
    habis: 'Sold out — every edition of this work belongs to a collector.', edisiLaku: 'That edition has just been sold. Press the buy button once more for the next one.',
    edisi: 'Edition', rantai: 'Base could not be read just now. Please try again shortly.',
  },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const kata = (n) => BigInt(n).toString(16).padStart(64, '0');
const kataAlamat = (a) => String(a).toLowerCase().replace(/^0x/, '').padStart(64, '0');
export const hexWei = (n) => `0x${BigInt(n).toString(16)}`;
export function jumlah(n, eth) {
  if (eth) { const s = (Number(BigInt(n) / 10n ** 12n) / 1e6).toFixed(6).replace(/\.?0+$/, ''); return `${s} ETH`; }
  return `${(Number(BigInt(n)) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} USDC`;
}

/** calldata of Kas.beli(Kutipan, bytes): the quote's ten static fields in place, then the signature */
export function dataBeli(k, tanda) {
  const sig = String(tanda).replace(/^0x/, '');
  const pad = sig.padEnd(Math.ceil(sig.length / 64) * 64, '0');
  return `0x${SEL.beli}${kataAlamat(k.pembeli)}${kataAlamat(k.galeri)}${kata(k.nomor)}${kata(k.harga)}${kata(k.eth ? 1 : 0)}${kata(k.g)}${kata(k.v)}${kata(k.gift ? 1 : 0)}${kata(k.batas)}${kata(k.nonce)}${kata(11 * 32)}${kata(sig.length / 2)}${pad}`;
}
export const dataApprove = (spender, n) => `0x${SEL.approve}${kataAlamat(spender)}${kata(n)}`;

/** the reason inside a revert, from the error data a wallet or node returns */
export function alasanGalat(e) {
  const cari = (x) => { if (!x) return null; if (typeof x === 'string') { const m = x.match(/0x([0-9a-f]{8})/i); return m ? m[1].toLowerCase() : null; } return cari(x.data) || cari(x.originalError) || cari(x.cause) || null; };
  const sel = cari(e?.data) || cari(e?.error) || cari(e?.cause) || cari(String(e?.message || '').match(/0x[0-9a-f]{8}/i)?.[0]);
  return sel ? GALAT[sel] ?? null : null;
}

async function rpc(panggilan) {
  for (const u of RPC) {
    try {
      const body = panggilan.map(([to, data], id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [{ to, data }, 'latest'] }));
      const j = await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) })).json();
      if (!Array.isArray(j)) continue;
      const m = new Map(j.map((x) => [x.id, x.result ?? null]));
      return panggilan.map((_, i) => m.get(i) ?? null);
    } catch { /* next node */ }
  }
  return panggilan.map(() => null);
}

/** 'buka' | 'terjual' | 'habis' | 'belum-buka' | null (unknown) */
export async function keadaan(el) {
  const { kas, galeri, nomor } = el.dataset;
  const [terdaftar, ada, museum] = await rpc([[kas, `0x${SEL.galeri}${kataAlamat(galeri)}`], [galeri, `0x${SEL.ada}${kata(nomor)}`], [kas, `0x${SEL.MUSEUM}`]]);
  if (terdaftar == null || ada == null) return null;
  if (BigInt(terdaftar) !== 1n) return 'belum-buka';
  if (el.dataset.edisi) return BigInt(ada) === 1n ? 'habis' : 'buka';
  if (BigInt(ada) !== 1n) return 'buka';
  // a work bought back by the Kas is held by the museum wallet and can be bought again
  const [pemilik] = await rpc([[galeri, `0x${SEL.ownerOf}${kata(nomor)}`]]);
  return pemilik && museum && pemilik.slice(-40).toLowerCase() === museum.slice(-40).toLowerCase() ? 'buka' : 'terjual';
}

async function tungguStruk(prov, hash) {
  for (let i = 0; i < 90; i += 1) {
    await tidur(2000);
    const rc = await prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
    if (rc?.status === '0x1') return true;
    if (rc?.status === '0x0') return false;
  }
  return null;
}

export function pasang(el) {
  if (el.dataset.siap) return;
  el.dataset.siap = '1';
  const t = T[el.dataset.lang] ?? T.en;
  const status = (s, html = false) => { const p = el.querySelector('.beli-status'); if (p) { if (html) p.innerHTML = s; else p.textContent = s; } };
  el.innerHTML = `<p class="kecil beli-status" role="status" aria-live="polite">${esc(t.cek)}</p>`;
  let sibuk = false;

  const tampil = (k) => {
    if (k === 'terjual' || k === 'habis' || k === 'belum-buka') { el.innerHTML = `<p class="kecil beli-status">${esc(t[k])}</p>`; return; }
    el.innerHTML = `<div class="beli-kas-tombol"><button type="button" class="tombol isi" data-mata="eth">${esc(t.eth)}</button><button type="button" class="tombol" data-mata="usdc">${esc(t.usdc)}</button></div>
<details class="beli-voucher"><summary class="kecil">${esc(t.voucher)}</summary><input type="text" inputmode="text" autocomplete="off" maxlength="32" placeholder="${esc(t.kode)}" aria-label="${esc(t.kode)}"></details>
<p class="kecil redup">${esc(t.catatan)}</p><p class="kecil beli-status" role="status" aria-live="polite"></p>`;
    el.querySelectorAll('[data-mata]').forEach((b) => b.addEventListener('click', async () => {
      if (sibuk) return;
      let prov;
      try { prov = await pilihDompet(el.dataset.lang); } catch { return; }
      jalan(prov, b.dataset.mata);
    }));
  };

  async function jalan(prov, mata) {
    sibuk = true;
    el.querySelectorAll('[data-mata]').forEach((b) => { b.disabled = true; });
    const tx = (hash) => `<a class="kecil" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`;
    try {
      status(t.hubungkan);
      const akun = (await prov.request({ method: 'eth_requestAccounts' }))?.[0];
      if (!akun) throw Object.assign(new Error('tanpa akun'), { code: 4001 });
      if (String(await prov.request({ method: 'eth_chainId' })).toLowerCase() !== BASE_ID) {
        try { await prov.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_ID }] }); } catch (e) {
          if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
          await prov.request({ method: 'wallet_addEthereumChain', params: [{ chainId: BASE_ID, chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }] });
        }
      }
      status(t.siapkan);
      const voucher = el.querySelector('.beli-voucher input')?.value.trim() || undefined;
      const r = await fetch('/api/kas/kutipan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ karya: el.dataset.karya, pembeli: akun, mata, voucher }) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) { if (j.alasan === 'habis') { tampil('habis'); return; } status(r.status === 429 ? t.terlalu : j.alasan === 'voucher' ? t.voucherSalah : t[j.alasan] ?? t.lain); return; }
      const k = j.kutipan, eth = mata === 'eth';
      const harga = `${t.harga}: ${jumlah(j.dibayar, eth)}${j.edisi ? ` · ${t.edisi} ${Number(j.edisi).toLocaleString(el.dataset.lang === 'id' ? 'id-ID' : 'en-US')} / ${Number(j.dari).toLocaleString(el.dataset.lang === 'id' ? 'id-ID' : 'en-US')}` : ''}`;
      if (!eth) {
        // USDC: the Kas draws exactly the price from the buyer, so the wallet first allows that amount
        const [izin] = await rpc([[USDC, `0x${SEL.allowance}${kataAlamat(akun)}${kataAlamat(j.kas)}`]]);
        if (!izin || BigInt(izin) < BigInt(j.dibayar)) {
          status(`${harga} — ${t.izin}`);
          const h = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: USDC, data: dataApprove(j.kas, j.dibayar) }] });
          status(t.izinKirim, false);
          if ((await tungguStruk(prov, h)) !== true) { status(`${esc(t.gagal)} ${tx(h)}`, true); return; }
        }
      }
      const data = dataBeli(k, j.tanda);
      const value = eth ? hexWei(j.dibayar) : '0x0';
      // dry run first, so a refused quote shows its reason instead of a failed transaction
      try { await prov.request({ method: 'eth_call', params: [{ from: akun, to: j.kas, data, value }, 'latest'] }); } catch (e) {
        const a = alasanGalat(e);
        // an edition taken by someone else meanwhile: the next press quotes the next edition
        if (a === 'terjual' && el.dataset.edisi) { status(t.edisiLaku); return; }
        if (a) { status(t[a] ?? t.lain); if (a === 'terjual') tampil('terjual'); return; }
        if (/insufficient funds|exceeds balance/i.test(String(e?.message || ''))) { status(t.saldo); return; }
      }
      status(`${harga} — ${t.bayar}`);
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: j.kas, data, value }] });
      status(t.kirim);
      const ok = await tungguStruk(prov, hash);
      if (ok === true) { el.innerHTML = `<p class="beli-status"><b class="ok">${esc(t.berhasil)}</b> ${tx(hash)}</p><p><a class="tombol" href="/${el.dataset.lang === 'en' ? 'en/' : ''}akun/">${esc(t.portal)}</a></p>`; return; }
      status(`${esc(ok === false ? t.gagal : t.kirim)} ${tx(hash)}`, true);
    } catch (e) {
      const pesan = String(e?.message ?? '');
      if (e?.code === 4001 || /user (rejected|denied)/i.test(pesan)) status(t.batal);
      else if (/insufficient funds|exceeds balance/i.test(pesan)) status(t.saldo);
      else status(t[alasanGalat(e)] ?? t.lain);
    } finally {
      sibuk = false;
      el.querySelectorAll('[data-mata]').forEach((b) => { b.disabled = false; });
    }
  }

  keadaan(el).then((k) => tampil(k ?? 'buka')).catch(() => tampil('buka'));
}
const STATUS = {
  id: { tercetak: 'Tercetak di Base', museum: 'Tercetak di Base · pindah ke kolektor saat dibeli', kolektor: 'Tercetak di Base · milik kolektor', belum: 'Belum dicetak · dicetak saat dibeli, langsung ke wallet pembeli', gagal: 'Jaringan Base belum terbaca — muat ulang halaman' },
  en: { tercetak: 'Minted on Base', museum: 'Minted on Base · passes to the collector when bought', kolektor: 'Minted on Base · held by a collector', belum: 'Not minted yet · minted straight to the buyer’s wallet when bought', gagal: 'Base could not be read — reload the page' },
};

/** the Status line of a one-of-one work, as the chain has it now */
export async function statusRantai(el) {
  const { kas, galeri, nomor, lang } = el.dataset;
  const t = STATUS[lang] ?? STATUS.en;
  const [ada, museum] = await rpc([[galeri, `0x${SEL.ada}${kata(nomor)}`], [kas, `0x${SEL.MUSEUM}`]]);
  if (ada == null) { el.textContent = t.gagal; return; }
  if (ada.length < 66 || BigInt(ada) !== 1n) { el.textContent = t.belum; return; }
  const [pemilik] = await rpc([[galeri, `0x${SEL.ownerOf}${kata(nomor)}`]]);
  if (!pemilik || !museum) { el.textContent = t.tercetak; return; }
  el.textContent = pemilik.slice(-40).toLowerCase() === museum.slice(-40).toLowerCase() ? t.museum : t.kolektor;
}

export const pasangSemuaKas = (r = document) => {
  r.querySelectorAll('.beli-kas[data-karya][data-kas]').forEach(pasang);
  r.querySelectorAll('[data-status-rantai]').forEach((el) => statusRantai(el).catch(() => { el.textContent = (STATUS[el.dataset.lang] ?? STATUS.en).gagal; }));
};
