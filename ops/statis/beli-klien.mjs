/**
 * "Buy on axto.io" for works listed on OpenSea (bundled into /axto.js). The site's function prepares the Seaport
 * transaction from the official listing (/api/beli/os); the buyer signs and pays in their own wallet on Base and the NFT
 * goes straight to the buyer's wallet. No account, no custody, no storage.
 * Markup: <div class="beli-os" data-kontrak="0x…" data-id="123" data-lang="id"></div>
 */
const BASE_ID = '0x2105';
const T = {
  id: {
    beli: 'Beli sekarang di axto.io', hubungkan: 'Menghubungkan wallet…', siapkan: 'Menyiapkan pesanan dari listing…',
    tanda: 'Konfirmasi pembayaran di wallet Anda…', kirim: 'Transaksi terkirim, menunggu konfirmasi jaringan Base…',
    berhasil: 'Berhasil! NFT sudah masuk wallet Anda.', lihat: 'Lihat transaksi', batal: 'Dibatalkan di wallet.',
    saldo: 'Saldo ETH di jaringan Base tidak cukup untuk harga + gas.', gagal: 'Transaksi gagal di rantai — tidak ada yang dibayar selain gas.',
    tanpaDompet: 'Buka halaman ini di aplikasi wallet untuk membeli:', pilih: 'Pilih wallet:', harga: 'Harga', satu: '1 eksemplar',
    'belum-dilisting': 'Listing karya ini baru saja berakhir atau sudah terjual. Silakan pilih karya lain.', 'mata-uang': 'Listing ini dibayar dengan mata uang lain — silakan beli langsung di OpenSea.',
    'belum-terbaca': 'Karya ini sedang diperbarui di OpenSea. Coba lagi sebentar lagi atau pilih karya lain.',
    lain: 'Belum bisa menyiapkan pesanan. Coba lagi sebentar lagi.', terlalu: 'Terlalu sering — tunggu sebentar.',
  },
  en: {
    beli: 'Buy now on axto.io', hubungkan: 'Connecting wallet…', siapkan: 'Preparing the order from the listing…',
    tanda: 'Confirm the payment in your wallet…', kirim: 'Transaction sent, waiting for Base confirmation…',
    berhasil: 'Done! The NFT is in your wallet.', lihat: 'View transaction', batal: 'Cancelled in the wallet.',
    saldo: 'Not enough ETH on Base for the price + gas.', gagal: 'The transaction failed on-chain — nothing was paid except gas.',
    tanpaDompet: 'Open this page in a wallet app to buy:', pilih: 'Choose a wallet:', harga: 'Price', satu: '1 edition',
    'belum-dilisting': 'This listing has just ended or the work was sold. Please choose another work.', 'mata-uang': 'This listing is paid in another currency — please buy it directly on OpenSea.',
    'belum-terbaca': 'This work is being refreshed on OpenSea. Try again shortly or choose another work.',
    lain: 'Could not prepare the order. Please try again shortly.', terlalu: 'Too many requests — please wait a moment.',
  },
};
const wallets = [];
window.addEventListener('eip6963:announceProvider', (e) => {
  const d = e.detail;
  if (d?.provider && !wallets.some((w) => w.info?.uuid === d.info?.uuid)) wallets.push(d);
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
const semua = () => (wallets.length ? wallets : window.ethereum ? [{ info: { name: 'Wallet' }, provider: window.ethereum }] : []);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eth = (hex) => { const v = BigInt(hex || '0x0'); const s = (Number(v / 10n ** 12n) / 1e6).toFixed(6).replace(/\.?0+$/, ''); return `${s} ETH`; };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

export function pasang(el) {
  if (el.dataset.siap) return;
  el.dataset.siap = '1';
  const t = T[el.dataset.lang] ?? T.en;
  el.innerHTML = `<button type="button" class="tombol isi">${esc(t.beli)}</button><p class="kecil beli-status" role="status" aria-live="polite"></p><div class="beli-pilih" hidden></div>`;
  const tombol = el.querySelector('button');
  const status = (s, html = false) => { const p = el.querySelector('.beli-status'); if (html) p.innerHTML = s; else p.textContent = s; };
  const pilihBox = el.querySelector('.beli-pilih');
  let sibuk = false;

  async function jalan(prov) {
    sibuk = true;
    tombol.disabled = true;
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
      const r = await fetch('/api/beli/os', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kontrak: el.dataset.kontrak, id: el.dataset.id, wallet: akun }) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) { status(r.status === 429 ? t.terlalu : t[j.alasan] ?? t.lain); return; }
      status(`${t.harga}: ${eth(j.tx.value)}${j.satuan ? ` (${t.satu})` : ''} — ${t.tanda}`);
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: j.tx.to, data: j.tx.data, value: j.tx.value }] });
      status(t.kirim);
      for (let i = 0; i < 90; i += 1) {
        await tidur(2000);
        const rc = await prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
        if (rc?.status === '0x1') { status(`${esc(t.berhasil)} <a class="kecil" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true); tombol.hidden = true; return; }
        if (rc?.status === '0x0') { status(`${esc(t.gagal)} <a class="kecil" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true); return; }
      }
      status(`${esc(t.kirim)} <a class="kecil" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true);
    } catch (e) {
      const pesan = String(e?.message ?? '');
      if (e?.code === 4001 || /user (rejected|denied)/i.test(pesan)) status(t.batal);
      else if (/insufficient funds|exceeds balance/i.test(pesan)) status(t.saldo);
      else status(t.lain);
    } finally {
      sibuk = false;
      tombol.disabled = false;
    }
  }

  tombol.addEventListener('click', () => {
    if (sibuk) return;
    const ws = semua();
    if (!ws.length) {
      const hal = location.href.split('#')[0];
      pilihBox.hidden = false;
      pilihBox.innerHTML = `<p class="kecil">${esc(t.tanpaDompet)}</p><p><a class="tombol" href="https://metamask.app.link/dapp/${esc(hal.replace(/^https?:\/\//, ''))}" rel="noopener">MetaMask</a> <a class="tombol" href="https://link.trustwallet.com/open_url?coin_id=8453&amp;url=${encodeURIComponent(hal)}" rel="noopener">Trust Wallet</a> <a class="tombol" href="https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(hal)}" rel="noopener">Coinbase Wallet</a></p>`;
      return;
    }
    if (ws.length === 1) { jalan(ws[0].provider); return; }
    pilihBox.hidden = false;
    pilihBox.innerHTML = `<p class="kecil">${esc(t.pilih)}</p><p>${ws.map((w, i) => `<button type="button" class="tombol" data-w="${i}">${esc(w.info?.name ?? 'Wallet')}</button>`).join(' ')}</p>`;
    pilihBox.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { pilihBox.hidden = true; jalan(ws[Number(b.dataset.w)].provider); }; });
  });
}
export const pasangSemua = (r = document) => r.querySelectorAll('.beli-os[data-kontrak][data-id]').forEach(pasang);
