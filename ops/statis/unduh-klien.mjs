/**
 * Download button for a work's picture (bundled into /axto.js), beside its zoom button (owner, 24 Dec 2026: "tombol download
 * gambar ... ke download dengan resolusi tinggi"). It downloads the largest picture the site shows for the work; a picture
 * smaller than 2,400 px on its longest side is enlarged in the visitor's browser while it downloads (nothing is stored).
 * A work of $10M or more gets no button: its full-resolution picture is for its owner alone (owner, 16 Dec 2026).
 */
const t = (id, en) => (document.documentElement.lang === 'id' ? id : en);
const BATAS_PEMILIK = 10_000_000; // USD
const SISI_TUJUAN = 2400;
const SISI_MAKS = 4096;

/** the price of the work on this page, from its own structured data; null when the page carries none */
export function hargaHalaman(doc = document) {
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const tumpuk = [JSON.parse(s.textContent)];
      while (tumpuk.length) {
        const x = tumpuk.pop();
        if (!x || typeof x !== 'object') continue;
        if (x.offers && x.offers.price != null && Number.isFinite(Number(x.offers.price))) return Number(x.offers.price);
        for (const v of Object.values(x)) if (v && typeof v === 'object') tumpuk.push(v);
      }
    } catch { /* not JSON */ }
  }
  return null;
}

/** the file name for a download: the work's title in plain letters */
export function namaBerkas(judul, ekstensi) {
  const dasar = String(judul || 'axto').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'axto';
  return `${dasar}-AXTO.${ekstensi}`;
}

/** the size to save at: the picture's own size, enlarged to SISI_TUJUAN on its longest side when smaller (at most SISI_MAKS) */
export function ukuranUnduh(w, h) {
  const sisi = Math.max(w, h);
  if (!sisi) return { w, h, besar: false };
  const f = sisi >= SISI_TUJUAN ? 1 : Math.min(SISI_MAKS, SISI_TUJUAN) / sisi;
  return { w: Math.round(w * f), h: Math.round(h * f), besar: f > 1 };
}

function simpan(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

async function unduh(url, judul, tombol) {
  const label = tombol.textContent;
  tombol.disabled = true;
  tombol.textContent = t('Menyiapkan…', 'Preparing…');
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    const asli = await r.blob();
    const bmp = await createImageBitmap(asli);
    const u = ukuranUnduh(bmp.width, bmp.height);
    if (!u.besar) { simpan(asli, namaBerkas(judul, (asli.type.split('/')[1] || 'webp').replace('jpeg', 'jpg'))); return; }
    // enlarged in steps of at most 2x with high-quality smoothing, so edges stay clean
    let src = bmp, w = bmp.width, h = bmp.height;
    while (w < u.w) {
      const nw = Math.min(u.w, w * 2), nh = Math.round(h * (nw / w));
      const c = document.createElement('canvas');
      c.width = nw; c.height = nh;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, nw, nh);
      src = c; w = nw; h = nh;
    }
    const blob = await new Promise((ok) => src.toBlob(ok, 'image/jpeg', 0.95));
    simpan(blob || asli, namaBerkas(judul, blob ? 'jpg' : 'webp'));
  } catch {
    tombol.textContent = t('Gagal, coba lagi', 'Failed, try again');
    setTimeout(() => { tombol.textContent = label; }, 3000);
    return;
  } finally {
    tombol.disabled = false;
  }
  tombol.textContent = label;
}

export function pasangUnduh() {
  const harga = hargaHalaman();
  document.querySelectorAll('.pigura-alat').forEach((alat) => {
    const zoom = alat.querySelector('[data-zoom]');
    if (!zoom || alat.querySelector('[data-unduh]')) return;
    if (harga != null && harga >= BATAS_PEMILIK) {
      const p = document.createElement('p');
      p.className = 'kecil unduh-catatan';
      p.textContent = t('Gambar resolusi penuh karya ini hanya untuk pemiliknya.', 'The full-resolution picture of this work is for its owner alone.');
      alat.appendChild(p);
      return;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tombol';
    b.dataset.unduh = zoom.dataset.zoom;
    b.textContent = `⤓ ${t('Unduh resolusi tinggi', 'Download in high resolution')}`;
    b.addEventListener('click', () => unduh(zoom.dataset.zoom, zoom.dataset.judul, b));
    alat.appendChild(b);
  });
}
