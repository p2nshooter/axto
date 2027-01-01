/**
 * Wallet chooser shared by every buy and sign button on axto.io and axto.my.id (bundled into /axto.js).
 * Every wallet in this browser (EIP-6963, else window.ethereum) can be picked; one alone is used straight away. With no
 * wallet here, a phone opens the page inside MetaMask, Coinbase/Base, Trust, OKX, Bitget or Phantom; any other wallet
 * (Rainbow, Zerion, Rabby, …) gets the page's link, and a computer also shows a QR code (/qr.js, loaded only then).
 * Nothing is stored and no key is ever asked for.
 */
const ada = [];
if (typeof addEventListener === 'function') {
  addEventListener('eip6963:announceProvider', (e) => {
    const d = e.detail;
    if (d?.provider && !ada.some((w) => w.info?.uuid === d.info?.uuid)) ada.push(d);
  });
  dispatchEvent(new Event('eip6963:requestProvider'));
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tanpaSkema = (u) => u.replace(/^https?:\/\//, '');
export const ponsel = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

// opening a page inside each wallet's own browser (links from each wallet's developer documentation)
export const APLIKASI = [
  { k: 'metamask', n: 'MetaMask', rdns: 'io.metamask', w: '#f6851b', buka: (u) => `https://link.metamask.io/dapp/${tanpaSkema(u)}`, pasang: 'https://metamask.io/download/' },
  { k: 'coinbase', n: 'Coinbase Wallet / Base', rdns: 'com.coinbase.wallet', w: '#0052ff', buka: (u) => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(u)}`, pasang: 'https://www.coinbase.com/wallet/downloads' },
  { k: 'trust', n: 'Trust Wallet', rdns: 'com.trustwallet.app', w: '#0500ff', buka: (u) => `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(u)}`, pasang: 'https://trustwallet.com/download' },
  { k: 'okx', n: 'OKX Wallet', rdns: 'com.okex.wallet', w: '#111111', buka: (u) => `https://web3.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(u)}`)}`, pasang: 'https://web3.okx.com/download' },
  { k: 'bitget', n: 'Bitget Wallet', rdns: 'com.bitget.web3', w: '#00c3c3', buka: (u) => `https://bkcode.vip?action=dapp&url=${encodeURIComponent(u)}`, pasang: 'https://web3.bitget.com/wallet-download' },
  { k: 'phantom', n: 'Phantom', rdns: 'app.phantom', w: '#ab9ff2', buka: (u) => `https://phantom.com/ul/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent(location.origin)}`, pasang: 'https://phantom.com/download' },
];

/** The wallets present in this browser: [{ nama, ikon, rdns, provider }] (nama null = window.ethereum without a name). */
export function terpasang() {
  if (ada.length) return ada.map((d) => ({ nama: d.info?.name || 'Wallet', ikon: d.info?.icon, rdns: d.info?.rdns, provider: d.provider }));
  if (typeof window !== 'undefined' && window.ethereum) return [{ nama: null, provider: window.ethereum }];
  return [];
}

function gaya() {
  if (document.getElementById('dompet-gaya')) return;
  const s = document.createElement('style');
  s.id = 'dompet-gaya';
  s.textContent = `.dompet-latar{position:fixed;inset:0;background:rgba(2,5,14,.72);display:flex;align-items:flex-end;justify-content:center;z-index:9999;padding:12px}
@media(min-width:640px){.dompet-latar{align-items:center}}
.dompet-kotak{background:var(--kartu,#0b1430);color:var(--teks,#ece5d3);border:1px solid var(--garis,rgba(212,174,76,.24));border-radius:16px;max-width:420px;width:100%;max-height:88vh;overflow:auto;padding:20px;font:15px/1.45 Inter,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.dompet-kotak h2{font:500 1.5rem "Cormorant Garamond",Georgia,serif;margin:0 0 4px;color:var(--emas2,#ecd08a)}.dompet-kotak h3{font-size:.7rem;margin:16px 0 8px;color:var(--redup,#9fb0cc);font-weight:600;text-transform:uppercase;letter-spacing:.18em}
.dompet-kotak p{margin:4px 0;color:var(--redup,#9fb0cc);font-size:.85rem}
.dompet-daftar{display:grid;gap:6px}
.dompet-item{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border:1px solid var(--garis,rgba(212,174,76,.24));border-radius:12px;background:var(--kartu2,#101c3d);color:var(--teks,#ece5d3);font:inherit;text-decoration:none;cursor:pointer;text-align:left}
.dompet-item:hover,.dompet-item:focus{border-color:var(--emas2,#ecd08a)}
.dompet-item img,.dompet-item i{width:28px;height:28px;border-radius:8px;flex:none;display:inline-flex;align-items:center;justify-content:center;font-style:normal;color:#fff;font-weight:700}
.dompet-item b{flex:1;font-weight:600}.dompet-item small{color:var(--redup,#9fb0cc);font-size:.75rem}
.dompet-qr{display:flex;justify-content:center;margin:10px 0}.dompet-qr svg{width:180px;height:180px;background:#fff;border-radius:8px}
.dompet-tutup{float:right;border:0;background:none;font-size:24px;line-height:1;cursor:pointer;color:var(--redup,#9fb0cc)}
.dompet-salin{margin-top:8px}`;
  document.head.appendChild(s);
}

let qrMuat = null;
function muatQr() {
  if (window.__qr) return Promise.resolve(window.__qr);
  qrMuat ||= new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = '/qr.js';
    s.onload = () => ok(window.__qr);
    s.onerror = gagal;
    document.head.appendChild(s);
  });
  return qrMuat;
}

