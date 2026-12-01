/**
 * PENGAMAN BIAYA Workers AI — aturan tetap pemilik (1 Des 2026, CLAUDE.md „Biaya: hanya layanan GRATIS — dikunci“):
 * hanya jatah GRATIS 10.000 neuron/hari/akun (reset 00:00 UTC). Akun dengan paket Workers Paid ($5) TIDAK menolak di
 * 10.000 — kelebihannya DITAGIH ($0,011 per 1.000 neuron) — jadi galat 4006 tidak bisa diandalkan sebagai rem.
 * Kejadian 30 Nov–1 Des 2026: foto mahakarya (FLUX.2 dev ±7.000 neuron/gambar, klein-9b ±1.200) di akun lama memakai
 * ±5,6 juta neuron (±$62) tanpa rem. Mulai sekarang setiap panggilan AI lewat izinAI():
 *   1. baca pemakaian NYATA akun hari ini (GraphQL aiInferenceAdaptiveGroups) — gagal dibaca = TIDAK diizinkan;
 *   2. tambah perkiraan panggilan yang belum terlihat di GraphQL (jeda beberapa menit), dipesan sebelum memanggil;
 *   3. tolak bila melewati BATAS (default 9.000, sisakan 1.000 cadangan) dengan galat „4006 daily free allocation“
 *      sehingga mesin berhenti rapi seperti jatah gratis habis.
 * Akun AI: AI_ACCOUNT_ID/AI_API_KEY/AI_EMAIL (akun Cloudflare BARU, paket gratis), cadangan CLOUDFLARE_*.
 */
export const BATAS = Number(process.env.BATAS_NEURON || 9000);
export const PERKIRAAN = { 'flux-2-dev': 7500, 'flux-2-klein-9b': 1300, 'flux-2-klein-4b': 300, 'flux-1-schnell': 250 };
export const perkiraan = (model) => { for (const [k, v] of Object.entries(PERKIRAAN)) if (String(model).includes(k)) return v; return 2000; };
export const akunAI = () => ({
  acc: process.env.AI_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || '',
  email: process.env.AI_EMAIL || process.env.CLOUDFLARE_EMAIL || '',
  key: process.env.AI_API_KEY || process.env.CLOUDFLARE_API_KEY || '',
});
export const hdrAI = (a = akunAI()) => ({ 'X-Auth-Email': a.email, 'X-Auth-Key': a.key });

/** Neuron NYATA terpakai akun hari ini (UTC) menurut GraphQL Cloudflare. */
export async function neuronHariIni(a = akunAI(), f = fetch) {
  const q = 'query($acc:String!,$d:Date!){viewer{accounts(filter:{accountTag:$acc}){aiInferenceAdaptiveGroups(limit:1000,filter:{date:$d}){sum{totalNeurons}}}}}';
  const r = await f('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST', headers: { ...hdrAI(a), 'content-type': 'application/json' },
    body: JSON.stringify({ query: q, variables: { acc: a.acc, d: new Date().toISOString().slice(0, 10) } }), signal: AbortSignal.timeout(30_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors?.length || !j.data) throw new Error(`GraphQL pemakaian AI tidak terbaca (${r.status} ${j.errors?.[0]?.message ?? ''})`);
  const g = j.data.viewer?.accounts?.[0]?.aiInferenceAdaptiveGroups ?? [];
  return g.reduce((n, x) => n + Number(x.sum?.totalNeurons ?? 0), 0);
}

const s = { hari: '', nyata: null, pesan: 0, sejak: 0, n: 0 };
let antre = Promise.resolve();
const habis = (m) => Object.assign(new Error(`4006 daily free allocation — pengaman biaya: ${m}`), { status: 429 });

/** Izin satu panggilan model (berurutan). Lewat batas / pemakaian tak terbaca → galat „4006 daily free allocation“. */
export function izinAI(model, { f = fetch, log = () => {} } = {}) {
  const p = antre.then(async () => {
    const a = akunAI();
    if (!a.acc || !a.key) throw habis('kredensial AI tidak ada');
    const hari = new Date().toISOString().slice(0, 10);
    if (s.hari !== hari) Object.assign(s, { hari, nyata: null, pesan: 0, sejak: 0, n: 0 });
    if (s.nyata === null || s.n % 5 === 0 || Date.now() - s.sejak > 120_000) {
      let g;
      try { g = await neuronHariIni(a, f); } catch (e) { throw habis(String(e.message).slice(0, 160)); }
      s.nyata = Math.max(g, (s.nyata ?? 0) + s.pesan); s.pesan = 0; s.sejak = Date.now();
    }
    const butuh = perkiraan(model);
    const kini = s.nyata + s.pesan;
    if (kini + butuh > BATAS) throw habis(`${Math.round(kini)} + ±${butuh} (${model}) > ${BATAS} neuron hari ini`);
    s.pesan += butuh; s.n += 1;
    log(`AI ${model}: izin (±${Math.round(kini + butuh)}/${BATAS} neuron hari ini)`);
  });
  antre = p.catch(() => {});
  return p;
}
export const _status = () => ({ ...s });
