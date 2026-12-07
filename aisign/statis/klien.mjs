// aisign.my.id — the small script of the static journal (bundled to /aisign.js by aisign/statis/bangun.mjs).
// Living works are drawn in the browser from their token number by the museum's own renderer (/penampil.js, built
// beside this file); the texts they quote are read from axto.io.
globalThis.AXTO_ASAL = 'https://axto.io';

const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let modul;
const ALAMAT_PENAMPIL = '/penampil.js';
const penampil = () => (modul ||= import(/* @vite-ignore */ ALAMAT_PENAMPIL));
const blob = (s) => URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── living works drawn when they scroll into view ───────────────────────────────────────────────────────────────────
const ioLukis = 'IntersectionObserver' in window ? new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { ioLukis.unobserve(y.target); lukis(y.target); } }), { rootMargin: '400px' }) : null;
async function lukis(el) {
  try {
    const { svg } = await penampil();
    const s = await svg(el.dataset.k, Number(el.dataset.id));
    if (!s) throw new Error('kosong');
    const i = new Image(); i.alt = el.dataset.alt || ''; i.decoding = 'async'; i.src = blob(s);
    i.onload = () => el.classList.add('siap');
    el.replaceChildren(i);
  } catch { el.classList.add('gagal'); }
}
const pantau = (r = document) => $$('.lukis[data-k][data-id]:not(.dipantau)', r).forEach((e) => { e.classList.add('dipantau'); ioLukis ? ioLukis.observe(e) : lukis(e); });
pantau();

// ── gentle reveal ────────────────────────────────────────────────────────────────────────────────────────────────────
const ioMuncul = !diam && 'IntersectionObserver' in window ? new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { ioMuncul.unobserve(y.target); y.target.classList.add('tampak'); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
const munculkan = (r = document) => $$('.muncul:not(.tampak)', r).forEach((e) => (ioMuncul ? ioMuncul.observe(e) : e.classList.add('tampak')));
document.documentElement.classList.add('js');
munculkan();

// ── numbers that count up once ───────────────────────────────────────────────────────────────────────────────────────
const bahasa = document.documentElement.lang === 'en' ? 'en-US' : 'id-ID';
const hitung = (el) => {
  const n = Number(el.dataset.hitung);
  if (!Number.isFinite(n) || diam) return;
  const t0 = performance.now(), lama = 1600;
  const langkah = (t) => { const p = Math.min(1, (t - t0) / lama); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))).toLocaleString(bahasa); if (p < 1) requestAnimationFrame(langkah); };
  requestAnimationFrame(langkah);
};
const ioHitung = 'IntersectionObserver' in window ? new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { ioHitung.unobserve(y.target); hitung(y.target); } })) : null;
$$('[data-hitung]').forEach((e) => ioHitung && ioHitung.observe(e));

// ── the hero stage: one work after another ───────────────────────────────────────────────────────────────────────────
const panggung = $$('.panggung img');
if (panggung.length > 1) {
  let k = 0;
  panggung[0].classList.add('aktif');
  if (!diam) setInterval(() => { if (document.hidden) return; panggung[k].classList.remove('aktif'); k = (k + 1) % panggung.length; panggung[k].classList.add('aktif'); }, 5200);
} else if (panggung[0]) panggung[0].classList.add('aktif');

// ── the random cabinet ───────────────────────────────────────────────────────────────────────────────────────────────
const dataLemari = document.getElementById('data-lemari');
const laci = document.getElementById('laci');
if (dataLemari && laci) {
  const { g, awal, b } = JSON.parse(dataLemari.textContent);
  const usd = (n) => '$' + Number(n).toLocaleString(b === 'id' ? 'id-ID' : 'en-US', { maximumFractionDigits: 0 });
  const total = g.reduce((a, x) => a + x.m, 0);
  const pilih = () => {
    // weighted by the size of each gallery, so every work has the same chance
    let r = Math.random() * total;
    const x = g.find((y) => (r -= y.m) < 0) || g[g.length - 1];
    return { ...x, id: 1 + Math.floor(Math.random() * x.m) };
  };
  const buka = async () => {
    const xs = Array.from({ length: 6 }, pilih);
    let meta = null, harga = null;
    try { ({ meta, harga } = await penampil()); } catch {}
    laci.innerHTML = xs.map((x) => {
      let m = null;
      try { m = meta ? meta(x.k, x.id) : null; } catch {}
      const nama = String(m?.name || `${x.n} Nº ${x.id}`).replace(/^(OS|AC)-\d+ · /, '');
      const h = m && harga ? Number(harga(m)) : 0;
      return `<a class="kartu muncul" href="${esc(`${awal}galleries/${x.k}/token/?id=${x.id}`)}" rel="noopener"><span class="bingkai"><span class="lukis" data-k="${esc(x.k)}" data-id="${x.id}" data-alt="${esc(nama)}" role="img" aria-label="${esc(nama)}"></span></span><span class="nama">${esc(nama)}</span><span class="info"><span>${esc(x.n)}</span>${h ? `<b>${usd(h)}</b>` : ''}</span></a>`;
    }).join('');
    pantau(laci);
    munculkan(laci);
  };
  buka();
  document.getElementById('buka-laci')?.addEventListener('click', buka);
}

// ── menu on small screens ────────────────────────────────────────────────────────────────────────────────────────────
const nav = document.querySelector('header nav');
const kepala = document.querySelector('header .kepala');
if (nav && kepala && !kepala.querySelector('.menu')) {
  const t = document.createElement('button');
  t.type = 'button'; t.className = 'menu'; t.setAttribute('aria-expanded', 'false');
  t.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Menu' : 'Menu');
  t.innerHTML = '<span></span><span></span><span></span>';
  t.addEventListener('click', () => { const buka = nav.classList.toggle('buka'); t.setAttribute('aria-expanded', String(buka)); });
  kepala.insertBefore(t, nav);
}
