// axto.io/fee — ubah creator fee SEMUA koleksi ke 2,5% selamanya (pemilik, 1 Des 2026: „2,5% aja selamanya“).
// Kontrak koleksi dimiliki wallet pemilik, jadi hanya wallet itu yang bisa menandatangani `setRoyalty(penerima, 250)`.
// Tidak ada kunci di halaman ini: transaksi dibuat dan ditandatangani di wallet pengguna. Wallet lain ditolak kontrak (onlyOwner).
// Bila wallet mendukung panggilan berkelompok (EIP-5792 wallet_sendCalls), semua kontrak cukup satu tanda tangan.
const BASE = '0x2105';
const TARGET_BPS = 250; // pemilik, 1 Des 2026: „2,5% aja selamanya“ (setiap penjualan ulang, tanpa batas pembeli)
const SEL = { royaltyInfo: '0x2a55205a', setRoyalty: '0x8f2fc60b', owner: '0x8da5cb5b', pendingOwner: '0xe30c3978', acceptOwnership: '0x79ba5097' };
const root = document.getElementById('fee-app');
const id = root?.dataset.lang === 'id';
const T = (a, b) => (id ? a : b);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pad = (hex) => hex.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const rpc = (method, params) => window.ethereum.request({ method, params });
const call = (to, data) => rpc('eth_call', [{ to, data }, 'latest']);

async function feeOf(addr) {
  const hex = String(await call(addr, SEL.royaltyInfo + pad('1') + pad((10000).toString(16)))).replace(/^0x/, '');
  return { receiver: `0x${hex.slice(24, 64)}`, bps: parseInt(hex.slice(64, 128), 16) };
}
async function ownerOf(addr) { return `0x${String(await call(addr, SEL.owner)).replace(/^0x/, '').slice(24, 64)}`.toLowerCase(); }
// AXTO Heroes I–IV lahir dengan owner penerbit → diserahkan ke wallet pemilik (Ownable2Step): pemilik menerimanya di sini
async function pendingOf(addr) { try { return `0x${String(await call(addr, SEL.pendingOwner)).replace(/^0x/, '').slice(24, 64)}`.toLowerCase(); } catch { return null; } }

if (root) {
  const status = root.querySelector('.fee-status');
  const list = root.querySelector('.fee-list');
  const btn = root.querySelector('.fee-btn');
  const set = (t, s = '') => { status.textContent = t; status.dataset.state = s; };
  if (!window.ethereum) {
    set(T('Buka halaman ini di browser wallet (MetaMask → Browser → axto.io/fee) dengan wallet pemilik koleksi.', 'Open this page in your wallet browser (MetaMask → Browser → axto.io/fee) with the collection owner wallet.'), 'err');
  } else {
    btn.disabled = false;
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const [from] = await rpc('eth_requestAccounts', []);
        try { await rpc('wallet_switchEthereumChain', [{ chainId: BASE }]); } catch { /* pengguna bisa mengganti jaringan sendiri */ }
        set(T('Membaca fee setiap koleksi di jaringan Base…', 'Reading each collection fee on Base…'));
        const cols = Object.entries((await (await fetch('/api/kontrak-koleksi')).json()).collections ?? {});
        list.textContent = '';
        const perlu = [];
        let bukanPemilik = 0;
        for (const [k, a] of cols) {
          const li = el('li', `${k} · ${a.slice(0, 6)}…${a.slice(-4)} — `);
          list.append(li);
          try {
            const [f, o, pend] = await Promise.all([feeOf(a), ownerOf(a), pendingOf(a)]);
            li.append(`${(f.bps / 100).toFixed(2)}%`);
            if (pend === from.toLowerCase()) { li.append(T(' · kepemilikan menunggu diterima', ' · ownership waiting to be accepted')); perlu.push({ k, a, li, terima: true, data: SEL.acceptOwnership }); }
            if (f.bps === TARGET_BPS) { li.append(' ✓'); li.dataset.ok = '1'; continue; }
            if (o !== from.toLowerCase()) { bukanPemilik += 1; li.append(T(' · pemilik kontrak wallet lain', ' · owned by another wallet')); continue; }
            perlu.push({ k, a, li, data: SEL.setRoyalty + pad(f.receiver) + pad(TARGET_BPS.toString(16)) });
          } catch { li.append(T('tidak terbaca', 'unreadable')); }
        }
        if (!perlu.length) {
          set(bukanPemilik ? T(`Wallet ${from.slice(0, 6)}…${from.slice(-4)} bukan pemilik kontrak. Ganti ke wallet pemilik (0x38Cd…3166) lalu tekan lagi.`, `Wallet ${from.slice(0, 6)}…${from.slice(-4)} is not the contract owner. Switch to the owner wallet (0x38Cd…3166) and press again.`) : T('Semua koleksi sudah 2,5%. ✓', 'Every collection is at 2.5%. ✓'), bukanPemilik ? 'err' : 'ok');
          btn.disabled = false;
          return;
        }
        set(T(`${perlu.length} transaksi (fee 2,5% / terima kepemilikan koleksi) — setujui di wallet.`, `${perlu.length} transactions (2.5% fee / accept collection ownership) — approve in your wallet.`));
        let kelompok = false;
        try {
          await rpc('wallet_sendCalls', [{ version: '2.0.0', chainId: BASE, from, atomicRequired: false, calls: perlu.map((p) => ({ to: p.a, data: p.data, value: '0x0' })) }]);
          kelompok = true;
          for (const p of perlu) p.li.append(p.terima ? T(' → diterima ⏳', ' → accepted ⏳') : ' → 2,5% ⏳');
        } catch (e) {
          if (e?.code === 4001) throw e; // ditolak pengguna
        }
        if (!kelompok) {
          for (const p of perlu) {
            try { const tx = await rpc('eth_sendTransaction', [{ from, to: p.a, data: p.data }]); p.li.append(` → ${p.terima ? T('diterima', 'accepted') : '2,5%'} (${String(tx).slice(0, 10)}…)`); } catch (e) { p.li.append(` ✗ ${String(e?.message ?? e).slice(0, 60)}`); if (e?.code === 4001) break; }
          }
        }
        set(T('Terkirim. Setelah terkonfirmasi (±10 detik), tekan tombol sekali lagi — semua harus ✓ (fee di kontrak). Catatan: angka creator fee di OpenSea TIDAK ikut berubah otomatis; ubah juga di OpenSea Studio → Settings → Creator earnings.', 'Sent. Once confirmed (±10 seconds), press the button again — all should show ✓ (contract fee). Note: the creator fee shown on OpenSea does NOT update automatically; also change it in OpenSea Studio → Settings → Creator earnings.'), 'ok');
      } catch (e) {
        set(`${T('Dibatalkan', 'Cancelled')}: ${String(e?.message ?? e).slice(0, 120)}`, 'err');
      }
      btn.disabled = false;
    });
  }
}
