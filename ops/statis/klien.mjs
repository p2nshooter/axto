// Browser script for axto.io (bundled to /axto.js). Generative works are drawn on demand by /penampil.js.
import { pasangSemua } from './beli-klien.mjs';
import { pasangSemuaKas } from './beli-kas-klien.mjs';
import { pasangSemuaDunia } from './dunia-klien.mjs';
import { pasangAkun } from './akun-klien.mjs';
import { pasangPesan, pasangZoom } from './zoom-klien.mjs';
import { pasangBola, pasangSayap } from './bola-klien.mjs';
import { pasangIsiPenuh } from './isi-penuh.mjs';
import { pasangUnduh } from './unduh-klien.mjs';
import { pasangCari } from './cari-klien.mjs';
const ID = document.documentElement.lang === 'id';
const t = (id, en) => (ID ? id : en);
const LOC = ID ? 'id-ID' : 'en-US';
const angka = (n) => Number(n).toLocaleString(LOC);
const usd = (n, d = 0) => '$' + Number(n).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const awal = ID ? '' : '/en';
// sale terms in the engine text are replaced by the museum's own terms (price, buyback) shown beside it
const rapikan = (d) => String(d || '').replace(/\s*·\s*Fixed price[^·\n]*/gi, '').replace(/\s*·\s*Certificate:\s*\S+/gi, '').replace(/\s*Resale royalty \d+%\.?/gi, '').replace(/\s*Creator fee [\d.]+% on every resale\.?/gi, '').trim();

let _p;
const PENAMPIL = '/penampil.js' + new URL(import.meta.url).search; // the same build as this script
const penampil = () => (_p ||= import(PENAMPIL));
const blob = (s) => URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));

// buyback per programme rules: base 50 % of the first price, opening promotion by price, minus 1 % platform and 2.5 % royalty
export const persenBuyback = (p) => (p >= 500000 ? 65 : p >= 250000 ? 60 : p >= 100000 ? 55 : 50);
const buyback = (p) => { const g = persenBuyback(p); return { g, kotor: (p * g) / 100, layanan: p * 0.01, royalti: p * 0.025, bersih: (p * (g - 3.5)) / 100, persen: g - 3.5 }; };

// ── reveal on scroll, count-up numbers ───────────────────────────────────────────────────────────────────────────────
const io = new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { y.target.classList.add('lihat'); io.unobserve(y.target); } }), { rootMargin: '0px 0px -6% 0px' });
$$('.muncul').forEach((e) => io.observe(e));
const ioAngka = new IntersectionObserver((x) => x.forEach((y) => {
  if (!y.isIntersecting) return; ioAngka.unobserve(y.target);
  const el = y.target, akhir = Number(el.dataset.hitung), mulai = performance.now(), lama = 1800;
  const langkah = (n) => { const k = Math.min(1, (n - mulai) / lama), e = 1 - Math.pow(1 - k, 4); el.textContent = angka(Math.round(akhir * e)); if (k < 1) requestAnimationFrame(langkah); };
  requestAnimationFrame(langkah);
}), { threshold: 0.4 });
$$('[data-hitung]').forEach((e) => ioAngka.observe(e));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
const menu = $('#menu-buka');
if (menu) menu.onclick = () => document.body.classList.toggle('menu-terbuka');

// ── generative works drawn when they scroll into view ────────────────────────────────────────────────────────────────
const ioLukis = new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { ioLukis.unobserve(y.target); lukis(y.target); } }), { rootMargin: '300px' });
async function lukis(el) {
  try {
    const { svg } = await penampil();
    const s = await svg(el.dataset.k, Number(el.dataset.id));
    if (!s) return;
    const i = new Image(); i.alt = el.dataset.alt || ''; i.decoding = 'async'; i.src = blob(s);
    i.onload = () => el.classList.add('siap');
    el.replaceChildren(i);
  } catch { el.classList.add('gagal'); }
}
const pantauLukis = (r = document) => $$('.lukis[data-k][data-id]:not(.dipantau)', r).forEach((e) => { e.classList.add('dipantau'); ioLukis.observe(e); });
pantauLukis();

