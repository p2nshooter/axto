/**
 * NFT search across the whole museum (bundled into /axto.js), on /cari/ and /en/cari/ (owner, 24 Dec 2026: "ada pencarian
 * NFT nya"). It reads /cari-<lang>.json, which the build writes from every work page (title, short description, picture,
 * address), and matches every word typed against title and description, ignoring case and accents. The query stays in the
 * address (?q=), so a search can be shared or bookmarked.
 */
const t = (id, en) => (document.documentElement.lang === 'id' ? id : en);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const rata = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MAKS = 60;

/** works matching every word of q, best first: a word in the title counts more than one in the description */
export function cocokkan(daftar, q) {
  const kata = rata(q).split(/\s+/).filter(Boolean);
  if (!kata.length) return [];
  const hasil = [];
  for (const w of daftar) {
    const j = rata(w.j), d = rata(w.d);
    let skor = 0;
    for (const k of kata) {
      if (j.includes(k)) skor += j.startsWith(k) ? 3 : 2;
      else if (d.includes(k)) skor += 1;
      else { skor = -1; break; }
    }
    if (skor > 0) hasil.push([skor, w]);
  }
  return hasil.sort((a, b) => b[0] - a[0]).map(([, w]) => w);
}

export function pasangCari() {
  const akar = document.querySelector('[data-cari]');
  if (!akar) return;
  const masuk = akar.querySelector('input[type="search"]');
  const kotak = akar.querySelector('.cari-hasil');
  const hitung = akar.querySelector('.cari-hitung');
  let daftar = null;
  const muat = async () => (daftar ||= await (await fetch(akar.dataset.cari)).json());
  const tampil = async (q) => {
    if (!rata(q).trim()) { kotak.innerHTML = ''; hitung.textContent = ''; return; }
    hitung.textContent = t('Mencari…', 'Searching…');
    let semua;
    try { semua = cocokkan(await muat(), q); } catch { hitung.textContent = t('Pencarian belum bisa dimuat, coba lagi.', 'Search could not load, please try again.'); return; }
    hitung.textContent = semua.length ? t(`${semua.length.toLocaleString('id-ID')} karya ditemukan`, `${semua.length.toLocaleString('en-US')} works found`) : t('Tidak ada karya yang cocok.', 'No matching works.');
    kotak.innerHTML = semua.slice(0, MAKS).map((w) => `<a class="kartu" href="${esc(w.u)}">${w.g ? `<img src="${esc(w.g)}" alt="" loading="lazy" width="400" height="400">` : ''}<div class="i"><h3>${esc(w.j)}</h3><p class="kecil">${esc(w.d)}</p></div></a>`).join('');
  };
  let jeda;
  masuk.addEventListener('input', () => {
    clearTimeout(jeda);
    jeda = setTimeout(() => {
      const u = new URL(location.href);
      if (masuk.value.trim()) u.searchParams.set('q', masuk.value.trim()); else u.searchParams.delete('q');
      history.replaceState(null, '', u);
      tampil(masuk.value);
    }, 180);
  });
  akar.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); tampil(masuk.value); });
  const awal = new URL(location.href).searchParams.get('q');
  if (awal) { masuk.value = awal; tampil(awal); }
  masuk.focus();
}
