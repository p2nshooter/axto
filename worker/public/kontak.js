// Formulir kontak axto.io (halaman Layanan). Pesan dikirim ke /api/contact dan disimpan di R2; dibaca di Portal admin.
const f = document.getElementById('kontak-form');
if (f) {
  const id = f.dataset.lang === 'id';
  const st = f.querySelector('.lg-status');
  const btn = f.querySelector('button[type=submit]');
  const pesan = {
    name: id ? 'Mohon isi nama Anda.' : 'Please enter your name.',
    email: id ? 'Mohon isi alamat email yang benar.' : 'Please enter a valid email address.',
    message: id ? 'Pesan minimal 10 karakter.' : 'Your message needs at least 10 characters.',
    rate_limited: id ? 'Terlalu banyak pesan; coba lagi sebentar lagi.' : 'Too many messages; please try again in a minute.',
    ok: id ? 'Terima kasih — pesan Anda sudah kami terima. Kami membalas lewat email.' : 'Thank you — we have received your message and will reply by email.',
    gagal: id ? 'Pesan belum terkirim. Periksa koneksi lalu coba lagi.' : 'Your message was not sent. Check your connection and try again.',
  };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f).entries());
    d.lang = id ? 'id' : 'en';
    btn.disabled = true;
    st.textContent = id ? 'Mengirim…' : 'Sending…';
    st.dataset.state = '';
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        st.textContent = pesan.ok; st.dataset.state = 'ok'; f.reset();
      } else {
        st.textContent = pesan[j.error] ?? pesan.gagal; st.dataset.state = 'err';
        const fld = f.elements[j.error];
        if (fld?.focus) fld.focus();
      }
    } catch {
      st.textContent = pesan.gagal; st.dataset.state = 'err';
    } finally {
      btn.disabled = false;
    }
  });
}
