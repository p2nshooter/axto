{
// Tugas dibaca dari tx.json (dibuat mahakarya/tanda-tangan/buat.mjs setiap kali mahakarya di IPFS bertambah).
// Gateway IPFS memasang CSP default-src 'self': skrip & data harus berkas di folder yang sama.
const PEMILIK = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const info = document.getElementById('info');
const daftar = document.getElementById('daftar');
let akun = null;
let TX = [];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function tampil() {
  daftar.innerHTML = TX.length
    ? TX.map((t, i) => '<div class="row"><b>' + esc(t.seri) + '</b><div class="st" id="s' + i + '">' + esc(t.ket) + '</div><button id="b' + i + '" disabled>Tanda tangan</button></div>').join('')
    : '<p>Tidak ada yang perlu ditandatangani: semua mahakarya sudah tercetak dan terbaca dari IPFS.</p>';
  TX.forEach((t, i) => {
    document.getElementById('b' + i).onclick = async () => {
      const b = document.getElementById('b' + i);
      const s = document.getElementById('s' + i);
      b.disabled = true;
      s.textContent = 'Menunggu tanda tangan…';
      try {
        await keBase();
        const h = await ethereum.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: t.to, data: t.data }] });
        s.className = 'st done';
        s.innerHTML = 'Terkirim · <a href="https://basescan.org/tx/' + esc(h) + '">lihat transaksi</a>';
        b.textContent = 'Selesai';
      } catch (e) {
        s.textContent = 'Dibatalkan/gagal: ' + (e.message || e);
        b.disabled = false;
      }
    };
  });
}
async function keBase() {
  try {
    await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x2105' }] });
  } catch (e) {
    if (e.code !== 4902) throw e;
    await ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0x2105', chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }] });
  }
}
document.getElementById('sambung').onclick = async () => {
  if (!window.ethereum) { info.textContent = 'Wallet tidak terdeteksi. Buka halaman ini di browser bawaan aplikasi MetaMask.'; return; }
  try {
    akun = (await ethereum.request({ method: 'eth_requestAccounts' }))[0];
    await keBase();
    if (akun.toLowerCase() !== PEMILIK) { info.textContent = 'Akun ' + akun + ' bukan pemilik kontrak. Pilih akun 0xc619…a94b di MetaMask lalu sambungkan lagi.'; return; }
    info.textContent = 'Tersambung: ' + akun + ' · jaringan Base. Tanda tangani berurutan dari atas.';
    TX.forEach((_, i) => { document.getElementById('b' + i).disabled = false; });
  } catch (e) { info.textContent = 'Gagal: ' + (e.message || e); }
};
fetch('tx.json').then((r) => r.json()).then((j) => { TX = j; tampil(); }).catch(() => { daftar.textContent = 'Daftar tugas tidak terbaca.'; });
}