// ── homepage showcase: random works from the whole museum, crossfaded ─────────────────────────────────────────────
const panggung = $('#panggung');
if (panggung) {
  const data = JSON.parse($('#etalase').textContent);
  const acak = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const mahakarya = acak(data.m.slice());
  let im = 0, urut = 0, jalan = true, waktu, sekarang = null;
  const lapis = $$('.lapis', panggung);
  let depan = 0;
  async function berikut() {
    urut++;
    let k = null;
    if (urut % 2 === 0 && data.k.length) {
      try {
        const P = await penampil();
        const g = data.k[Math.floor(Math.random() * data.k.length)];
        const id = 1 + Math.floor(Math.random() * g.m);
        const m = P.meta(g.k, id), s = await P.svg(g.k, id);
        if (s) k = { src: blob(s), n: m?.name || `${g.n} Nº ${angka(id)}`, c: g.n, h: P.harga(m) ? usd(P.harga(m)) : '', u: `${awal}/galleries/${g.k}/token/?id=${id}`, gen: true };
      } catch {}
    }
    if (!k) { const w = mahakarya[im++ % mahakarya.length]; k = { src: w.b, n: w.n, c: w.c, h: w.h, u: w.u }; }
    return k;
  }
  async function tampil(k) {
    const b = lapis[1 - depan];
    await new Promise((ok) => { b.onload = ok; b.onerror = ok; b.src = k.src; setTimeout(ok, 4000); });
    b.alt = k.n; b.classList.toggle('gen', !!k.gen);
    lapis[depan].classList.remove('aktif'); b.classList.add('aktif'); depan = 1 - depan;
    $('#cap-c').textContent = k.c; $('#cap-n').textContent = k.n; $('#cap-h').textContent = k.h; $('#cap-u').href = k.u; $('#panggung-tautan').href = k.u;
    const bar = $('#s-bar'); bar.classList.remove('jalan'); void bar.offsetWidth; if (jalan) bar.classList.add('jalan');
    if (sekarang?.gen) setTimeout(((u) => () => URL.revokeObjectURL(u))(sekarang.src), 2500);
    sekarang = k;
  }
  const maju = async () => { clearTimeout(waktu); await tampil(await berikut()); if (jalan) waktu = setTimeout(maju, 6500); };
  $('#s-next').onclick = () => maju();
  $('#s-acak').onclick = () => { acak(mahakarya); maju(); };
  $('#s-play').onclick = (e) => { jalan = !jalan; e.currentTarget.textContent = jalan ? '❚❚' : '▶'; e.currentTarget.setAttribute('aria-label', jalan ? t('Jeda', 'Pause') : t('Putar', 'Play')); clearTimeout(waktu); if (jalan) maju(); else $('#s-bar').classList.remove('jalan'); };
  addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) maju(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(waktu); else if (jalan) waktu = setTimeout(maju, 2500); });
  maju();
}

// ── the turning globe, and the works that change beside it ─────────────────────────────────────────────────────────
pasangIsiPenuh();
const kanvasBola = $('.bola-kanvas');
if (kanvasBola) pasangBola(kanvasBola);
const panggungDunia = $('.dunia-panggung');
if (panggungDunia && $('#etalase')) pasangSayap(panggungDunia, JSON.parse($('#etalase').textContent), penampil, { blob, usd, angka, awal });

// ── buyback calculator ───────────────────────────────────────────────────────────────────────────────────────────
const kalk = $('#kalk');
if (kalk) {
  const hitung = () => {
    const p = Math.max(0, Number(String($('#k-harga').value).replace(/[^\d.]/g, '')) || 0);
    const v = Math.min(90, Math.max(0, Number($('#k-voucher')?.value) || 0));
    const b = buyback(p);
    $('#k-bayar').textContent = usd(p * (1 - v / 100), 2);
    $('#k-dasar').textContent = `${b.g}% · ${usd(b.kotor, 2)}`;
    $('#k-layanan').textContent = '−' + usd(b.layanan, 2);
    $('#k-royalti').textContent = '−' + usd(b.royalti, 2);
    $('#k-bersih').textContent = usd(b.bersih, 2);
    $('#k-persen').textContent = `${String(b.persen).replace('.', ID ? ',' : '.')}%`;
    $$('.tingkat [data-min]', kalk.closest('section') || document).forEach((r) => r.classList.toggle('aktif', p >= Number(r.dataset.min) && p < Number(r.dataset.max)));
  };
  $$('input', kalk).forEach((i) => (i.oninput = hitung));
  $$('[data-harga]', kalk).forEach((b) => (b.onclick = () => { $('#k-harga').value = b.dataset.harga; hitung(); }));
  hitung();
}

