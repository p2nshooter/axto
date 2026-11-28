// Portal admin: serah-terima kunci wallet toko OpenSea ke pemilik (pemilik, 28 Nov 2026: „Dalam bentuk file txt saja, klo
// sudah sy download lalu hapus“). Kunci RSA dibuat DI BROWSER INI (tidak bisa diekspor), pemilik menandatangani sidiknya
// dengan MetaMask wallet pemilik, sistem mengirim kunci toko tersandi untuk browser ini saja. Browser membukanya sendiri,
// mengunduhnya sebagai .txt, lalu sandi di server dihapus. Isi kunci tidak pernah dikirim ke server dalam bentuk asli.
const box = document.getElementById('kunci-toko');
if (box) {
  const id = box.dataset.lang !== 'en';
  const T = id
    ? { intro: 'Wallet toko dibuat sistem dengan kunci privat (bukan 12 kata). Di MetaMask: Tambah akun → Impor akun → tempel kunci privat. Tombol di bawah meminta tanda tangan wallet pemilik, lalu file .txt diunduh langsung dari browser ini dan salinannya di server dihapus.', start: 'Minta kunci (tanda tangan wallet pemilik)', wait: 'Menunggu sistem menyiapkan (± 10 menit). Biarkan halaman ini terbuka atau kembali lagi dari browser yang sama.', ready: 'Siap — unduh file .txt', done: 'File sudah diunduh dan salinan di server sudah dihapus. Simpan file itu offline, lalu hapus setelah diimpor ke MetaMask.', denied: 'Ditolak: ', expired: 'Kedaluwarsa — minta lagi.', noKey: 'Kunci browser untuk permintaan ini tidak ada (browser/perangkat lain). Minta lagi dari browser ini.', noWallet: 'MetaMask tidak ditemukan di browser ini.', warn: 'Siapa pun yang memegang kunci ini menguasai semua NFT di wallet toko. Jangan dikirim lewat chat/email, jangan difoto, jangan dibagikan.' }
    : { intro: 'The store wallet was created by the system with a private key (not 12 words). In MetaMask: Add account → Import account → paste the private key. The button asks the owner wallet to sign, then the .txt file downloads straight from this browser and the server copy is deleted.', start: 'Request the key (owner wallet signature)', wait: 'Waiting for the system to prepare it (± 10 minutes). Keep this page open or come back from the same browser.', ready: 'Ready — download the .txt file', done: 'Downloaded; the server copy is deleted. Keep the file offline and delete it after importing into MetaMask.', denied: 'Refused: ', expired: 'Expired — request again.', noKey: 'This browser does not hold the key for this request. Request again from this browser.', noWallet: 'MetaMask not found in this browser.', warn: 'Whoever holds this key controls every NFT in the store wallet. Never send it by chat/email, never photograph or share it.' };
  const DB = 'axto-kunci-toko';
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const tx = d.transaction('k', mode); const q = fn(tx.objectStore('k')); tx.oncomplete = () => ok(q?.result); tx.onerror = () => no(tx.error); }); };
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const api = (method, body) => fetch('/api/admin/kunci-toko', { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' }).then((r) => r.json());
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const render = (parts) => { box.replaceChildren(el('p', 'muted', T.intro), el('p', 'warn', T.warn), ...parts); };

  async function request() {
    const eth = window.ethereum;
    if (!eth) { render([el('p', 'err', T.noWallet)]); return; }
    const pair = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, false, ['encrypt', 'decrypt']);
    const spki = await crypto.subtle.exportKey('spki', pair.publicKey);
    const sha = hex(await crypto.subtle.digest('SHA-256', spki));
    const st = await api('GET');
    const at = new Date().toISOString();
    const msg = `axto.io — serah-terima kunci wallet toko OpenSea\nWallet toko: ${st.store}\nSidik kunci browser (SHA-256): ${sha}\nWaktu: ${at}`;
    const [from] = await eth.request({ method: 'eth_requestAccounts' });
    const sig = await eth.request({ method: 'personal_sign', params: [msg, from] });
    await kv('readwrite', (s) => s.put(pair.privateKey, 'priv'));
    const r = await api('POST', { pub: b64(spki), sig, at });
    if (r.error) { render([el('p', 'err', T.denied + r.error)]); return; }
    poll();
  }

  async function download(st) {
    const priv = await kv('readonly', (s) => s.get('priv')).catch(() => null);
    if (!priv) { render([el('p', 'err', T.noKey), btn(T.start, request)]); return; }
    const plain = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, Uint8Array.from(atob(st.ct), (c) => c.charCodeAt(0))));
    const [addr, key] = plain.split('\n');
    const txt = `AXTO — wallet toko OpenSea (jaringan Base)\nAlamat: ${addr}\nKunci privat: ${key}\n\nMetaMask: Tambah akun → Impor akun → Kunci privat → tempel baris di atas.\n${T.warn}\nDiunduh: ${new Date().toISOString()}\n`;
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
    a.download = `axto-wallet-toko-${addr.slice(2, 8)}.txt`;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    await api('DELETE');
    await kv('readwrite', (s) => s.delete('priv'));
    render([el('p', 'ok', T.done)]);
  }

  const btn = (label, fn) => { const b = el('button', 'btn', label); b.type = 'button'; b.addEventListener('click', () => { b.disabled = true; fn().catch((e) => { b.disabled = false; render([el('p', 'err', String(e?.message ?? e)), btn(label, fn)]); }); }); return b; };

  async function poll() {
    const st = await api('GET');
    if (st.status === 'siap') render([btn(T.ready, () => download(st))]);
    else if (st.status === 'menunggu') { render([el('p', '', T.wait)]); setTimeout(poll, 30_000); }
    else if (st.status === 'ditolak') render([el('p', 'err', T.denied + st.error), btn(T.start, request)]);
    else if (st.status === 'kedaluwarsa') render([el('p', 'err', T.expired), btn(T.start, request)]);
    else render([btn(T.start, request)]);
  }
  poll().catch(() => render([btn(T.start, request)]));
}

