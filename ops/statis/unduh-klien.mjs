/**
 * High-resolution download of a work (bundled into /axto.js), beside its zoom button. Only the museum (admin) and the
 * wallet that owns the work's token may download it (owner, 24 Dec 2026: "Tombol unduh hanya untuk pemilik dan yg
 * berhasil membeli"): the page asks /api/akun/unduh?cek=1 and shows the button only when the answer allows it. The server
 * checks ownership on chain again for the file itself and enlarges it while it downloads; nothing is stored.
 */
const t = (id, en) => (document.documentElement.lang === 'id' ? id : en);
/** the file name for a download: the work's title in plain letters */
export function namaBerkas(judul, ekstensi) {
  const dasar = String(judul || 'axto').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'axto';
  return `${dasar}-AXTO.${ekstensi}`;
}

function simpan(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

const jalurIni = () => location.pathname.replace(/\/?$/, '/');
const API = (cek) => `/api/akun/unduh?jalur=${encodeURIComponent(jalurIni())}${cek ? '&cek=1' : ''}`;

async function unduh(judul, tombol) {
  const label = tombol.textContent;
  tombol.disabled = true;
  tombol.textContent = t('Menyiapkan…', 'Preparing…');
  try {
    const r = await fetch(API(false), { credentials: 'same-origin' });
    if (!r.ok) throw new Error(String(r.status));
    const blob = await r.blob();
    simpan(blob, namaBerkas(judul, (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')));
    tombol.textContent = label;
  } catch {
    tombol.textContent = t('Gagal, coba lagi', 'Failed, try again');
    setTimeout(() => { tombol.textContent = label; }, 3000);
  } finally {
    tombol.disabled = false;
  }
}

/** may this visitor download the work on this page? true only for the museum and the wallet that owns the token */
async function bolehUnduh() {
  try {
    const r = await fetch(API(true), { credentials: 'same-origin' });
    return r.ok && (await r.json()).boleh === true;
  } catch { return false; }
}

export async function pasangUnduh() {
  const alat = [...document.querySelectorAll('.pigura-alat')].filter((x) => (x.querySelector('[data-zoom]') || x.dataset.unduhVideo) && !x.querySelector('[data-unduh]'));
  if (!alat.length) return;
  const boleh = await bolehUnduh();
  for (const a of alat) {
    const film = Boolean(a.dataset.unduhVideo);
    const judul = film ? a.dataset.judul : a.querySelector('[data-zoom]')?.dataset.judul;
    if (!boleh) {
      const p = document.createElement('p');
      p.className = 'kecil unduh-catatan';
      p.textContent = film ? t('File video asli tersedia untuk pemilik karya ini setelah masuk dengan wallet.', 'The original video file is available to the owner of this work after signing in with their wallet.') : t('Unduhan resolusi tinggi tersedia untuk pemilik karya ini setelah masuk dengan wallet.', 'The high-resolution download is available to the owner of this work after signing in with their wallet.');
      a.appendChild(p);
      continue;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tombol';
    b.dataset.unduh = '1';
    b.textContent = film ? `⤓ ${t('Unduh video asli', 'Download the original video')}` : `⤓ ${t('Unduh resolusi tinggi', 'Download in high resolution')}`;
    b.addEventListener('click', () => unduh(judul, b));
    a.appendChild(b);
  }
}
