/**
 * Buy button of the Pavilion of Nine Worlds (bundled into /axto.js). Each world has its own NFT contract on Base with one
 * fixed price; the buyer pays that contract from their own wallet (ETH at the contract's Chainlink price, any surplus sent
 * straight back, or USDC), and the contract mints the work to the buyer in the same transaction. No account, no custody,
 * no quote from this site. Markup: <div class="beli-dunia" data-kontrak="0x…" data-nomor="N" data-lang="id"></div>
 */
import { pilihDompet } from './dompet-klien.mjs';

const BASE_ID = '0x2105';
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://base-mainnet.public.blastapi.io'];
export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const SEL = { ada: 'cf23e1d4', HARGA: '3a24c66c', hargaEth: 'b6212ec2', beli: '17a2403e', beliEth: 'ca74e1ce', allowance: 'dd62ed3e', approve: '095ea7b3' };
export const GALAT = { c7dc0d5a: 'harga-eth', abd0f41d: 'saldo', '73c6ac6e': 'terjual', b378a63a: 'saldo-usdc', fb8f41b2: 'izin-usdc', e450d38c: 'saldo-usdc', '54d0eb85': 'lain' };
const T = {
  id: {
    cek: 'Memeriksa ketersediaan di jaringan Base…', eth: 'Beli dengan ETH', usdc: 'Beli dengan USDC', terjual: 'Terjual — karya ini sudah dimiliki kolektor.',
    hubungkan: 'Menghubungkan wallet…', izin: 'Izinkan kontrak karya ini memakai USDC sebesar harganya, di wallet Anda…', izinKirim: 'Izin USDC terkirim, menunggu jaringan Base…',
    bayar: 'Konfirmasi pembayaran di wallet Anda…', kirim: 'Transaksi terkirim, menunggu konfirmasi jaringan Base…', berhasil: 'Berhasil! Karya ini sudah masuk wallet Anda.',
    lihat: 'Lihat transaksi', batal: 'Dibatalkan di wallet.', saldo: 'Saldo ETH di jaringan Base tidak cukup untuk harga + biaya jaringan.',
    'saldo-usdc': 'Saldo USDC di jaringan Base tidak cukup.', 'izin-usdc': 'Izin USDC belum cukup. Coba lagi.', 'harga-eth': 'Harga ETH belum terbaca. Coba lagi sebentar, atau bayar dengan USDC.',
    gagal: 'Transaksi gagal di jaringan — tidak ada yang dibayar selain biaya jaringan.', lain: 'Belum bisa menyiapkan pembelian. Coba lagi sebentar lagi.', harga: 'Harga',
    rantai: 'Jaringan Base belum terbaca. Coba lagi sebentar lagi.', catatan: 'Dibayar langsung ke kontrak karya ini di jaringan Base. NFT dicetak ke wallet Anda dalam transaksi yang sama.',
  },
  en: {
    cek: 'Checking availability on Base…', eth: 'Buy with ETH', usdc: 'Buy with USDC', terjual: 'Sold — this work belongs to a collector.',
    hubungkan: 'Connecting wallet…', izin: 'Allow this work’s contract to use USDC for its price, in your wallet…', izinKirim: 'USDC allowance sent, waiting for Base…',
    bayar: 'Confirm the payment in your wallet…', kirim: 'Transaction sent, waiting for Base confirmation…', berhasil: 'Done! The work is in your wallet.',
    lihat: 'View transaction', batal: 'Cancelled in the wallet.', saldo: 'Not enough ETH on Base for the price + network fee.',
    'saldo-usdc': 'Not enough USDC on Base.', 'izin-usdc': 'The USDC allowance is not enough yet. Please try again.', 'harga-eth': 'The ETH price could not be read. Try again shortly, or pay with USDC.',
    gagal: 'The transaction failed on-chain — nothing was paid except the network fee.', lain: 'Could not prepare the purchase. Please try again shortly.', harga: 'Price',
    rantai: 'Base could not be read just now. Please try again shortly.', catatan: 'Paid straight to this work’s contract on Base. The NFT is minted to your wallet in the same transaction.',
  },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const kata = (n) => BigInt(n).toString(16).padStart(64, '0');
const kataAlamat = (a) => String(a).toLowerCase().replace(/^0x/, '').padStart(64, '0');
/** calldata of beli(uint256[]) / beliEth(uint256[]) for one number */
export const dataBeliDunia = (nomor, eth) => `0x${eth ? SEL.beliEth : SEL.beli}${kata(32)}${kata(1)}${kata(nomor)}`;
export const dataApprove = (spender, n) => `0x${SEL.approve}${kataAlamat(spender)}${kata(n)}`;
export function jumlah(n, eth) {
  if (eth) return `${(Number(BigInt(n) / 10n ** 12n) / 1e6).toFixed(6).replace(/\.?0+$/, '')} ETH`;
  return `${(Number(BigInt(n)) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} USDC`;
}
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
async function tungguStruk(prov, hash) {
  for (let i = 0; i < 90; i += 1) {
    await tidur(2000);
    const rc = await prov.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
    if (rc?.status === '0x1') return true;
    if (rc?.status === '0x0') return false;
  }
  return null;
}

export function pasangDunia(el) {
  if (el.dataset.siap) return;
  el.dataset.siap = '1';
  const t = T[el.dataset.lang] ?? T.en;
  const { kontrak, nomor } = el.dataset;
  const status = (s, html = false) => { const p = el.querySelector('.beli-status'); if (p) { if (html) p.innerHTML = s; else p.textContent = s; } };
  el.innerHTML = `<p class="kecil beli-status" role="status" aria-live="polite">${esc(t.cek)}</p>`;
  let sibuk = false;
  let HARGA = null;
  const tx = (hash) => `<a class="kecil" href="https://basescan.org/tx/${esc(hash)}" target="_blank" rel="noopener">${esc(t.lihat)} ↗</a>`;

  async function jalan(prov, mata) {
    sibuk = true;
    el.querySelectorAll('[data-mata]').forEach((b) => { b.disabled = true; });
    const eth = mata === 'eth';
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
      let value = '0x0';
      if (eth) {
        const [h] = await rpc([[kontrak, `0x${SEL.hargaEth}`]]);
        if (!h || h === '0x') { status(t['harga-eth']); return; }
        // the contract sends back anything above its price in the same transaction: a 1% margin covers a price tick
        const wei = (BigInt(h) * 101n) / 100n;
        value = `0x${wei.toString(16)}`;
        status(`${t.harga}: ± ${jumlah(BigInt(h), true)} — ${t.bayar}`);
      } else {
        const [izin] = await rpc([[USDC, `0x${SEL.allowance}${kataAlamat(akun)}${kataAlamat(kontrak)}`]]);
        if (!izin || BigInt(izin) < HARGA) {
          status(`${t.harga}: ${jumlah(HARGA, false)} — ${t.izin}`);
          const h = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: USDC, data: dataApprove(kontrak, HARGA) }] });
          status(t.izinKirim);
          if ((await tungguStruk(prov, h)) !== true) { status(`${esc(t.gagal)} ${tx(h)}`, true); return; }
        }
        status(`${t.harga}: ${jumlah(HARGA, false)} — ${t.bayar}`);
      }
      const data = dataBeliDunia(nomor, eth);
      // dry run first, so a refusal shows its reason instead of a failed transaction
      try { await prov.request({ method: 'eth_call', params: [{ from: akun, to: kontrak, data, value }, 'latest'] }); } catch (e) {
        const a = alasanGalat(e);
        if (a === 'terjual') { el.innerHTML = `<p class="kecil beli-status">${esc(t.terjual)}</p>`; return; }
        if (a) { status(t[a] ?? t.lain); return; }
      }
      const hash = await prov.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: kontrak, data, value }] });
      status(t.kirim);
      const ok = await tungguStruk(prov, hash);
      status(ok === true ? `${esc(t.berhasil)} ${tx(hash)}` : `${esc(ok === false ? t.gagal : t.kirim)} ${tx(hash)}`, true);
    } catch (e) {
      status(e?.code === 4001 || e?.code === 'ACTION_REJECTED' ? t.batal : t[alasanGalat(e)] ?? t.lain);
    } finally {
      sibuk = false;
      el.querySelectorAll('[data-mata]').forEach((b) => { b.disabled = false; });
    }
  }

  rpc([[kontrak, `0x${SEL.ada}${kata(nomor)}`], [kontrak, `0x${SEL.HARGA}`]]).then(([ada, harga]) => {
    if (ada == null || !harga || harga === '0x') { status(t.rantai); return; }
    if (BigInt(ada) === 1n) { el.innerHTML = `<p class="kecil beli-status">${esc(t.terjual)}</p>`; return; }
    HARGA = BigInt(harga);
    el.innerHTML = `<div class="beli-kas-tombol"><button type="button" class="tombol isi" data-mata="eth">${esc(t.eth)}</button><button type="button" class="tombol" data-mata="usdc">${esc(t.usdc)}</button></div>
<p class="kecil redup">${esc(t.catatan)}</p><p class="kecil beli-status" role="status" aria-live="polite"></p>`;
    el.querySelectorAll('[data-mata]').forEach((b) => b.addEventListener('click', async () => {
      if (sibuk) return;
      let prov;
      try { prov = await pilihDompet(el.dataset.lang); } catch { return; }
      jalan(prov, b.dataset.mata);
    }));
  });
}

export function pasangSemuaDunia(akar = document) {
  akar.querySelectorAll('.beli-dunia').forEach(pasangDunia);
}
