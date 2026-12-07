/**
 * Deep-zoom viewer for high-resolution works (bundled into /axto.js). Any element with data-zoom="<large picture>" opens
 * it: wheel or pinch to zoom around the pointer, drag to pan, double-click or double-tap to zoom in/out, keys + − 0 Esc.
 * Also the "Reserve this work" button of the atelier (data-pesan), which records a reservation in the Member Portal.
 */
const $ = (s, el = document) => el.querySelector(s);
const t = (id, en) => (document.documentElement.lang === 'id' ? id : en);

let el, gambar, keluaran, judulEl, muatEl;
let s = 1, x = 0, y = 0, dasar = 1, maks = 8, lebarA = 0, tinggiA = 0;
const jari = new Map();
let awalJarak = 0, awalS = 1, geser = null, ketukTerakhir = 0;

function terapkan(halus = false) {
  const w = el.clientWidth, h = el.clientHeight;
  const sw = lebarA * dasar * s, sh = tinggiA * dasar * s;
  // keep the picture covering the view when larger than it, centred when smaller
  x = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, x));
  y = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, y));
  gambar.style.transition = halus ? 'transform .28s cubic-bezier(.2,.7,.2,1)' : 'none';
  gambar.style.transform = `translate(${x}px,${y}px) scale(${dasar * s})`;
  keluaran.value = `${Math.round(dasar * s * 100)}%`;
}
function zoomDi(faktor, cx, cy, halus) {
  const baru = Math.min(maks, Math.max(1, s * faktor));
  const k = baru / s;
  x = cx - (cx - x) * k; y = cy - (cy - y) * k; s = baru;
  terapkan(halus);
}
const tengah = () => [el.clientWidth / 2, el.clientHeight / 2];
function pas() {
  const w = el.clientWidth, h = el.clientHeight;
  dasar = Math.min(w / lebarA, h / tinggiA) * 0.94;
  maks = Math.max(2, 2 / dasar); // up to twice the picture's own pixels
  s = 1; terapkan();
}

