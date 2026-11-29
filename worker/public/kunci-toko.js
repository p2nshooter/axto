// Portal admin: kunci wallet toko OpenSea (pemilik, 29 Nov 2026: „tulis aja di portal admin, nanti sy hapus manual …
// langsung download saja file txt nya di admin, jgn ribet2, baru langsung di hapus“). Tampil seketika untuk admin;
// tombol Unduh .txt, Salin, dan Hapus dari server.
const box = document.getElementById('kunci-toko');
if (box) {
  const id = box.dataset.lang !== 'en';
  const T = id
    ? { addr: 'Alamat wallet toko', key: 'Kunci privat (impor di MetaMask: Tambah akun → Impor akun → tempel)', show: 'Tampilkan', hide: 'Sembunyikan', dl: 'Unduh .txt', copy: 'Salin kunci', copied: 'Disalin ✓', del: 'Hapus dari server', sure: 'Hapus kunci ini dari server? Pastikan sudah diunduh/diimpor ke MetaMask.', gone: 'Kunci sudah dihapus dari server (atau belum disiapkan sistem).', warn: 'Siapa pun yang memegang kunci ini menguasai semua NFT di wallet toko. Jangan dikirim lewat chat/email.' }
    : { addr: 'Store wallet address', key: 'Private key (MetaMask: Add account → Import account → paste)', show: 'Show', hide: 'Hide', dl: 'Download .txt', copy: 'Copy key', copied: 'Copied ✓', del: 'Delete from server', sure: 'Delete this key from the server? Make sure it is downloaded/imported into MetaMask.', gone: 'The key has been deleted from the server (or is not prepared yet).', warn: 'Whoever holds this key controls every NFT in the store wallet. Never send it by chat/email.' };
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const api = (method) => fetch('/api/admin/kunci-toko/teks', { method, credentials: 'same-origin' }).then((r) => r.json());
  const render = (d) => {
    if (!d?.ada) { box.replaceChildren(el('p', { className: 'muted', textContent: T.gone })); return; }
    const key = el('input', { type: 'password', value: d.key, readOnly: true, className: 'kt-key' });
    const show = el('button', { type: 'button', className: 'btn', textContent: T.show });
    show.addEventListener('click', () => { const v = key.type === 'password'; key.type = v ? 'text' : 'password'; show.textContent = v ? T.hide : T.show; });
    const copy = el('button', { type: 'button', className: 'btn', textContent: T.copy });
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(d.key); copy.textContent = T.copied; } catch { key.type = 'text'; key.select(); } });
    const dl = el('button', { type: 'button', className: 'btn gold', textContent: T.dl });
    dl.addEventListener('click', () => {
      const txt = `AXTO — wallet toko OpenSea (jaringan Base)\nAlamat: ${d.store}\nKunci privat: ${d.key}\n\nMetaMask: Tambah akun → Impor akun → Kunci privat → tempel baris di atas.\n${T.warn}\n`;
      const a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain' })), download: `axto-wallet-toko-${d.store.slice(2, 8)}.txt` });
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
    const del = el('button', { type: 'button', className: 'btn', textContent: T.del });
    del.addEventListener('click', async () => { if (confirm(T.sure)) { await api('DELETE'); render(null); } });
    box.replaceChildren(
      el('p', { className: 'warn', textContent: T.warn }),
      el('label', { className: 'kt' }, el('span', { textContent: T.addr }), el('input', { value: d.store, readOnly: true })),
      el('label', { className: 'kt' }, el('span', { textContent: T.key }), el('span', { className: 'kt-row' }, key, show)),
      el('p', { className: 'row' }, dl, ' ', copy, ' ', del),
    );
  };
  api('GET').then(render).catch(() => render(null));
}

// Kit logo per alamat (pemilik, 28 Nov 2026: „Jgn lupa logo2 coinaxto, upload semua ke masing2 addressnya“). Hanya di portal
// admin — alamat wallet internal tidak pernah tampil di halaman publik.
const kit = document.getElementById('kit-logo');
if (kit) {
  const id = kit.dataset.lang !== 'en';
  fetch('/api/admin/setup', { credentials: 'same-origin' }).then((r) => r.json()).then((d) => {
    const w = d.coin?.wallets ?? {};
    const rows = [
      ['coin', id ? 'Kontrak koin AXTO (token)' : 'AXTO coin contract (token)', d.coin?.token, 'token'],
      ['coin', id ? 'Wallet koin / bank (owner kontrak koin)' : 'Coin wallet / bank (coin contract owner)', w.bank, 'address'],
      ['presale', 'Presale', w.presale, 'address'],
      ['vesting', 'Vesting', w.vesting, 'address'],
      ['hold', 'Hold', w.hold, 'address'],
      ['treasury', 'Treasury', w.treasury, 'address'],
      ['coin', id ? 'Wallet toko OpenSea' : 'OpenSea store wallet', d.active?.store, 'address'],
    ].filter((r) => /^0x[0-9a-fA-F]{40}$/.test(String(r[2] ?? '')));
    const t = document.createElement('table');
    t.className = 'split';
    for (const [k, label, addr, kind] of rows) {
      const tr = t.insertRow();
      const img = Object.assign(document.createElement('img'), { src: `/brand/axto-${k}-64.png`, width: 40, height: 40, alt: '' });
      tr.insertCell().append(img);
      tr.insertCell().append(Object.assign(document.createElement('strong'), { textContent: label }), document.createElement('br'), Object.assign(document.createElement('code'), { textContent: addr }));
      const c = tr.insertCell();
      for (const [txt, href] of [['PNG 256', `/brand/axto-${k}-256.png`], ['PNG 512', `/brand/axto-${k}-512.png`], ['SVG', `/brand/axto-${k}.svg`], ['Basescan', `https://basescan.org/${kind}/${addr}`], ['OpenSea', `https://opensea.io/${addr}`]]) {
        const l = Object.assign(document.createElement('a'), { textContent: txt, href, target: '_blank', rel: 'noopener' });
        if (!/^https/.test(href)) l.download = '';
        c.append(l, ' · ');
      }
    }
    const note = Object.assign(document.createElement('p'), { className: 'muted' });
    note.textContent = id
      ? 'Basescan: masuk sebagai owner kontrak koin → Update Token Info → unggah PNG 256 (logo AXTO Coin). OpenSea: masuk dengan wallet tiap alamat → Profil → foto = logo alamat itu, banner = /brand/axto-banner-1400x350.png. Daftar token (logoURI): /tokenlist.json.'
      : 'Basescan: sign in as the coin contract owner → Update Token Info → upload PNG 256 (AXTO Coin logo). OpenSea: sign in with each address → Profile → picture = that address’s logo, banner = /brand/axto-banner-1400x350.png. Token list (logoURI): /tokenlist.json.';
    kit.replaceChildren(t, note);
  }).catch(() => {});
}
