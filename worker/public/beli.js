/**
 * Tombol „Beli di axto.io“ (pemilik, 2 Des 2026: „gimana cara belinya“ · „seluruh NFT … di jual di axto.io“).
 * Untuk NFT AXTO yang dilisting di OpenSea: worker menyiapkan transaksi Seaport dari listing resmi (/api/beli/os), pembeli
 * menandatangani & membayar sendiri di wallet-nya di jaringan Base, NFT langsung masuk wallet pembeli. Tanpa akun axto.io,
 * tanpa kustodi, tanpa penyimpanan.
 * Pakai: <div class="beli-os" data-kontrak="0x…" data-id="123" data-lang="id"></div>
 */
const BASE_ID = '0x2105';
const T = {
  id: {
    beli: 'Beli sekarang di axto.io', hubungkan: 'Menghubungkan wallet…', siapkan: 'Menyiapkan pesanan dari listing…',
    tanda: 'Konfirmasi pembayaran di wallet Anda…', kirim: 'Transaksi terkirim, menunggu konfirmasi jaringan Base…',
    berhasil: 'Berhasil! NFT sudah masuk wallet Anda.', lihat: 'Lihat transaksi', batal: 'Dibatalkan di wallet.',
    saldo: 'Saldo ETH di jaringan Base tidak cukup untuk harga + gas.', gagal: 'Transaksi gagal di rantai — tidak ada yang dibayar selain gas.',
    tanpaDompet: 'Buka halaman ini di aplikasi wallet untuk membeli:', pilih: 'Pilih wallet:', harga: 'Harga',
    'belum-dilisting': 'Karya ini belum dilisting — sedang disiapkan wallet toko. Coba lagi nanti atau pilih karya lain.',
    'belum-terbaca': 'Karya ini belum terbaca OpenSea — sedang disiapkan. Coba lagi nanti atau pilih karya lain.',
    lain: 'Belum bisa menyiapkan pesanan. Coba lagi sebentar lagi.', terlalu: 'Terlalu sering — tunggu sebentar.',
  },
  en: {
    beli: 'Buy now on axto.io', hubungkan: 'Connecting wallet…', siapkan: 'Preparing the order from the listing…',
    tanda: 'Confirm the payment in your wallet…', kirim: 'Transaction sent, waiting for Base confirmation…',
    berhasil: 'Done! The NFT is in your wallet.', lihat: 'View transaction', batal: 'Cancelled in the wallet.',
    saldo: 'Not enough ETH on Base for the price + gas.', gagal: 'The transaction failed on-chain — nothing was paid except gas.',
    tanpaDompet: 'Open this page in a wallet app to buy:', pilih: 'Choose a wallet:', harga: 'Price',
    'belum-dilisting': 'This work is not listed yet — the store wallet is preparing it. Try again later or pick another work.',
    'belum-terbaca': 'This work is not indexed by OpenSea yet — being prepared. Try again later or pick another work.',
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

function pasang(el) {
  const t = T[el.dataset.lang] ?? T.en;
  el.innerHTML = `<button type="button" class="btn gold big">${esc(t.beli)}</button><p class="meta beli-status" role="status" aria-live="polite"></p><div class="beli-pilih" hidden></div>`;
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
      status(`${t.harga}: ${eth(j.tx.value)} — ${t.tanda}`);
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: j.tx.to, data: j.tx.data, value: j.tx.value }] });
      status(t.kirim);
      for (let i = 0; i < 90; i += 1) {
        await tidur(2000);
        const rc = await prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
        if (rc?.status === '0x1') { status(`${esc(t.berhasil)} <a class="link" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true); tombol.hidden = true; return; }
        if (rc?.status === '0x0') { status(`${esc(t.gagal)} <a class="link" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true); return; }
      }
      status(`${esc(t.kirim)} <a class="link" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`, true);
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
      pilihBox.innerHTML = `<p class="meta">${esc(t.tanpaDompet)}</p><p><a class="btn ghost" href="https://metamask.app.link/dapp/${esc(hal.replace(/^https?:\/\//, ''))}" rel="noopener">MetaMask</a> <a class="btn ghost" href="https://link.trustwallet.com/open_url?coin_id=8453&amp;url=${encodeURIComponent(hal)}" rel="noopener">Trust Wallet</a> <a class="btn ghost" href="https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(hal)}" rel="noopener">Coinbase Wallet</a></p>`;
      return;
    }
    if (ws.length === 1) { jalan(ws[0].provider); return; }
    pilihBox.hidden = false;
    pilihBox.innerHTML = `<p class="meta">${esc(t.pilih)}</p><p>${ws.map((w, i) => `<button type="button" class="btn ghost" data-w="${i}">${esc(w.info?.name ?? 'Wallet')}</button>`).join(' ')}</p>`;
    pilihBox.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { pilihBox.hidden = true; jalan(ws[Number(b.dataset.w)].provider); }; });
  });
}
document.querySelectorAll('.beli-os[data-kontrak][data-id]').forEach(pasang);