// ── one generative gallery: browse every work, page by page ───────────────────────────────────────────────────────
const g = $('#g');
if (g) {
  const K = g.dataset.k, MAX = Number(g.dataset.max), N = 24, pg = $('#pg'), q = new URLSearchParams(location.search);
  async function hal(p) {
    const akhir = Math.ceil(MAX / N);
    p = Math.max(1, Math.min(akhir, p | 0 || 1));
    history.replaceState(null, '', '?p=' + p); pg.value = p;
    const a = (p - 1) * N + 1, b = Math.min(MAX, a + N - 1);
    const P = await penampil();
    g.replaceChildren(...Array.from({ length: b - a + 1 }, (_, i) => {
      const id = a + i, m = P.meta(K, id), h = P.harga(m), ed = (m?.attributes || []).find((x) => /edition/i.test(x.trait_type))?.value;
      const el = document.createElement('a'); el.className = 'kartu'; el.href = 'token/?id=' + id;
      el.innerHTML = `<span class="nomor">Nº ${angka(id)}</span><div class="bingkai"><div class="lukis ph" data-k="${esc(K)}" data-id="${id}" data-alt="${esc(m?.name)}">AXTO</div></div><div class="i"><h3>${esc(m?.name || '#' + id)}</h3><div class="baris"><span class="harga">${h ? usd(h) : ''}</span><span class="kecil">${ed ? esc(String(ed).includes('/') ? ed : t(`${ed} edisi`, `${ed} editions`)) : ''}</span></div></div>`;
      return el;
    }));
    pantauLukis(g);
  }
  $('#maju').onclick = () => hal(+pg.value + 1);
  $('#mundur').onclick = () => hal(+pg.value - 1);
  pg.onchange = () => hal(+pg.value);
  $('#acak').onclick = () => { location.href = 'token/?id=' + (1 + Math.floor(Math.random() * MAX)); };
  $('#lompat').onsubmit = (e) => { e.preventDefault(); const v = Number(String($('#id').value).replace(/\D/g, '')); if (v >= 1 && v <= MAX) location.href = 'token/?id=' + v; };
  hal(+q.get('p') || 1);
}

// ── member portal, admin desk and the admin door on the logo ──────────────────────────────────────────────────────
pasangAkun();
pasangZoom();
pasangPesan();
pasangUnduh();
pasangCari();

// ── gallery filter: search, group chips, order ─────────────────────────────────────────────────────────────────────
$$('[data-saring]').forEach((bar) => {
  const main = bar.closest('main') || document;
  const kartu = $$('.grid > [data-nama]', main);
  const asli = new Map(kartu.map((k, n) => [k, n]));
  const cari = $('input', bar), urut = $('select', bar), hitung = $('.hitung', bar);
  let grup = '';
  const terapkan = () => {
    const q = cari.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const k of kartu) {
      const cocok = (!grup || k.dataset.grup.split(' ').includes(grup)) && q.every((x) => k.dataset.nama.includes(x));
      k.classList.toggle('tersaring', !cocok);
      if (cocok) { n += 1; k.classList.add('lihat'); }
    }
    const cara = urut.value;
    for (const g of new Set(kartu.map((k) => k.parentElement))) {
      const xs = [...g.children];
      xs.sort((a, b) => cara === 'harga-naik' ? a.dataset.harga - b.dataset.harga : cara === 'harga-turun' ? b.dataset.harga - a.dataset.harga : cara === 'nama' ? a.dataset.nama.localeCompare(b.dataset.nama) : cara === 'jumlah' ? (b.dataset.jumlah - a.dataset.jumlah) * (g.closest('.kelompok') ? 1 : -1) : asli.get(a) - asli.get(b));
      g.append(...xs);
    }
    $$('.kelompok', main).forEach((sec) => { sec.hidden = !$$('.grid > [data-nama]:not(.tersaring)', sec).length; });
    hitung.textContent = `${angka(n)} / ${angka(kartu.length)}`;
  };
  $$('.chip button', bar).forEach((b) => (b.onclick = () => { grup = b.dataset.g; $$('.chip button', bar).forEach((x) => x.classList.toggle('aktif', x === b)); terapkan(); }));
  cari.oninput = terapkan; urut.onchange = terapkan;
  const awalQ = new URLSearchParams(location.search).get('cari');
  if (awalQ) cari.value = awalQ;
  terapkan();
});

