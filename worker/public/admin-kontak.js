// Portal admin: pesan dari formulir kontak axto.io (50 terbaru, disimpan di R2 `kontak/`). Hanya untuk sesi admin.
const host = document.getElementById('deploy');
const id = host?.dataset.lang === 'id';
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

if (host) {
  const box = el('section', '', 'card');
  box.id = 'pesan-kontak';
  box.append(el('h2', id ? 'Pesan kontak' : 'Contact messages'));
  const info = el('p', id ? 'Memuat…' : 'Loading…', 'muted');
  const list = el('div', '', 'adm-kontak');
  box.append(info, list);
  host.after(box);
  fetch('/api/admin/kontak', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => {
    const p = j.pesan ?? [];
    info.textContent = p.length ? (id ? `${p.length} pesan terbaru` : `${p.length} latest messages`) : (id ? 'Belum ada pesan.' : 'No messages yet.');
    for (const m of p) {
      const d = el('details');
      const s = el('summary');
      s.append(el('b', m.name), document.createTextNode(` · ${m.topic} · ${new Date(m.at).toISOString().slice(0, 16).replace('T', ' ')} UTC`));
      const a = el('a', m.email, 'link');
      a.href = `mailto:${encodeURIComponent(m.email).replace('%40', '@')}?subject=${encodeURIComponent('AXTO — ' + m.topic)}`;
      const body = el('p', m.message);
      body.style.whiteSpace = 'pre-wrap';
      d.append(s, a, body);
      list.append(d);
    }
  }).catch(() => { info.textContent = id ? 'Pesan tidak terbaca.' : 'Could not load messages.'; });
}