function bangun() {
  el = document.createElement('div');
  el.className = 'zoom'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="judul-z"></div><button class="tombol tutup-z" type="button">${t('Tutup', 'Close')} ✕</button><div class="panggung-z"><img alt="" draggable="false"></div><div class="muat-z">${t('MEMUAT RESOLUSI PENUH…', 'LOADING FULL RESOLUTION…')}</div>
<div class="alat-z"><button type="button" data-z="-" aria-label="${t('Perkecil', 'Zoom out')}">−</button><output>100%</output><button type="button" data-z="+" aria-label="${t('Perbesar', 'Zoom in')}">+</button><button type="button" data-z="0" aria-label="${t('Pas layar', 'Fit')}">⟲</button></div>`;
  document.body.append(el);
  gambar = $('img', el); keluaran = $('output', el); judulEl = $('.judul-z', el); muatEl = $('.muat-z', el);
  const pg = $('.panggung-z', el);
  $('.tutup-z', el).onclick = tutup;
  el.querySelectorAll('[data-z]').forEach((b) => (b.onclick = () => { const [cx, cy] = tengah(); if (b.dataset.z === '0') { s = 1; terapkan(true); } else zoomDi(b.dataset.z === '+' ? 1.6 : 1 / 1.6, cx, cy, true); }));
  pg.addEventListener('wheel', (e) => { e.preventDefault(); const r = pg.getBoundingClientRect(); zoomDi(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  pg.addEventListener('pointerdown', (e) => {
    pg.setPointerCapture(e.pointerId); jari.set(e.pointerId, [e.clientX, e.clientY]);
    if (jari.size === 2) { const [a, b] = [...jari.values()]; awalJarak = Math.hypot(a[0] - b[0], a[1] - b[1]); awalS = s; geser = null; }
    else { geser = [e.clientX - x, e.clientY - y]; pg.classList.add('geser'); }
    const kini = Date.now();
    if (jari.size === 1 && kini - ketukTerakhir < 300) { const r = pg.getBoundingClientRect(); if (s > 1.05) { s = 1; terapkan(true); } else zoomDi(3, e.clientX - r.left, e.clientY - r.top, true); }
    ketukTerakhir = kini;
  });
  pg.addEventListener('pointermove', (e) => {
    if (!jari.has(e.pointerId)) return;
    jari.set(e.pointerId, [e.clientX, e.clientY]);
    if (jari.size === 2) {
      const [a, b] = [...jari.values()]; const r = pg.getBoundingClientRect();
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomDi((awalS * d) / awalJarak / s, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
    } else if (geser) { x = e.clientX - geser[0]; y = e.clientY - geser[1]; terapkan(); }
  });
  const lepas = (e) => { jari.delete(e.pointerId); if (!jari.size) { geser = null; pg.classList.remove('geser'); } else { const [v] = jari.values(); geser = [v[0] - x, v[1] - y]; } };
  pg.addEventListener('pointerup', lepas); pg.addEventListener('pointercancel', lepas);
  addEventListener('resize', () => { if (!el.hidden && lebarA) pas(); });
  addEventListener('keydown', (e) => {
    if (el.hidden) return;
    const [cx, cy] = tengah();
    if (e.key === 'Escape') tutup();
    else if (e.key === '+' || e.key === '=') zoomDi(1.6, cx, cy, true);
    else if (e.key === '-') zoomDi(1 / 1.6, cx, cy, true);
    else if (e.key === '0') { s = 1; terapkan(true); }
  });
}
function tutup() { el.hidden = true; gambar.removeAttribute('src'); document.body.style.overflow = ''; }
function buka(src, judul, pratinjau) {
  if (!el) bangun();
  el.hidden = false; document.body.style.overflow = 'hidden';
  judulEl.textContent = judul || '';
  muatEl.hidden = false;
  // show the page's picture at once, then swap in the full resolution
  let penuh = false;
  const pakai = (u, akhir) => { const im = new Image(); im.onload = () => { if (el.hidden || penuh) return; if (akhir) penuh = true; const lama = lebarA; gambar.src = u; lebarA = im.naturalWidth; tinggiA = im.naturalHeight; gambar.style.width = `${lebarA}px`; gambar.style.height = `${tinggiA}px`; if (!lama || !akhir) pas(); else { const k = lama / lebarA; dasar *= k; maks = Math.max(2, 2 / dasar); s = Math.min(s, maks); terapkan(); } if (akhir) muatEl.hidden = true; }; im.src = u; };
  lebarA = 0;
  if (pratinjau) pakai(pratinjau, false);
  pakai(src, true);
}

export function pasangZoom() {
  document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    const img = b.tagName === 'IMG' ? b : b.closest('.pigura')?.querySelector('img');
    buka(b.dataset.zoom, b.dataset.judul, img?.currentSrc || img?.src);
  }));
}

export function pasangPesan() {
  document.querySelectorAll('[data-pesan]').forEach((kotak) => {
    const tombol = $('button', kotak), kabar = $('p', kotak);
    const lapor = (teks) => { kabar.hidden = false; kabar.textContent = teks; };
    tombol.onclick = async () => {
      tombol.disabled = true;
      try {
        const sesi = await (await fetch('/api/akun/sesi', { credentials: 'same-origin' })).json().catch(() => ({}));
        if (!sesi.masuk || sesi.peran !== 'anggota') {
          location.href = `/${document.documentElement.lang === 'id' ? '' : 'en/'}akun/?kembali=${encodeURIComponent(location.pathname)}`;
          return;
        }
        const r = await fetch('/api/akun/pesan', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ karya: kotak.dataset.pesan, judul: kotak.dataset.judul }) });
        const d = await r.json().catch(() => ({}));
        if (d.ok) lapor(d.baru ? t('Reservasi tercatat. Kurator AXTO akan menghubungi Anda — pantau statusnya di Portal Member.', 'Reservation recorded. An AXTO curator will contact you — follow it in your Member Portal.') : t('Karya ini sudah Anda reservasi. Statusnya ada di Portal Member.', 'You have already reserved this work. Its status is in your Member Portal.'));
        else lapor(d.alasan === 'terlalu-sering' ? t('Terlalu sering — coba lagi sebentar lagi.', 'Too many requests — please try again shortly.') : t('Reservasi belum bisa dicatat. Coba lagi sebentar lagi.', 'The reservation could not be recorded yet. Please try again shortly.'));
      } catch { lapor(t('Koneksi terputus. Coba lagi.', 'Connection lost. Please try again.')); }
      tombol.disabled = false;
    };
  });
}