// ── living works play inside their frame as soon as they are in view ────────────────────────────────────────────────
const ioHidup = new IntersectionObserver((x) => x.forEach((y) => {
  if (!y.isIntersecting) return; ioHidup.unobserve(y.target);
  const f = y.target; f.onload = () => f.closest('.hidup-bingkai')?.classList.add('jalan'); f.src = f.dataset.src;
}), { rootMargin: '200px' });
$$('iframe.hidup[data-src]').forEach((f) => ioHidup.observe(f));

// ── the Sacred Instruments play only while they are on screen, so a page of a hundred stays light ─────────────────
const ioAlat = new IntersectionObserver((x) => x.forEach((y) => {
  const l = y.target, f = l.querySelector('iframe[data-src]');
  if (y.isIntersecting && l.dataset.on !== '1') { l.dataset.on = '1'; f.onload = () => { if (l.dataset.on === '1') l.classList.add('jalan'); }; f.src = f.dataset.src; }
  else if (!y.isIntersecting && l.dataset.on === '1') { l.dataset.on = '0'; l.classList.remove('jalan'); f.onload = null; f.src = 'about:blank'; }
}), { rootMargin: '160px' });
$$('.alat-layar').forEach((l) => { if (l.querySelector('iframe[data-src]')) ioAlat.observe(l); });