// Kit logo per alamat (pemilik, 28 Nov 2026: „Jgn lupa logo2 coinaxto, upload semua ke masing2 addressnya“). Hanya di portal
// admin — alamat wallet internal tidak pernah tampil di halaman publik. Basescan & OpenSea hanya menerima unggahan logo dari
// pemilik alamat itu sendiri (tanda tangan wallet), jadi di sini setiap alamat diberi logo yang tepat + tautan tujuannya.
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
      const a = tr.insertCell();
      const img = document.createElement('img');
      img.src = `/brand/axto-${k}-64.png`; img.width = 40; img.height = 40; img.alt = '';
      a.append(img);
      const b = tr.insertCell();
      b.append(Object.assign(document.createElement('strong'), { textContent: label }), document.createElement('br'), Object.assign(document.createElement('code'), { textContent: addr }));
      const c = tr.insertCell();
      for (const [txt, href] of [['PNG 256', `/brand/axto-${k}-256.png`], ['PNG 512', `/brand/axto-${k}-512.png`], ['SVG', `/brand/axto-${k}.svg`], ['Basescan', `https://basescan.org/${kind}/${addr}`], ['OpenSea', `https://opensea.io/${addr}`]]) {
        const l = Object.assign(document.createElement('a'), { textContent: txt, href, target: '_blank', rel: 'noopener' });
        if (!/^https/.test(href)) l.download = '';
        c.append(l, ' · ');
      }
    }
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = id
      ? 'Basescan: masuk sebagai owner kontrak koin → Update Token Info → unggah PNG 256 (logo AXTO Coin). OpenSea: masuk dengan wallet tiap alamat → Profil → foto = logo alamat itu, banner = /brand/axto-banner-1400x350.png. Daftar token (logoURI) sudah otomatis: /tokenlist.json.'
      : 'Basescan: sign in as the coin contract owner → Update Token Info → upload PNG 256 (AXTO Coin logo). OpenSea: sign in with each address → Profile → picture = that address’s logo, banner = /brand/axto-banner-1400x350.png. The token list (logoURI) is automatic: /tokenlist.json.';
    kit.replaceChildren(t, note);
  }).catch(() => {});
}
