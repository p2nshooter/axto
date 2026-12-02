/**
 * Kasir AXTO Coin (pemilik, 2 Des 2026): kartu swap Beli / Jual kembali di halaman koin, beranda, portal member & admin.
 * Server hanya menaruh wadah + memuat /kasir.js & /kasir.css (aset statis). Harga, stok, saldo & transaksi dibaca dan
 * ditandatangani langsung antara wallet pengguna dan kontrak di Base — tanpa beban worker, tanpa penyimpanan.
 */
export const KASIR_V = '2';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Wadah kasir. `mode`: publik | member | admin (admin menampilkan panel kontrak). */
export function kasirHtml(lang, { mode = 'publik', kontrak = '' } = {}) {
  const k = /^0x[0-9a-fA-F]{40}$/.test(kontrak) ? ` data-kontrak="${esc(kontrak)}"` : '';
  return `<link rel="stylesheet" href="/kasir.css?v=${KASIR_V}"><div class="ksr" id="kasir" data-kasir data-lang="${lang === 'id' ? 'id' : 'en'}" data-mode="${esc(mode)}"${k}><p class="ksr-status">${lang === 'id' ? 'Memuat kasir Koin AXTO…' : 'Loading the AXTO Coin cashier…'}</p></div>`;
}

/** Pemuat skrip (dijalankan skrip ber-nonce halaman; CSP strict-dynamic mengizinkan skrip turunannya). */
export const kasirScript = `{const s=document.createElement('script');s.type='module';s.src='/kasir.js?v=${KASIR_V}';document.head.append(s);}`;
