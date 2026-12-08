/**
 * The admin mail desk (/akun/admin/) — bundled into /surat.js, loaded on the admin page only.
 * Prepared drafts (preview, recipients, send), the inbox with replies, sent mail and a composer. Nothing is sent
 * without the admin pressing Send and confirming.
 */
import { pasangAman } from './aman-klien.mjs';

const ID = document.documentElement.lang === 'id';
const t = (id, en) => (ID ? id : en);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LOC = ID ? 'id-ID' : 'en-US';
const usd = (n) => '$' + Number(n).toLocaleString(LOC);
const waktu = (x) => (x ? new Date(Number(x)).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, '0')).join('');
async function api(jalur, { method = 'GET', body } = {}) {
  const r = await fetch(`/api/akun/${jalur}`, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  try { return await r.json(); } catch { return { ok: false, alasan: 'galat' }; }
}
const PESAN = {
  'layanan-surat': t('Layanan kirim email belum tersambung. Masukkan kunci API di bagian Pengaturan di bawah.', 'The mail service is not connected yet. Enter the API key under Settings below.'),
  penerima: t('Pilih minimal satu penerima yang valid.', 'Choose at least one valid recipient.'),
  'kirim-gagal': t('Layanan email menolak pengiriman. Periksa domain pengirim di layanan email.', 'The mail service refused the message. Check the sender domain in the mail service.'),
  kunci: t('Format kunci API tidak dikenali.', 'The API key format is not recognised.'),
  webhook: t('Format rahasia webhook tidak dikenali.', 'The webhook secret format is not recognised.'),
  'perlu-admin': t('Sesi admin berakhir. Masuk lagi.', 'The admin session has ended. Please sign in again.'),
};
const pesan = (a) => PESAN[a] || t('Terjadi kendala. Silakan coba lagi.', 'Something went wrong. Please try again.');
const bingkai = (html) => `<iframe class="surat-pratinjau" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc(html)}"></iframe>`;

async function pasang(root) {
  const s = await api('sesi');
  if (!s.ok || s.peran !== 'admin') return;
  root.hidden = false;
  root.innerHTML = `<h3>${t('Surat', 'Mail')} <span class="kecil surat-layanan"></span></h3>
<div class="surat-tab" role="tablist"><button type="button" class="aktif" data-st="draf">${t('Draf siap kirim', 'Ready drafts')}</button><button type="button" data-st="masuk">${t('Kotak masuk', 'Inbox')} <b class="surat-baru"></b></button><button type="button" data-st="terkirim">${t('Terkirim', 'Sent')}</button><button type="button" data-st="tulis">${t('Tulis surat', 'Write')}</button><button type="button" data-st="atur">${t('Pengaturan', 'Settings')}</button></div>
<div data-sp="draf"></div><div data-sp="masuk" hidden></div><div data-sp="terkirim" hidden></div>
<div data-sp="tulis" hidden><form class="surat-tulis"><label>${t('Dari', 'From')}<select name="dari"><option>salam@axto.dev</option><option>admin@axto.dev</option></select></label><label>${t('Kepada', 'To')}<input name="ke" required placeholder="nama@contoh.com"></label><label>${t('Subjek', 'Subject')}<input name="subjek" required maxlength="200"></label><label>${t('Isi surat', 'Message')}<textarea name="teks" rows="10" required></textarea></label><input type="hidden" name="balasId"><button class="tombol isi" type="submit">${t('Kirim', 'Send')}</button><p class="kecil surat-tulis-status" role="status"></p></form></div>
<div data-sp="atur" hidden><form class="surat-atur"><p class="kecil">${t('Kunci disimpan terenkripsi di penyimpanan privat situs dan tidak pernah ditampilkan lagi. Kosongkan kolom yang tidak ingin diubah.', 'Keys are stored encrypted in the site’s private storage and are never shown again. Leave a field empty to keep it.')}</p><label>${t('Kunci API layanan email', 'Mail service API key')}<input name="kunci" type="password" autocomplete="off" placeholder="re_…"></label><label>${t('Rahasia penandatanganan webhook', 'Webhook signing secret')}<input name="webhook" type="password" autocomplete="off" placeholder="whsec_…"></label><p class="kecil">Webhook: <code>${esc(location.origin)}/resend/webhook</code></p><button class="tombol" type="submit">${t('Simpan', 'Save')}</button><p class="kecil surat-atur-status" role="status"></p></form><div class="surat-impor potret-model"><label>${t('Potret model (wajah untuk NFT Potret) — pilih model, lalu berkas p1…p5 (.webp)', 'Model portraits (faces for the Portrait NFTs) — choose the model, then files p1…p5 (.webp)')}<select class="potret-pilih"><option value="luaja-1">luaja-1</option><option value="model-2">model-2</option></select><input type="file" class="potret-berkas" accept=".webp,image/webp" multiple></label><p class="kecil potret-status"></p></div></div>`;
  $$('[data-st]', root).forEach((b) => (b.onclick = () => {
    $$('[data-st]', root).forEach((x) => x.classList.toggle('aktif', x === b));
    $$('[data-sp]', root).forEach((p) => (p.hidden = p.dataset.sp !== b.dataset.st));
  }));
  const buka = (tab) => $(`[data-st="${tab}"]`, root).click();

  let data = {};
  const muat = async () => {
    data = await api('admin/surat');
    if (!data.ok) { $('[data-sp="draf"]', root).innerHTML = `<p class="kecil">${esc(pesan(data.alasan))}</p>`; return; }
    const L = data.layanan;
    $('.surat-layanan', root).textContent = L.kunci ? `· ${t('layanan kirim tersambung', 'sending connected')}${L.webhook ? '' : ` · ${t('kotak masuk belum tersambung', 'inbox not connected')}`}` : `· ${t('layanan kirim belum tersambung', 'sending not connected')}`;
    const baru = (data.masuk || []).filter((m) => m.dibaca !== '1').length;
    $('.surat-baru', root).textContent = baru ? `(${baru})` : '';
    await isiDraf(); isiMasuk(); isiTerkirim();
  };

  // ── drafts ──
  const isiDraf = async () => {
    const w = $('[data-sp="draf"]', root);
    const impor = `<div class="surat-impor"><label>${t('Impor draf dari berkas (.json)', 'Import a draft from a file (.json)')}<input type="file" accept=".json,application/json"></label><p class="kecil surat-impor-pesan"></p></div>`;
    const pasangImpor = () => {
      const f = $('.surat-impor input', w);
      f.onchange = async () => {
        const berkas = f.files?.[0];
        const ps = $('.surat-impor-pesan', w);
        if (!berkas) return;
        let isi;
        try { isi = JSON.parse(await berkas.text()); } catch { ps.textContent = t('Berkas bukan JSON yang valid.', 'The file is not valid JSON.'); return; }
        const nama = berkas.name.replace(/\.json$/i, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'draf';
        ps.textContent = t('Mengimpor…', 'Importing…');
        const r = await api('admin/surat/draf', { method: 'POST', body: { nama, isi } });
        if (!r.ok) { ps.textContent = r.alasan === 'draf' ? t('Isi berkas tidak sesuai format draf.', 'The file does not match the draft format.') : pesan(r.alasan); return; }
        ps.textContent = t(`Draf „${r.nama}” tersimpan: ${r.paket} paket, ${r.penerima} penerima.`, `Draft “${r.nama}” saved: ${r.paket} packages, ${r.penerima} recipients.`);
        await muat();
      };
    };
    if (!data.draf?.length) { w.innerHTML = `<p class="kecil">${t('Belum ada draf di penyimpanan privat.', 'No drafts in the private storage yet.')}</p>${impor}`; pasangImpor(); return; }
    const html = [];
    for (const d of data.draf) {
      const sudah = new Set(d.status);
      const hash = Object.fromEntries(await Promise.all(d.penerima.map(async (p) => [p.email, await sha(p.email.toLowerCase())])));
      const grup = [...new Set(d.penerima.map((p) => p.grup))];
      html.push(`<div class="surat-draf" data-draf="${esc(d.nama)}">${d.paket.map((p) => {
        const jmlSudah = d.penerima.filter((x) => sudah.has(`${p.kode}/${hash[x.email]}`)).length;
        return `<article class="surat-paket" data-paket="${esc(p.kode)}"><header><span class="lencana">${esc(p.kode)}</span><div><h4>${esc(p.judul)}</h4><p class="kecil">${esc(p.subjek)}</p></div><div class="surat-angka"><b>${p.jumlah}</b> ${t('karya', 'works')} · <b>${usd(p.total)}</b>${jmlSudah ? `<br><small>${t('terkirim ke', 'sent to')} ${jmlSudah}</small>` : ''}</div></header>
<div class="surat-karya">${p.karya.map((k) => `<a href="${esc(k.url)}" target="_blank" rel="noopener" title="${esc(`${k.nama} · ${k.aula} · ${usd(k.harga)}`)}"><img src="${esc(k.gambar)}" alt="${esc(k.nama)}" loading="lazy"></a>`).join('')}</div>
<details class="surat-penerima"><summary>${t('Penerima', 'Recipients')} · <span class="jml-pilih"></span></summary><p class="kecil">${t('Yang dicentang otomatis: ruang lelang, kantor perwakilan, dan layanan museum. Kotak pers, hukum, privasi, penawaran, dan amal tidak dicentang — pilih sendiri bila perlu.', 'Ticked by default: sale rooms, offices and museum services. Press, legal, privacy, bidding and charity mailboxes are not ticked — choose them yourself if needed.')}</p>
${grup.map((g) => `<fieldset><legend>${esc(g)}</legend>${d.penerima.filter((x) => x.grup === g).map((x) => { const kirim = sudah.has(`${p.kode}/${hash[x.email]}`); return `<label class="cek"><input type="checkbox" value="${esc(x.email)}"${x.pilih && !kirim ? ' checked' : ''}> ${esc(x.kantor)} <code>${esc(x.email)}</code>${kirim ? ` <span class="lencana">${t('terkirim', 'sent')}</span>` : ''}</label>`; }).join('')}</fieldset>`).join('')}</details>
<div class="surat-aksi"><button type="button" class="tombol" data-lihat>${t('Pratinjau email', 'Preview the e-mail')}</button><button type="button" class="tombol isi" data-kirim>${t('Kirim paket ini', 'Send this package')}</button></div><div class="surat-hasil kecil" role="status"></div><div class="surat-lihat" hidden></div></article>`;
      }).join('')}</div>`);
    }
    w.innerHTML = html.join('') + impor;
    pasangImpor();
    $$('.surat-paket', w).forEach((el) => {
      const d = data.draf.find((x) => x.nama === el.closest('[data-draf]').dataset.draf);
      const p = d.paket.find((x) => x.kode === el.dataset.paket);
      const hitung = () => { $('.jml-pilih', el).textContent = `${$$('input:checked', el).length} ${t('dipilih', 'selected')}`; };
      $$('input[type=checkbox]', el).forEach((c) => (c.onchange = hitung)); hitung();
      $('[data-lihat]', el).onclick = async () => {
        const l = $('.surat-lihat', el);
        if (!l.hidden) { l.hidden = true; return; }
        const j = await api(`admin/surat/pratinjau?draf=${encodeURIComponent(d.nama)}&paket=${encodeURIComponent(p.kode)}`);
        l.innerHTML = j.ok ? `<p class="kecil"><b>${t('Subjek', 'Subject')}:</b> ${esc(j.subjek)}</p>${bingkai(j.html)}` : `<p class="kecil">${esc(pesan(j.alasan))}</p>`;
        l.hidden = false;
      };
      $('[data-kirim]', el).onclick = async (e) => {
        const ke = $$('input:checked', el).map((c) => c.value);
        const st = $('.surat-hasil', el);
        if (!ke.length) { st.textContent = pesan('penerima'); return; }
        if (!data.layanan.kunci) { st.textContent = pesan('layanan-surat'); return; }
        if (!confirm(t(`Kirim paket ${p.kode} — „${p.subjek}" — ke ${ke.length} penerima? Setiap penerima menerima email tersendiri.`, `Send package ${p.kode} — “${p.subjek}” — to ${ke.length} recipients? Each recipient gets their own e-mail.`))) return;
        e.target.disabled = true;
        const hasil = [];
        for (let i = 0; i < ke.length; i += 25) {
          st.textContent = t(`Mengirim… ${i}/${ke.length}`, `Sending… ${i}/${ke.length}`);
          const j = await api('admin/surat/kirim', { method: 'POST', body: { draf: d.nama, paket: p.kode, penerima: ke.slice(i, i + 25) } });
          if (!j.ok) { st.textContent = pesan(j.alasan); e.target.disabled = false; return; }
          hasil.push(...j.hasil);
        }
        const ok = hasil.filter((x) => x.status === 'terkirim').length, lewat = hasil.filter((x) => x.status === 'sudah').length, gagal = hasil.filter((x) => x.status.startsWith('gagal'));
        st.innerHTML = `${t('Terkirim', 'Sent')}: <b>${ok}</b>${lewat ? ` · ${t('dilewati (sudah pernah)', 'skipped (already sent)')}: ${lewat}` : ''}${gagal.length ? ` · ${t('gagal', 'failed')}: ${gagal.length} — ${esc(gagal[0].alasan || gagal[0].status)}` : ''}`;
        e.target.disabled = false;
        muat();
      };
    });
  };

  // ── inbox ──
  const isiMasuk = () => {
    const w = $('[data-sp="masuk"]', root);
    const xs = data.masuk || [];
    w.innerHTML = xs.length ? `<div class="tabel-gulir"><table class="tabel"><thead><tr><th>${t('Dari', 'From')}</th><th>${t('Subjek', 'Subject')}</th><th>${t('Waktu', 'Time')}</th></tr></thead><tbody>${xs.map((m) => `<tr data-buka="${esc(m.id)}" class="${m.dibaca === '1' ? '' : 'belum'}" style="cursor:pointer"><td>${esc(m.dari)}</td><td>${esc(m.subjek || '—')}</td><td>${waktu(m.waktu)}</td></tr>`).join('')}</tbody></table></div><div class="surat-baca"></div>`
      : `<p class="kecil">${data.layanan.webhook ? t('Belum ada surat masuk.', 'No incoming mail yet.') : t('Kotak masuk tersambung setelah rahasia webhook disimpan di Pengaturan dan alamat webhook didaftarkan di layanan email.', 'The inbox connects once the webhook secret is saved under Settings and the webhook address is registered with the mail service.')}</p>`;
    $$('[data-buka]', w).forEach((tr) => (tr.onclick = async () => {
      const j = await api(`admin/surat/masuk/${encodeURIComponent(tr.dataset.buka)}`);
      const b = $('.surat-baca', w);
      if (!j.ok) { b.innerHTML = `<p class="kecil">${esc(pesan(j.alasan))}</p>`; return; }
      const m = j.surat;
      tr.classList.remove('belum');
      b.innerHTML = `<div class="portal-kartu" style="margin-top:16px"><p class="kecil"><b>${esc(m.dari)}</b> → ${esc([].concat(m.ke || []).join(', '))} · ${waktu(m.waktu)}</p><h4>${esc(m.subjek || '—')}</h4>${m.html ? bingkai(m.html) : `<pre class="surat-teks">${esc(m.teks || t('(isi belum tersedia)', '(no body yet)'))}</pre>`}<button type="button" class="tombol isi" data-balas>${t('Balas', 'Reply')}</button></div>`;
      $('[data-balas]', b).onclick = () => {
        const f = $('.surat-tulis', root);
        const alamat = String(m.dari || '').match(/<([^>]+)>/)?.[1] || m.dari || '';
        f.ke.value = alamat; f.subjek.value = /^re:/i.test(m.subjek || '') ? m.subjek : `Re: ${m.subjek || ''}`;
        f.teks.value = `\n\n— ${waktu(m.waktu)}, ${m.dari}:\n${String(m.teks || '').split('\n').map((x) => `> ${x}`).join('\n').slice(0, 20000)}`;
        buka('tulis'); f.teks.focus(); f.teks.setSelectionRange(0, 0);
      };
    }));
  };

  // ── sent ──
  const isiTerkirim = () => {
    const xs = data.terkirim || [];
    $('[data-sp="terkirim"]', root).innerHTML = xs.length ? `<div class="tabel-gulir"><table class="tabel"><thead><tr><th>${t('Kepada', 'To')}</th><th>${t('Subjek', 'Subject')}</th><th>${t('Paket', 'Package')}</th><th>Status</th><th>${t('Waktu', 'Time')}</th></tr></thead><tbody>${xs.map((m) => `<tr><td>${esc(m.ke)}</td><td>${esc(m.subjek)}</td><td>${esc(m.paket || '—')}</td><td>${m.status === 'terkirim' ? t('Terkirim', 'Sent') : esc(m.status)}</td><td>${waktu(m.waktu)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="kecil">${t('Belum ada surat terkirim.', 'Nothing sent yet.')}</p>`;
  };

  // ── compose / settings ──
  $('.surat-tulis', root).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), st = $('.surat-tulis-status', root);
    if (!confirm(t(`Kirim surat ke ${f.get('ke')}?`, `Send this message to ${f.get('ke')}?`))) return;
    st.textContent = t('Mengirim…', 'Sending…');
    const j = await api('admin/surat/tulis', { method: 'POST', body: { dari: f.get('dari'), ke: f.get('ke'), subjek: f.get('subjek'), teks: f.get('teks'), balasId: f.get('balasId') } });
    st.textContent = j.ok ? t('Surat terkirim.', 'Message sent.') : pesan(j.alasan);
    if (j.ok) { e.target.reset(); muat(); }
  };
  const statusPotret = async () => { const j = await api('admin/potret'); if (j.ok) $('.potret-status', root).textContent = j.potret.length ? `${t('Tersimpan', 'Stored')}: ${j.potret.join(', ')}` : t('Belum ada potret.', 'No portraits yet.'); };
  statusPotret();
  $('.potret-berkas', root).onchange = async (e) => {
    const model = $('.potret-pilih', root).value;
    for (const f of e.target.files) {
      const pose = (/(p\d{1,2})/i.exec(f.name) || [])[1]?.toLowerCase();
      if (!pose) continue;
      const b = new Uint8Array(await f.arrayBuffer());
      let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
      const j = await api('admin/potret', { method: 'POST', body: { model, pose, data: btoa(bin) } });
      $('.potret-status', root).textContent = j.ok ? `${model}/${pose} ✓` : `${f.name}: ${pesan(j.alasan)}`;
    }
    e.target.value = '';
    statusPotret();
  };
  $('.surat-atur', root).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const j = await api('admin/surat/rahasia', { method: 'POST', body: { kunci: f.get('kunci'), webhook: f.get('webhook') } });
    $('.surat-atur-status', root).textContent = j.ok ? t('Tersimpan.', 'Saved.') : pesan(j.alasan);
    if (j.ok) { e.target.reset(); muat(); }
  };
  muat();
}

const w = document.getElementById('meja-surat');
if (w) pasang(w);
pasangAman();
