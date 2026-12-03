// AXTO MUSEUM — mengisi ruang-ruang museum dari /api/museum/<ruang> (NFT nyata dari OpenSea, gambar CDN OpenSea),
// efek bingkai 3D mengikuti pointer, langit berbintang di hero. Tanpa pustaka luar; hormati prefers-reduced-motion.
const I = JSON.parse(document.getElementById('mu-i18n')?.textContent || '{}');
const DIAM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const usd = (n) => (n == null ? '' : `$${Number(n).toLocaleString(I.lang === 'id' ? 'id-ID' : 'en-US')}`);

function bingkai(it, idx) {
  const a = document.createElement('a');
  a.className = 'mu-bingkai';
  a.href = it.url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('role', 'listitem');
  a.style.setProperty('--d', `${(idx % 12) * 60}ms`);
  const f = document.createElement('figure');
  const img = document.createElement('img');
  img.src = it.img;
  img.alt = it.name;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.width = 480;
  img.height = 480;
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => a.remove(), { once: true });
  const cap = document.createElement('figcaption');
  const b = document.createElement('b');
  b.textContent = it.name;
  const s = document.createElement('span');
  s.textContent = it.usd ? `${usd(it.usd)} · OpenSea ↗` : 'OpenSea ↗';
  cap.append(b, s);
  f.append(img, cap);
  a.append(f);
  if (!DIAM) {
    a.addEventListener('pointermove', (e) => {
      const r = a.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      a.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
      a.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
      a.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
      a.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    a.addEventListener('pointerleave', () => { a.style.setProperty('--rx', '0deg'); a.style.setProperty('--ry', '0deg'); });
  }
  return a;
}

async function isi(sec, next = '') {
  const key = sec.dataset.ruang;
  const wall = sec.querySelector('.mu-dinding');
  const st = sec.querySelector('.mu-status');
  const more = sec.querySelector('.mu-lagi');
  more.hidden = true;
  try {
    // halaman pertama: berkas statis axto.io (dibangun ulang tiap 6 jam, tanpa fungsi); halaman berikutnya & cadangan: API
    let r = next ? null : await fetch(`/museum-data/${encodeURIComponent(key)}.json`, { cache: 'no-cache' }).catch(() => null);
    if (!r || !r.ok) r = await fetch(`/api/museum/${encodeURIComponent(key)}${next ? `?next=${encodeURIComponent(next)}` : ''}`);
    const j = await r.json();
    if (!next) wall.replaceChildren();
    wall.setAttribute('aria-busy', 'false');
    const n0 = wall.children.length;
    (j.items || []).forEach((it, i) => wall.append(bingkai(it, n0 + i)));
    if (j.address) { const os = sec.querySelector('[data-os]'); os.href = `https://opensea.io/assets/base/${j.address}`; os.hidden = false; }
    st.textContent = wall.children.length ? '' : (j.error ? I.galat : I.kosong);
    st.hidden = Boolean(wall.children.length);
    if (j.next) { more.hidden = false; more.onclick = () => isi(sec, j.next); }
  } catch {
    st.textContent = I.galat;
  }
}

const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); isi(e.target); }
}, { rootMargin: '600px 0px' }) : null;
for (const sec of document.querySelectorAll('.mu-ruang')) { if (io) io.observe(sec); else isi(sec); }

// langit berbintang hero (kanvas ringan, berhenti saat tidak terlihat)
const cv = document.getElementById('mu-langit');
if (cv && !DIAM) {
  const g = cv.getContext('2d');
  let W = 0; let H = 0; let jalan = true;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const bintang = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, f: Math.random() * 6.28 }));
  const ukur = () => { W = cv.clientWidth * dpr; H = cv.clientHeight * dpr; cv.width = W; cv.height = H; };
  ukur();
  addEventListener('resize', ukur);
  let mx = 0.5; let my = 0.5;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; }, { passive: true });
  new IntersectionObserver(([e]) => { jalan = e.isIntersecting; if (jalan) requestAnimationFrame(lukis); }).observe(cv);
  function lukis(t) {
    if (!jalan) return;
    g.clearRect(0, 0, W, H);
    for (const b of bintang) {
      const x = ((b.x + (mx - 0.5) * 0.04 * b.z) % 1) * W;
      const y = ((b.y + (my - 0.5) * 0.04 * b.z + t * 0.000004 * b.z) % 1) * H;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 * b.z + b.f));
      g.fillStyle = `rgba(${b.z > 0.8 ? '243,215,122' : '220,230,255'},${a * b.z})`;
      g.beginPath();
      g.arc(x, y, b.z * 1.6 * dpr, 0, 6.283);
      g.fill();
    }
    requestAnimationFrame(lukis);
  }
  requestAnimationFrame(lukis);
}
