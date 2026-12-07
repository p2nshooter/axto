/**
 * Stops the scheduled (cron) triggers of axto.io Workers, so no automatic job runs any more. The site itself is static.
 *   MODE=lihat      list every Worker that still has a schedule (names and counts only)
 *   MODE=hentikan   remove the schedules of the Workers in WORKERS (default: axto-web) and of every Worker in the
 *                   axto.io account
 * Credentials come from the environment; nothing secret is printed.
 */
const AKUN = [
  { label: 'previous account', acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL, semua: false },
  { label: 'axto.io account', acc: process.env.CF_AXTO_ACCOUNT_ID, key: process.env.CF_AXTO_API_KEY, email: process.env.CF_AXTO_EMAIL, semua: true },
];
const MODE = process.env.MODE || 'lihat';
const TARGET = new Set((process.env.WORKERS || 'axto-web').split(',').map((s) => s.trim()).filter(Boolean));
const baris = [];
const tulis = (s) => { console.log(s); baris.push(s); };

async function cf(a, path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a.acc}${path}`, { ...init, headers: { 'X-Auth-Email': a.email, 'X-Auth-Key': a.key, 'content-type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!j.success) throw new Error((j.errors || []).map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${r.status}`);
  return j.result;
}

let gagal = 0;
for (const a of AKUN) {
  if (!a.acc || !a.key || !a.email) { tulis(`- ${a.label}: no credentials, skipped`); continue; }
  let skrip;
  try { skrip = await cf(a, '/workers/scripts'); } catch (e) { tulis(`- ${a.label}: cannot list Workers (${e.message})`); gagal++; continue; }
  tulis(`## ${a.label}: ${skrip.length} Workers`);
  for (const s of skrip) {
    let jadwal = [];
    try { jadwal = (await cf(a, `/workers/scripts/${s.id}/schedules`)).schedules || []; } catch (e) { tulis(`- ${s.id}: cannot read schedules (${e.message})`); continue; }
    if (!jadwal.length) continue;
    const kena = a.semua || TARGET.has(s.id);
    if (MODE === 'hentikan' && kena) {
      try {
        await cf(a, `/workers/scripts/${s.id}/schedules`, { method: 'PUT', body: '[]' });
        const sisa = (await cf(a, `/workers/scripts/${s.id}/schedules`)).schedules || [];
        tulis(`- ${s.id}: ${jadwal.length} schedule(s) → ${sisa.length}${sisa.length ? ' ✗' : ' ✓ stopped'}`);
        if (sisa.length) gagal++;
      } catch (e) { tulis(`- ${s.id}: stop failed (${e.message})`); gagal++; }
    } else {
      tulis(`- ${s.id}: ${jadwal.length} schedule(s) [${jadwal.map((j) => j.cron).join(', ')}]${kena ? ' — will be stopped' : ''}`);
    }
  }
}
if (process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Scheduled Workers (${MODE})\n\n${baris.join('\n')}\n`);
if (gagal) process.exit(1);
