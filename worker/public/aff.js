// Afiliasi koin AXTO 3 level: simulasi pendapatan + tautan rujukan member (pemilik, 28 Nov 2026).
const LV = [10, 5, 5];
const sim = document.getElementById('aff-sim');
const idLang = (document.documentElement.lang || 'id').startsWith('id');
const fmt = (n, d = 0) => new Intl.NumberFormat(idLang ? 'id-ID' : 'en-US', { maximumFractionDigits: d }).format(n);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

if (sim) {
  const T = idLang ? { lv: ['Level 1', 'Level 2', 'Level 3'], ppl: 'orang', total: 'Perkiraan total komisi' } : { lv: ['Level 1', 'Level 2', 'Level 3'], ppl: 'people', total: 'Estimated total commission' };
  const out = sim.querySelector('output');
  const calc = () => {
    const v = (n, max) => Math.max(0, Math.min(max, Math.floor(Number(sim.elements[n].value) || 0)));
    const n1 = v('n1', 10000);
    const n2 = v('n2', 1000);
    const n3 = v('n3', 1000);
    const usd = Math.max(0, Math.min(1e6, Number(sim.elements.usd.value) || 0));
    const people = [n1, n1 * n2, n1 * n2 * n3];
    const earn = people.map((p, i) => (p * usd * LV[i]) / 100);
    const total = earn.reduce((a, b) => a + b, 0);
    const rows = people.map((p, i) => {
      const r = el('div', `r p${i}`);
      r.append(el('span', '', `${T.lv[i]} · ${fmt(p)} ${T.ppl} × ${LV[i]}%`), el('b', '', `$${fmt(earn[i], 2)}`));
      return r;
    });
    out.replaceChildren(...rows, el('div', 'r tot', `${T.total}: $${fmt(total, 2)}`));
    out.animate?.([{ opacity: 0.4, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  };
  sim.addEventListener('input', calc);
  calc();
}

// tautan rujukan member (bila sudah masuk)
const me = document.getElementById('aff-me');
if (me) {
  fetch('/api/aff/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d?.link) return;
    const T = idLang ? { mine: 'Tautan rujukan Anda', copy: 'Salin', copied: 'Disalin ✓', net: 'Jaringan', earned: 'Komisi diterima' } : { mine: 'Your referral link', copy: 'Copy', copied: 'Copied ✓', net: 'Network', earned: 'Commission received' };
    const box = el('div', 'aff-mine');
    const inp = Object.assign(el('input'), { value: d.link, readOnly: true });
    const b = Object.assign(el('button', 'btn gold', T.copy), { type: 'button' });
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(d.link); b.textContent = T.copied; } catch { inp.select(); } });
    const coins = (m) => fmt(Number(BigInt(m) / 10000n) / 100, 2);
    const row = el('div', 'row');
    row.append(inp, b);
    const stats = el('p', 'muted', `${T.net}: L1 ${fmt(d.network[0])} · L2 ${fmt(d.network[1])} · L3 ${fmt(d.network[2])} — ${T.earned}: ${d.earnedMicro.map((m, i) => `L${i + 1} ${coins(m)} AXTO`).join(' · ')}`);
    box.append(el('strong', '', T.mine), row, stats);
    me.replaceChildren(box);
  }).catch(() => {});
}