// ── one generative work ─────────────────────────────────────────────────────────────────────────────────────────────
const tk = $('#token');
if (tk) {
  const K = tk.dataset.k, MAX = Number(tk.dataset.max);
  let id = Number(new URLSearchParams(location.search).get('id')) || 1;
  id = Math.max(1, Math.min(MAX, id));
  (async () => {
    const P = await penampil();
    const m = P.meta(K, id), h = Number(P.harga(m) || 0);
    document.title = `${m?.name || '#' + id} — AXTO`;
    $('#n').textContent = m?.name || '#' + id;
    $('#no').textContent = 'Nº ' + angka(id);
    $('#d').textContent = rapikan(m?.description);
    $('#h').textContent = h ? usd(h) : '';
    // the order button: the work's key is known only now (collection key and token); pasangPesan() reads it when the button is pressed
    const pk = $('#pesan-token');
    if (pk) { pk.dataset.pesan = `galleries/${K}/${id}`; pk.dataset.judul = m?.name || '#' + id; pk.hidden = false; }
    const sifat = (m?.attributes || []).filter((x) => !/^price/i.test(x.trait_type));
    $('#a').innerHTML = sifat.map((x) => `<div><small>${esc(x.trait_type)}</small><b>${esc(x.value)}</b></div>`).join('');
    if ($('#an')) $('#an').textContent = sifat.length ? angka(sifat.length) : '';
    // Blockchain Data: the work number and its edition, then the contract and token id. A work's token number follows the
    // rule of its contract (data-kontrak); it is minted already, or is minted when it is bought
    const dl = $('#rantai');
    const kontrak = JSON.parse(tk.dataset.kontrak || '[]');
    if (dl) {
      const baris = (k, v) => { const d = document.createElement('div'); d.innerHTML = `<dt>${k}</dt><dd>${v}</dd>`; return d; };
      const ed = sifat.find((x) => /edition|edisi|supply/i.test(x.trait_type));
      const awal = dl.firstElementChild;
      awal.after(baris(t('Nomor karya', 'Work Nº'), `Nº ${angka(id)}`));
      if (ed) dl.querySelector('div:nth-child(3)').after(baris(t('Edisi', 'Edition'), esc(ed.value)));
      // main contract first, then its G- twin (the same work under the same number)
      if (kontrak.length) {
        const [utama, kembar] = kontrak;
        const token = (c) => { const m = id * c.x - c.y; return m >= 1 && m <= c.u ? m : 0; };
        const scan = (c, m) => (m <= c.t ? `<a href="https://basescan.org/nft/${c.a}/${m}" rel="noopener">ID ${m}</a>` : `ID ${m}`);
        const data = (c, m) => `<a href="/api/${c.s === 'ERC-1155' ? 'edition' : 'token'}/${c.k}/${m}">${t('Data', 'Data')} ↗</a>`;
        const os = (c, m) => `<a href="https://opensea.io/item/base/${c.a}/${m}" target="_blank" rel="noopener">OpenSea ↗</a>`;
        const n = token(utama);
        if (!n) awal.querySelector('dd').innerHTML = `<span class="redup">${t('Diumumkan saat kontraknya terbit', 'Announced when its contract is deployed')}</span>`;
        else {
          awal.after(baris(utama.e ? t('ID token (edisi 1)', 'Token ID (edition 1)') : t('ID token', 'Token ID'), `${scan(utama, n)} · ${data(utama, n)}`));
          dl.append(baris(t('Status', 'Status'), n <= utama.t ? t('Sudah dicetak di Base', 'Minted on Base') : t('Dicetak saat dibeli', 'Minted when bought')));
          // later editions of a public work have their own token numbers, minted as they are sold
          const jumlah = Number(ed?.value), idEdisi = (x) => id + utama.e * (x - 1), lebih = jumlah > 2;
          if (utama.e && jumlah > 1) dl.append(baris(lebih ? t(`ID token edisi 2–${jumlah}`, `Token IDs, editions 2–${jumlah}`) : t('ID token edisi 2', 'Token ID, edition 2'), `${idEdisi(2)}${lebih ? ` … ${idEdisi(jumlah)}` : ''} · ${t('dicetak saat dibeli', 'minted when bought')}`));
          if (n <= utama.t && utama.k !== 'stake') dl.append(baris(t('Pasar', 'Marketplace'), os(utama, n)));
        }
        const m = kembar ? token(kembar) : 0;
        if (m) dl.append(baris(esc(kembar.n), `${scan(kembar, m)} · ${data(kembar, m)}${m <= kembar.t ? ` · ${os(kembar, m)}` : ''}`));
      }
    }
    if (h) { const b = buyback(h); $('#bb').innerHTML = `<small>${t('Jaminan buyback', 'Buyback guarantee')}</small><b>${usd(b.bersih, 2)}</b> <span class="kecil">${t('diterima bersih', 'net to you')} · ${String(b.persen).replace('.', ID ? ',' : '.')}% ${t('dari harga perdana', 'of the first price')}</span>`; }
    $('#nav').innerHTML = (id > 1 ? `<a class="tombol" href="?id=${id - 1}">← Nº ${angka(id - 1)}</a>` : '') + `<a class="tombol" href="?id=${1 + Math.floor(Math.random() * MAX)}">✦ ${t('Acak', 'Random')}</a>` + (id < MAX ? `<a class="tombol" href="?id=${id + 1}">Nº ${angka(id + 1)} →</a>` : '');
    const s = await P.svg(K, id);
    if (s) { const v = $('#v'); v.src = blob(s); v.alt = m?.name || ''; }
    // the living player of this work (animated, interactive, with sound) plays inside the frame
    const vh = $('#vh');
    let main = `/play/${K}/${id}`;
    try { if (m?.animation_url) main = new URL(m.animation_url).pathname; } catch { /* keep the default */ }
    if (vh) { vh.title = m?.name || ''; vh.onload = () => vh.closest('.hidup-bingkai')?.classList.add('jalan'); vh.src = main; }
    const penuh = $('#vpenuh');
    if (penuh) penuh.onclick = () => bukaLayar(main);
  })().catch(() => { $('#n').textContent = t('Karya tidak dapat ditampilkan', 'This work cannot be shown'); });
}

