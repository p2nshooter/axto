// Portal admin: fee kreator 2,5% di SEMUA koleksi (pemilik, 30 Nov & 1 Des 2026: „Creator fee nya masih 10%, ubah semuanya jadi
// 2,5% sampe pembeli ke 10“). Kontrak koleksi dimiliki wallet pemilik, jadi perubahan ERC-2981 (`setRoyalty`) HARUS
// ditandatangani wallet itu sendiri — halaman ini membaca fee setiap kontrak dari rantai Base, lalu satu tombol mengirim
// transaksi `setRoyalty(penerima, 250)` untuk setiap kontrak yang masih di atas 2,5%. Tidak ada kunci yang dikirim ke server.
// Catatan (1 Des 2026, terbukti): angka creator fee di OpenSea TIDAK ikut berubah otomatis — ubah juga di OpenSea Studio.
// Catatan jujur: kontrak koleksi lama tidak menghitung pembeli, jadi „sampai pembeli ke-10“ hanya berlaku penuh di kontrak
// Mahakarya (dihitung di kontrak); di koleksi lama fee 2,5% berlaku untuk setiap penjualan ulang.
const BASE = '0x2105';
const SEL_ROYALTY_INFO = '0x2a55205a'; // royaltyInfo(uint256,uint256)
const SEL_SET_ROYALTY = '0x8f2fc60b'; // setRoyalty(address,uint96)
const host = document.getElementById('deploy');
const id = host?.dataset.lang === 'id';
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pad = (hex) => hex.replace(/^0x/, '').padStart(64, '0');

async function rpc(method, params) { return window.ethereum.request({ method, params }); }
async function feeOf(addr) {
  const data = SEL_ROYALTY_INFO + pad('1') + pad((10000).toString(16));
  const r = await rpc('eth_call', [{ to: addr, data }, 'latest']);
  const hex = String(r).replace(/^0x/, '');
  return { receiver: `0x${hex.slice(24, 64)}`, bps: parseInt(hex.slice(64, 128), 16) };
}

if (host && window.ethereum) {
  const box = el('section', '', 'card');
  box.id = 'fee-kreator';
  box.append(el('h2', id ? 'Fee kreator 2,5% di semua koleksi' : 'Creator fee 2.5% on every collection'));
  const info = el('p', id ? 'Membaca fee setiap kontrak dari jaringan Base…' : 'Reading each contract fee on Base…', 'muted');
  const list = el('ul');
  const btn = el('button', id ? 'Ubah semua ke 2,5% (tanda tangan wallet pemilik)' : 'Set all to 2.5% (owner wallet signs)', 'btn gold');
  btn.type = 'button';
  btn.disabled = true;
  box.append(info, list, btn);
  host.after(box);

  fetch('/api/admin/setup', { credentials: 'same-origin' }).then((r) => r.json()).then(async (s) => {
    const cols = Object.entries(s?.active?.collections ?? {});
    if (!cols.length) { info.textContent = id ? 'Daftar kontrak belum tersedia.' : 'Contract list not available yet.'; return; }
    try { await rpc('wallet_switchEthereumChain', [{ chainId: BASE }]); } catch { /* pengguna bisa mengganti manual */ }
    const perlu = [];
    for (const [k, a] of cols) {
      const li = el('li', `${k}: `);
      list.append(li);
      try {
        const f = await feeOf(a);
        li.append(`${(f.bps / 100).toFixed(2)}%`);
        if (f.bps > 250) perlu.push({ k, a, receiver: f.receiver, li });
        else li.append(' ✓');
      } catch { li.append(id ? 'tidak terbaca (bukan ERC-2981)' : 'unreadable (not ERC-2981)'); }
    }
    info.textContent = perlu.length ? (id ? `${perlu.length} kontrak masih di atas 2,5%.` : `${perlu.length} contracts are still above 2.5%.`) : (id ? 'Semua kontrak sudah 2,5% atau kurang. ✓' : 'Every contract is at 2.5% or less. ✓');
    btn.disabled = !perlu.length;
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const [from] = await rpc('eth_requestAccounts', []);
      for (const p of perlu) {
        try {
          const data = SEL_SET_ROYALTY + pad(p.receiver) + pad((250).toString(16));
          const tx = await rpc('eth_sendTransaction', [{ from, to: p.a, data }]);
          p.li.append(` → 2,5% (${String(tx).slice(0, 10)}…)`);
        } catch (e) { p.li.append(` ✗ ${String(e?.message ?? e).slice(0, 80)}`); }
      }
      info.textContent = id ? 'Selesai dikirim. Setelah transaksi terkonfirmasi, OpenSea menampilkan fee 2,5% (sistem menyegarkan koleksi otomatis).' : 'Sent. Once confirmed, OpenSea shows the 2.5% fee (the system refreshes the collections automatically).';
    });
  }).catch(() => { info.textContent = id ? 'Masuk dulu dengan wallet admin.' : 'Sign in with the admin wallet first.'; });
}