/**
 * Lets the visitor pick a wallet. Resolves with the EIP-1193 provider; rejects with code 4001 when the chooser is
 * closed. A wallet app opened through its link leaves this page, so the promise then simply stays open.
 * `tujuan` is the page a wallet app should open (default: this page).
 */
export async function pilihDompet(lang, tujuan) {
  const en = (lang || document.documentElement.lang || '').startsWith('en');
  const T = (id, e) => (en ? e : id);
  if (!ada.length) { dispatchEvent(new Event('eip6963:requestProvider')); await new Promise((r) => setTimeout(r, 250)); }
  const pasang = terpasang();
  if (pasang.length === 1) return pasang[0].provider;
  gaya();
  const hal = (tujuan || location.href).split('#')[0];
  const dikenal = new Set(pasang.map((x) => x.rdns).filter(Boolean));
  const hp = ponsel();
  return new Promise((ok, tolak) => {
    const latar = document.createElement('div');
    latar.className = 'dompet-latar';
    const bagianAda = pasang.length
      ? `<h3>${T('Terpasang di perangkat ini', 'In this browser')}</h3><div class="dompet-daftar">${pasang.map((x, i) => `<button type="button" class="dompet-item" data-i="${i}">${x.ikon ? `<img alt="" src="${esc(x.ikon)}">` : '<i style="background:#3b4a72">◈</i>'}<b>${esc(x.nama || T('Wallet di peramban ini', 'This browser’s wallet'))}</b><small>${T('Pakai', 'Use')}</small></button>`).join('')}</div>`
      : '';
    const sisa = APLIKASI.filter((a) => !dikenal.has(a.rdns));
    const bagianApp = `<h3>${hp ? T('Buka di aplikasi wallet', 'Open in a wallet app') : T('Pasang wallet', 'Get a wallet')}</h3><div class="dompet-daftar">${sisa.map((a) => `<a class="dompet-item" rel="noopener" href="${esc(hp ? a.buka(hal) : a.pasang)}"${hp ? '' : ' target="_blank"'}><i style="background:${a.w}">${esc(a.n[0])}</i><b>${esc(a.n)}</b><small>${hp ? T('Buka', 'Open') : T('Unduh', 'Download')}</small></a>`).join('')}</div>`;
    const bagianLain = `<h3>${T('Wallet lain', 'Any other wallet')}</h3><p>${hp
      ? T('Rainbow, Zerion, Rabby, Uniswap Wallet dan lainnya: salin tautan ini, lalu tempel di peramban dalam aplikasi wallet Anda.', 'Rainbow, Zerion, Rabby, Uniswap Wallet and others: copy this link and paste it into your wallet app’s browser.')
      : T('Pindai dengan pemindai di aplikasi wallet ponsel Anda, atau salin tautan lalu buka di peramban wallet Anda.', 'Scan with the scanner in your phone’s wallet app, or copy the link and open it in your wallet’s browser.')}</p>${hp ? '' : '<div class="dompet-qr" aria-hidden="true"></div>'}<button type="button" class="dompet-item dompet-salin"><i style="background:#3b4a72">⧉</i><b>${T('Salin tautan halaman ini', 'Copy this page’s link')}</b><small></small></button>`;
    latar.innerHTML = `<div class="dompet-kotak" role="dialog" aria-modal="true" aria-label="${T('Pilih wallet', 'Choose a wallet')}"><button type="button" class="dompet-tutup" aria-label="${T('Tutup', 'Close')}">×</button><h2>${T('Pilih wallet', 'Choose a wallet')}</h2><p>${T('Pembayaran di jaringan Base.', 'Payment on the Base network.')}</p>${bagianAda}${bagianApp}${bagianLain}</div>`;
    const tombolEsc = (e) => { if (e.key === 'Escape') tutup(null); };
    function tutup(hasil) {
      latar.remove();
      removeEventListener('keydown', tombolEsc);
      if (hasil) ok(hasil); else tolak(Object.assign(new Error(T('Dibatalkan.', 'Cancelled.')), { code: 4001 }));
    }
    addEventListener('keydown', tombolEsc);
    latar.addEventListener('click', (e) => { if (e.target === latar) tutup(null); });
    latar.querySelector('.dompet-tutup').onclick = () => tutup(null);
    latar.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => tutup(pasang[Number(b.dataset.i)].provider); });
    const salin = latar.querySelector('.dompet-salin');
    salin.onclick = async () => {
      let jadi = false;
      try { await navigator.clipboard.writeText(hal); jadi = true; } catch { /* older browsers */ }
      if (!jadi) { const a = document.createElement('textarea'); a.value = hal; document.body.appendChild(a); a.select(); try { jadi = document.execCommand('copy'); } catch { jadi = false; } a.remove(); }
      salin.querySelector('small').textContent = jadi ? T('Tersalin', 'Copied') : hal;
    };
    document.body.appendChild(latar);
    latar.querySelector('.dompet-item, .dompet-tutup')?.focus();
    const kotakQr = latar.querySelector('.dompet-qr');
    if (kotakQr) muatQr().then((q) => { const k = q.qrcode(0, 'M'); k.addData(hal); k.make(); kotakQr.innerHTML = k.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }).catch(() => kotakQr.remove());
  });
}