// ── lightbox for masterpieces and living works ────────────────────────────────────────────────────────────────────
const ly = $('#layar');
function bukaLayar(src, gambar = false) {
  if (!ly) return;
  const isi = $('.isi', ly);
  isi.innerHTML = gambar ? '<img alt="">' : `<iframe allow="fullscreen; autoplay" title="${t('Karya hidup', 'Living work')}"></iframe>`;
  isi.firstChild.src = src; ly.classList.add('buka'); document.body.style.overflow = 'hidden';
}
if (ly) {
  const isi = $('.isi', ly);
  $$('[data-layar]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); bukaLayar(b.dataset.layar, b.dataset.jenis === 'img'); }));
  const tutup = () => { ly.classList.remove('buka'); isi.innerHTML = ''; document.body.style.overflow = ''; };
  $('button', ly).onclick = tutup;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
}

// ── concierge ───────────────────────────────────────────────────────────────────────────────────────────────────────
const cb = $('#cb');
if (cb) {
  const log = $('.log', cb), inp = $('input', cb);
  $('.b', cb).onclick = () => { cb.classList.toggle('buka'); if (cb.classList.contains('buka')) inp.focus(); };
  let katalog;
  const jawab = async (q) => {
    katalog ||= await (await fetch('/katalog.json')).json();
    q = q.toLowerCase();
    const semua = katalog.koleksi.flatMap((c) => c.karya.map((w) => ({ ...w, c })));
    if (/kasir|cashier|usdc|eth\b|mata uang|currency/.test(q)) return t('axto.io hanya menerima dua cara bayar: <b>USDC dan ETH di jaringan Base</b>. Buyback dibayar dengan mata uang yang sama seperti saat Anda membeli, langsung ke wallet Anda di Kasir dalam transaksi yang sama. <a href="/kasir/">Tentang Kasir</a>', 'axto.io accepts only two ways to pay: <b>USDC and ETH on Base</b>. The buyback is paid in the same currency you bought with, straight to your wallet at the Cashier in the same transaction. <a href="/en/kasir/">About the Cashier</a>');
    if (/buyback|jual kembali|sell back|resell|refund/.test(q)) return t('Jaminan Buyback AXTO: 50% dari harga perdana dikurangi 1% layanan platform dan 2,5% royalti kreator — <b>46,5% bersih</b>, tanpa batas waktu, untuk address ke-1 sampai ke-3 yang terdaftar. Promo pembuka: 55% (harga $100.000+), 60% ($250.000+), 65% ($500.000 sampai ∞). Promo berakhir 31 Desember 2030; pembelian sebelum promo berakhir mendapat buyback promosinya selamanya, syarat buyback tetap berlaku. <a href="/buyback/">Ketentuan lengkap</a>', 'AXTO Buyback Guarantee: 50% of the first price less 1% platform service and 2.5% creator royalty — <b>46.5% net</b>, with no time limit, for registered addresses one to three. Opening promotion: 55% (price $100,000+), 60% ($250,000+), 65% ($500,000 to ∞). The promotion ends on 31 December 2030; purchases made before then keep their promotional buyback for life, and the buyback terms still apply. <a href="/en/buyback/">Full terms</a>');
    if (/harga|price|cost|berapa/.test(q)) return katalog.koleksi.map((c) => `${esc(c.judul)}: ${usd(c.harga)}`).join('<br>') + '<br>' + t('Galeri karya hidup: $1.000 – $100.000 per karya.', 'Living galleries: $1,000 – $100,000 per work.');
    if (/beli|buy|purchase|acquire|cara|how/.test(q)) return t('Siapkan dompet di jaringan Base berisi USDC atau ETH, buka karya pilihan, lalu tekan <b>Miliki</b>. NFT langsung masuk ke dompet Anda; biaya jaringan ditanggung pembeli. <a href="/guide/">Panduan lengkap</a>', 'Prepare a wallet on Base holding USDC or ETH, open the work you love and press <b>Acquire</b>. The NFT goes straight to your wallet; network gas is paid by the buyer. <a href="/en/guide/">Full guide</a>');
    if (/rekomend|recommend|best|terbaik|suggest|pilih/.test(q)) { const a = semua.filter((w) => w.tersedia).sort((x, y) => y.c.harga - x.c.harga).slice(0, 3); return t('Pilihan kurator: ', "Curator's picks: ") + a.map((w) => `<a href="${awal}/works/${w.c.slug}/${w.id}/">${esc(w.nama)}</a>`).join(', '); }
    const f = semua.filter((w) => `${w.nama} ${w.desk}`.toLowerCase().includes(q)).slice(0, 4);
    if (f.length) return f.map((w) => `<a href="${awal}/works/${w.c.slug}/${w.id}/">${esc(w.nama)}</a> — ${esc(w.c.judul)}`).join('<br>');
    return t('Tanyakan harga, cara membeli, jaminan buyback, atau tema (laut, kosmos, kendaraan…).', 'Ask about prices, how to acquire, the buyback guarantee, or a theme (ocean, cosmos, vehicles…).');
  };
  inp.onkeydown = async (e) => {
    if (e.key !== 'Enter' || !inp.value.trim()) return;
    const q = inp.value.trim(); inp.value = '';
    log.insertAdjacentHTML('beforeend', `<p><b>${t('Anda', 'You')}:</b> ${esc(q)}</p>`);
    log.insertAdjacentHTML('beforeend', `<p>${await jawab(q)}</p>`);
    log.scrollTop = 1e9;
  };
}

// ── On OpenSea: "buy on axto.io" buttons and more listed works ─────────────────────────────────────────────────────
pasangSemua();
pasangSemuaKas();
pasangSemuaDunia();
const daftarOs = $('#os-daftar');
const lagiOs = $('#os-lagi');
if (daftarOs && lagiOs) {
  const nilaiOs = (v, d) => { const n = BigInt(v), s = 10n ** BigInt(d); return Number(n / s) + Number(n % s) / Number(s); };
  const hargaOs = (it) => { const x = nilaiOs(it.v, it.d); return `${x >= 100 ? x.toLocaleString('en-US', { maximumFractionDigits: 2 }) : x.toLocaleString('en-US', { maximumSignificantDigits: 4 })} ${it.c}`; };
  const ethUsd = Number(daftarOs.dataset.usd) || 0;
  const kartuOs = (it) => {
    const judul = it.n || `${daftarOs.dataset.nama} #${it.t}`;
    const os = `https://opensea.io/item/base/${it.a}/${it.t}`;
    const tujuan = it.w ? `${awal}/${it.w}` : it.k ? `${awal}/galleries/${it.k}/token/?id=${it.i}` : os;
    const seni = it.g ? `<img loading="lazy" decoding="async" src="${esc(it.g)}" alt="${esc(judul)}">` : it.k ? `<div class="lukis" data-k="${esc(it.k)}" data-id="${Number(it.i)}" data-alt="${esc(judul)}">AXTO</div>` : '<div class="lukis gagal">AXTO</div>';
    const kira = ethUsd && /^W?ETH$/i.test(it.c) ? `≈ ${usd(nilaiOs(it.v, it.d) * ethUsd)}` : '';
    return `<article class="kartu os lihat"><a class="bingkai" href="${esc(tujuan)}">${seni}</a><div class="i"><h3><a href="${esc(tujuan)}">${esc(judul)}</a></h3><div class="baris"><b class="foil">${esc(hargaOs(it))}</b><small>${kira}</small></div><div class="beli-os" data-kontrak="${esc(it.a)}" data-id="${esc(it.t)}" data-lang="${ID ? 'id' : 'en'}"></div><p class="kecil"><a href="${esc(os)}" target="_blank" rel="noopener">${t('Lihat di OpenSea ↗', 'View on OpenSea ↗')}</a></p></div></article>`;
  };
  lagiOs.onclick = async () => {
    const h = Number(daftarOs.dataset.hal) + 1;
    lagiOs.disabled = true;
    try {
      const xs = await (await fetch(`/opensea/d/${encodeURIComponent(daftarOs.dataset.slug)}/${h}.json`)).json();
      daftarOs.insertAdjacentHTML('beforeend', xs.map(kartuOs).join(''));
      daftarOs.dataset.hal = String(h);
      pantauLukis(daftarOs);
      pasangSemua(daftarOs);
      if (h >= Number(daftarOs.dataset.total)) lagiOs.remove();
    } catch { /* keep the button for another try */ } finally { lagiOs.disabled = false; }
  };
}
